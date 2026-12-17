// Solar time on the 15th of each month. x east, -z north, y up.
// Opaque crown ellipsoids. Cast rays from each cell centre and crop top.
import {specs,isCrown} from './species.js'
const rad=Math.PI/180,days=[15,46,74,105,135,166,196,227,258,288,319,349]
const cache=new Map()
export function sunPath(lat,month){
 const phi=lat*rad,dec=23.45*rad*Math.sin(2*Math.PI*(284+days[month])/365)
 const c=Math.cos(phi),s=Math.sin(phi),cd=Math.cos(dec),sd=Math.sin(dec),rays=[]
 for(let i=0;i<48;i++){
  const h=(i/2+.25-12)*15*rad,cy=Math.cos(h)*cd,y=s*sd+c*cy
  if(y>0)rays.push({x:-cd*Math.sin(h),y,z:s*cy-c*sd})
 }
 return rays
}
function measure(lat,trees,details){
 const months=[]
 for(let m=0;m<12;m++){
  const rays=sunPath(lat,m),hours=rays.length/2
  const blockers=trees.map(t=>{
   const half=t.height*(specs[t.kind].form==='palm'?.16:.35)
   return {...t,y:t.height-half,k:t.radius**2/(half*half),r:t.radius*t.radius}
  })
  function duration(x,y,z){
   let total=0
   const near=[]
   for(const b of blockers){
    if(b.height<=y)continue
    const dx=b.x-x,dz=b.z-z,dy=b.y-y
    near.push({dx,dz,dy:dy*b.k,k:b.k-1,D:dx*dx+dz*dz+dy*dy*b.k-b.r})
   }
   ray:for(const r of rays){
    for(const b of near){
     const dot=b.dx*r.x+b.dz*r.z+b.dy*r.y
     if(b.D<=0||dot>0&&dot*dot>=b.D*(1+r.y*r.y*b.k))continue ray
    }
    total+=.5
   }
   return total
  }
  const ground=[],top=[]
  for(let i=0;i<48;i++)ground.push(duration((i%8-3.5)*5,0,(Math.floor(i/8)-2.5)*5))
  for(const t of details)if(t)top[t.id]=duration(t.x,t.height,t.z)
  months.push({hours,ground,top})
 }
 return months
}
export function sunlight(a,latitude=19.7){
 const details=a.details,lat=latitude??19.7,trees=a.details.filter(t=>t&&isCrown(t.kind))
 // Include bed tops in the cache key since the receiver changes with crop.
 const key=lat+'|'+a.details.map(t=>t&&[t.kind,t.height,t.radius].join('/')).join(',')
 let seasons=cache.get(key)
 if(!seasons){
  seasons=measure(lat,trees,details)
  for(const m of seasons){
   for(const t of a.details)if(t&&m.top[t.id]===undefined)m.top[t.id]=m.ground[t.id]
  }
  if(cache.size>=120)cache.delete(cache.keys().next().value)
  cache.set(key,seasons)
 }
 const mean=(key,id)=>seasons.reduce((n,m)=>n+m[key][id],0)/12
 for(const d of a.details)if(d){
  d.sun=mean('top',d.id)
  d.lightFactor=specs[d.kind].sun?Math.min(1,d.sun/specs[d.kind].sun):1
 }
 return {lat,seasons,ground:seasons[0].ground.map((_,i)=>mean('ground',i)),hours:seasons.reduce((n,m)=>n+m.hours,0)/12}
}
