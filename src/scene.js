import * as T from 'three'
import {landuse} from './landuse.js'
import {squall} from './squall.js'
import {treeMarkers} from './treeMarkers.js'
import {land} from './land.js'
import {crop} from './crops.js'
import {irrigation} from './loi.js'
import {cells} from './model.js'
const V=(...a)=>new T.Vector3(...a),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),rad=Math.PI/180
const colours=[0xeff9ca,0xffac50,0x64d6ff,0xffdd6e]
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
 const ease=t=>t*t*(3-2*t)
 let lastShadow=0
 function plant(m,i,kind){
  if(m.kind!==kind){
   if(m.body)m.g.remove(m.body)
   const key=kind+(i%7)
   if(!cache.has(key))cache.set(key,crop(kind,103+i%7))
   m.body=cache.get(key).clone()
   m.kind=kind
   m.fruit=m.body.getObjectByName('fruit')
   m.canopy=m.body.getObjectByName('breadfruit')
   if(kind==='ulu')m.body.rotation.y=i*2.124
   m.g.add(m.body)
  }
  const tree=kind==='ulu'
  m.mulch.visible=tree
  m.ring.visible=m.line.visible=tree&&mode==='crowns'
  m.bed.visible=!tree&&mode==='crowns'
  m.body.visible=!(mode==='crowns'&&tree)
 }
 function growth(m,i,from,to,t,beforeStorm=false){
  const d=from||to
  const presence=from&&to?1:from?ease(1-t):ease(t)
  m.g.visible=!!d&&presence>0
  if(!m.g.visible)return
  plant(m,i,d.kind)
  if(d.kind!=='ulu'){
   m.body.scale.setScalar(presence)
   m.bed.scale.setScalar(presence)
   return
  }
  // Crown radius is linear between annual samples. Only new plantings
  // ease in, from a zero-height stem anchored at ground level.
  const radius=from&&to?from.radius+(to.radius-from.radius)*t:d.radius*presence
  const f=radius/4
  m.body.scale.set(f,.10*presence+.90*f,f)
  m.canopy.morphTargetInfluences[0]=0
  m.body.matrixAutoUpdate=!pinned
  if(pinned){m.body.updateMatrix();m.body.matrix.premultiply(level)}
  // The animated passage applies damage separately. Start from the crop
  // before that event, even if its final harvest was a total loss.
  const start=(beforeStorm?(from?.baseLb??from?.lb):from?.lb)>0?1:0
  const end=(beforeStorm?(to?.baseLb??to?.lb):to?.lb)>0?1:0
  const fruitScale=start+(end-start)*ease(t)
  m.fruit.visible=fruitScale>0
  m.fruit.morphTargetInfluences[0]=1-fruitScale
  m.ring.scale.setScalar(radius);m.line.scale.setScalar(radius)
  m.mulch.scale.setScalar(.62*presence+f*.84)
 }
 function tween(nextA,nextB,fraction,beforeStorm=false,felled=null){
  if(!current[0])return
  const t=Number.isFinite(fraction)?clamp(fraction,0,1):0
  for(let j=0;j<2;j++){
   const from=current[j].details,to=(j?nextB:nextA)?.details??from
   // Annual details are sparse, including an entirely empty first year.
   for(let i=0;i<models[j].length;i++){
    if(from[i]&&to[i]&&from[i].kind!=='ulu')continue
    // Leave windthrow at its original size until the year changes. The
    // next snapshot may show bare ground or a newly planted replacement.
    const down=felled?.[j]?.[i]>0
    growth(models[j][i],i,from[i],down?from[i]:to[i],t,beforeStorm)
   }
   waterworks[j].update(models[j],east,south,level)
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
  weather?.clear()
  markers=null
  slope(terrain)
  sim=mode==='pasture'||mode==='storms'||(mode==='site'&&pinned&&!editing)
  layers.update(a,b,field,mode,impacts,obs,pinned?level:null)
  sun.intensity=mode==='storms'?1.68:2.5
  sun.color.setHex(mode==='storms'?0xc2d9f3:0xffebc3)
  scene.fog.color.setHex(mode==='storms'?0x9ebcc2:0xc4e1db)
  scene.background.setHex(mode==='storms'?0x91b6c8:0xbde2ed)
  current[0]=a;current[1]=b
  current.forEach((data,j)=>{
   models[j].forEach((m,i)=>{
    const d=data.details[i]
    growth(m,i,d,d,0)
   })
   waterworks[j].update(models[j],east,south,level)
  })
  s.forEach((v,i)=>{
   const zone=zones[i]
   zone.visible=!!shade||v>0
   zone.material.color.setHex(shade?shade.key==='gust'?0xff9216:0x139aff:colours[v])
   zone.material.opacity=shade ? .76*shade.weights[i]**2 : .48
  })
  dirty=true;request()
 }
 function passage(state){
  if(!current[0])return
  markers=state.markers
  weather??=squall(surface,roots,scene,sun,sky,layers)
  if(paired&&state.rects)panels=state.rects
  tween(state.next?.[0],state.next?.[1],state.phase||0,true,state.felled)
  weather.update(state,models,pinned?level:null,still.matches,current[0].year,mode)
  if(mode==='storms')layers.tween(models)
  dirty=true
 }
 // Fit both cameras to the same fixed envelope. Solve in perspective so
 // the near edge stays in view when the grade or orbit changes.
 function pairedCam(w,h){
  const aspect=w/h,sa=Math.sin(az),ca=Math.cos(az)
  const altitude=Math.max(el,.28+Math.atan(rise(sa,ca)))
  const se=Math.sin(altitude),ce=Math.cos(altitude)
  const lens=1/Math.tan(camera.fov*rad*.5)
  const bounds=[]
  for(const x of [-20.9,20.9])for(const z of [-15.9,15.9])for(const top of [0,8]){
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
 function cam(){
  const ar=width/height,phone=width<=760
  const framed=editing||sim
  const left=width>1200||sim&&width>=1100?270:0,right=phone?0:350
  const fitWidth=framed?Math.max(265,width-left-right):width
  const fitHeight=phone&&framed?Math.max(150,height*.69-210):height
  const dist=(framed?Math.max(86*height/fitWidth,phone?54*height/fitHeight:69):Math.max(el>1.45?66:59,82/ar))/zoom
  const shiftX=framed?(left-right)/(2*width):width>850?.047:0
  const shiftY=phone&&framed?(sim?-.164:-.143):height<590?0:phone?-.018:-.028
  const power=weather?.power||0
  scene.fog.near=Math.max(4,Math.max(20,dist-12)-power*15)
  scene.fog.far=dist+139-power*77
  const towardCamera=rise(Math.sin(az),Math.cos(az))
  const elevation=pinned?Math.max(el,.27+Math.atan(towardCamera)):el
  if(sightline(az,elevation,pinned))dirty=true
  camera.aspect=ar
  camera.setViewOffset(width,height,-shiftX*width,-shiftY*height,width,height)
  const targetY=1.6+rise(tx,tz)
  camera.position.set(tx+Math.sin(az)*dist*Math.cos(elevation),targetY+dist*Math.sin(elevation),tz+Math.cos(az)*dist*Math.cos(elevation))
  camera.lookAt(tx,targetY,tz)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
 }
 function draw(){
  animation=0
  const now=performance.now()
  waterClock.value=still.matches?0:now*.001
  flags.begin()
  if(paired&&panels){
   pairedDraw()
   flags.end()
   if(mode==='split')sendLabels()
   return
  }
  cam()
  layers.tick(still.matches?0:now)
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
  if(!paired&&!both&&!sim&&!editing)flags.draw(plan,{x:0,y:0,width,height},markers?.[plan],camera,models[plan])
  flags.end()
  dirty=both;sendLabels()
  // A slow idle clock keeps the ʻauwai running in the single grove without
  // rebuilding shadow maps. Both comparison cameras share time during playback.
  const flowing=(mode==='grove'||mode==='site')&&waterworks[plan].water.visible
  if((mode==='storms'||flowing)&&!still.matches&&document.visibilityState==='visible'){
   clearTimeout(lastTick);lastTick=setTimeout(request,flowing?70:40)
  }
 }
 function request(){if(!animation)animation=requestAnimationFrame(draw)}
 document.addEventListener('visibilitychange',request)
 still.addEventListener('change',request)
 function resize(){
  width=canvas.clientWidth;height=canvas.clientHeight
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
  if(cmd==='above'){el=89.8*rad;az=0;zoom=1;tx=tz=0}
  if(cmd==='turn')az+=Math.PI/4
  if(cmd==='low'){el=.32;az=.19;zoom=1.27;tx=tz=0}
  request()
 }
 window.addEventListener('resize',resize);resize()
 return {update,tween,passage,project,control,setLabels:cb=>sendLabels=cb,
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
   }
   paired=pair;activeTool=opts.tool
   ;({mode,plan,split,active,editing}=opts)
   marks.visible=mode==='site'
   grid.visible=editing||mode==='pasture'||mode==='site'||mode==='crowns'
   mark(spot,mode==='split'||mode==='recovery'?-1:active);pointer.visible=false
   request()
  },
  divide(v){split=v;request()}
 }
}
