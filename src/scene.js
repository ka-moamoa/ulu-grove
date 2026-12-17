import {flock} from './songbirds.js'
import * as T from 'three'
import {landuse} from './landuse.js'
import {squall} from './squall.js'
import {treeMarkers} from './treeMarkers.js'
import {land} from './land.js'
import {crop} from './crops.js'
import {specs,isCrown,isBed} from './species.js'
import {cropFrame,crownColors,laneMask,sunColor} from './forest.js'
import {irrigation} from './loi.js'
import {cells} from './model.js'
const V=(...a)=>new T.Vector3(...a),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),rad=Math.PI/180
const colours=[0xeff9ca,0xffac50,0x64d6ff,0xffdd6e]
const white=new T.Color(0xffffff)
// Clip integer elevations on the local tangent plane to the field boundary.
// These are relative heights through the center, without an absolute datum.
function isolines(east,south){
 const points=[],g2=east*east+south*south
 if(g2<1e-12)return points
 const high=Math.floor(20*Math.abs(east)+15*Math.abs(south))
 for(let h=-high;h<=high;h++){
  const x=east*h/g2,z=south*h/g2
  let start=-Infinity,end=Infinity
  for(const [p,dir,half] of [[x,-south,20],[z,east,15]]){
   if(Math.abs(dir)<1e-12)continue
   const a=(-half-p)/dir,b=(half-p)/dir
   start=Math.max(start,Math.min(a,b));end=Math.min(end,Math.max(a,b))
  }
  if(end>start)points.push(V(x-start*south,.14,z+start*east),V(x-end*south,.14,z+end*east))
 }
 return points
}

export function makeScene(canvas,select,hover){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true})
 renderer.setPixelRatio(Math.min(1.65,devicePixelRatio||1))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.4,700)
 scene.background=new T.Color(0xbde2ed)
 scene.fog=new T.Fog(0xc4e1db,43,185)
 const sun=new T.DirectionalLight(0xffebc3,2.5)
 sun.position.set(-26,32,15);sun.castShadow=true
 sun.shadow.mapSize.setScalar(2048)
 Object.assign(sun.shadow.camera,{near:.1,far:112,left:-40,right:40,top:40,bottom:-40})
 sun.shadow.normalBias=.042;sun.shadow.bias=-.00032;sun.shadow.radius=2
 const sky=new T.HemisphereLight(0xfffef5,0xbbccbc,1.72)
 scene.add(sun,sky)
 // Elevation changes with horizontal position. All ground-referenced objects
 // keep verticals plumb and preserve horizontal map distances in X/Z.
 const surface=new T.Group(),level=new T.Matrix4()
 surface.matrixAutoUpdate=false
 scene.add(surface)
 const sightline=land(surface)
 const contours=new T.LineSegments(new T.BufferGeometry(),new T.LineDashedMaterial({
  color:0xe8fffe,transparent:true,opacity:.89,dashSize:.82,gapSize:.36,depthWrite:false
 }))
 contours.renderOrder=5;contours.visible=false;surface.add(contours)
 let pinned=false,east=0,south=0
 const rise=(x,z)=>east*x+south*z
 const roots=[new T.Group(),new T.Group()],cache=new Map()
 roots.forEach(r=>surface.add(r))
 const plane=(w,d,color,opacity,h,base=new T.PlaneGeometry(w,d))=>{
  const mat=new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide})
  const node=new T.Mesh(base,mat)
  node.rotation.x=-Math.PI*.5;node.position.y=h
  node.renderOrder=2
  return node
 }
 const grid=new T.Group(),marks=new T.Group()
 surface.add(grid,marks)
 const spot=plane(4.96,4.96,0xd5fc87,.47,.12),pointer=plane(4.91,4.91,0xffffff,.23,.11)
 spot.material.depthTest=pointer.material.depthTest=false
 spot.renderOrder=7;pointer.renderOrder=6
 spot.visible=pointer.visible=false;surface.add(spot,pointer)
 for(let i=0;i<=8;i++){
  let l=plane(i%8?.045:.10,30,0xfff6c7,i%8?.53:.92,.045)
  l.position.x=-20+i*5;grid.add(l)
 }
 for(let i=0;i<=6;i++){
  let l=plane(40,i%6?.045:.10,0xfff6c7,i%6?.53:.92,.045)
  l.position.z=-15+i*5;grid.add(l)
 }
 const zones=cells.map(c=>{
  const mark=plane(4.88,4.88,0x000000,.48,.07)
  mark.material.depthTest=false;mark.position.set(c.x,.07,c.z);marks.add(mark);return mark
 })
 const models=roots.map(root=>cells.map(c=>{
   const g=new T.Group();root.add(g);g.position.set(c.x,0,c.z)
   const ring=plane(1,1,0xffdf63,.52,.22,new T.CircleGeometry(1,56))
   ring.material.depthTest=false;ring.renderOrder=3
   const line=plane(1,1,0xfff0a0,.98,.24,new T.RingGeometry(.978,1,64))
   line.material.depthTest=false;line.renderOrder=4
   const bed=plane(4,4,0x47f0c6,.62,.17)
   bed.material.depthTest=false;bed.renderOrder=2
   const mulch=plane(1,1,0x634321,.77,.032,new T.CircleGeometry(1,28))
   mulch.scale.setScalar(1.08);mulch.renderOrder=1
   g.add(ring,line,mulch,bed)
   return {g,ring,line,mulch,bed}
 }))
 const waterClock={value:0}
 const waterworks=roots.map(root=>irrigation(root,waterClock))
 const layers=landuse(surface,roots)
 const flags=treeMarkers(canvas)
 let weather,panels,previousCamera,paired=false,markers=null
 const still=matchMedia('(prefers-reduced-motion: reduce)')
 let lastTick=0,sim=false
 let width,height,az=.34,el=.69,zoom=1,tx=0,tz=0,mode='grove',plan=0,split=.5,active=-1,editing=false,dirty=true
 const ray=new T.Raycaster(),floor=new T.Plane(V(0,1,0),0)
 let activeTool,animation=0,sendLabels=()=>{}
 function slope(terrain){
  const show=terrain!=null,dx=terrain?.east??0,dz=terrain?.south??0
  if(show!==pinned||dx!==east||dz!==south){
   if(show!==pinned&&el===.69&&az===(pinned?0:.34))az=show?0:.34
   pinned=show;east=dx;south=dz
   surface.matrix.set(1,0,0,0, east,1,south,0, 0,0,1,0, 0,0,0,1)
   surface.matrixWorldNeedsUpdate=true
   level.copy(surface.matrix).invert()
   floor.normal.set(-east,1,-south).normalize()
   contours.geometry.dispose()
   contours.geometry=new T.BufferGeometry().setFromPoints(isolines(east,south))
   contours.computeLineDistances()
  }
  contours.visible=mode==='site'&&pinned&&contours.geometry.attributes.position.count>0
 }
 // Snapshot and animation share the same transforms. Interpolation always starts
 // from the last annual projection so changing direction cannot accumulate drift.
 const current=[null,null]
 let birds,journal,stormPassing=false,flightTime=0,flightFrame=0
 let lastShadow=0
 const paths=Array(cells.length),frames=Array(cells.length),tops=[8,8]
 function plant(m,i,kind,mask){
  if(m.kind!==kind||m.mask!==mask){
   if(m.body)m.g.remove(m.body)
   const variant=kind==='path'?mask:i%7,key=kind+variant
   if(!cache.has(key))cache.set(key,crop(kind,103+variant,mask))
   m.body=cache.get(key).clone()
   m.kind=kind;m.mask=mask;m.crown=isCrown(kind)
   m.fruit=m.body.getObjectByName('fruit')
   m.canopy=m.body.getObjectByName('breadfruit')
   if(m.crown)m.body.rotation.y=i*2.124
   m.g.add(m.body)
  }
  m.mulch.visible=m.crown&&mode!=='crowns'
  m.ring.visible=m.line.visible=m.crown&&mode==='crowns'
  m.bed.visible=isBed(kind)&&mode==='crowns'
  m.body.visible=!(mode==='crowns'&&m.crown)
 }
 function growth(m,i,d){
  m.g.visible=!!d
  if(!d)return
  const {kind,presence,radius,height,layer,fruit}=d
  plant(m,i,kind,kind==='path'?laneMask(i,paths):0)
  if(!m.crown){
   m.body.scale.setScalar(presence)
   if(m.bed.visible){
    m.bed.scale.setScalar(presence)
    m.bed.material.color.setHex(crownColors[layer])
   }
   return
  }
  const s=specs[kind],f=radius*2/s.width
  m.body.scale.set(f,height/s.height,f)
  m.body.matrixAutoUpdate=!pinned
  if(pinned){m.body.updateMatrix();m.body.matrix.premultiply(level)}
  m.ring.scale.setScalar(radius);m.line.scale.setScalar(radius)
  m.mulch.scale.setScalar(.62*presence+radius*.21)
  if(m.ring.visible){
   m.ring.material.color.setHex(crownColors[layer])
   m.line.material.color.copy(m.ring.material.color).lerp(white,.42)
  }
  if(kind!=='ulu')return
  m.canopy.morphTargetInfluences[0]=0
  m.fruit.visible=fruit>0
  m.fruit.morphTargetInfluences[0]=1-fruit
 }
 function paint(j,from,to,t,beforeStorm=false,felled=null){
  // Resolve the whole frame first. Neighbouring road tiles and irrigation
  // must see the same active crops even when succession changes a row.
  tops[j]=8
  for(let i=0;i<frames.length;i++){
   const down=felled?.[j]?.[i]>0&&from[i]?.kind==='ulu'
   frames[i]=cropFrame(from[i],down?from[i]:to[i],t,beforeStorm)
   paths[i]=frames[i]?.kind==='path'
   if(frames[i])tops[j]=Math.max(tops[j],frames[i].height)
  }
  for(let i=0;i<frames.length;i++)growth(models[j][i],i,frames[i])
  waterworks[j].update(models[j],east,south,level)
 }
 function tween(nextA,nextB,fraction,beforeStorm=false,felled=null){
  if(!current[0])return
  const t=Number.isFinite(fraction)?clamp(fraction,0,1):0
  for(let j=0;j<2;j++){
   const from=current[j].details,to=(j?nextB:nextA)?.details??from
   paint(j,from,to,t,beforeStorm,felled)
  }
  if(mode==='storms'&&!beforeStorm)layers.tween(models)
  // Reuse the shadow map between small growth changes on mobile GPUs.
  const now=performance.now()
  if(t===0||t===1||now-lastShadow>=70){dirty=true;lastShadow=now}
  request()
 }
 function update(a,b,s,field,impacts,obs,terrain=null,shade=null){
  // Every annual snapshot is also a complete reset when playback stops,
  // an event is removed, the plan changes or a new view opens.
  stormPassing=false
  weather?.clear()
  sunRect=null
  markers=null
  slope(terrain)
  sim=mode==='pasture'||mode==='storms'||((mode==='site'||mode==='sun')&&pinned&&!editing)
  layers.update(a,b,field,mode,impacts,obs,pinned?level:null)
  sun.intensity=mode==='storms'?1.68:2.5
  sun.color.setHex(mode==='storms'?0xc2d9f3:0xffebc3)
  scene.fog.color.setHex(mode==='storms'?0x9ebcc2:0xc4e1db)
  scene.background.setHex(mode==='storms'?0x91b6c8:0xbde2ed)
  current[0]=a;current[1]=b
  current.forEach((data,j)=>paint(j,data.details,data.details,0))
  s.forEach((v,i)=>{
   const zone=zones[i]
   zone.visible=!!shade||v>0
   if(shade?.key==='sun'){
    zone.material.color.copy(sunColor(shade.weights[i]))
    zone.material.opacity=.73
   }else{
    zone.material.color.setHex(shade?shade.key==='gust'?0xff9216:0x139aff:colours[v])
    zone.material.opacity=shade ? .76*shade.weights[i]**2 : .48
   }
  })
  dirty=true;request()
 }
 function passage(state){
  if(!current[0])return
  stormPassing=!!state.storm
  markers=state.markers
  weather??=squall(surface,roots,scene,sun,sky,layers)
  if(paired&&state.rects)panels=state.rects
  tween(state.next?.[0],state.next?.[1],state.phase||0,true,state.felled)
  weather.update(state,models,pinned?level:null,still.matches,current[0].year,mode)
  if(mode==='storms')layers.tween(models)
  dirty=true
 }
 // Fit both cameras to the same envelope. Solve in perspective so
 // the near edge stays in view when the grade or orbit changes.
 function pairedCam(w,h){
  const aspect=w/h,sa=Math.sin(az),ca=Math.cos(az)
  const altitude=Math.max(el,.28+Math.atan(rise(sa,ca)))
  const se=Math.sin(altitude),ce=Math.cos(altitude)
  const lens=1/Math.tan(camera.fov*rad*.5)
  const bounds=[]
  for(const x of [-20.9,20.9])for(const z of [-15.9,15.9])for(const top of [0,Math.max(...tops)]){
   const y=top+rise(x,z)-3.5,zCam=x*sa+z*ca
   bounds.push([(x*ca-z*sa)*lens/aspect,(y*ce-zCam*se)*lens,y*se+zCam*ce])
  }
  let lo=26,hi=Math.max(220,220/aspect),ox=0,oy=0
  for(let k=0;k<13;k++){
   const d=(lo+hi)*.5
   let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity
   for(const [x,y,depth] of bounds){
    const u=x/(d-depth),v=y/(d-depth)
    left=Math.min(left,u);right=Math.max(right,u)
    top=Math.max(top,v);bottom=Math.min(bottom,v)
   }
   if(Math.max(right-left,top-bottom)>1.88)lo=d
   else {hi=d;ox=(right+left)*.25;oy=-(top+bottom)*.25}
  }
  const dist=hi/zoom,targetY=3.5+rise(tx,tz)
  camera.aspect=aspect
  camera.setViewOffset(w,h,w*ox,h*oy,w,h)
  camera.position.set(tx+sa*dist*ce,targetY+dist*se,tz+ca*dist*ce)
  camera.lookAt(tx,targetY,tz)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  const power=weather?.power||0
  scene.fog.near=Math.max(4,dist-15-power*15)
  scene.fog.far=dist+146-power*84
  sightline(az,altitude,pinned)
 }
 function pairedDraw(){
  renderer.setScissorTest(false)
  renderer.setViewport(0,0,width,height)
  renderer.setClearColor(0x102521);renderer.clear()
  renderer.setScissorTest(true)
  for(let j=0;j<2;j++){
   const box=panels?.[j]
   if(!box||box.width<1||box.height<1)continue
   const x=Math.round(box.x),y=height-Math.round(box.y+box.height)
   const w=Math.round(box.x+box.width)-x,h=height-y-Math.round(box.y)
   roots[0].visible=j===0;roots[1].visible=j===1
   pairedCam(w,h)
   renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h)
   renderer.shadowMap.needsUpdate=true
   renderer.render(scene,camera)
   flags.draw(j,box,markers?.[j],camera,models[j])
  }
  renderer.setScissorTest(false)
  renderer.setViewport(0,0,width,height)
  dirty=true
 }
 // Sun has a compact legend and no right-hand site panel. Fit the map
 // between the visible controls, including on narrow or short screens.
 // Measure on layout changes only, never for each frame of a time-lapse.
 let sunRect=null
 function sunSpace(){
  const box=q=>canvas.parentElement.querySelector(q)?.getBoundingClientRect()
  const summary=box('#summary'),legend=box('#legend'),tools=box('#tools')
  const top=Math.max(box('header')?.bottom||0,box('nav')?.bottom||0)
  const bottom=box('#actions')?.top||box('footer')?.top||height
  const reading=canvas.parentElement.querySelector('#sunReading')
  // Reserve the lines revealed by a selection so the field does not
  // move away from the pointer on the first tap.
  const space=reading?Math.max(0,(width<360?3:2)*parseFloat(getComputedStyle(reading).lineHeight)-reading.offsetHeight):0
  let best=0,result={width,height,x:0,y:0}
  // Fit to the right of or below the summary, then beside or above
  // the legend. Choose the rectangle giving the largest cells.
  for(const [l,t] of [[summary?.right||0,top],[0,summary?.bottom||top]]){
   for(const [edge,end,b] of [[legend?.right||0,width,bottom],[0,legend?.left||0,bottom],[0,width,(legend?.top||bottom)-space]]){
    for(const [r,limit] of [[tools?.left||width,bottom],[width,tools?.top||bottom]]){
     const x=Math.max(l,edge),w=Math.min(r,end)-x,h=Math.min(limit,b)-t
     const size=Math.min(w/8,h/6)
     if(size<=best)continue
     best=size
     const gap=Math.min(20,size*.46)
     result={width:w-gap,height:h-gap,x:(x+w/2)/width-.5,y:(t+h/2)/height-.5}
    }
   }
  }
  return result
 }
 function sunDistance(box){
  const sa=Math.sin(az),ca=Math.cos(az),se=Math.sin(el),ce=Math.cos(el)
  const lens=height/Math.tan(camera.fov*rad*.5)
  let distance=0
  // Include the near-side perspective magnification of a sloping plot.
  for(const x of [-20,20])for(const z of [-15,15]){
   const u=x*ca-z*sa,v=x*sa+z*ca,y=rise(x,z)
   const scale=Math.max(Math.abs(u)/box.width,Math.abs(y*ce-v*se)/box.height)
   distance=Math.max(distance,scale*lens+y*se+v*ce)
  }
  return distance
 }
 function cam(){
  const ar=width/height,phone=width<=760
  const framed=editing||sim
  const left=width>1200||sim&&width>=1100?270:0,right=phone?0:350
  const fitWidth=framed?Math.max(265,width-left-right):width
  const fitHeight=phone&&framed?Math.max(150,height*.69-210):height
  // Raise the aim with taller canopies so a mature koa along the far
  // boundary stays visible. A footprint-only plan keeps its ground view.
  const highest=mode==='split'?Math.max(...tops):tops[plan]
  const overstory=mode==='crowns'?0:(highest-8)*Math.cos(el)
  const map=mode==='sun'&&el>1.45?(sunRect??=sunSpace()):null
  const dist=(map?sunDistance(map):framed?Math.max(86*height/fitWidth,phone?54*height/fitHeight:69+overstory*1.5):Math.max(el>1.45?66:59+overstory*1.9,82/ar))/zoom
  const shiftX=canvas.dataset.tutor&&width>760?Math.min(.22,204/width):map?map.x:framed?(left-right)/(2*width):width>850?.047:0
  const shiftY=map?map.y:phone&&framed?(sim?-.164:-.143):height<590?0:phone?-.018:-.028
  const power=weather?.power||0
  scene.fog.near=Math.max(4,Math.max(20,dist-12)-power*15)
  scene.fog.far=dist+139-power*77
  const towardCamera=rise(Math.sin(az),Math.cos(az))
  const elevation=pinned?Math.max(el,.27+Math.atan(towardCamera)):el
  if(sightline(az,elevation,pinned))dirty=true
  camera.aspect=ar
  camera.setViewOffset(width,height,-shiftX*width,-shiftY*height,width,height)
  const targetY=(map?0:1.6+overstory*.68)+rise(tx,tz)
  camera.position.set(tx+Math.sin(az)*dist*Math.cos(elevation),targetY+dist*Math.sin(elevation),tz+Math.cos(az)*dist*Math.cos(elevation))
  camera.lookAt(tx,targetY,tz)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
 }
 function draw(){
  animation=0
  const now=performance.now()
  waterClock.value=still.matches?0:now*.001
  const visiting=journal&&mode==='grove'&&!paired&&!editing&&!stormPassing&&current[plan]&&!document.hidden
  const flying=visiting&&journal.flying&&!still.matches
  if(!visiting){birds?.hide();journal?.display(false)}
  if(flying&&flightFrame)flightTime+=Math.min(.15,(now-flightFrame)*.001)
  flightFrame=flying?now:0
  flags.begin()
  if(paired&&panels){
   pairedDraw()
   flags.end()
   if(mode==='split')sendLabels()
   return
  }
  cam()
  layers.tick(still.matches?0:now)
  if(visiting){
   birds.tick(still.matches||journal.ids.length===1?0:flightTime,{details:current[plan].details,rise,ids:journal.ids,camera})
   journal.display(true,birds.targets(),camera,width,height)
  }
  const both=mode==='split'
  for(let i=0;i<(both?2:1);i++){
   roots.forEach((root,j)=>root.visible=j===(both?i:plan))
   const px=Math.round(width*split)
   renderer.setScissorTest(both)
   if(both)renderer.setScissor(i?px:0,0,i?width-px:px,height)
   if(dirty||both)renderer.shadowMap.needsUpdate=true
   renderer.render(scene,camera)
  }
  renderer.setScissorTest(false)
  if(!paired&&!both&&!sim&&!editing&&mode!=='sun')flags.draw(plan,{x:0,y:0,width,height},markers?.[plan],camera,models[plan])
  flags.end()
  dirty=both;sendLabels()
  // A slow idle clock keeps the ʻauwai running in the single grove without
  // rebuilding shadow maps. Both comparison cameras share time during playback.
  const flowing=(mode==='grove'||mode==='site')&&waterworks[plan].water.visible
  if((mode==='storms'||flowing||flying)&&!still.matches&&document.visibilityState==='visible'){
   clearTimeout(lastTick);lastTick=setTimeout(request,flowing&&!flying?70:40)
  }
 }
 function request(){if(!animation)animation=requestAnimationFrame(draw)}
 document.addEventListener('visibilitychange',request)
 still.addEventListener('change',request)
 function resize(){
  width=canvas.clientWidth;height=canvas.clientHeight
  sunRect=null
  renderer.setSize(width,height,false);request()
 }
 function project(i,y=0){
  const p=typeof i==='number'?cells[i]:i,q=V(p.x,y+rise(p.x,p.z),p.z).project(camera)
  return [(q.x+1)*width*.5,(1-q.y)*height*.5]
 }
 function pick(e){
  const rect=canvas.getBoundingClientRect()
  ray.setFromCamera({x:(e.clientX-rect.x)/width*2-1,y:1-(e.clientY-rect.y)/height*2},camera)
  let hit=ray.ray.intersectPlane(floor,V())
  if(!hit)return -1
  let c=Math.floor((hit.x+20)/5),r=Math.floor((hit.z+15)/5)
  if((!editing||activeTool==='inspect')&&mode==='grove'){
   const obj=ray.intersectObjects(roots[plan].children.slice(0,48).filter(g=>g.visible).map(g=>g.children.at(-1)),true).find(t=>t.object.visible)
   if(obj){let a=obj.object;while(a.parent!==roots[plan])a=a.parent;return roots[plan].children.indexOf(a)}
  }
  return c>=0&&c<8&&r>=0&&r<6?c+8*r:-1
 }
 function mark(n,i){
  n.visible=i>=0
  if(n.visible){n.position.x=cells[i].x;n.position.z=cells[i].z}
  request()
 }
 let down,dragged=false,pts=new Map(),lastPinch
 const distance=()=>{const [a,b]=pts.values();return Math.hypot(a[0]-b[0],a[1]-b[1])}
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  pts.set(e.pointerId,[e.clientX,e.clientY])
  if(pts.size>1){lastPinch=distance();dragged=true;return}
  down=[e.clientX,e.clientY,az,el,tx,tz,e.button!==0||e.shiftKey];dragged=false
 }
 function clear(){mark(pointer,-1);hover(-1)}
 canvas.onpointermove=e=>{
  if(!down){
   if(e.pointerType==='touch'||mode==='split'||mode==='recovery')return
   const i=pick(e);mark(pointer,i);hover(i,e);return
  }
  pts.set(e.pointerId,[e.clientX,e.clientY])
  if(pts.size>1){
   const d=distance();zoom=clamp(zoom*d/Math.max(1,lastPinch),.72,3.5);lastPinch=d;request();return
  }
  const [x,y,a,b,u,v,pan]=down,dx=e.clientX-x,dy=e.clientY-y
  if(Math.abs(dx)+Math.abs(dy)>5)dragged=true
  if(dragged){
   clear()
   if(pan){
    tx=clamp(u-(Math.cos(a)*dx+Math.sin(a)*dy)*.06/zoom,-24,24)
    tz=clamp(v+(Math.sin(a)*dx-Math.cos(a)*dy)*.06/zoom,-20,20)
   }else{az=a-dx*.006;el=clamp(b+dy*.005,14*rad,89.8*rad)}
   request()
  }
 }
 canvas.onpointerup=e=>{
  pts.delete(e.pointerId)
  if(!dragged&&down&&mode!=='split'&&mode!=='recovery'){const idx=pick(e);if(idx>=0)select(idx)}
  if(pts.size===0)down=null
  else {const [x,y]=pts.values().next().value;down=[x,y,az,el,tx,tz,false]}
  clear()
 }
 canvas.onpointercancel=()=>{pts.clear();down=null;clear()}
 canvas.onpointerleave=clear
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0014),.72,3.5);request()},{passive:false})
 function control(cmd){
  if(cmd==='plus'||cmd==='minus')zoom=clamp(zoom*(cmd==='plus'?1.21:1/1.21),.72,3.5)
  if(cmd==='home'){az=paired?.14:pinned?0:.34;el=.69;zoom=1;tx=tz=0}
  if(cmd==='above'||cmd==='home'&&mode==='sun'){el=89.8*rad;az=0;zoom=1;tx=tz=0}
  if(cmd==='turn')az+=Math.PI/4
  if(cmd==='low'){el=.32;az=.19;zoom=1.27;tx=tz=0}
  request()
 }
 window.addEventListener('resize',resize);resize()
 return {update,tween,passage,project,control,resize,setLabels:cb=>sendLabels=cb,
  watch(ui){journal=ui;birds=flock(scene);journal.attach(request,still.matches)},
  view(opts){
   if(plan!==opts.plan||mode!==opts.mode)dirty=true
   const pair=opts.mode==='recovery'||(opts.mode==='split'&&opts.paired===true)
   if(pair!==paired||mode!==opts.mode)panels=null
   if(!paired&&pair){
    previousCamera=[az,el,zoom,tx,tz]
    az=.14;el=.69;zoom=1;tx=tz=0
    clearTimeout(lastTick)
   }else if(paired&&!pair){
    ;[az,el,zoom,tx,tz]=previousCamera
    if(opts.mode==='sun')control('above')
   }
   paired=pair;activeTool=opts.tool
   ;({mode,plan,split,active,editing}=opts)
   marks.visible=mode==='site'||mode==='sun'
   grid.visible=editing||mode==='pasture'||marks.visible||mode==='crowns'
   mark(spot,mode==='split'||mode==='recovery'?-1:active);pointer.visible=false
   request()
  },
  divide(v){split=v;request()}
 }
}
