import * as T from 'three'

// Local axes are +Y up and +Z towards the animal's nose. All lengths in metres.
const v=(...p)=>new T.Vector3(...p)
const tau=Math.PI*2
const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide})
const round=new T.IcosahedronGeometry(1,1),small=new T.IcosahedronGeometry(1,0)
const tint=(color,amount)=>new T.Color(color).multiplyScalar(amount)

function batch(){
 const positions=[],colors=[]
 const tri=(a,b,c,col)=>{
  const q=new T.Color(col)
  for(const p of [a,b,c]){
   positions.push(p.x,p.y,p.z)
   colors.push(q.r,q.g,q.b)
  }
 }
 // Join successive rings, allowing each facet to carry a coat marking.
 function bridge(a,b,color){
  for(let j=0;j<a.length;j++){
   const k=(j+1)%a.length
   const c=typeof color==='function'?color(j):color
   tri(a[j],a[k],b[k],c)
   tri(a[j],b[k],b[j],c)
  }
 }
 function ball(point,x,y,z,color,rotation=null,fine=false){
  const p=(fine?round:small).attributes.position
  const vertex=i=>{
   const a=v(p.getX(i)*x,p.getY(i)*y,p.getZ(i)*z)
   return (rotation?a.applyQuaternion(rotation):a).add(point)
  }
  for(let i=0;i<p.count;i+=3)tri(vertex(i),vertex(i+1),vertex(i+2),color)
 }
 function rod(a,b,r,s,c,n=7){
  const q=new T.Quaternion().setFromUnitVectors(v(0,0,1),b.clone().sub(a).normalize())
  const ring=(p,k)=>Array.from({length:n},(_,i)=>v(k*Math.cos(tau*i/n),k*Math.sin(tau*i/n),0).applyQuaternion(q).add(p))
  const bottom=ring(a,r),top=ring(b,s)
  bridge(bottom,top,c)
  for(let i=0;i<n;i++){
   const j=(i+1)%n
   tri(bottom[i],a,bottom[j],c)
   tri(top[i],top[j],b,c)
  }
 }
 function mesh(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  const m=new T.Mesh(g,coat)
  m.castShadow=m.receiveShadow=true
  return m
 }
 return {tri,bridge,rod,ball,mesh}
}

function animal(b,cow,seed){
 const {ball,rod,bridge,tri}=b
 const black=0x241f23,hoof=0x453534,cream=0xfff0ce
 const main=cow?[0x954127,0x4b3431,0xab5429,0x28232b][seed%4]:[0xfff4d9,0xecc695,0xffedd1,0xfff6e4][seed%4]
 const face=cow?cream:[0x332628,0x63382a,0x442d22,0x312629][seed%4]
 const socks=cow?cream:face
 const angle=(seed%13-6)*.051
 const grazing=cow||seed%3!==1
 // Sections from the rump over the barrel to the brisket.
 const outline=[
  [-.49,.62,.11,.09],[-.42,.60,.21,.19],[-.29,.598,.24,.229],
  [-.14,.575,.232,.225],[.055,.575,.24,.233],[.222,.602,.22,.22],
  [.325,.618,.20,.194],[.42,.60,.14,.138]
 ]
 let prev
 const n=12
 for(const [i,[z,y,width,depth]] of outline.entries()){
  const ring=Array.from({length:n},(_,j)=>{
   const a=tau*j/n
   return v(width*Math.cos(a)*(cow?1.11:1),y+depth*Math.sin(a)*(cow?1.07:1),z)
  })
  const color=j=>{
   const crest=Math.sin((j+.5)*tau/n)
   const patch=cow&&((i===4&&crest>-.3)||(i===3&&j<4)||(i===5&&j>4&&j<9)||crest<-.9)
   return tint(patch?cream:main,.9+.11*crest)
  }
  if(prev)bridge(prev,ring,color)
  if(i===0||i===outline.length-1)for(let j=0;j<n;j++)tri(ring[j],ring[(j+1)%n],v(0,y,z),color(j))
  prev=ring
 }
 // Visible hocks, knees and split hooves. Offsets stagger each pair of feet.
 for(const side of [-1,1])for(const hind of [true,false]){
  const x=side*(cow?.158:.134),z=hind?-.312:.277
  const step=side*(seed%2===0?.051:-.046)*(hind?1:-1)
  const joint=v(x,.258,z+(hind?-.069:.033)+step*.48)
  const knee=v(x,.39,z+(hind?.032:-.019))
  const ankle=v(x,.078,z+(hind?-.012:.016)+step)
  ball(v(x,.491,z),cow?.129:.104,.179,hind?.146:.111,main,null,true)
  rod(knee,joint,hind?.072:.058,.04,main)
  ball(joint,.05,.054,.055,tint(main,.84))
  rod(joint,ankle,.037,.027,socks)
  rod(ankle,ankle.clone().add(v(0,-.049,.021)),.03,.04,socks)
  for(const t of [-1,1]){
   const toe=v(x+t*.019,0,ankle.z+.033)
   rod(toe,toe.clone().add(v(0,.053,0)),.024,.021,hoof,5)
  }
 }
 const tail=v((seed%2?1:-1)*(cow?.125:.052),cow?.25:.45,cow?-.54:-.566)
 rod(v(0,.71,-.451),tail,cow?.022:.046,cow?.014:.026,main)
 if(cow)ball(tail,.043,.09,.04,black)
 // A single pitched skull frame keeps the ears, eyes, blaze and muzzle together.
 const pitch=grazing?1.14:.41
 const head=v(Math.sin(angle)*.31,grazing?.346:.824,grazing?.632:.535)
 const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,angle,0,'YXZ'))
 const at=(x,y,z)=>v(x,y,z).applyQuaternion(q).add(head)
 const throat=at(0,-.028,-.083)
 const shoulder=v(0,.645,.278),base=shoulder.clone().lerp(throat,.63)
 rod(shoulder,base,cow?.188:.157,cow?.148:.12,main,10)
 rod(base,throat,cow?.149:.121,cow?.129:.098,cow?main:face,10)
 ball(head,.127,.139,.175,face,q,true)
 ball(at(0,-.016,.135),.092,.096,.159,face,q,true)
 if(!cow&&seed%3===0)ball(at(0,.125,.02),.032,.026,.079,cream,q)
 const muzzle=cow?0xd38371:0x2a2022
 ball(at(0,-.03,.268),cow?.108:.077,.066,.06,muzzle,q,true)
 for(const side of [-1,1]){
  const earRoot=at(side*.084,.048,-.055),earTip=at(side*(cow?.289:.236),.036,-.106)
  const ear=earRoot.clone().lerp(earTip,.54)
  ball(ear,cow?.13:.101,.041,.063,cow?main:face,q,true)
  ball(ear.clone().add(v(0,.016,.022).applyQuaternion(q)),.078,.027,.04,0xc78972,q)
  if(cow&&side===1)ball(ear.clone().add(v(0,-.037,0)),.034,.052,.012,0xffc43f)
  ball(at(side*.105,.042,.077),.026,.024,.026,black,q)
  ball(at(side*.116,.052,.089),.009,.009,.009,0xfff6de)
  ball(at(side*.037,-.02,.319),.013,.01,.009,black,q)
 }
}

function trough(b){
 const {rod,tri,bridge}=b
 // Galvanized oval tank with a rolled rim, a hose elbow and a brass float.
 const ring=(rx,rz,h)=>Array.from({length:24},(_,i)=>{
  const a=tau*i/24
  return v(Math.sin(a)*rx,h,Math.cos(a)*rz)
 })
 const shell=[ring(.92,.438,0),ring(.965,.475,.08),ring(1.015,.51,.58),ring(.952,.45,.58),ring(.948,.445,.46)]
 const metal=[0x526970,0x9eb2b2,0xe6e6cf,0x617f88]
 for(let k=1;k<shell.length;k++)bridge(shell[k-1],shell[k],metal[k-1])
 for(let i=0;i<24;i++){
  const j=(i+1)%24
  tri(shell[4][i],shell[4][j],v(0,.46,0),i%5===0?0x2ebac1:0x2099a6)
  rod(shell[2][i],shell[2][j],.024,.024,0xdde2d6,5)
 }
 for(const z of [-.13,.05,.095])rod(v(-.46,.463,z),v(-.115,.463,z),.007,.007,0x8fe0de,4)
 rod(v(.93,.19,0),v(.93,.734,0),.034,.034,0x475960)
 rod(v(.93,.734,0),v(.65,.734,0),.035,.035,0x8c9da0)
 rod(v(.65,.74,0),v(.65,.643,0),.036,.036,0x526970)
 rod(v(.85,.58,0),v(.535,.48,0),.014,.014,0xb48b48)
 b.ball(v(.535,.48,0),.091,.082,.088,0xf7ae38,null,true)
}

export function stock(kind,seed=0){
 if(!['sheep','cattle','water'].includes(kind))throw new Error('Unknown stock model')
 let id=0
 for(const c of String(seed))id=(Math.imul(id,31)+c.charCodeAt(0))>>>0
 const group=new T.Group(),b=batch()
 if(kind==='water')trough(b)
 else animal(b,kind==='cattle',id)
 const item=b.mesh()
 if(kind!=='water')item.scale.setScalar((kind==='cattle'?1.73:1.07)*(.964+id%7*.012))
 group.name=kind
 group.add(item)
 return group
}
