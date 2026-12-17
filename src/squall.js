import * as T from 'three'
import {cells} from './model.js'
import {random} from './land.js'
import {patchView} from './patchView.js'

const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const frac=t=>t-Math.floor(t)
const circle=Math.PI*2
const color=hex=>new T.Color(hex)

// The same seeded rain curtain is seen in each viewport. Height is relative
// to the local plane so the streaks end on the hillside, even after scrubbing.
function rain(surface){
 const rnd=random(823),count=9800
 const geometry=new T.BufferGeometry()
 const coords=new T.BufferAttribute(new Float32Array(count*6),3).setUsage(T.DynamicDrawUsage)
 const rgba=new T.BufferAttribute(new Float32Array(count*8),4)
 const drops=Array.from({length:count},(_,i)=>{
  rgba.setXYZW(i*2,.66,.84,1,.05)
  rgba.setXYZW(i*2+1,.83,.95,1,.48+.52*rnd())
  return {x:rnd()*102-51,z:rnd()*96-48,phase:rnd(),v:.51+.31*rnd(),length:.3+1.12*rnd(),drift:.82+.36*rnd()}
 })
 geometry.setAttribute('position',coords)
 geometry.setAttribute('color',rgba)
 const streaks=new T.LineSegments(geometry,new T.LineBasicMaterial({
  vertexColors:true,transparent:true,depthWrite:false
 }))
 streaks.frustumCulled=false;streaks.visible=false;streaks.renderOrder=8
 surface.add(streaks)
 return function shower(t,power,dx,dz){
  streaks.visible=power>.006
  if(!streaks.visible)return
  const n=Math.round(count*Math.sqrt(power))
  streaks.material.opacity=.27*power
  const gust=.54+1.42*power
  for(let i=0;i<n;i++){
   const p=drops[i],q=frac(t*p.v+p.phase)
   const y=20*(1-q),s=gust*p.drift
   const x=p.x+dx*s*(13-y),z=p.z+dz*s*(13-y)
   const l=Math.min(y,p.length)
   coords.setXYZ(i*2,x,y,z)
   coords.setXYZ(i*2+1,x+l*dx*s,y-l,z+l*dz*s)
  }
  coords.needsUpdate=true
  geometry.setDrawRange(0,n*2)
 }
}

// Broad, lobed blades with a raised central rib catch light as they tumble.
function blade(){
 const profile=[[-.5,0],[-.38,.14],[-.31,.055],[-.24,.19],[-.15,.08],[-.04,.2],[.08,.078],[.21,.165],[.29,.06],[.5,0]]
 const positions=[]
 for(const side of [-1,1])for(let i=1;i<profile.length;i++){
  const [x,w]=profile[i-1],[y,d]=profile[i]
  const a=[x,.048*(1-4*x*x),0],b=[y,.048*(1-4*y*y),0]
  if(w)positions.push(...a,x,0,w*side,...b)
  if(d)positions.push(...b,x,0,w*side,y,0,d*side)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.computeVertexNormals()
 return geo
}

const leafColors=[0xd5d44b,0x8eb83f,0x53933f,0xa17e31,0x6b9d36,0x47894b]
const fruitColors=[0xf0d050,0xcbcf3e,0xcbb837]
function litter(root,fruit){
 const amount=fruit?9:46
 const node=new T.InstancedMesh(fruit?new T.IcosahedronGeometry(1,1):blade(),
   new T.MeshLambertMaterial({side:T.DoubleSide}),48*amount)
 node.frustumCulled=false;node.visible=false;node.receiveShadow=true
 node.instanceMatrix.setUsage(T.DynamicDrawUsage)
 root.add(node)
 const dummy=new T.Object3D(),v=new T.Vector3(),shade=new T.Color()
 const colors=(fruit?fruitColors:leafColors).map(color)
 // Both orchards use the same release order at each corresponding tree.
 const rnd=random(fruit?243:609)
 const seeds=Array.from({length:48*amount},()=>({
  anchor:rnd(),start:.065+.59*rnd(),threshold:rnd()*.53,
  flight:fruit?.72+.32*rnd():1.05+1.04*rnd(),
  distance:fruit?.7+2.3*rnd():2.3+8.5*rnd(),
  spin:circle*rnd(),side:(rnd()-.5)*(fruit?.8:3.6),
  size:fruit?.13+.082*rnd():.46+.56*rnd(),
  tint:colors[Math.floor(rnd()*colors.length)]
 }))
 return {
  begin(){node.count=0},
  add(i,m,injury,x,z,t,dx,dz,reduced,clear){
   if(injury<=0)return
   const source=fruit?m.fruit:m.canopy
   const anchors=source.geometry.userData.anchors
   if(!anchors?.length||fruit&&!m.fruit.visible)return
   const scale=m.body.scale.x
   for(let k=0;k<amount;k++){
    const p=seeds[i*amount+k]
    const q=reduced?1:clamp((t-p.start*6)/p.flight)
    const fade=smooth((injury-p.threshold)/.068)*smooth(q*12)*clear
    if(!fade)continue
    v.fromArray(anchors[Math.floor(anchors.length*p.anchor)]).applyMatrix4(m.body.matrix)
    const along=p.distance*(1-(1-q)**1.6)
    const cross=p.side*q+(fruit?0:.53*Math.sin(3*circle*q+p.spin)*Math.sin(Math.PI*q))
    const radius=p.size*fade*Math.min(1,scale*1.65)
    const bounce=fruit?.65*Math.sin(Math.PI*clamp((q-.77)/.23))*(1-q)*2:0
    const air=fruit?1-clamp(q/.77)**2:1-q**1.35
    const lift=fruit?0:(.76+.34*Math.sin(p.spin+q*10))*Math.sin(Math.PI*q)
    dummy.position.set(x+v.x+dx*along-dz*cross,
     Math.max(0,v.y)*air+(fruit?radius*.95+.02:.064)+lift+bounce,
     z+v.z+dz*along+dx*cross)
    const rolling=fruit?1:1-smooth((q-.7)/.3)
    dummy.rotation.set(rolling*(p.spin+q*10),p.spin+q*6,rolling*(p.spin+q*14))
    dummy.scale.set(radius,radius*(fruit?1.13:1),radius)
    dummy.updateMatrix()
    node.setMatrixAt(node.count,dummy.matrix)
    node.setColorAt(node.count++,shade.copy(p.tint).multiplyScalar(1.21-.41*q))
   }
  },
  finish(){
   node.visible=node.count>0
   if(!node.visible)return
   node.instanceMatrix.needsUpdate=true;node.instanceColor.needsUpdate=true
  }
 }
}

export function squall(surface,roots,scene,sun,sky,layers){
 const rainAt=rain(surface)
 const patches=patchView(surface)
 const debris=roots.map(root=>[litter(root,false),litter(root,true)])
 const lawn=surface.children.find(n=>n.material?.map?.isCanvasTexture)
 const initial=color(0xffebc3),cloud=color(0xadccdf),mist=color(0x93a8b5)
 const fog=color(0xc4e1db),skyBlue=color(0xbde2ed),overcast=color(0x627989)
 const mapSun=color(0xc2d9f3),mapFog=color(0x9ebcc2),mapSky=color(0x91b6c8)
 const dry=color(0xffffff),wet=color(0x819b93)
 const axis=new T.Vector3(),bend=new T.Matrix4()
 const hinge=new T.Vector3(),settle=new T.Matrix4()
 // Pivot about the roots. The terminal angle follows the tangent plane
 // with a little clearance for the trunk. Lower boughs fold under the
 // tree at contact while the span across the wind stays unchanged.
 function topple(matrix,id,fall,heading,level){
  const a=heading+.115*Math.sin(2.37*id+.64)
  const x=-Math.sin(a),z=Math.cos(a)
  const grade=level?-(level.elements[1]*x+level.elements[9]*z):0
  const turn=fall*(Math.PI/2-Math.atan(grade+.155))
  const flatten=.84*smooth((fall-.39)/.61)
  settle.set(1-flatten*x*x,0,-flatten*x*z,0,
             0,1,0,0,
             -flatten*x*z,0,1-flatten*z*z,0,
             0,0,0,1)
  hinge.set(z,0,-x)
  matrix.premultiply(settle).premultiply(bend.makeRotationAxis(hinge,turn))
 }
 let power=0
 function light(v,map=false){
  power=v
  sun.intensity=map?1.68-1.05*v:2.5-1.87*v
  sun.color.copy(map?mapSun:initial).lerp(cloud,v)
  sky.intensity=1.72-.43*v
  scene.fog.color.copy(map?mapFog:fog).lerp(mist,v)
  scene.background.copy(map?mapSky:skyBlue).lerp(overcast,v)
  if(lawn)lawn.material.color.copy(dry).lerp(wet,v)
 }
 function clear(){
  light(0);rainAt(0,0,0,0)
  patches(null)
  for(const side of debris)for(const pieces of side){pieces.begin();pieces.finish()}
 }
 function update(state,models,level,reduced,year,mode){
  const {progress,damage,wind,phase}=state
  const active=progress!=null
  const p=active?clamp(progress):0
  const t=active?state.seconds??p*6:6
  const r=(state.from||0)*Math.PI/180,dx=-Math.sin(r),dz=Math.cos(r)
  // Keep a light historical wind visibly gentler than a 45-knot example.
  const kt=state.kt||0,peak=Math.max(40,state.peak?.kt||state.peak||kt||1)
  const onset=smooth(p/.15)*smooth((1-p)/.17)
  const force=onset*(state.displayForce??clamp(kt/peak))
  const mood=state.displayForce!=null?force:state.peak?onset*(.32+.68*clamp(kt/peak)):0
  light(mood,mode==='storms')
  rainAt(reduced?0:t,mood,dx,dz)
  patches(mode==='sun'||mode==='site'||mode==='crowns'?null:state.patches,t,reduced)
  const gust=reduced?0:Math.sin(t*5)+.46*Math.sin(t*11.7)
  const lean=force*(.155+.029*gust)
  layers.bend(dx*lean,dz*lean,state.rowFall)
  axis.set(dz,0,-dx)
  for(let j=0;j<2;j++){
   const [leaves,fruit]=debris[j]
   leaves.begin();fruit.begin()
   for(const {id,x,z} of cells){
    const m=models[j][id]
    if(!m.g.visible||!m.crown)continue
    const ulu=m.kind==='ulu'
    const fall=ulu?clamp(state.felled?.[j]?.[id]??0):0
    // Allow a localized gust to bend a crown beyond the regional peak.
    const local=onset*(state.displayForce??Math.min(state.patches?1.35:1,(wind?.[j]?.[id]??kt)/peak))
    const shake=reduced?0:Math.sin(t*7.1+id*2.2)+.44*Math.cos(13.7*t+id)
    const flex=(.26+.045*gust+.035*shake)*local**1.45
    m.body.matrixAutoUpdate=false
    m.body.updateMatrix()
    m.body.matrix.premultiply(bend.makeRotationAxis(axis,flex*(1-fall)))
    if(fall){
     const bearing=Array.isArray(state.fallFrom)?state.fallFrom[j]?.[id]:state.fallFrom
     topple(m.body.matrix,id,fall,(bearing??state.peak?.from??state.from??0)*Math.PI/180,level)
    }
    if(level)m.body.matrix.premultiply(level)
    // Other crowns move in the same gust, but the storm model only
    // estimates ʻulu loss, fruit drop and recovery.
    if(!ulu)continue
    const loss=Math.max(fall,clamp(damage?.[j]?.[id]??0))
    // Mapped damage controls visible loss. Regrowth reverses the same branch
    // changes, so moving the timeline in either direction gives the same frame.
    // Ease the exposure of bare branch tips through the middle of the
    // transition. This is a visual index only, never fed back into yield.
    m.canopy.morphTargetInfluences[0]=Math.min(.97,1.04*loss+.32*smooth((loss-.43)/.14))
    const bearing=1-m.fruit.morphTargetInfluences[0]
    m.fruit.morphTargetInfluences[0]=1-bearing*(1-Math.min(.99,1.64*loss))
    const remaining=active?1:1-smooth((year-(state.stormYear??5)+(phase||0))*2.6)
    if(loss>0&&remaining>0&&m.body.visible){
     leaves.add(id,m,loss,x,z,t,dx,dz,reduced,remaining)
     fruit.add(id,m,loss,x,z,t,dx,dz,reduced,remaining)
    }
   }
   leaves.finish();fruit.finish()
  }
 }
 return {clear,update,get power(){return power}}
}
