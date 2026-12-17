import {cleanGround,screen} from './siteEffects.js'
import {cleanBudget,budgetYears} from './budgetEngine.js'
import {cleanEcology} from './ecologyModel.js'
import {isCrown,isBed} from './species.js'
import {plantAt,cells,loiCount,parse,initial,run,evaluate,table,entry} from './model.js'
import {sampleTree,riskDefaults,patchDefaults,localGust,localWet,patchField} from './stormRisk.js'
import {riskSummary} from './riskSummary.js'
import wind from '../data/wind.json' with {type:'json'}
import mini from '../weather/hone.json' with {type:'json'}
import {stormRain} from '../atlas/wind/stormRain.js'
import {windEvent} from '../atlas/wind/wind.js'
export const sites=[
 {id:'PHTO',name:'Hilo',lat:19.7203,lon:-155.0485,m:11},
 {id:'PHKO',name:'Kona',lat:19.7388,lon:-156.0456,m:13},
 {id:'PHSF',name:'Bradshaw',lat:19.76,lon:-155.5538,m:1887}
]
// Keep the original four IDs stable for saved plans. Pinned forecasts are optional.
export const eventNames=['Iselle · 2014','Hone · 2024','Hone · WeatherNext 2 Mini','Custom wind']
const pinNames=['Iselle · Pin WRF 2014','Hone · Pin WRF 2024']
export const eventName=w=>eventNames[w.event]??pinNames[w.event-4]
function validPin(p){
 return p!==null && typeof p==='object' && !Array.isArray(p) &&
  Number.isFinite(p.lat)&&p.lat>=18.87&&p.lat<=20.30&&
  Number.isFinite(p.lon)&&p.lon>=-156.10&&p.lon<=-154.78
}
function atPin(pin,event){
 if(!validPin(pin))return null
 const frames=windEvent(pin.lat,pin.lon,event-4)
 return frames?.length===24?frames:null
}
export function eventOptions(w){
 const labels=eventNames.slice()
 if(w.pin)pinNames.forEach((label,i)=>{
  if(atPin(w.pin,i+4))labels[i+4]=label
 })
 return labels
}
export const compass=['North','East','South','West']
export const lengths=[40,30,40,30]
export const labels=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW']
export const card=d=>labels[Math.round(d/22.5)%16]
export const paddock=side=>cells.map(c=>side==='south'?c.r>=4:side==='north'?c.r<2:false)
export const design=i=>({edges:i===0?[0,1,0,0]:[0,0,0,0],height:3,guard:true,mask:paddock('south')})
export const animals=()=>({species:'sheep',size:5,kg:50,days:2,milk:false,forage:null})
// Opt-in planning assumptions. Do not attach these to older saved plans.
export const autoDefaults={limit:70,replant:1,canopy:15,fail:0}
export const storm=()=>({event:0,station:0,grid:0,member:0,bearing:90,speed:30,reduction:30,loss:25,apply:0})
export const experiment=()=>({layouts:[design(0),design(1)],herd:animals(),weather:storm()})
export const start=()=>({...initial(),field:experiment()})
// Isolate row orientation by giving both plans the same age structure and beds.
export function edgeTrial(){
 const d=start()
 d.plans[1]=structuredClone(d.plans[0])
 d.field.layouts[0].height=d.field.layouts[1].height=8
 d.field.layouts[1].edges=[0,0,1,0]
 return d
}
// Fictional field at the public Nāʻālehu town shortcut. A year-six planting
// illustrates a tree that was absent when the wind crossed both plots.
export function naalehuExample(){
 const d=start()
 d.site.fill(0)
 d.plans[0][1]=entry('uala')
 d.plans[1][1]=entry('ulu',6)
 const [a,b]=d.field.layouts
 a.height=b.height=8
 a.edges=[0,0,0,0]
 b.edges=[1,1,0,0]
 Object.assign(d.field.weather,{event:4,station:2,apply:5,recovery:3,pin:{lat:19.064,lon:-155.583}})
 return d
}
// Version 1 orchard files have no field extension. Validate every new input before storage.
export function restore(raw){
 const d=parse(raw)
 if(raw.budget!==undefined)d.budget=cleanBudget(raw.budget)
 if(raw.ecology!==undefined)d.ecology=cleanEcology(raw.ecology)
 if(raw.field===undefined)return {...d,field:experiment()}
 const {layouts,herd,weather}=raw.field
 function check(ok){if(!ok)throw Error('Invalid field settings.')}
 function num(v,min,max){check(Number.isInteger(v)&&v>=min&&v<=max);return v}
 function bool(v){check(typeof v==='boolean');return v}
 function record(v){return v&&typeof v==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(v))}
 check(Array.isArray(layouts)&&layouts.length===2)
 const plans=layouts.map(l=>{
  check(Array.isArray(l.edges)&&l.edges.length===4&&Array.isArray(l.mask)&&l.mask.length===48)
  const layout={edges:l.edges.map(v=>num(v,0,1)),height:num(l.height,1,10),guard:bool(l.guard),mask:l.mask.map(bool)}
  if(Object.hasOwn(l,'care')){
   check(record(l.care))
   layout.care={}
   for(const [key,action] of Object.entries(l.care)){
    const id=num(Number(key),0,cells.length-1)
    check(String(id)===key&&record(action)&&Object.keys(action).length===1)
    const [kind]=Object.keys(action)
    check(kind==='years'||kind==='replant')
    layout.care[id]={[kind]:num(action[kind],kind==='years'?1:0,5)}
   }
  }
  return layout
 })
 const {species,size,kg,days,milk,forage}=herd
 check(['sheep','cattle'].includes(species))
 const {event,station,member,bearing,speed,reduction,loss,apply,pin}=weather
 const weatherPlan={grid:num(weather.grid??0,0,4),event:num(event,0,5),station:num(station,0,2),member:num(member,0,3),bearing:num(bearing,0,360),speed:num(speed,0,120),reduction:num(reduction,0,75),loss:num(loss,0,100),apply:num(apply,0,10)}
 // Older plans only applied a loss in the storm year. Keep their original
 // shape on round trips and interpret a missing recovery duration as one.
 if(weather.recovery!==undefined)weatherPlan.recovery=num(weather.recovery,1,5)
 if(Object.hasOwn(weather,'auto')){
  const a=weather.auto
  check(record(a))
  const chance=Object.hasOwn(a,'seed'),schema=chance?riskDefaults:autoDefaults
  const patches=chance&&Object.hasOwn(a,'patches')
  check(Object.keys(a).length===Object.keys(schema).length+Number(patches)&&Object.keys(schema).every(k=>Object.hasOwn(a,k)))
  const rule=chance?{seed:num(a.seed,1,999999),midpoint:num(a.midpoint,20,200),replace:num(a.replace,0,100)}:{limit:num(a.limit,1,160)}
  weatherPlan.auto={...rule,replant:num(a.replant,0,5),canopy:num(a.canopy,0,40),fail:num(a.fail,0,160)}
  if(patches){
   const p=a.patches
   check(record(p)&&Object.keys(p).length===Object.keys(patchDefaults).length)
   weatherPlan.auto.patches={gust:num(p.gust,0,80),wet:num(p.wet,0,60),radius:num(p.radius,5,40),gustCell:num(p.gustCell,0,47),wetCell:num(p.wetCell,0,47)}
  }
 }
 if(pin!==undefined){
  check(pin===null||validPin(pin))
  weatherPlan.pin=pin===null?null:{lat:pin.lat,lon:pin.lon}
 }
 if(event>=4)check(atPin(weatherPlan.pin,event))
 if(Object.hasOwn(weather,'ground')){
  check(weatherPlan.pin&&record(weather.ground))
  weatherPlan.ground=cleanGround(weather.ground,check,num,bool)
 }
 if(Object.hasOwn(weather,'mapped')){
  check(record(weather.mapped)&&weatherPlan.ground&&weatherPlan.auto?.patches)
  useScreen(weatherPlan)
  const angle=weather.mapped.from
  check(angle===weatherPlan.mapped.from||Number.isFinite(angle)&&weatherPlan.mapped.from!==null&&Math.abs(angle-weatherPlan.mapped.from)<1e-8)
 }
 return {...d,field:{layouts:plans,herd:{species,size:num(size,1,100),kg:num(kg,1,1500),days:num(days,1,30),milk:bool(milk),forage:forage===null?null:num(forage,0,20000)},weather:weatherPlan}}
}
// UH CTAHR, PRM-4, table 1. Dry matter fraction of live weight per day.
export const intake=h=>h.species==='sheep'?(h.milk?.04:.017):(h.milk?.026:.020)
export function visit(a,layout,herd){
 const {mask,guard}=layout
 const trees=a.details.filter(d=>d&&isCrown(d.kind))
 const flags=cells.map(({id})=>{
  const p=a.details[id]
  if(!mask[id])return 'outside'
  if(!p)return 'grass'
  if(p.kind!=='ulu')return 'bed'
  if(guard)return 'guard'
  return p.age<=4?'defer':'trunk'
 })
 const used=flags.map(k=>!['outside','bed'].includes(k))
 const allowed=used.slice()
 const fences=[],visited=new Set()
 let groups=0,closed=0
 const neighbors=({r,c,id})=>[r===0?-1:id-8,c===7?-1:id+1,r===5?-1:id+8,c===0?-1:id-1]
 for(const cell of cells){
  if(!used[cell.id])continue
  neighbors(cell).forEach((j,side)=>{if(!used[j])fences.push([cell.id,side])})
  if(visited.has(cell.id))continue
  groups++
  const q=[cell.id];visited.add(cell.id)
  for(const i of q)for(const j of neighbors(cells[i]))if(used[j]&&!visited.has(j)){q.push(j);visited.add(j)}
  if(q.some(i=>flags[i]==='defer')){for(let i of q)allowed[i]=false;closed++}
 }
 let area=0,under=0
 const perCell=Array(48).fill(0)
 // Reserve a 2 × 2 m guard square or 1 × 1 m trunk square around every included ʻulu.
 for(const {x,z,id} of cells){
  if(!allowed[id])continue
  for(let ix=0;ix<20;ix++)for(let iz=0;iz<20;iz++){
   const dx=(ix-9.5)/4,dz=(iz-9.5)/4
   if(a.details[id]&&Math.max(Math.abs(dx),Math.abs(dz))<(guard?1:.5))continue
   area+=1/16;perCell[id]+=1/16
   if(trees.some(t=>(x+dx-t.x)**2+(z+dz-t.z)**2<t.radius**2))under+=1/16
  }
 }
 const demand=herd.size*herd.kg*herd.days*intake(herd)
 const count=k=>flags.filter(f=>f===k).length
 return {flags,fences,groups,closed,area,under,allowed,perCell,demand,guards:count('guard'),deferred:count('defer'),trunks:count('trunk'),beds:count('bed'),length:fences.length*5,
  supply:herd.forage===null?null:area*herd.forage/10000,needed:area?demand*10000/area:null}
}
export function pointFor(w){
 if(w.grid)return mini.points[w.grid-1]
 const s=sites[w.station]
 return mini.points.find(p=>p.lat===Math.round(s.lat)&&p.lon===Math.round(s.lon))
}
export function sampleSeries(w){
 const frames=regionalSeries(w)
 if(!w.auto?.patches)return frames
 const index=peakIndex(frames)
 return frames.map((f,i)=>i===index?{...f,burst:true}:f)
}
function regionalSeries(w){
 if(w.event<2){
  const ev=w.event?'hone':'iselle'
  const midnight=Date.parse(w.event?'2024-08-25T00:00Z':'2014-08-08T00:00Z')
  return wind[ev][sites[w.station].id].map(([min,from,kt,gust])=>({utc:midnight+min*60000,from,kt,gust}))
 }
 if(w.event===3)return [{utc:null,from:w.bearing,kt:w.speed,gust:null}]
 if(w.event>=4){
  const frames=atPin(w.pin,w.event)
  if(!frames)throw Error('Select a mapped pin for this wind replay.')
  return frames
 }
 return pointFor(w).members[w.member].map(([lead,u,v,mm])=>({
  utc:Date.parse(mini.init)+lead*3600000,from:(Math.atan2(-u,-v)*180/Math.PI+360)%360,kt:Math.hypot(u,v)*3600/1852,mm,gust:null}))
}
export const peakIndex=frames=>frames.reduce((i,d,j)=>d.kt>frames[i].kt||d.kt===frames[i].kt&&d.gust>frames[i].gust?j:i,0)
// Read the incoming vector before layout-specific shelter. Rebuild the
// two surfaces on wind changes. Layouts, seed and timeline never move them.
export function useScreen(w){
 const frames=sampleSeries(w),hour=peakIndex(frames),peak=frames[hour]
 const from=peak.kt>0?peak.from:null
 const rainMm=w.event>=4?stormRain(w.pin.lat,w.pin.lon,w.event-4,hour):null
 const shape=screen(w.ground,from)
 w.mapped={from,rainMm}
 w.auto.patches={...shape.patches}
 // The archived grid supplies one regional amount for the prior day.
 // Keep the within-field pattern fixed and vary only its maximum.
 if(rainMm!=null){
  const factor=.65+.70*Math.min(1,rainMm/100)
  w.auto.patches.wet=Math.min(60,Math.round(shape.patches.wet*factor))
 }
 if(!peak.kt)w.auto.patches.gust=0
 return shape
}
export function hst(ms){
 if(ms===null)return 'Single direction'
 const t=new Date(ms-10*3600000).toISOString()
 return 'Aug '+Number(t.slice(8,10))+' · '+t.slice(11,16)+' HST'
}
// Meteorological direction is FROM true north, clockwise. World x is east, z is south.
// Intersect the upwind ray with the finite field boundary. No shelter around a corner.
export function intercept({x,z},from){
 const r=from*Math.PI/180,u=Math.sin(r),v=-Math.cos(r)
 const tx=Math.abs(u)<1e-8?Infinity:((u>0?20:-20)-x)/u
 const tz=Math.abs(v)<1e-8?Infinity:((v>0?15:-15)-z)/v
 return tx<tz?{side:u>0?1:3,distance:tx,normal:Math.abs(u)}:{side:v>0?2:0,distance:tz,normal:Math.abs(v)}
}
// A teaching profile anchored at USDA's 2–5 H band and 10 H practical reach.
// Interpolation, incidence, short-row and height penalties are explicit design assumptions.
export function shelter(cell,from,layout,target=0){
 return rowShelter(intercept(cell,from),layout,target)
}
function rowShelter({side,distance,normal},layout,target){
 const H=layout.height
 if(!layout.edges[side]||target>=H)return 0
 const h=distance/H,reach=h<2?.5+h/4:h<=5?1:Math.max(0,(10-h)/5)
 return reach*normal*Math.min(1,lengths[side]/(11*H))*Math.min(1,1-target/H)
}
export const treeHeight=t=>t.height??6.5*(.1+.9*t.radius/4)
// A scenario rule for the strongest upstream crown. Use the trees present
// at impact for every sample, even if the model later marks some as lost.
// Reach tapers over 6 blocker heights. Half-width grows by 0.1 m per metre.
function canopyShelter(t,height,trees,u,v,maximum){
 let canopyPct=0,blocker=null
 for(const other of trees){
  const dx=other.x-t.x,dz=other.z-t.z
  const d=dx*u+dz*v
  if(d<=1e-8)continue
  const x=Math.abs(dx*v-dz*u),width=other.radius+.1*d
  if(x>=width)continue
  const H=treeHeight(other)
  if(d>=6*H)continue
  const pct=maximum*(1-x/width)*(1-d/(6*H))*Math.min(1,H/height)*Math.min(1,other.radius/4)
  if(pct>canopyPct){canopyPct=pct;blocker=other.id}
 }
 return {canopyPct,blocker}
}
const rowFails=(l,w,frame)=>w.auto?.fail>0&&frame.kt>=w.auto.fail&&l.edges.some(Boolean)
export function frameImpact(a,l,w,frame,pasture,failed=false){
 const active=frame.kt>0&&!failed&&!rowFails(l,w,frame)
 const band=cells.map(c=>active?shelter(c,frame.from,l):0)
 const tree=[];let grazing=0,bed=0
 for(const c of cells){
  if(band[c.id]>0){
   grazing+=pasture.perCell[c.id]
   if(isBed(a.details[c.id]?.kind))bed+=16
  }
 }
 const trees=a.details.filter(t=>t?.kind==='ulu')
 const shelterTrees=a.details.filter(t=>t&&isCrown(t.kind))
 const angle=frame.from*Math.PI/180,u=Math.sin(angle),v=-Math.cos(angle)
 for(const t of trees){
  const height=treeHeight(t),ray=intercept(t,frame.from)
  const fraction=active?rowShelter(ray,l,height):0,rowPct=fraction*w.reduction
  const {canopyPct,blocker}=frame.kt&&w.auto?.canopy?canopyShelter(t,height,shelterTrees,u,v,w.auto.canopy):{canopyPct:0,blocker:null}
  const boost=frame.burst&&w.auto?.patches?localGust(w,t.id):0
  const base=frame.kt*(1-rowPct/100)*(1-canopyPct/100)
  const kt=base*(1+boost)
  tree.push({id:t.id,fraction,kt,height,rowPct,canopyPct,blocker,edge:ray.side,distance:ray.distance,base,boost})
 }
 return {band,tree,grazing,bed,hit:tree.filter(t=>t.fraction>0).length}
}
export const lossFraction=(kt,w)=>Math.min(1,(w.loss/100)*(kt/30)**2)
export const cropShock=(kt,w,id)=>w.auto?.seed?sampleTree(kt,w,id).shock:lossFraction(kt,w)
const treeBaseline=t=>t?.baseLb??t?.lb??0
export function eventImpact(a,l,w,frames=sampleSeries(w),g=visit(a,l,animals())){
 const peaks=Array(48).fill(0),noRow=Array(48).fill(0)
 const worst=Array(48).fill(null),crossing=Array(48).fill(-1)
 const patch=w.auto?.patches?{basePeaks:Array(48).fill(0),atPeak:Array(48).fill(0)}:null
 const peakAt=patch?peakIndex(frames):-1
 let open=0,failureIndex=-1
 for(const [index,frame] of frames.entries()){
  open=Math.max(open,frame.kt)
  if(failureIndex===-1&&rowFails(l,w,frame))failureIndex=index
  const failed=failureIndex!==-1
  const obs=patch&&!frame.burst&&index===peakAt?{...frame,burst:true}:frame
  for(const t of frameImpact(a,l,w,obs,g,failed).tree){
   const {id,kt,height,edge,distance,rowPct,canopyPct,blocker}=t
   if(patch){
    patch.basePeaks[id]=Math.max(patch.basePeaks[id],t.base)
    if(index===peakAt)patch.atPeak[id]=t.base
   }
   if(!worst[id]||kt>peaks[id]){
    peaks[id]=kt
    worst[id]={index,from:frame.from,open:frame.kt,kt,height,edge,distance,rowPct,canopyPct,blocker,failed}
    if(patch)Object.assign(worst[id],{boost:t.boost,weakening:localWet(w,id)})
   }
   if(w.auto&&crossing[id]===-1&&(w.auto.seed?sampleTree(kt,w,id).kind==='lost':kt>=w.auto.limit))crossing[id]=index
   // The strongest no-row wind can occur at a different time or bearing.
   noRow[id]=Math.max(noRow[id],frame.kt*(1+t.boost)*(1-canopyPct/100))
  }
 }
 // A fresh-event preview, before any grower overrides. A full crop loss
 // alone does not imply structural failure. Reuse the same draw without rows.
 const cost=(kt,id)=>treeBaseline(a.details[id])*(kt>=w.auto?.limit?1:cropShock(kt,w,id))
 const costs=peaks.map(cost)
 const lost=costs.reduce((a,b)=>a+b,0)
 const base=a.potential??a.base??a.lb
 const bare=w.auto?noRow.reduce((sum,kt,id)=>sum+cost(kt,id),0):base*lossFraction(open,w)
 return {open,peaks,costs,lost,bare,remaining:base-lost,worst,crossing,failureIndex,...patch}
}

// Applied plans have adjusted tree yields, while the independent comparison
// trial keeps baseline tree details for its renderer. Both charge losses once.
export function stormPenalty(a,damage){
 let lost=0
 for(const t of a.details)if(t?.kind==='ulu')lost+=treeBaseline(t)*damage[t.id]
 return Math.min(lost,a.potential??a.base??a.lb)
}

// Only the cohort present at impact can have a treatment. A stale instruction
// on an empty cell, bed or later planting must never change that planting.
function careFor(plan,layout,year){
 if(!year||!layout.care)return []
 return Object.entries(layout.care)
  .filter(([id])=>plantAt(plan[id],year)?.kind==='ulu')
  .map(([id,action])=>({id:Number(id),...action}))
}
// Retain the underlying crossing even when the grower opts to keep a tree.
// This is derived for the impact year only and never saved into layout.care.
function resolveOutcomes(a,layout,w){
 return cells.map(({id})=>{
  if(a.details[id]?.kind!=='ulu')return null
  const crossing=a.storm.crossing[id],autoLost=crossing!==-1
  const action=layout.care?.[id],manual=!!action
  const lost=manual?action.replant!==undefined:autoLost
  const replant=lost?(manual?action.replant:w.auto.replant):null
  const years=action?.years??w.recovery??1
  const sample=w.auto?.seed?sampleTree(a.storm.peaks[id],w,id):null
  return {lost,autoLost,manual,replant,years,crossing,...sample}
 })
}
const carry=(elapsed,years)=>elapsed===0?1:elapsed>0&&elapsed<years?(years-elapsed)/years:0

// Linear recovery acts on the fraction of harvest lost by each tree present
// in the storm, including nonbearing trees. A new planting inherits no damage.
// Update only fresh run() snapshots, keeping their manual setbacks intact.
export function applyRecovery(rows,w,event,year=w.apply,years=w.recovery??1,care=[]){
 const hit=event?event.peaks.map((kt,id)=>cropShock(kt,w,id)):Array(cells.length).fill(0)
 let total=0,lostTotal=0
 for(const a of rows){
  const elapsed=a.year-year
  a.carry=event?carry(elapsed,years):0
  a.damage=hit.map(f=>f*a.carry)
  if(event)for(const action of care){
   const {id}=action
   a.damage[id]=action.years!==undefined?hit[id]*carry(elapsed,action.years):Number(elapsed===0)
  }
  // The original plan is the no-storm benchmark. A gap or young replacement
  // changes the current orchard's potential before any survivor penalty.
  a.base??=a.lb
  a.baseTotal??=a.total
  a.potential=a.lb
  const penalty=stormPenalty(a,a.damage)
  a.lost=a.base-a.potential+penalty
  a.lb=a.potential-penalty
  a.total=total+=a.lb
  a.lostTotal=lostTotal+=a.lost
  a.retainedPct=a.base?100*a.lb/a.base:null
  a.retainedTotalPct=a.baseTotal?100*a.total/a.baseTotal:null
 }
 return rows
}
export function project(d){
 const {weather:w,layouts,herd}=d.field
 const frames=sampleSeries(w)
 return d.plans.map((p,i)=>{
  const rows=run(p,d.settings,d.site,w.pin?.lat),care=[]
  let later=null
  for(let j=0;j<rows.length;j++){
   // The original geometry remains intact throughout the storm. Only
   // subsequent years see missing crowns and age-one replacements.
   if(later){
    const {year,lb:base,total:baseTotal}=rows[j]
    rows[j]={...evaluate(later,year,d.settings,d.site,w.pin?.lat),base,baseTotal}
   }
   const a=rows[j]
   a.potential=a.lb
   a.grazing=visit(a,layouts[i],herd)
   // Preview the chosen weather independently in each year, even when
   // the saved plan already has an applied storm in a different year.
   a.storm=eventImpact(a,layouts[i],w,frames,a.grazing)
   if(a.year===w.apply){
    a.outcomes=resolveOutcomes(a,layouts[i],w)
    for(const [id,outcome] of a.outcomes.entries()){
     if(outcome?.lost){
      const {replant}=outcome
      care.push({id,replant})
      later??=p.slice()
      later[id]=replant?{...plantAt(p[id],w.apply),start:w.apply+replant}:null
     }else if(outcome?.manual)care.push({id,years:outcome.years})
    }
   }
  }
  applyRecovery(rows,w,w.apply?rows[w.apply-1].storm:null,w.apply,w.recovery??1,care)
  for(const a of rows)for(const t of a.details)if(t?.kind==='ulu'){
   t.baseLb=t.lb
   t.lb-=t.baseLb*a.damage[t.id]
  }
  return rows
 })
}
export function results(d,profile=null){
 const series=project(d),{herd:h,weather:w,layouts}=d.field
 const raw=table(d).split('\r\n').map(v=>v.split(','))
 raw[0].push('paddock_m2','under_crowns_m2','fence_m','guards','deferred_trees','excluded_beds','species','head','liveweight_kg','lactating','visit_days','kg_dm_needed','kg_dm_per_ha_available','kg_dm_available','event','location','member','windbreak_sides','windbreak_length_m','height_m','assumed_max_reduction_pct','assumed_loss_at_30kt_pct','applied_year','before_storm_lb','unsheltered_scenario_loss_lb','with_barrier_scenario_loss_lb','after_storm_if_applied_lb','wind_peak_kt','peak_from_deg','peak_paddock_lee_m2','peak_beds_lee_m2','peak_tree_tops_in_lee')
 const samples=sampleSeries(w),peakAt=peakIndex(samples),peak=samples[peakAt]
 raw[0].push('recovery_years','recovery_carry_fraction','actual_storm_loss_lb','actual_cumulative_storm_loss_lb','healthy_benchmark_lb','healthy_cumulative_benchmark_lb','retained_pct','cumulative_retained_pct')
 const care=d.plans.map((p,i)=>careFor(p,layouts[i],w.apply))
 const withCare=care.some(actions=>actions.length)
 if(withCare)raw[0].push('care_recovery_overrides','care_lost_trees','care_gaps','care_replacements','care_actions')
 if(w.auto)raw[0].push('auto_limit_kt','auto_replant_delay_years','auto_canopy_pct','auto_row_fail_kt','row_failure_index',
  'auto_lost_trees','auto_lost_cells','effective_lost_trees','effective_lost_cells','effective_gaps','effective_replacements','effective_replacement_cells')
 const risks=w.auto?.seed&&w.apply?series.map(rows=>riskSummary(rows,w,d.settings)):null
 if(w.auto?.seed)raw[0].push('storm_run','severe_midpoint_kt','replacement_given_severe_pct','expected_trees_lost','expected_damaged_survivors','chance_any_loss_pct','lost_count_p10','lost_count_p90','expected_ten_year_lb')
 const patches=patchField(w)
 if(patches)raw[0].push('gust_center','wet_center','radius_m','max_gust_boost_pct','max_anchorage_loss_pct','run_gust_boost_pct','run_anchorage_loss_pct','shared_chance_3plus_lost_pct','independent_chance_3plus_lost_pct','highest_risk_pair_within_10m','shared_pair_lost_pct','independent_pair_lost_pct')
 // Precise pin coordinates belong only to the user's local plan.
 const location=w.event<2?sites[w.station].id:w.event===3?'custom':
  w.event>=4?'Pinned site - archived WRF model ~6 km - no gusts in source':pointFor(w).lat+'N '+(-pointFor(w).lon)+'W'
 series.forEach((yr,i)=>yr.forEach((a,j)=>{
  const r=raw[1+i*10+j],g=a.grazing,t=a.storm,l=layouts[i]
  const at=frameImpact(a,l,w,peak,g,t.failureIndex!==-1&&t.failureIndex<=peakAt)
  // Replace the original table's tree, harvest, crown, bed and site columns
  // together so an empty square never contributes its former tree's canopy.
  r.splice(2,11,a.trees,a.lb.toFixed(2),a.total.toFixed(2),a.cover.toFixed(2),a.close,a.area,a.open,a.overlap,...a.marks.slice(1))
  r.push(g.area,g.under,g.length,g.guards,g.deferred,g.beds,h.species,h.size,h.kg,h.milk,h.days,g.demand.toFixed(2),h.forage??'',g.supply?.toFixed(2)??'',eventName(w),location,w.event===2?w.member+1:'',l.edges.map((v,k)=>v?compass[k]:'').filter(Boolean).join('+')||'None',l.edges.reduce((s,n,i)=>s+n*lengths[i],0),l.height,w.reduction,w.loss,w.apply||'',a.potential.toFixed(2),t.bare.toFixed(2),t.lost.toFixed(2),t.remaining.toFixed(2),peak.kt.toFixed(2),peak.from?.toFixed(2)??'',at.grazing,at.bed,at.hit)
  r.push(w.recovery??1,a.carry.toFixed(6),a.lost.toFixed(2),a.lostTotal.toFixed(2),a.base.toFixed(2),a.baseTotal.toFixed(2),a.retainedPct?.toFixed(2)??'',a.retainedTotalPct?.toFixed(2)??'')
  if(withCare){
   const actions=a.year>=w.apply?care[i]:[]
   const lost=actions.filter(c=>c.replant!==undefined)
   const gaps=lost.filter(c=>!a.details[c.id]).length
   const replanted=a.year>w.apply?lost.length-gaps:0
   const summary=actions.map(({id,years,replant})=>cells[id].label+' '+(years?'recover '+years+'y':replant?'replant +'+replant+'y':'leave gap'))
   r.push(actions.length-lost.length,lost.length,gaps,replanted,summary.join(' | '))
  }
  if(w.auto){
   const impact=w.apply&&a.year>=w.apply?yr[w.apply-1]:null
   const auto=cells.filter(c=>impact?.outcomes[c.id]?.autoLost)
   const lost=cells.filter(c=>impact?.outcomes[c.id]?.lost)
   const gaps=lost.filter(c=>!a.details[c.id])
   const replanted=a.year>w.apply?lost.filter(c=>a.details[c.id]):[]
   const names=list=>list.map(c=>c.label).join(' ')
   r.push(w.auto.limit??'',w.auto.replant,w.auto.canopy,w.auto.fail,impact?.storm.failureIndex??-1,
    auto.length,names(auto),lost.length,names(lost),gaps.length,replanted.length,names(replanted))
   if(w.auto.seed){
    const s=risks?.[i]
    r.push(w.auto.seed,w.auto.midpoint,w.auto.replace,s?.lost.toFixed(4),s?.damaged.toFixed(4),s?(100*s.any).toFixed(3):'',s?.low,s?.high,s?.total.toFixed(2))
    if(patches){
     const {gust,wet}=patches,p=w.auto.patches
     r.push(gust.uniform?'':gust.label,wet.uniform?'':wet.label,w.mapped?'':p.radius,p.gust,p.wet,(gust.strength*100).toFixed(2),(wet.strength*100).toFixed(2),
      s?(100*s.three).toFixed(4):'',s?(100*s.independentThree).toFixed(4):'',s?.pair?.name??'',
      s?.pair?(100*s.pair.joint).toFixed(4):'',s?.pair?(100*s.pair.independent).toFixed(4):'')
    }
   }
  }
 }))
 raw[0].push('flooded_loi_count','loi_footprint_m2','loi_water_supply')
 if(w.ground)raw[0].push('terrain_sample_m','storm_pattern','partial_inputs','wrf_rain_24h_before_peak_mm')
 raw.slice(1).forEach((row,i)=>{
  const count=loiCount(series[Math.floor(i/10)][i%10])
  row.push(count,count*16,count?'assumed flowing water':'')
  if(w.ground)row.push(w.ground.resolution,w.mapped?'site screen':patches?'manual circles':'off',w.ground.partial,w.mapped?.rainMm??'')
 })
 raw[0].push('all_crowns','access_lane_m2','pruning_visits','mean_ground_sun_h','light_shortfall_cells','revenue_usd','cost_usd','net_usd','cumulative_net_usd','labor_h','storm_net_loss_usd','pruning_equipment_usd')
 series.forEach((rows,i)=>{
  const budget=budgetYears({state:d,data:series},i)
  rows.forEach((a,j)=>{
   const b=budget[j]
   raw[1+i*10+j].push(a.woody,a.paths*25,a.details.filter(t=>t?.pruned).length,(a.light.ground.reduce((n,h)=>n+h,0)/48).toFixed(2),a.details.filter(t=>t&&t.lightFactor<1).length,...[b.revenue,b.cost,b.net,b.cumulative,b.hours,b.stormLoss,b.equipment].map(n=>n.toFixed(2)))
  })
 })
 if(profile&&w.pin){
  const {s,r,t,w:local}=profile
  raw[0].push('usgs_elevation_m','usgs_grade_pct','usgs_downhill_deg','ssurgo_survey','ssurgo_unit','ssurgo_drainage','ssurgo_available_water_0_100cm_mm','UH_Rainfall_Atlas_of_Hawaii_1978_2007_mm_yr','UH_annual_standard_error_mm','UH_driest_month_1_12','UH_driest_mm','pacioos_wrf_2023_25_mean_ms','wrf_p90_ms','wrf_strong_modal_from_deg','wrf_strong_sector_pct')
  for(const row of raw.slice(1))row.push(t.z,t.grade?.toFixed(2),t.aspect?.toFixed(1),s?.survey,s?.code,s?.drainage,s?.waterMm,r?.annual,r?.error,r?.dryMonth,r?.driest,local?.speed,local?.p90,local?.strongFrom,local?.strongShare)
 }
 return raw.map(r=>r.join(',')).join('\r\n')
}

// A geometric comparison only. Count 5 m squares reached by each single edge
// at the peak sampled wind, without weighting by harvest or claiming protection.
export function singleEdges(frame,height){
 if(!frame.kt)return [0,0,0,0]
 return compass.map((_,side)=>{
  const row={height,edges:compass.map((_,i)=>i===side)}
  return 25*cells.filter(c=>shelter(c,frame.from,row)>0).length
 })
}
