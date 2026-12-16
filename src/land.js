import * as T from 'three'
import {farm} from './farm.js'
const V=(...p)=>new T.Vector3(...p), TAU=2*Math.PI
export function random(seed){let a=seed;return ()=>((a=(Math.imul(1664525,a)+1013904223)>>>0)/4294967296)}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const coast=x=> -46+4*Math.sin(.089*x)+4*Math.sin(.167*x+.24)
function height(x,z){
 const e=Math.max(0,Math.abs(x)-26,z-19,-z-28)
 return Math.min(11,e*.15)*(1.1+.55*Math.sin(x*.2)+.48*Math.cos(z*.32)) - 7*clamp((coast(x)+11-z)/11)
}
function field(){
 const rnd=random(125),c=document.createElement('canvas')
 c.width=c.height=1536
 const ctx=c.getContext('2d'),buf=ctx.createImageData(c.width,c.height)
 const map=new Float32Array(256*256).map(()=>rnd()-.5)
 function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j
  const v=(a,b)=>map[((b&255)<<8)+(a&255)]
  return (1-g)*((1-f)*v(i,j)+f*v(i+1,j))+g*((1-f)*v(i,j+1)+f*v(i+1,j+1))
 }
 for(let j=0,k=0;j<1536;j++)for(let i=0;i<1536;i++){
  const x=i/16-48,z=j/16-48
  const field=Math.abs(x)<20&&Math.abs(z)<15
  const n=noise(x*.24,z*.24)*.7+noise(x*.83,z*.83)*.33+noise(x*2.8,z*2.8)*.23+noise(x*7,z*7)*.2
  const rand=(rnd()-.5)*19
  const path=Math.min(Math.abs(z+17.7+Math.sin(.28*x)*.24),Math.abs(x+23+Math.cos(z*.22)*.42),Math.abs(z-17.3)*1.4,Math.abs(x-22.6)*1.34)
  const shed=clamp(Math.min(10-Math.abs(x+12.4),5.5-Math.abs(z+22.4))+n*3)
  const dirt=Math.max(shed,clamp((1.72-path+n*.72)*2)*(1-.21*clamp((.52-path)*3)))
  const row=field?1-clamp((Math.abs(x-5*Math.round(x/5))-.14)*3+n):0
  let value=(field?1:.86)+n*.34+.038*Math.sin(x*2.5)+.025*Math.sin(z*4)
  let red=(field?142:103)*value+16*n, green=(field?166:142)*value,blue=(field?78:67)*value
  const t=Math.max(row*.28,dirt)
  for(const [v,d] of [[red,193],[green,151],[blue,100]])buf.data[k++]=v*(1-t)+(d+30*n)*t+rand
  buf.data[k++]=255
 }
 ctx.putImageData(buf,0,0)
 // Mown tufts and broken flecks of straw.
 for(let i=0;i<61000;i++){
  const x=rnd()*1536,y=rnd()*1536
  ctx.fillStyle=rnd()<.55?'#303e1c35':'#ffedab48'
  ctx.fillRect(x,y,rnd()*2+1,rnd()*3+.3)
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 const g=new T.PlaneGeometry(96,96,96,96).rotateX(-Math.PI/2),p=g.attributes.position
 for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i)))
 g.computeVertexNormals()
 const lawn=new T.Mesh(g,new T.MeshStandardMaterial({map:tex,roughness:1}))
 lawn.receiveShadow=true
 return lawn
}
export function land(scene){
 const rnd=random(32143),pick=a=>a[Math.floor(rnd()*a.length)]
 scene.add(field())
 const shed=farm();shed.position.set(-12,0,-22.8);scene.add(shed)
 // One vertex-colour batch for the windbreak, vegetation and fencing.
 const pos=[],colors=[],sides=Array.from({length:4},()=>({p:[],c:[]}))
 function background(x,z,fn){
  const a=pos.length
  fn()
  const side=sides[Math.abs(x)>Math.abs(z)?(x>0?0:1):(z>0?2:3)]
  side.p.push(...pos.splice(a));side.c.push(...colors.splice(a))
 }
 function tri(a,b,c,col){
  pos.push(...a,...b,...c)
  const color=new T.Color(col)
  for(let i=0;i<3;i++)colors.push(color.r,color.g,color.b)
 }
 const base=new T.IcosahedronGeometry(1,0).attributes.position
 function lump(x,y,z,w,h,d,color){
  const turn=TAU*rnd(),u=Math.sin(turn),v=Math.cos(turn),point=i=>[x+(base.getX(i)*u+base.getZ(i)*v)*w,y+base.getY(i)*h,z+(base.getZ(i)*u-base.getX(i)*v)*d]
  for(let i=0;i<base.count;i+=3)tri(point(i),point(i+1),point(i+2),new T.Color(color).multiplyScalar(.83+.32*rnd()))
 }
 function stem(a,b,r,t,col,n=6){
  let [x,y,z]=a,[X,Y,Z]=b
  const point=(x,y,z,i,r)=>[x+Math.cos(TAU*i/n)*r,y,z+Math.sin(TAU*i/n)*r]
  for(let i=0;i<n;i++){
   let u=point(x,y,z,i,r),v=point(x,y,z,i+1,r),w=point(X,Y,Z,i,t),q=point(X,Y,Z,i+1,t)
   tri(u,w,v,col);tri(w,q,v,col);tri(w,b,q,col)
  }
 }
 function palm(x,z,h){
  let y=height(x,z), s=h/10, lean=(rnd()-.5)*2.7
  for(let j=0;j<6;j++){
   const f=j/6,g=(j+1)/6
   stem([x+lean*f*f,y+h*f,z],[x+lean*g*g,y+h*g,z],s*(.31-.12*f),s*(.28-.12*g),j%2?0x876743:0x997855)
  }
  x+=lean;y+=h
  for(let i=0;i<13;i++){
   let a=i*2.4, col=pick([0x6a9933,0x8ca83a,0x527f2f,0x497f36,0x63953e]), k=3.5+rnd(), rise=rnd()*3+.3
   let fn=(u,w=0)=>[x+s*(Math.cos(a)*u*k+Math.sin(a)*w),y+s*(rise*u+1.4*Math.sin(u*Math.PI)-2.4*u*u-Math.abs(w)*.36),z+s*(Math.sin(a)*u*k-Math.cos(a)*w)]
   for(let j=0;j<7;j++){
    const f=j/7,g=(j+1)/7, width=.48*Math.sin((f+.08)*Math.PI)**.6
    for(let d of [-1,1]){
     const l=fn(f+.07,width*d),m=fn(g+.045,.8*width*d)
     tri(fn(f),l,fn(g),col);tri(fn(g),l,m,col)
    }
   }
  }
  for(let i=0;i<5;i++)lump(x+rnd()-.5,y-.15-rnd()*.48,z+rnd()-.5,.25,.32,.25,0xab8833)
 }
 function tree(x,z,scale){
  const y=height(x,z),s=scale
  const tone=pick([[0x184e39,0x28633c,0x437c39,0x69923d],[0x205637,0x357046,0x508a46,0x7c9f4b],[0x364f26,0x557537,0x779238,0x98a743]])
  stem([x,y-.4,z],[x,y+3.7*s,z],.33*s,.19*s,0x755235)
  lump(x,y+3.3*s,z,2.4*s,2.1*s,2.4*s,tone[0])
  for(let j=0;j<7;j++){
   const a=2.4*j,h=3+rnd()*2.8,r=1.3+rnd()*.6
   lump(x+Math.cos(a)*s*(j===6?0:1.38),y+h*s,z+Math.sin(a)*s*(j===6?0:1.38),r*s,r*s,r*s,tone[Math.min(3,Math.round(h-2.8))])
  }
 }
 for(let i=0;i<330;i++){
  let x=rnd()*92-46,z=rnd()*84-40
  if(z<coast(x)+1||Math.abs(x)<26&&z<21&&z>-28)continue
  if(z>19&&z<27&&x<23&&x>-23)continue
  if(z<0&&x<-14&&x>-38&&z>-36)continue
  background(x,z,()=>tree(x,z,.7+rnd()*.91))
 }
 for(let [x,z,h] of [[-24,-27,12],[-21,-26,9],[-2,-26,11],[1,-24,9],[15,-26,12],[21,-20,10],[24,-18,13],[-25,4,10],[26,9,11],[-24,14,11],[22,21,9],[-16,26,9]])background(x,z,()=>palm(x,z,h))
 for(let i=0;i<134;i++){
  let x=rnd()*45-22,z=-30-rnd()*3
  if(x<-4&&x>-24)continue
  const k=rnd()*1.4+.65
  lump(x,height(x,z)+.45*k,z,1.6*k,1.6*k,k,pick([0x42783c,0x2d5e33,0x729438,0x73a141]))
 }
 // Split wooden rails with a gap for the farm gate.
 for(let side of [-1,1])for(let i=-7;i<=7;i++){
  let x=i*3,z=15.72*side
  if(side<0&&i===-4)continue
  stem([x,-.03,z],[x,.92,z],.1,.1,0x936438,5)
  if(i===7||side<0&&i===-5)continue
  for(let h of [.36,.75]){
   tri([x,h,z],[x+3,h,z],[x,h+.11,z],0xbf9061)
   tri([x,h+.11,z],[x+3,h,z],[x+3,h+.11,z],0xb48758)
   tri([x,h+.11,z],[x+3,h+.11,z],[x,h+.11,z+.07],0xebc088)
   tri([x+3,h+.11,z+.07],[x+3,h+.11,z],[x,h+.11,z+.07],0xebc088)
  }
 }
 for(let i=0;i<310;i++){
  let x=rnd()*42-21,z=19.6+rnd()*1.8
  if(i%3){x=(i%2?1:-1)*(20.5+rnd()*.9);z=rnd()*32-16}
  let k=.28+rnd()*.48
  lump(x,.44*k,z,k,.85*k,k,pick([0x659133,0x3e7a35,0x2a6539,0x739b36,0x698330]))
  if(i%4===0)for(let j=0;j<4;j++)lump(x+.5*rnd()-.25,k*1.2,z+.52*rnd()-.24,.11,.1,.13,i%8?0xffba35:0xf26137)
 }
 for(let i=0;i<4400;i++){
  let x=46*rnd()-23,z=32*rnd()-16
  const h=.07+rnd()*.18
  let color=pick([0x8a9e3c,0x93aa41,0xb4bb55,0x789339])
  for(let j=0;j<3;j++)tri([x-.035,0,z],[x+.03,0,z+.035],[x+(j-1)*h*.62,h,z-.06],color)
 }
 for(let i=0;i<360;i++){
  const x=rnd()*120-60,z=coast(x)+rnd()*3,k=.5+1.5*rnd()
  lump(x,height(x,z)-.23,z,k,k*.8,k,pick([0x484740,0x645644,0x4b4738]))
 }
 // Hazy volcanic ridgeline beyond the bay.
 for(let i=-18;i<=18;i++){
  const x=i*10,z=-152+20*Math.cos(x*.04),s=Math.max(.01,.5+.5*Math.sin(.045*x-1))
  lump(x,-11,z,32,7+s*21+rnd()*5,30,0x427065)
 }
 for(let i=0;i<1000;i++){
  let x=rnd()*260-130,z=-46-rnd()*114,w=rnd()*2+.1
  tri([x,-5.12,z],[x+w,-5.12,z-.05],[x+w*.46,-5.12,z+.1+rnd()*.2],0xa7e6d8)
 }
 function batch(pos,colors){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
 const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
 m.castShadow=m.receiveShadow=true;scene.add(m);return m
 }
 batch(pos,colors)
 const foliage=sides.map(s=>batch(s.p,s.c))
 const sea=new T.Mesh(new T.PlaneGeometry(1400,1400),new T.MeshBasicMaterial({color:0x319eab}))
 sea.rotation.x=-Math.PI/2;sea.position.y=-5.2;scene.add(sea)
 const far=new T.Mesh(new T.PlaneGeometry(650,350),new T.MeshLambertMaterial({color:0x5e883f}))
 far.rotation.x=-Math.PI/2;far.position.set(0,-.25,143);scene.add(far)
 // The demo bay is a decorative landmark. Pinned scenes instead continue
 // the hillside beyond the field with a muted, inland horizon.
 const uplandGeometry=new T.PlaneGeometry(760,760,128,128).rotateX(-Math.PI/2)
 const points=uplandGeometry.attributes.position
 for(let i=0;i<points.count;i++){
  const x=points.getX(i),z=points.getZ(i),d=Math.max(Math.abs(x),Math.abs(z))
  const scale=clamp((d-46)/54)
  const ridge=8+4*Math.cos(.059*x+.04*z)+3*Math.sin(.07*z)+2*Math.cos(.09*x-.04*z)
  points.setY(i,-.31+scale*ridge)
 }
 uplandGeometry.computeVertexNormals()
 const hills=new T.Mesh(uplandGeometry,new T.MeshLambertMaterial({color:0x537b45}))
 hills.visible=false;scene.add(hills)
 // Preserve a clear view over the plot at low elevations.
 return (angle,el,pinned)=>{
  hills.visible=pinned;sea.visible=far.visible=!pinned
  const facing=[Math.sin(angle),-Math.sin(angle),Math.cos(angle),-Math.cos(angle)]
  let changed=false
  foliage.forEach((m,i)=>{
   const visible=el>.62||facing[i]<.29
   if(visible!==m.visible){changed=true;m.visible=visible}
  })
  return changed
 }
}
