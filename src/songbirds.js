// Illustrated adult honeycreepers, deliberately enlarged for spotting.
// Field marks follow dlnr.hawaii.gov/wildlife/birds/{apapane,hawaii-amakihi,iiwi,akiapolaau}.
// This layer never modifies crops or estimates bird presence or abundance.
import * as T from 'three'
import {specs} from './species.js'

const V=(...xyz)=>new T.Vector3(...xyz)
const black=0x151924,jet=0x060811,white=0xfffcec
const plumage={
 apapane:{head:0xe61b2b,back:0xc3092c,chest:0xf51930,wing:black,edge:0x38313c,bill:black,length:.36,curve:.095},
 amakihi:{head:0xc0d42d,back:0x80951d,chest:0xe0ea3b,wing:0x506426,edge:0x9eb93c,bill:black,length:.31,curve:.11},
 iiwi:{head:0xff3815,back:0xdf200e,chest:0xff4514,wing:black,edge:0x333240,bill:0xff8374,length:.59,curve:.34},
 aki:{head:0xffd21b,back:0x9ca42b,chest:0xffda14,wing:0x757729,edge:0xbbc341,bill:jet,length:.6,curve:.239}
}
const sides=[-1,1],tau=Math.PI*2
const {smoothstep:smooth,clamp,lerp}=T.MathUtils

// Batch coloured facets by moving joint. All vertex work happens on creation.
function shapes(){
 const points=[],colors=[]
 function add(geometry,color,origin,scale,rotation){
  geometry.scale(...scale)
  if(rotation)geometry.applyQuaternion(rotation)
  geometry.translate(...origin)
  const c=new T.Color(color),pos=geometry.attributes.position,idx=geometry.index.array
  for(const i of idx){
   points.push(pos.getX(i),pos.getY(i),pos.getZ(i))
   colors.push(c.r,c.g,c.b)
  }
  geometry.dispose()
 }
 function oval(color,x,y,z,a,b,c,tilt=0,sweep=0,n=8){
  const q=new T.Quaternion().setFromEuler(new T.Euler(0,sweep,tilt))
  add(new T.SphereGeometry(1,n,Math.max(4,n-3)),color,V(x,y,z),V(a,b,c),q)
 }
 function stem(color,a,b,r1,r2){
  const d=b.clone().sub(a)
  const q=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize())
  add(new T.CylinderGeometry(r2,r1,d.length(),7),color,a.clone().lerp(b,.5),V(1,1,1),q)
 }
 function finish(parent,name,material){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  const m=new T.Mesh(g,material)
  m.name=name
  parent.add(m)
  return m
 }
 return {oval,stem,finish}
}

function bird(id,parent,material){
 const p=plumage[id],root=new T.Group(),torso=new T.Group()
 root.name=id;root.add(torso);parent.add(root)
 const body=shapes(),face=shapes(),fan=shapes(),feet=shapes()
 const stocky=id==='aki',scarlet=id==='iiwi',lore=stocky||id==='amakihi'
 body.oval(p.chest,.055,-.015,0,.468,stocky ? .302 : .271,.248,.13,0,12)
 body.oval(p.back,-.139,.072,0,.481,.222,.26,.15,0,12)
 body.oval(id==='apapane'?white:p.chest,-.31,-.104,0,.295,.134,.184,-.02)
 body.oval(p.chest,.236,.093,0,.288,.262,.226,0,0,10)
 body.finish(torso,'breast',material)
 face.oval(p.head,0,0,0,.257,.242,.228,0,0,12)
 for(const s of sides){
  if(lore)face.oval(black,.145,.018,s*.143,.133,stocky ? .083 : .056,.052,0,s*.61)
  face.oval(lore?black:p.edge,.084,.032,s*.205,.059,.059,.022)
  face.oval(jet,.086,.032,s*.216,.05,.05,.024)
  face.oval(white,.1,.049,s*.239,.015,.015,.007)
 }
 // Taper the maxilla along a curved centreline. ʻAkiapōlāʻau has a separate
 // chisel-shaped lower mandible that ends well before the upper tip.
 const tip=t=>V(.184+p.length*t,.024+.061*t-p.curve*t*t,0)
 for(let i=0;i<8;i++)face.stem(p.bill,tip(i/8),tip((i+1)/8),.071-.008*i,.063-.008*i)
 if(stocky)face.stem(black,V(.17,-.057,0),V(.474,-.047,0),.064,.025)
 const head=face.finish(torso,'head',material)
 head.position.set(.355,.211,0)
 for(let j=-3;j<=3;j++){
  const n=Math.abs(j)
  fan.oval(n===3?p.edge:p.wing,-.305,-n*.008,j*.043,.326+n*.008,.027,.072,0,j*.08)
 }
 const tail=fan.finish(torso,'tail',material)
 tail.position.set(-.429,.005,0)
 const leg=scarlet?0xfa8770:0x454040
 const wings=[]
 for(const s of sides){
  const z=s*.078,ankle=V(-.072,-.309,z),toe=V(.01,-.414,z)
  feet.stem(leg,V(-.051,-.142,z),ankle,.03,.018)
  feet.stem(leg,ankle,toe,.017,.012)
  for(const k of sides){
   feet.stem(leg,toe,V(.104,-.439,z+k*.032),.014,.007)
   feet.stem(leg,toe,V(-.061,-.443,z+k*.019),.011,.005)
  }
  const folded=shapes(),arm=shapes(),primaries=shapes()
  for(let i=0;i<5;i++){
   folded.oval(i===0?p.edge:p.wing,-.323+i*.051,-.055+i*.041,s*(.14+i*.022),.409,.055,.063,.128,s*.184)
  }
  folded.oval(p.wing,-.062,.089,s*.212,.295,.15,.089,.15,s*.083,10)
  folded.oval(p.edge,-.033,.14,s*.255,.201,.073,.036,.168)
  if(scarlet)folded.oval(white,-.279,.12,s*.236,.102,.032,.027,.17,s*.215)
  const cloak=folded.finish(torso,'folded wing',material)
  // The inner wing carries the shorter secondaries. The wrist trails on
  // upstroke and sweeps forward as the primaries spread for landing.
  for(let i=0;i<6;i++){
   arm.oval(i===0?p.edge:p.wing,-.258,.022-i*.005,s*(.094+i*.080),.323,.036,.094,.021,s*(.16+i*.053))
  }
  arm.oval(p.wing,-.056,.041,s*.279,.274,.073,.335,0,s*.27)
  arm.oval(p.edge,-.011,.075,s*.229,.127,.047,.258,0,s*.3)
  if(scarlet)arm.oval(white,-.255,.069,s*.095,.16,.028,.059,.017,s*.2)
  const wing=arm.finish(torso,'inner wing',material)
  wing.position.set(.151,.114,s*.136)
  for(let i=0;i<8;i++){
   const angle=.91+i*.112,length=.38-i*.024
   primaries.oval(i%3===0?p.edge:p.wing,-.139-i*.043,-.011*i,s*length,
    length+.086,.028,.073,0,s*angle)
  }
  const wrist=primaries.finish(wing,'primaries',material)
  wrist.position.set(.019,.011,s*.457)
  wings.push({s,wing,wrist,cloak})
 }
 const legs=feet.finish(root,'feet',material)
 function pose(t,fly,lift,bank,flare,offset){
  const phase=t*tau*4.7+offset
  const beat=1-.94*fly*(1-smooth(Math.cos(t*3.1+offset),-.7,.14))*(1-flare)
  const gaze=Math.tanh(3*Math.sin(3.4*t+offset))
  const pitch=lerp(.315,.012,fly)+flare*.14+lift
  torso.rotation.set(bank,0,pitch,'ZXY')
  torso.position.y=.012*Math.sin(5*t)*(1-fly)-.032*Math.cos(phase)*fly*beat
  head.rotation.z=-pitch*.84+(1-fly)*(.128*Math.sin(4.81*t)+.07*gaze)
  head.rotation.y=(1-fly)*(.45*gaze+.12*Math.sin(2*t))
  tail.rotation.z=.19*flare+.035*Math.sin(phase-.4)*fly+(1-fly)*.18*Math.pow(Math.sin(3*t+offset),10)
  tail.scale.z=lerp(.68,1,fly)+.51*flare
  legs.visible=fly<.97
  legs.scale.y=1-.69*fly
  legs.rotation.z=-1.3*fly
  for(const {s,wing,wrist,cloak} of wings){
   cloak.visible=fly<.97
   cloak.scale.y=1-.74*fly
   wing.visible=fly>.025
   wing.scale.z=.08+.92*fly
   wing.rotation.order='YXZ'
   wing.rotation.y=s*(-1.23*(1-fly)-.17*(1-beat)+.11*flare)
   wing.rotation.x=-s*(.135+1.007*Math.sin(phase)*beat)*fly
   wrist.rotation.x=s*.64*Math.cos(phase-.17)*beat
   wrist.rotation.y=-s*(.69*(1-fly)+.345*(1-Math.sin(phase))*beat-.176*flare)
  }
 }
 return {root,pose}
}

function twig(parent,material){
 const twig=shapes()
 twig.stem(0x653e26,V(0,-1,0),V(0,-.19,.8),.094,.049)
 twig.stem(0x754931,V(0,-.19,.8),V(0,.01,1),.056,.027)
 twig.stem(0x754931,V(0,.01,1),V(0,.024,1.35),.046,.027)
 twig.stem(0x8c5736,V(0,-.24,.76),V(.33,.05,1.06),.044,.02)
 twig.oval(0x90b943,.397,.106,1.087,.169,.041,.064,.72,-.36)
 twig.oval(0x489735,.303,.046,1.206,.172,.036,.076,.17,-1.7)
 return twig.finish(parent,'perch',material)
}

// Fix each visit in world space. Orbiting the camera during a visit must
// change the view of a perched bird without moving it to another branch.
function route(n,details,rise,camera,scale){
 const right=camera?V().setFromMatrixColumn(camera.matrixWorld,0):V(1,0,0)
 right.y=0;right.normalize()
 const near=V(-right.z,0,right.x),side=n%2?-1:1
 const goal=right.clone().multiplyScalar(side*7).addScaledVector(near,4)
 let tree,best=Infinity,ceiling=5
 for(const d of details){
  if(!d||d.height<1||!Number.isFinite(d.height))continue
  const top=rise(d.x,d.z)+d.height
  ceiling=Math.max(ceiling,top+1)
  if(specs[d.kind]?.form!=='tree'||!d.radius)continue
  const score=Math.hypot(d.x-goal.x,d.z-goal.z)-d.height*.34
  if(score<best){tree=d;best=score}
 }
 const base=tree?V(tree.x,rise(tree.x,tree.z)+tree.height+.32,tree.z):goal
 const reach=tree?Math.max(.83,tree.radius*.65):0
 const rest=base.clone().addScaledVector(near,reach)
 rest.y+=scale*.41
 const high=Math.max(ceiling+1.1+side*.59,rest.y+2.7)
 return {right,near,side,tree,base,reach,rest,high}
}

export function flock(scene){
 const group=new T.Group(),models=new Map()
 const material=new T.MeshLambertMaterial({vertexColors:true})
 group.name='Honeycreepers';group.visible=false;scene.add(group)
 const perches=[twig(group,material),twig(group,material)]
 let start,roster='',hits=[]
 function hide(){
  group.visible=false;hits=[];start=undefined
 }
 function tick(time,{details=[],rise=()=>0,ids=[],camera}){
  const list=[...new Set(ids)].filter(id=>Object.hasOwn(plumage,id))
  if(!list.length)return hide()
  const key=list.join('/')
  if(start===undefined||key!==roster||time<start){
   start=time;roster=key
   for(const p of perches)p.visit=null
  }
  hits=[];group.visible=true
  for(const {root} of models.values())root.visible=false
  for(const p of perches)p.visible=false
  // A visitor takes four seconds to land, four to rest and four to depart.
  // Start mid-visit so the first bird can be spotted as soon as play opens.
  const solo=list.length===1,elapsed=time-start+4
  const current=Math.floor(elapsed/6)
  const scale=clamp(2.22/(camera?.aspect||1.55),1.52,2.56)
  for(let n=Math.max(0,current-1);n<=current;n++){
   if(solo&&n%2)continue
   const t=elapsed-n*6,id=list[n%list.length]
   if(!models.has(id))models.set(id,bird(id,group,material))
   const {root,pose}=models.get(id),p=perches[n%2]
   if(p.visit!==n||p.data!==details){
    p.visit=n;p.data=details;p.route=route(n,details,rise,camera,scale)
   }
   const {right,near,side,tree,base,reach,rest,high}=p.route
   const delta=t-6,sign=Math.sign(delta)
   const travel=tree?Math.max(0,Math.abs(delta)-2)/4:Math.abs(delta)/6
   const fly=tree?smooth(travel,0,.081):1
   const flare=fly*(1-smooth(travel,.09,.28))
   const position=root.position.copy(rest)
   p.visible=!!tree
   if(tree){
    p.position.copy(base)
    p.rotation.y=Math.atan2(near.x,near.z)
    p.scale.set(1,Math.min(2,.72*tree.height),reach)
   }
   let dx=side,dz=0
   if(solo){
    // With only one species eligible, it circles back without leaving the field.
    const angle=sign*travel*Math.PI
    const radius=8.4
    position.addScaledVector(right,radius*Math.sin(angle))
    position.addScaledVector(near,4.5*(Math.cos(angle)-1))
    dx=radius*Math.cos(angle);dz=-4.5*Math.sin(angle)
   }else{
    const ease=tree?travel*(.59+.41*travel):travel
    // Stay in the orchard during the visible portion of the flight, then
    // retreat behind the trees before the next visitor uses this lane.
    const run=sign*ease*(19-side*sign*rest.dot(right))
    position.addScaledVector(right,side*run)
    position.addScaledVector(near,-3.5*Math.sin(travel*Math.PI))
    dz=-sign*.62*Math.cos(travel*Math.PI)*fly
   }
   const cruising=tree?smooth(travel,0,.45):1
   position.y=lerp(rest.y,high,cruising)+(.35*Math.sin(4.2*time+side)+.55*Math.sin(1.84*time))*cruising
   const heading=right.clone().multiplyScalar(dx).addScaledVector(near,dz)
   root.rotation.y=Math.atan2(-heading.z,heading.x)
   const size=solo?scale:scale*(1-smooth(travel,.86,1))
   root.scale.setScalar(size)
   root.visible=size>.01
   pose(time,fly,sign*flare*.12,.25*Math.sin(time*2+side)*fly,flare,side)
   if(root.visible&&size>scale*.55)hits.push({id,position:position.clone()})
  }
 }
 return {tick,hide,targets:()=>hits}
}
