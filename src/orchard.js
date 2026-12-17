import {entry,cells} from './model.js'
import {pruneDefaults} from './growth.js'
import {isCrown,specs} from './species.js'

export const colors=['#b5db58','#48d6aa','#49bce6','#ffcc54','#c896fa']
export const designs=[
 ['Canopy rows','Eight ʻulu, a north–south lane and early ʻuala between the rows. Beds retire after year 5.'],
 ['Food forest','Early beds give way to cacao, turmeric and ginger. Check water access for the two loʻi. Pruning keeps harvest trees lower.'],
 ['Grazing alleys','Two bands of guarded ʻulu and a central access lane. The southern paddock excludes the lane and companion plants.'],
 ['Native edges','Koa and ʻaʻaliʻi on the boundary, with four upper and four lower woody genera across the field.']
]
// Each map cell has a single long-term use and can host one earlier crop.
const maps=[
 ['U . U . / U . U','s s s s / s s s','. . . . / . . .','. . . . / . . .','s s s s / s s s','U . U . / U . U'],
 ['K a U g / U i N','i c . s / c . a','U l m c / A o U','s l i . / . h n','U . h c / U . U','a m s a / i o N'],
 ['K a U . U . a K','c h i g h i n c','U . U . . U . U','/ / / / / / / /','. . . . . . . .','U . U . . U . U'],
 ['K a U i / A n N','i c a n / i c a','A n N c / U a K','a i m a / c i n','U c A n / N c U','K a i c / a n K']
]
const codes={l:'kalo',U:'ulu',K:'koa',N:'niu',A:'avocado',m:'maia',c:'cacao',n:'noni',a:'aalii',i:'ki',g:'awapuhi',h:'cover',o:'olena',s:'uala','/':'path'}
export function template(index){
 const plan=maps[index].join(' ').split(' ').map(k=>{
  if(k==='.')return null
  const p=entry(codes[k])
  if(index===0&&k==='s')p.end=5
  if(index===1){
   if(k==='U'||k==='A')p.prune=pruneDefaults(p.kind)
   if(['c','g','o'].includes(k))return {...entry(k==='g'?'cover':'uala'),end:3,next:{...p,start:4}}
  }
  return p
 })
 return plan
}
export function applyDesign(state,side,index){
 state.plans[side]=template(index)
 const l=state.field.layouts[side]
 delete l.care
 l.mask=cells.map(({r})=>index===2&&r>=4)
 l.guard=true
}
export function forestExample(start){
 const d=start()
 applyDesign(d,0,0);applyDesign(d,1,1)
 return d
}

export function siteAdvice(kind,profile,d){
 const sp=specs[kind],checks=[]
 if(kind==='path')return ['Walk the route and check turning space and overhead clearance.']
 if(d&&d.kind===kind&&d.lightFactor<1)checks.push(`${d.sun.toFixed(1)} h of direct sun falls below the ${sp.sun} h example.`)
 if(kind==='kalo')checks.push('Confirm a reliable water source and outlet for the flooded loʻi.')
 if(profile){
  const rain=profile.r?.annual,elev=profile.t?.z,drain=profile.s?.drainage
  if(profile.water)checks.push('The soil survey maps water here. Check the pin.')
  if(isCrown(kind)&&profile.rock)checks.push('Verify depth to rock for roots.')
  if(rain==null||elev==null||!drain)checks.push('Some mapped site information is missing.')
  if(rain!=null&&(rain<sp.rain[0]||rain>sp.rain[1]))checks.push(`${rain>sp.rain[1]?'Check excess rain':'Check irrigation'} at ${Math.round(rain)} mm/yr`)
  if(elev!=null&&elev>sp.elev)checks.push(`Check temperature at ${Math.round(elev)} m elevation.`)
  if(sp.drain&&/poor|slow/i.test(drain||''))checks.push('Confirm root-zone drainage in the mapped soil.')
 }else checks.push('Drop a pin for rain, elevation and drainage checks.')
 return checks
}
// Compare a centred equipment corridor to the plan view of every crown.
// At bends use both axes. Only edge-connected components are accessible.
export function access(a,width=3){
 const lanes=a.details.filter(d=>d?.kind==='path')
 const crowns=a.details.filter(d=>d&&isCrown(d.kind))
 const connected=new Set(lanes.filter(d=>[0,5].includes(d.r)||[0,7].includes(d.c)).map(t=>t.id))
 const adj=(a,b)=>Math.abs(a.c-b.c)+Math.abs(a.r-b.r)===1
 for(const id of connected)for(const d of lanes)if(adj(cells[id],d))connected.add(d.id)
 return lanes.map(d=>{
  const near=lanes.filter(t=>adj(d,t)),cross=near.some(t=>d.r===t.r),along=near.some(t=>d.c===t.c)
  const conflict=crowns.filter(t=>{
   const dist=(x,z)=>Math.hypot(Math.max(0,Math.abs(t.x-d.x)-x),Math.max(0,Math.abs(t.z-d.z)-z))
   return (cross||!along)&&dist(2.5,width/2)<t.radius||(along||!cross)&&dist(width/2,2.5)<t.radius
  })
  return {...d,connected:connected.has(d.id),conflict}
 })
}
export function tasks(rows){
 return rows.map((a,j)=>{
  const items={plant:[],finish:[],cut:[],regrow:[],storm:[],shade:[]}
  for(const d of a.details)if(d){
   if(d.age===1)items.plant.push(d)
   if(d.end===a.year)items.finish.push(d)
   if(d.pruned)items.cut.push(d)
   if(d.lastCut>0&&!d.pruned&&a.year-d.lastCut<3)items.regrow.push(d)
   if(a.outcomes?.[d.id]&&(a.damage[d.id]>0||a.outcomes[d.id].lost))items.storm.push(d)
   if(d.lightFactor<1)items.shade.push(d)
  }
  return items
 })
}
