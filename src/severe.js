// This is a damage scenario, not a wind-to-mortality function. A historical
// storm, an hourly forecast or a custom speed cannot trigger tree loss here.
import {cells,run,plantAt} from './model.js'
import {restore,shelter,treeHeight,compass} from './fieldwork.js'

export const severeDefaults={year:5,years:3,height:8,edges:[0,1,0,0],bearing:90,
 lossPct:100,spared:6,failed:false,replant:1}

const blank=()=>Array(cells.length).fill(0)
const within=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b
function validate(s){
 const {year,years,height,edges,bearing,lossPct,spared,failed,replant}=s
 if(!within(year,1,10)||!within(years,1,5)||!within(height,1,10)||
  !Array.isArray(edges)||edges.length!==4||!Array.from(edges).every(k=>k===0||k===1)||
  !within(bearing,0,360)||!within(lossPct,0,100)||!within(spared,0,48)||
  typeof failed!=='boolean'||!within(replant,0,5))throw new RangeError('Invalid severe storm assumptions.')
}
// A fixed spatial permutation spreads partial losses across the plot without
// making the selected windbreak determine who would be lost in the open.
// The identity of an affected tree matters if planting ages differ.
const order=id=>(id*29+7)%48
export function damageCase(row,opts){
 validate(opts)
 const trees=row.details.filter(t=>t?.kind==='ulu').sort((a,b)=>order(a.id)-order(b.id))
 const lost=trees.slice(0,Math.round(trees.length*opts.lossPct/100))
 const weight=blank()
 for(const t of trees)weight[t.id]=shelter(t,opts.bearing,opts,treeHeight(t))
 const candidates=lost.filter(t=>weight[t.id]>1e-10).sort((a,b)=>weight[b.id]-weight[a.id])
 const saved=opts.failed?0:Math.min(opts.spared,candidates.length)
 const rescued=new Set(candidates.slice(0,saved).map(t=>t.id))
 const ids=lost.map(t=>t.id)
 const lostIds=[ids.filter(id=>!rescued.has(id)),ids]
 return {...opts,edges:opts.edges.slice(),atRisk:trees.length,eligible:candidates.length,saved,
  losses:lostIds.map(a=>a.length),lostIds,weight}
}

export function severeTrial(state,plan,opts={}){
 if(!within(plan,0,1)||!opts||typeof opts!=='object'||Array.isArray(opts))throw new RangeError('Choose a planting and storm assumptions.')
 const {care={},...input}=opts
 for(const [k,c] of Object.entries(care)){
  if(!within(+k,0,47)||!c||c.years!=null&&!within(c.years,1,5)||c.replant!=null&&!within(c.replant,0,5))throw new RangeError('Invalid tree choice.')
 }
 const choice={...severeDefaults,...input,care:structuredClone(care)}
 validate(choice)
 const {year,years,height,edges,bearing,replant}=choice
 const {plans,settings,site,field}=restore(state)
 const original=plans[plan],layout=field.layouts[plan]
 field.layouts=[{...layout,edges:edges.slice(),height},{...layout,edges:[0,0,0,0],height}]
 // Storm-year geometry is needed to show the trees falling. After the event,
 // recompute the geometry and age of each replacement from the new plan.
 const baseline=run(original,settings,site,field.weather.pin?.lat)
 const severe=damageCase(baseline[year-1],choice)
 const rows=severe.lostIds.map(ids=>{
  const gone=new Set(ids)
  const altered=original.map((p,id)=>{
   if(!gone.has(id))return p
   const delay=care[id]?.replant??replant,start=year+delay
   return delay&&start<=10?{...plantAt(p,year),start}:null
  })
  const later=run(altered,settings,site,field.weather.pin?.lat)
  let total=0,lostTotal=0
  return baseline.map((base,i)=>{
   const age=base.year-year
   const r=age>0?later[i]:structuredClone(base)
   r.base=base.lb;r.baseTotal=base.total
   r.carry=age<0?0:Math.max(0,1-age/years)
   r.damage=blank()
   r.replacements=age>0?ids.filter(id=>r.details[id]).length:0
   r.lb=0
   for(const t of r.details)if(t?.kind==='ulu'){
    t.baseLb=t.lb
    // A tree can be damaged before its first crop. New trees and later
    // plantings never inherit the old tree's residual yield penalty.
    if(age>=0&&t.start<=year)r.damage[t.id]=Math.max(0,1-age/(care[t.id]?.years??years))
    t.lb=t.baseLb*(1-r.damage[t.id])
    r.lb+=t.lb
   }
   r.lost=r.base-r.lb
   r.total=total+=r.lb
   r.lostTotal=lostTotal+=r.lost
   r.retainedPct=r.base?100*r.lb/r.base:null
   return r
  })
 })
 return {severe,rows,settings,field,plan,year,years,peak:{from:bearing}}
}

const ease=v=>{const f=Math.max(0,Math.min(1,v));return f*f*(3-2*f)}
export function severeFrame(sim,year,progress=null){
 const {severe:s}=sim,elapsed=year-sim.year
 const active=elapsed===0&&progress!=null,p=active?progress:elapsed>=0?1:0
 const failure=s.failed?ease((p-.17)/.25):0
 const felled=s.lostIds.map(ids=>{
  const a=blank()
  if(elapsed===0)for(const id of ids)a[id]=ease((p-.36-order(id)*.004)/.25)
  return a
 })
 const frame={felled,rowFall:[failure,0],fallFrom:s.bearing,storm:null}
 if(active){
  // Screen timing and bend are illustrative. No assigned wind speed.
  const injury=ease((p-.1)/.39),r=sim.rows[0][year-1]
  const damage=blank()
  for(const t of r.details)if(t?.kind==='ulu')damage[t.id]=injury
  const remaining=r.base*(1-injury)
  frame.storm={damage:[damage,damage],lb:[remaining,remaining],from:s.bearing,force:1}
 }
 return frame
}

export function severeCSV(sim){
 const {severe:s,rows,plan,settings}=sim
 const head=['scenario','planting','year','no_storm_lb','with_row_lb','open_lb','difference_lb','cumulative_with_row_lb','cumulative_open_lb',
  'storm_year','present_at_impact','open_loss_assumed_pct','spared_requested','eligible','spared_actual','lost_with_row','lost_open',
  'row_failed','replant_delay_years','survivor_recovery_years','row_edges','row_height_m','wind_from_deg','with_row_replacements','open_replacements',
  'assumed_crown_width_m','bearing_delay_years','manual_setback_year','manual_setback_pct','lost_cells_with_row','lost_cells_open','individual_overrides']
 const side=s.edges.map((v,i)=>v?compass[i]:'').filter(Boolean).join('+')||'None'
 const labels=s.lostIds.map(ids=>ids.map(id=>cells[id].label).join(' '))
 const lines=rows[0].map((a,i)=>{
  const b=rows[1][i]
  return ['severe_assumption','AB'[plan],a.year,...[a.base,a.lb,b.lb,a.lb-b.lb,a.total,b.total].map(n=>n.toFixed(2)),
   s.year,s.atRisk,s.lossPct,s.spared,s.eligible,s.saved,...s.losses,s.failed,s.replant,s.years,side,s.height,s.bearing,
   a.replacements,b.replacements,settings.width,settings.delay,settings.event,settings.loss,...labels,
   Object.entries(s.care).map(([id,c])=>[cells[id].label,c.replant==null?'':'replant+'+c.replant,c.years==null?'':'recover+'+c.years].filter(Boolean).join(' ')).join(' / ')]
 })
 return [head,...lines].map(r=>r.join(',')).join('\r\n')
}
