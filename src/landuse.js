import * as T from 'three'
import {cells} from './model.js'
import {stock} from './stock.js'
import {random} from './land.js'

const v=(x,y,z)=>new T.Vector3(x,y,z)
const circle=new T.RingGeometry(.86,1,42).rotateX(-Math.PI/2)
const square=new T.PlaneGeometry(4.92,4.92).rotateX(-Math.PI/2)
const wood=new T.CylinderGeometry(1,1,1,6)
const leaf=new T.IcosahedronGeometry(1,0)
const material=new T.MeshStandardMaterial({roughness:.9})
const ink=new T.MeshBasicMaterial({side:T.DoubleSide})
const overlay=new T.MeshBasicMaterial({transparent:true,opacity:.39,depthWrite:false,side:T.DoubleSide})
function batch(parent,geo,mat,n){
 const node=new T.InstancedMesh(geo,mat,n),o=new T.Object3D()
 node.frustumCulled=false;node.count=0;node.castShadow=mat===material
 node.receiveShadow=node.castShadow
 if(mat===overlay)node.renderOrder=2
 parent.add(node)
 function add(x,y,z,w,h,d,color,turn=0,level=null){
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,turn,0);o.updateMatrix()
  if(level)o.matrix.premultiply(level).setPosition(x,y,z)
  node.setMatrixAt(node.count,o.matrix);node.setColorAt(node.count++,new T.Color(color))
 }
 function rod(a,b,r,color){
  o.position.copy(a).lerp(b,.5);o.scale.set(r,a.distanceTo(b),r)
  o.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize());o.updateMatrix()
  node.setMatrixAt(node.count,o.matrix);node.setColorAt(node.count++,new T.Color(color))
 }
 return {node,add,rod,clear:()=>node.count=0,finish:()=>{
  node.instanceMatrix.needsUpdate=true
  if(node.instanceColor)node.instanceColor.needsUpdate=true
  node.visible=node.count>0
 }}
}
export function landuse(scene,roots){
 // Posts, animal legs, wire segments, ground pads and wind tracers share
 // the surface transform. Keep the water surface and crown rings level.
 let level=null
 const cache=new Map(),rnd=random(24)
 const models=roots.map(root=>{
  const layer=new T.Group();root.add(layer)
  const plants=batch(layer,leaf,material,620)
  const posts=batch(layer,wood,material,520)
  const lines=batch(layer,wood,ink,1800)
  const pads=batch(layer,square,overlay,48)
  const rims=batch(layer,circle,ink,50)
  const herd=new T.Group();layer.add(herd)
  // Keep living windbreaks separate from the rigid paddock posts so the
  // canopy and trunks can bend without moving the animals or map annotations.
  const trunks=batch(layer,wood,material,80)
  const row=[plants.node,trunks.node],sections=[]
  let upright=null,lastFall=0
  // Failed rows fold outwards around their own edge, even on a slope.
  // Keep the unbent instances for seeking across the failure in either
  // direction. Leave fences, animals and the other viewport untouched.
  function collapse(fall){
   if(fall===lastFall||!sections.length)return
   lastFall=fall
   upright??=row.map(n=>n.instanceMatrix.array.slice(0,n.count*16))
   const angle=fall*1.46,depth=1-.88*fall*fall,span=1-.54*fall
   const anchor=v(),axis=v(),roll=new T.Matrix4(),piece=new T.Matrix4()
   for(const {side,first,end} of sections){
    const x=side===1?1:side===3?-1:0,z=side===0?-1:side===2?1:0
    anchor.set(x*20.45,0,z*15.32)
    roll.makeRotationAxis(axis.set(z,0,-x),angle)
    roll.scale(v(x?depth:1,span,z?depth:1))
    roll.setPosition(anchor.clone().sub(anchor.clone().applyMatrix4(roll)))
    for(let k=0;k<row.length;k++)for(let i=first[k];i<end[k];i++){
     piece.fromArray(upright[k],16*i)
     row[k].setMatrixAt(i,piece.premultiply(roll))
    }
   }
   for(const n of row)n.instanceMatrix.needsUpdate=true
  }
  function fence(x,z,X,Z,height=1.03,guard=false){
   posts.add(x,height/2,z,.055,height,.055,guard?0x966037:0x724c36)
   const tone=guard?0xabc9bc:0xfff2b4
   for(const h of [.38,.7,1])lines.rod(v(x,height*h,z),v(X,height*h,Z),guard?.02:.024,tone)
   if(guard){
    for(let i=1;i<6;i++){
     const a=x+(X-x)*i/6,b=z+(Z-z)*i/6
     lines.rod(v(a,.06,b),v(a,height,b),.012,0x89b8aa)
    }
   }else{
    posts.add(X,height/2,Z,.055,height,.055,0x76533a)
    lines.rod(v(x,height,z),v(X,height,Z),.045,0xffdf81)
   }
  }
  function place(kind,x,z,angle,seed){
   const key=kind+seed
   if(!cache.has(key))cache.set(key,stock(kind,seed))
   const animal=cache.get(key).clone();animal.position.set(x,.02,z);animal.rotation.y=angle
   if(kind==='water'&&level){
    animal.matrixAutoUpdate=false;animal.updateMatrix()
    animal.matrix.premultiply(level).setPosition(x,.02,z)
   }
   herd.add(animal)
  }
  function windbreak(side,H){
   const first=row.map(n=>n.count)
   const r=random(1942+side),horizontal=side%2===0
   const count=horizontal?22:17
   for(let i=0;i<count;i++){
    const a=((i+.5)/count-.5)*(horizontal?40:30)
    const x=horizontal?a:side===1?20.45:-20.45
    const z=horizontal?(side===0?-15.32:15.32):a
    trunks.add(x,.34*H,z,.11,.68*H,.11,0x66442d)
    for(let t=0;t<7;t++){
     let y=(.19+t*.111+r()*.07)*H
     const w=t===6?.74:.93
     plants.add(x+r()*.66-.33,y,z+r()*.68-.34,w+r()*.4,H*(.15+r()*.09),w+r()*.38,[0x245e43,0x1c5944,0x307653,0x296d44,0x478444,0x598932,0x71a340][t],r()*3)
    }
   }
   sections.push({side,first,end:row.map(n=>n.count)})
  }
  // In a growing orchard only the tree-top markers move. Leave windbreaks,
  // ground overlays and all of the fence and herd geometry in place.
  let groundBand,rowHeight
  function ring(c,height,radius,sheltered,stem=null){
   const r=Math.min(1.22,radius)
   // A standing crop uses the analytical height. During a gust follow
   // the transformed tree top but retain the map's exposure convention.
   const x=c.x+(stem?6.5*stem[4]:0),z=c.z+(stem?6.5*stem[6]:0)
   rims.add(x,(stem?6.5*stem[5]:height)+.27,z,r,1,r,sheltered?0x71ffed:0xffb261,0,level)
  }
  function tween(trees){
   if(!groundBand)return
   rims.clear()
   for(const c of cells){
    const m=trees[c.id]
    if(!m.g.visible||m.kind!=='ulu')continue
    const height=6.5*m.body.scale.y
    ring(c,height,m.ring.scale.x,groundBand[c.id]>0&&height<rowHeight,
      m.body.matrixAutoUpdate?null:m.body.matrix.elements)
   }
   rims.finish()
  }
  return {row,collapse,tween,update(a,l,h,mode,impact,scheduled){
   const isWind=mode==='storms',isGrazing=mode==='pasture'
   const g=a.grazing
   groundBand=isWind?impact.band:null;rowHeight=l.height
   const barriers=mode==='split'||mode==='recovery'||(level||scheduled)&&['site','grove'].includes(mode)
   layer.visible=isGrazing||isWind||barriers&&l.edges.some(Boolean)
   sections.length=0;upright=null;lastFall=0
   if(!layer.visible)return
   const groups=[plants,posts,lines,pads,rims,trunks]
   groups.forEach(b=>b.clear());herd.clear()
   l.edges.forEach((active,i)=>{if(active)windbreak(i,l.height)})
   if(isWind){
    const {band,tree}=impact
    cells.forEach(c=>{
     const f=band[c.id]
     const col=f>0?new T.Color(0x5bcfd7).lerp(new T.Color(0x16edac),f):new T.Color(0xf3a159)
     pads.add(c.x,.105,c.z,1,1,1,col)
    })
    for(const t of tree)ring(cells[t.id],t.height,a.details[t.id].radius,t.fraction>0)
   }
   if(isGrazing){
    const available=[]
    for(const c of cells){
     const id=c.id,x=c.x,z=c.z
     if(!l.mask[id])continue
     const k=g.flags[id]
     pads.add(x,.085,z,1,1,1,k==='bed'?0xeb8053:g.allowed[id]?0x70da94:0xf4b254)
     if(k==='guard'){
      for(const [a,b,u,v] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])fence(x+a,z+b,x+u,z+v,1.5,true)
     }
     if(g.allowed[id]&&k==='grass')available.push(c)
    }
    for(const [i,d] of g.fences){
     const c=cells[i],corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
     const [x,z]=corners[d],[X,Z]=corners[(d+1)%4]
     fence(c.x+x*2.5,c.z+z*2.5,c.x+X*2.5,c.z+Z*2.5)
    }
    const rnd=random(103)
    available.sort((a,b)=>b.r-a.r||a.c-b.c)
    const trough=available.pop()
    if(trough)place('water',trough.x+.4,trough.z-.7,.24,0)
    for(let i=0;i<Math.min(h.size,12,available.length);i++){
     const p=available[i]
     place(h.species,p.x+rnd()-.5,p.z+rnd()*1.2-.4,rnd()*5.8,i%6)
    }
   }
   groups.forEach(b=>b.finish())
  }}
 })
 // Arrow tracers at two elevations follow meteorological wind (from), in field coordinates.
 const arrow=new T.BufferGeometry()
 arrow.setAttribute('position',new T.Float32BufferAttribute([-.036,0,-1.2,.036,0,-1.2,.036,0,.45,-.036,0,-1.2,.036,0,.45,-.036,0,.45,-.24,0,.36,0,0,1,.24,0,.36],3))
 const arrows=new T.InstancedMesh(arrow,new T.MeshBasicMaterial({color:0xf1fdfb,transparent:true,opacity:.76,side:T.DoubleSide,depthWrite:false}),115)
 const starts=Array.from({length:115},()=>[rnd()*64,rnd()*48,rnd()*6+.6,rnd()*.7+.7])
 const obj=new T.Object3D()
 arrows.frustumCulled=false;arrows.renderOrder=5;arrows.visible=false;scene.add(arrows)
 let frame
 return {
  update(a,b,field,mode,impacts,obs,inverse=null){
   level=inverse
   models.forEach((m,i)=>{
    for(const tree of m.row)tree.matrixAutoUpdate=true
    m.update(i?b:a,field.layouts[i],field.herd,mode,impacts?.[i],field.weather?.apply>0)
   })
   frame=obs;arrows.visible=mode==='storms'&&obs?.kt>0
  },
  tween(trees){
   models[0].tween(trees[0]);models[1].tween(trees[1])
  },
  bend(dx,dz,rowFall){
   for(let j=0;j<models.length;j++){
    const fall=Math.max(0,Math.min(1,rowFall?.[j]??0))
    models[j].collapse(fall)
    for(const tree of models[j].row){
     tree.matrixAutoUpdate=false
     tree.matrix.set(1,dx*(1-fall),0,0, 0,1,0,0, 0,dz*(1-fall),1,0, 0,0,0,1)
     tree.matrixWorldNeedsUpdate=true
    }
   }
  },
  tick(t){
   if(!arrows.visible)return
   const rot=-frame.from*Math.PI/180
   for(let i=0;i<starts.length;i++){
    const [x,z,y,f]=starts[i],s=(t*.00064*frame.kt*f)%768
    obj.position.set(((x+Math.sin(rot)*s+832)%64)-32,y,((z+Math.cos(rot)*s+816)%48)-24)
    obj.rotation.y=rot;obj.scale.set(f,1,f*(.65+Math.min(1.3,frame.kt/45)));obj.updateMatrix()
    arrows.setMatrixAt(i,obj.matrix)
   }
   arrows.instanceMatrix.needsUpdate=true
  }
 }
}
