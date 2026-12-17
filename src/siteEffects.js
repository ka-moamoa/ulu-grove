// Field screening at the native scale of the available elevation grid.
// Store the small, wind-independent sample in a plan so playback and edits
// don't depend on network access or repeat the pin lookup.
import {cells} from './model.js'
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n))
const mean=list=>list.reduce((a,b)=>a+b,0)/list.length
const drainage=new Map([
 ['excessively drained',0],['somewhat excessively drained',.15],['well drained',.30],
 ['moderately well drained',.5],['somewhat poorly drained',.70],
 ['poorly drained',.85],['very poorly drained',1]
])
const neighbors=[-1,0,1].flatMap(i=>[-1,0,1].map(j=>[i,j,Math.hypot(i,j)])).filter(a=>a[2])

// Distribute an equal unit at every valid point to lower neighbors in
// proportion to downhill gradient. No manufactured routes across flats,
// sinks or missing land. This is a finite local contributing-area proxy.
export function route(heights,n){
 const acc=heights.map(z=>z==null?0:1)
 const order=heights.map((_,i)=>i).filter(i=>acc[i]).sort((a,b)=>heights[b]-heights[a])
 for(const i of order){
  const lower=[]
  let sum=0
  for(const [x,z,d] of neighbors){
   const j=i+z*n+x
   if(i%n+x<0||i%n+x>=n||heights[j]==null||heights[j]>=heights[i])continue
   const slope=(heights[i]-heights[j])/d
   sum+=slope
   lower.push([j,slope])
  }
  for(const [j,s] of lower)acc[j]+=acc[i]*s/sum
 }
 return acc
}

export function sampleGround(atlas,p,fine){
 const {lat,lon}=p.pin,dx=111320*Math.cos(lat*Math.PI/180),dz=110700
 const at=(fn,x,z)=>fn(lat-z/dz,lon+x/dx)
 const coarse=(la,lo)=>atlas.terrain(la,lo)?.z??null
 // Center the mesh on the pin. If the fine grid misses even one of the
 // central nodes, use the same coarser grid throughout the analysis.
 const fineOk=fine&&Array.from({length:49},(_,i)=>at(fine,(i%7-3)*10,(Math.floor(i/7)-3)*10)).every(Number.isFinite)
 const resolution=fineOk?10:30,m=120/resolution,n=m*2+1
 const h=Array.from({length:n*n},(_,i)=>at(fineOk?fine:coarse,(i%n-m)*resolution,(Math.floor(i/n)-m)*resolution))
 const acc=route(h,n)
 let partial=h.some(v=>v==null)||!p.r||!p.w
 function sample(values,x,z){
  const u=m+x/resolution,v=m+z/resolution
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=i+j*n
  if([k,k+1,k+n,k+n+1].some(id=>h[id]==null))return null
  return (values[k]*(1-a)+values[k+1]*a)*(1-b)+(values[k+n]*(1-a)+values[k+n+1]*a)*b
 }
 const heights=cells.map(c=>sample(h,c.x,c.z))
 const valid=heights.filter(Number.isFinite)
 const average=valid.length?mean(valid):p.t.z
 const rainfall=p.r?clamp(p.r.annual/5000):.5
 const wet=[],east=[],south=[],rise=[]
 const areas=cells.map(c=>sample(acc,c.x,c.z))
 const knownAreas=areas.filter(Number.isFinite)
 const fallbackArea=knownAreas.length?mean(knownAreas):1
 const soils=cells.map(c=>drainage.get(at(atlas.soil,c.x,c.z)?.drainage?.toLowerCase()))
 const knownDrain=soils.filter(Number.isFinite)
 const fallbackDrain=knownDrain.length?mean(knownDrain):.5
 for(const {id,x,z} of cells){
  const drain=soils[id]
  if(drain==null)partial=true
  const d=resolution
  const gradient=(a,b)=>a==null||b==null?0:Math.round(1000*(a-b)/(2*d))||0
  const e=gradient(sample(h,x+d,z),sample(h,x-d,z)),s=gradient(sample(h,x,z+d),sample(h,x,z-d))
  const rel=(heights[id]??average)-average
  east.push(e);south.push(s);rise.push(Math.round(rel*100)||0)
  const contributing=areas[id]??fallbackArea
  const flow=clamp(Math.log(contributing)/Math.log(32))
  const low=clamp(.5-rel/3)
  const slow=1/(1+Math.hypot(e,s)/50)
  // Bounded scenario scores, never a probability of saturation.
  const terrain=.45*flow+.35*low+.20*slow
  const context=.5*rainfall+.5*(drain??fallbackDrain)
  wet.push(Math.round(500*context*(.2+terrain)))
 }
 return {resolution,partial,wet,rise,east,south,p90:p.w?Math.round(100*p.w.p90):null}
}

// An incoming wind faces downslope on an exposed hillside. Use the
// incidence angle on the terrain normal relative to a level surface.
// The 6° convention follows Ibanez et al. (2024). The scaling is ours.
const cache=new WeakMap()
export function screen(g,from){
 const last=cache.get(g)
 if(last&&last.from===from)return last
 const rad=Math.PI/180,a=from*rad,sin=Math.sin(6*rad),cos=Math.cos(6*rad)
 const wind=g.p90==null ? .5 : clamp(g.p90/1000)
 const gust=cells.map(({id})=>{
  const x=g.east[id]/1000,z=g.south[id]/1000
  const facing=from==null?0:(sin+cos*(z*Math.cos(a)-x*Math.sin(a)))/Math.hypot(1,x,z)-sin
  const position=clamp(g.rise[id]/150,-1,1)
  const exposed=clamp(.4+2.4*facing+.30*position)
  return Math.round(500*(.5+.5*wind)*exposed)
 })
 const peak=list=>list.indexOf(Math.max(...list))
 const gustCell=peak(gust),wetCell=peak(g.wet)
 const factors=list=>{const max=Math.max(...list);return list.map(x=>max?x/max:0)}
 const result={from,gust:factors(gust),wet:factors(g.wet),patches:{
  gustCell,wetCell,gust:Math.round(gust[gustCell]/10),wet:Math.round(g.wet[wetCell]/10),radius:17
 }}
 cache.set(g,result)
 return result
}

export function cleanGround(g,check,num,bool){
 check(g&&[10,30].includes(g.resolution))
 const list=(values,lo,hi)=>{
  check(Array.isArray(values)&&values.length===48)
  return Array.from(values,n=>num(n,lo,hi))
 }
 return {resolution:g.resolution,partial:bool(g.partial),wet:list(g.wet,0,600),
  rise:list(g.rise,-500000,500000),east:list(g.east,-250000,250000),south:list(g.south,-250000,250000),
  p90:g.p90===null?null:num(g.p90,0,10000)}
}
