// Plant silhouettes share the breadfruit geometry batch. No textures, individual
// leaf meshes or additional shadow passes are needed for a mixed stand.
import * as T from 'three'

export const TAU = Math.PI * 2
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const radial = (a, r, y = 0) => v(r * Math.cos(a), y, r * Math.sin(a))
export const along = (point, a, r, h = 0) => radial(a, r, h).add(point)
export const tint = (c, k) => c.clone().multiplyScalar(k)
export const palette = (...values) => values.map(c => new T.Color(c))

export const crownColors=[0xb5db58,0x48d6aa,0x49bce6,0xffcc54,0xc896fa]
const [shade,partial,sun]=palette(0x3c467c,0x60bf9c,0xffe077)
export function sunColor(weight){
  const t=T.MathUtils.clamp(weight,0,1)
  return t<.5?shade.clone().lerp(partial,2*t):partial.clone().lerp(sun,2*t-1)
}

const ease=t=>t*t*(3-2*t)
const bearing=(d,base)=>((base?d?.baseLb:undefined)??d?.lb)>0?1:0
// A replacement clears the predecessor at the midpoint. Interpolate
// dimensions only within the same cohort.
export function cropFrame(from,to,t,beforeStorm=false){
  if(!from&&!to)return null
  if(from&&to&&(from.kind!==to.kind||from.start!==to.start)){
    if(t<.5){to=null;t*=2}
    else{from=null;t=t*2-1}
  }
  const presence=from&&to?1:from?ease(1-t):ease(t)
  if(!presence)return null
  const d=from||to
  // Show the pre-cut size even if repeated pruning leaves both annual
  // endpoints identical. The final fifth of the interval depicts the cut.
  function sample(key,before){
    if(!from||!to)return d[key]*presence
    if(to.pruned&&from!==to){
      const tip=to[before]/(key==='radius'?2:1)
      return t<.8?T.MathUtils.lerp(from[key],tip,t/.8):T.MathUtils.lerp(tip,to[key],ease((t-.8)*5))
    }
    return T.MathUtils.lerp(from[key],to[key],t)
  }
  const fruit=d.kind==='ulu'?T.MathUtils.lerp(bearing(from,beforeStorm),bearing(to,beforeStorm),ease(t)):0
  return {kind:d.kind,layer:d.layer,presence,radius:sample('radius','beforeW'),height:sample('height','beforeH'),fruit}
}

const wood = palette(0x67412f,0x92643f,0x815942,0x6f4834)
const stems = palette(0x95a141,0x6e8a36,0xa4b448)
const palm = palette(0x558a2d,0x76a633,0x719233,0x588838,0x93af35)
const banana = palette(0x309649,0x56a63e,0x89b431,0x459a41,0x739e22)
const ti = palette(0x135b47,0x277441,0x27794a,0x51913c)
const ginger = palette(0x29733d,0x388c4a,0x459846)
const turmeric = palette(0x83ab35,0x7fa134,0x62933e)
const clover = palette(0x5f923f,0x5e9a4a,0x83ae46,0x499248)
const foliage = {
  koa:palette(0x316e61,0x427e66,0x438e68,0x6fa567),
  avocado:palette(0x184e31,0x316834,0x377735,0x49822f),
  cacao:palette(0x257154,0x2e805a,0x408547,0x678f32),
  noni:palette(0x5b9829,0x458932,0x759f1e,0x638f14)
}
const flush = {
  koa:palette(0x73ae79,0xb9ce80,0x84b479),
  avocado:palette(0x7fa237,0xaa7f38,0x609328),
  cacao:palette(0xcf6037,0xc98839,0xb54a35),
  noni:palette(0x89b63e,0xb0cc3e,0x9ebd20)
}

// An arched blade with a central rib. Tear cuts into the edges, leaving
// a stiff spine, as on the split leaf of a mature banana.
function blade(body,base,a,reach,rise,arch,width,color,tear=0) {
  const sine=t=>Math.sin(Math.PI*t)
  const point=(t,w=0)=>along(along(base,a,reach*t,rise*t+arch*sine(t)-.34*Math.abs(w)),a+TAU/4,w)
  const n=tear?10:4
  for(const sign of [-1,1]){
    const shade=tint(color,sign>0?1:.82)
    let left=base,mid=base
    for(let i=1;i<=n;i++){
      const t=i/n
      const w=sign*width*sine(t)**.73*(i%2?1:1-tear)
      const edge=point(t,w),ridge=point(t)
      if(i>1)body.tri(mid,left,ridge,tint(shade,1.28),shade,shade)
      if(i<n)body.tri(left,edge,ridge,shade,shade,tint(shade,1.24))
      mid=ridge;left=edge
    }
  }
}

function coconut(body,rnd,pick) {
  const turn=TAU*rnd()
  const trunk=t=>radial(turn,.58*t*t,8*t)
  for(let i=0;i<14;i++){
    const start=trunk(i/14),tip=trunk((i+1)/14)
    const width=.18+.044*(1-i/14)+.12*Math.exp(-i)
    body.stem([start,start.clone().lerp(tip,.12),tip],[width*1.09,width,width*.99],wood[i%2?2:1],7)
  }
  const bud=trunk(1)
  // Each pinna folds about the arching rachis. Fronds become shorter and
  // more upright towards the spear at the center.
  for(let i=0;i<19;i++){
    const a=turn+i*2.4,h=i/19
    const span=3.25-1.72*h*h,tip=-1.65+4.3*h
    const at=t=>along(bud,a,span*t,t*tip+(1.47-.86*h)*Math.sin(t*Math.PI))
    const color=pick(palm)
    body.stem([bud,at(.25),at(.5),at(.75),at(1)],[.083,.052,.043,.034,.008],pick(stems),3)
    for(let j=1;j<13;j++){
      const t=j/13,s=Math.sin(Math.PI*t)
      for(const side of [-1,1]){
        const length=(.22+.65*s)*(1.05-.36*h)
        const angle=a+side*(.41+.87*(1-t))
        const end=along(at(t),angle,length,-.19-.38*s)
        const margin=along(end,a,.10)
        const tone=tint(color,.87+rnd()*.29)
        body.tri(at(t-.044),at(t+.044),margin,tint(tone,1.45),tone,tone)
        body.tri(at(t-.044),margin,along(end,a,-.14),tone,tone,tint(tone,.76))
      }
    }
  }
}

function maia(body,rnd,pick) {
  const turn=TAU*rnd()
  for(let i=0;i<3;i++){
    const k=[1,.74,.38][i],a=turn+2.4*i
    const base=radial(a,i?.76:0),top=along(base,a,.21,2.72*k)
    const stem=pick(stems)
    body.stem([base,base.clone().lerp(top,.32),top],[.28*k,.23*k,.14*k],stem,8)
    // A mat has one full-height pseudostem and two emerging suckers.
    for(let j=0;j<13;j++){
      const h=j/13,angle=a+j*2.4
      const start=top.clone().lerp(base,.23*(1-h))
      const node=along(start,angle,.48*k,k*(.19+h*.53))
      body.stem([start,node],[.095*k,.052*k],stem,4)
      blade(body,node,angle,k*(1.94-1.32*h*h),k*(-.96+2.4*h),k*(.72-.38*h),k*.51,pick(banana),.12+.42*rnd())
    }
  }
}

function broadleaf(kind,body,rnd,pick){
  const koa=kind==='koa',avocado=kind==='avocado',cacao=kind==='cacao'
  const spin=TAU*rnd(),height=koa?7.3:avocado?5.2:cacao?3.6:2.7
  const radius=koa?3.5:avocado?3:2.15
  const fork=radial(spin,.14,height*(koa?.48:cacao?.4:.25))
  const woodColor=pick(wood)
  body.stem([v(),radial(spin-.2,.06,fork.y*.42),fork,v(0,height*.94,0)],
    [radius*.135,radius*.096,radius*.068,.045],woodColor,8)
  // Koa's high fork and flat, spreading boughs contrast with the upright
  // avocado, the tiered cacao canopy and the compact, glossy noni.
  const n=koa?11:avocado?14:cacao?12:9
  for(let i=0;i<n;i++){
    const a=spin+i*2.40,h=i/(n-1)
    const reach=radius*(.66+.10*rnd())*(1-.93*h*h)
    const y=height*(koa?.84+.16*h:avocado?.38+.62*h:cacao?.60+.19*Math.floor(i/4):.53+.47*h)
    const point=radial(a,reach,y)
    const elbow=radial(a+.18,reach*.45,fork.y+.47*(y-fork.y))
    if(koa){
      const first=radial(a-.10,.41,fork.y+.31+.38*rnd())
      const upper=radial(a+.14,reach*.62,y-.36-.32*rnd())
      body.stem([fork,first,elbow,upper,point],[.21,.15,.121,.08,.055],woodColor,6)
      const side=radial(a+.49,reach*.82,y-.76)
      body.stem([elbow,side],[.092,.048],woodColor,5)
      body.form(side,.94,.48,.91,pick(foliage.koa),true,.22)
    }else body.stem([fork,elbow,point],[.136,.109,.055],woodColor,5)
    const w=radius*(.27+.09*rnd())
    const vertical=koa?.62:avocado?1.31:cacao?.5:.84
    const green=pick(foliage[kind])
    body.form(point,w,w*vertical,w,green,true,.18)
    for(let j=0;j<3;j++){
      const side=a+j*2.09
      const tip=along(point,side,w*.68,w*vertical*(rnd()*.56-.12))
      body.form(tip,w*.55,w*.56*vertical,w*.61,pick(foliage[kind]),false,.22)
      for(let k=0;k<4;k++){
        const az=side+1.74*k
        const base=along(tip,az,.18*w,w*vertical*(k%2?.36:.12))
        const young=k===1&&(j===1||!cacao)
        const tone=pick(young?flush[kind]:foliage[kind])
        const size=koa?.48:cacao?.62:avocado?.52:.59
        blade(body,base,az,size,k%2?(koa?.11:.25):-.21,.12,koa?.08:cacao?.14:avocado?.10:.19,tone)
      }
    }
  }
}

function cordyline(body,rnd,pick) {
  const turn=TAU*rnd()
  for(let i=0;i<5;i++){
    const a=turn+2.4*i,k=1-.084*i
    const root=radial(a,i?.38:0)
    const center=along(root,a,i?.25:.07,1.66*k)
    body.stem([root,center],[.081,.06],wood[2],5)
    for(let j=0;j<17;j++){
      const h=j/17
      const base=center.clone().lerp(root,.21*(1-h))
      blade(body,base,a+2.4*j,k*(.99-.73*h*h),k*(-.82+2.04*h),.43-.34*h,.132,pick(ti))
    }
  }
}

function hopbush(body,rnd,pick) {
  const spin=TAU*rnd()
  const greens=palette(0x687327,0x778535,0x698437,0x6c932d)
  const seeds=palette(0xbc4138,0xd4603b,0xc08c4e)
  for(let i=0;i<13;i++){
    const a=spin+i*2.40,y=1.33+i*.068
    const tip=radial(a,.89-.68*(i/12)**2,y)
    body.stem([v(),radial(a,.26,.54),tip],[.075,.049,.024],wood[0],4)
    body.form(tip,.43,.56,.43,pick(greens),true)
    for(let k=0;k<9;k++){
      const side=a+k*2.40
      const bud=along(tip,side,.32,.35*rnd())
      blade(body,bud,side,.27,.16,.046,.061,pick(greens))
      if(k%3)continue
      const cluster=along(bud,side,.12,.13)
      for(let w=0;w<3;w++)body.form(along(cluster,side+2.09*w,.068,.056*w),.074,.089,.078,pick(seeds))
    }
  }
}

// The upright inflorescences distinguish red ginger cones and pale turmeric bracts.
function rhizomes(kind,body,rnd,pick){
  const red=kind==='awapuhi'
  const bract=palette(...(red?[0xd43730,0xe86a46,0xa02232]:[0xf4ebbb,0xf2cbcf,0xe297bb]))
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const base=v(1.27*(i-1)+.19*(rnd()-.5),.17,1.27*(j-1)+.19*(rnd()-.5))
    const turn=rnd()*TAU
    for(let k=0;k<(red?4:12);k++){
      const a=turn+k*2.4
      if(red){
        const end=along(base,a,.42,.96+rnd()*.3)
        body.stem([base,end],[.039,.019],stems[0],4)
        for(let n=0;n<9;n++){
          const node=base.clone().lerp(end,.27+n*.091)
          blade(body,node,a+(n%2?1:-1)*1.2,.40,.08+n*.019,.09,.096,pick(ginger))
        }
      }else{
        const h=k/12,tip=along(base,a,.21,.23+h*.17)
        body.stem([base,tip],[.033,.025],stems[0],3)
        blade(body,tip,a,.58-.47*h,.26+.58*h,.20,.154,pick(turmeric))
      }
    }
    for(let k=0;k<2;k++){
      const axis=along(base,turn+k*3,.50,red?.64:.74)
      body.stem([base,axis],[.041,.037],stems[0],4)
      for(let n=0;n<4;n++){
        const p=along(axis,0,0,n*.078),w=.117-.008*n
        body.form(p,w,.086,w,bract[n%3])
      }
    }
  }
}

function groundcover(body,rnd,pick){
  const cream=new T.Color(0xfff8db)
  for(let i=0;i<13;i++)for(let j=0;j<13;j++){
    const p=v((i-6)*.295+.14*(rnd()-.5),.086+.058*rnd(),(j-6)*.295+.14*(rnd()-.5))
    const spin=TAU*rnd()
    body.form(p,.27,.14,.27,pick(clover))
    for(let k=0;k<3;k++){
      const a=spin+k*TAU/3,leaf=pick(clover)
      const base=along(p,a,0,.105),tip=along(base,a,.211,.068)
      for(const side of [-1,1]){
        const edge=along(along(base,a,.12,.041),a+side*TAU/4,.098)
        body.tri(base,edge,tip,leaf,tint(leaf,.85),tint(leaf,1.57))
      }
    }
    if(rnd()<.19){
      const top=along(p,spin,.096,.227)
      body.stem([p,top],[.016,.011],clover[0],3)
      body.form(top,.068,.065,.068,cream)
    }
  }
}

export function forestCrop(kind,body,rnd,pick){
  if(kind==='niu')coconut(body,rnd,pick)
  else if(kind==='maia')maia(body,rnd,pick)
  else if(Object.hasOwn(foliage,kind))broadleaf(kind,body,rnd,pick)
  else if(kind==='ki')cordyline(body,rnd,pick)
  else if(kind==='aalii')hopbush(body,rnd,pick)
  else if(kind==='awapuhi'||kind==='olena')rhizomes(kind,body,rnd,pick)
  else if(kind==='cover')groundcover(body,rnd,pick)
  else throw new Error('Unknown crop: '+kind)
}


// A bit per edge, clockwise from north. Restrict the horizontal checks to
// this row so a lane on the west boundary cannot meet one across the field.
export function laneMask(i,paths){
  return (paths[i-8]?1:0) | (i%8!==7&&paths[i+1]?2:0) |
    (paths[i+8]?4:0) | (i%8&&paths[i-1]?8:0)
}

const dirt=palette(0x99804b,0xc79c69,0xddb178,0xa6754e)
const grit=palette(0xe3bf89,0x957259,0x96693e,0xb18d60)
export function lane(body,rand,pick,mask){
  // At elbows both tyre tracks follow concentric arcs through the full
  // square. T and cross junctions merge the straight and turning tracks.
  const corners=[]
  for(const [x,xbit] of [[-1,8],[1,2]])for(const [z,zbit] of [[-1,1],[1,4]]){
    if(mask&xbit && mask&zbit)corners.push([2.5*x,2.5*z])
  }
  const horizontal=(mask&10)===10||mask===2||mask===8
  const vertical=(mask&5)===5||mask===1||mask===4||mask===0
  const wear=(x,z)=>{
    let center=2.5,rut=2.5
    function distance(q){
      center=Math.min(center,q)
      rut=Math.min(rut,Math.abs(q-.86))
    }
    if(horizontal)distance(Math.abs(z))
    if(vertical)distance(Math.abs(x))
    for(const [a,b] of corners)distance(Math.abs(Math.hypot(x-a,z-b)-2.5))
    return [center,rut]
  }
  const n=24,rows=[]
  for(let i=0;i<=n;i++){
    const row=[]
    for(let j=0;j<=n;j++){
      const edge=i===0||j===0||i===n||j===n
      const x=5*i/n-2.5+(edge?0:(rand()-.5)*.11)
      const z=5*j/n-2.5+(edge?0:(rand()-.5)*.11)
      const [center,rut]=wear(x,z)
      const p=v(x,.023+.007*Math.min(1,rut*4),z)
      const k=Math.min(1,Math.max(0,(center-1.27)*1.18))
      const color=dirt[1].clone().lerp(dirt[0],k)
        .lerp(dirt[2],Math.max(0,1-rut*1.9))
        .lerp(dirt[3],Math.max(0,1-rut*4))
        .multiplyScalar(.89+.23*rand())
      row.push({p,color})
      if(i&&j){
        const a=rows[i-1][j-1],b=rows[i-1][j],c=row[j-1]
        body.tri(a.p,b.p,p,a.color,b.color,color)
        body.tri(p,c.p,a.p,color,c.color,a.color)
      }
    }
    rows.push(row)
  }
  for(let i=0;i<109;i++){
    const x=rand()*4.8-2.4,z=rand()*4.8-2.4
    const p=v(x,.033,z),spin=rand()*TAU
    const [center,rut]=wear(x,z)
    if(rut>.53&&center>1.55&&i%3===0){
      for(let j=0;j<3;j++)body.tri(p,along(p,spin,.036),along(p,spin+j*2,.053,.10),pick(stems))
    }else if(i%8===0)body.form(p,.046,.029,.052,pick(grit))
    else body.tri(along(p,spin,.074),along(p,spin+1.57,.023),along(p,spin-1.57,.023),pick(grit))
  }
}
