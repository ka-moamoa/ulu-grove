// Storm replay for the grower's two plans and the separate paired trial.
// Both read the saved state and return independent wind traces.
import {cells,run} from './model.js'
import {fallSpeed,patchField} from './stormRisk.js'
import {applyRecovery,compass,cropShock,eventImpact,eventName,frameImpact,lengths,lossFraction,peakIndex,pointFor,project,restore,sampleSeries,sites,stormPenalty,visit} from './fieldwork.js'

const zeros=()=>Array(cells.length).fill(0)
const rampFor=n=>n===1?.22:.08
// Give a short archived peak extra screen time to make the localized
// burst visible. Its weight in the damage calculation stays unchanged.
const sampleStart=(i,n,hold=-1)=>{
 const extra=hold>=0?.22:0
 return rampFor(n)+(1-2*rampFor(n)-extra)*i/n+(i>hold?extra:0)
}
const ease=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t)}
const pulseStart=.29,pulsePeak=.49
const pulseAt=t=>ease((t-pulseStart)/(pulsePeak-pulseStart))*ease((.79-t)/.19)

function windTrace(a,layout,weather,frames,grazing){
 // Prefix maxima make seeking repeatable in both directions, independent
 // of skipped animation frames. No summing of repeated wind observations.
 const highest=zeros()
 return frames.map(obs=>{
  const wind=zeros()
  for(const t of frameImpact(a,layout,weather,obs,grazing).tree){
   wind[t.id]=t.kt
   highest[t.id]=Math.max(highest[t.id],t.kt)
  }
  return {wind,damage:highest.map(kt=>lossFraction(kt,weather))}
 })
}

// A scheduled storm uses the model's exact local failure samples. The
// first sample eases in from calm, so invert that easing for crossings
// inside the entrance ramp (including a single custom wind).
function scheduledTrace(a,layout,w,frames,peak,hold){
 const ramp=rampFor(frames.length)
 const start=i=>sampleStart(i,frames.length,hold)
 const inverse=ratio=>.5-Math.sin(Math.asin(1-2*Math.min(1,ratio))/3)
 const rising=ratio=>ramp*inverse(ratio)
 const failure=a.storm.failureIndex??-1
 const failAt=failure<0?null:failure===0?rising(w.auto.fail/frames[0].kt):start(failure)
 const sample=(obs,weather,failed)=>{
  const wind=zeros()
  for(const t of frameImpact(a,layout,weather,obs,a.grazing,failed).tree)wind[t.id]=t.kt
  return wind
 }
 // A row that fails partway through the first ramp still attenuates the
 // wind until the unmodified speed actually reaches the failure setting.
 const pulse=frames.length===1&&w.auto?.patches?.gust>0
 const first=pulse?{...frames[0],burst:false}:frames[0]
 const baseline=pulse?sample(first,w,failure===0):null
 const intact=failure===0?sample(first,{...w,auto:{...w.auto,fail:0}},false):null
 const highest=zeros()
 const trace=frames.map((obs,i)=>{
  const wind=sample(obs,w,failure>=0&&i>=failure)
  const damage=wind.map((kt,id)=>{
   highest[id]=Math.max(highest[id],kt)
   return cropShock(highest[id],w,id)
  })
  return {wind,damage}
 })
 const fallFrom=zeros(),falls=[]
 for(const {id} of cells){
  const result=a.outcomes?.[id]
  if(!result?.lost)continue
  const automatic=result.autoLost&&result.crossing>=0
  const i=automatic?result.crossing:peak
  fallFrom[id]=frames[i].from??0
  let at=start(i)
  if(automatic&&i===0){
   const limit=fallSpeed(w,id)
   const v=baseline?.[id]??trace[0].wind[id]
   if(baseline&&limit>v){
    at=pulseStart+(pulsePeak-pulseStart)*inverse((limit-v)/(trace[0].wind[id]-v))
   }else if(intact){
    const before=intact[id]>=limit?rising(limit/intact[id]):Infinity
    at=Math.min(before,Math.max(rising(limit/v),failAt))
   }else at=rising(limit/v)
  }
  falls.push({id,at,automatic})
 }
 return {trace,fallFrom,falls,failAt,intact,baseline}
}

// Both real layouts experience the same event. Their ages, plantings and
// barriers can differ. Reuse the calculated rows, including original baseLb.
export function plannedStorm(d,data){
 if(!d.field.weather.apply)return null
 const {field,settings}=restore(d)
 const weather=field.weather,year=weather.apply,years=weather.recovery??1
 const rows=data??project(d)
 const frames=sampleSeries(weather),index=peakIndex(frames)
 const hold=frames.length>1&&weather.auto?.patches?.gust>0?index:-1
 const sides=rows.map((series,i)=>scheduledTrace(series[year-1],field.layouts[i],weather,frames,index,hold))
 const trace=sides.map(s=>s.trace),fallFrom=sides.map(s=>s.fallFrom)
 return {year,years,field,settings,weather,frames,peakIndex:index,peak:frames[index],rows,trace,fallFrom,sides,hold,patches:patchField(weather)}
}

export function experiment(state,plan,opts={}){
 if(plan!==0&&plan!==1)throw new RangeError('Choose layout A or B.')
 if(!opts||typeof opts!=='object'||Array.isArray(opts))throw new TypeError('Invalid storm options.')
 const {year=5,years=3,edges=[0,1,0,0],height=8,weather={}}=opts
 if(!Number.isInteger(year)||year<1||year>10)throw new RangeError('Storm year must be 1–10.')
 if(!Number.isInteger(years)||years<0||years>10)throw new RangeError('Recovery duration must be 0–10 years.')
 if(!weather||typeof weather!=='object'||Array.isArray(weather))throw new TypeError('Invalid weather.')
 if(!Array.isArray(edges)||edges.length!==4||!Array.from(edges).every(n=>n===0||n===1))throw new TypeError('Use four edge flags of 0 or 1.')
 const clean=restore(state)
 // The independent trial always uses the legacy shelter experiment.
 const {care,...selected}=clean.field.layouts[plan]
 const {auto,ground,mapped,...trialWeather}={...clean.field.weather,...weather}
 // Reuse field validation and its deep copy of square masks and coordinates.
 const {field,plans,settings,site}=restore({...clean,field:{
  herd:clean.field.herd,
  layouts:[{...selected,edges,height},{...selected,edges:[0,0,0,0],height}],
  weather:{...trialWeather,apply:0}
 }})
 const frames=sampleSeries(field.weather),index=peakIndex(frames)
 const baseline=run(plans[plan],settings,site,field.weather.pin?.lat)
 const pair=field.layouts.map(layout=>{
  const rows=structuredClone(baseline)
  const a=rows[year-1],grazing=visit(a,layout,field.herd)
  const event=eventImpact(a,layout,field.weather,frames,grazing)
  // Keep the original details for the trial's paired visual animation.
  applyRecovery(rows,field.weather,event,year,years)
  return {rows,trace:windTrace(a,layout,field.weather,frames,grazing)}
 })
 return {trial:true,plan,year,years,field,settings,weather:field.weather,frames,peakIndex:index,peak:frames[index],
  rows:pair.map(b=>b.rows),trace:pair.map(b=>b.trace)}
}

// Time within a storm is a display fraction. Hold each original sample for
// equal screen time even when station reports are irregular. Only fade the
// first and final winds. Never interpolate directions or invent gusts.
export function passage(sim,p){
 if(!Number.isFinite(p))throw new TypeError('Storm progress must be finite.')
 const t=Math.max(0,Math.min(1,p)),n=sim.frames.length
 const ramp=rampFor(n)
 const x=Math.min(1,t/ramp,(1-t)/ramp)
 const envelope=x*x*(3-2*x)
 // Compare against the same boundaries used for failures. Inverting the
 // sample clock and flooring it can select the previous report at a join.
 let index=0
 while(index+1<n&&t>=sampleStart(index+1,n,sim.hold))index++
 const obs=sim.frames[index],wind=[],damage=[],lb=[]
 const pulse=obs.burst&&obs.kt>0&&sim.patches?.gust.strength?(n===1?pulseAt(t):envelope):0
 const felled=[zeros(),zeros()],rowFall=[0,0],failed=[false,false]
 // Keep even a last-sample failure on screen long enough to settle.
 const collapse=at=>ease((t-at)/Math.min(.19,.98-at))
 for(let side=0;side<2;side++){
  const sample=sim.trace[side][index],a=sim.rows[side][sim.year-1]
  const seq=sim.sides?.[side]
  if(seq&&seq.failAt!=null&&t>=seq.failAt){
   failed[side]=true
   rowFall[side]=collapse(seq.failAt)
  }
  const speed=seq?.intact&&!failed[side]?seq.intact:seq?.baseline?
   seq.baseline.map((v,id)=>v+(sample.wind[id]-v)*pulse):sample.wind
  const current=speed.map(v=>v*envelope)
  const loss=t<ramp||seq?.baseline&&t<pulsePeak?current.map((v,id)=>cropShock(v,sim.weather,id)):sample.damage.slice()
  if(seq)for(const {id,at,automatic} of seq.falls){
   if(t<at)continue
   felled[side][id]=collapse(at)
   // At the first loss crossing, the visual rotation follows the damage.
   loss[id]=automatic?1:Math.max(loss[id],felled[side][id])
  }
  wind.push(current)
  damage.push(loss)
  lb.push(a.base-stormPenalty(a,loss))
 }
 return {index,utc:obs.utc,gust:obs.gust,envelope,kt:obs.kt*envelope,from:obs.from,wind,damage,lb,pulse,
  felled,rowFall,failed,fallFrom:sim.fallFrom?.map(a=>a.slice())??[zeros(),zeros()]}
}

// Public airport IDs and coarse regional references are reproducible. Never
// serialize a plan, the pin, coordinates or soil and location attributes.
function source(w){
 if(w.event<2)return sites[w.station].id+' airport observations'
 if(w.event===2){
  const p=pointFor(w)
  return 'Regional 1 degree '+(p.lat===20?'N':'S')+(p.lon===-155?'E':'W')+' run '+(w.member+1)
 }
 if(w.event===3)return 'Custom constant wind'
 return 'Archived WRF 6 km model'
}

export function recoveryCSV(sim){
 const {plan,field,settings,weather:w,frames,year,years,peak,rows}=sim
 const {edges,height}=field.layouts[0]
 const sides=compass.filter((_,i)=>edges[i]).join('+')||'None'
 const length=lengths.reduce((sum,n,i)=>sum+n*edges[i],0)
 const header=[
  'source_layout','year','ulu_trees','storm_year','linear_recovery_years','shock_remaining_fraction',
  'event','wind_source','wind_samples','peak_wind_kt','peak_wind_from_deg','peak_utc',
  'assumed_loss_at_30kt_pct','assumed_max_wind_reduction_pct','barrier_edges','barrier_length_m','barrier_height_m',
  'assumed_mature_crown_width_m','bearing_delay_years','manual_setback_year','manual_setback_pct',
  'baseline_after_manual_setback_lb','with_barrier_loss_lb','without_barrier_loss_lb',
  'with_barrier_yield_lb','without_barrier_yield_lb','with_minus_without_lb',
  'cumulative_with_lb','cumulative_without_lb','cumulative_with_minus_without_lb'
 ]
 const lines=rows[0].map((a,i)=>{
  const b=rows[1][i]
  return [
   'AB'[plan],a.year,a.trees,year,years,a.carry.toFixed(6),
   eventName(w),source(w),frames.length,peak.kt.toFixed(2),peak.from?.toFixed(2)??'',peak.utc==null?'':new Date(peak.utc).toISOString(),
   w.loss,w.reduction,sides,length,height,settings.width,settings.delay,settings.event,settings.loss,
   a.base.toFixed(2),a.lost.toFixed(2),b.lost.toFixed(2),a.lb.toFixed(2),b.lb.toFixed(2),(a.lb-b.lb).toFixed(2),
   a.total.toFixed(2),b.total.toFixed(2),(a.total-b.total).toFixed(2)
  ]
 })
 return [header,...lines].map(r=>r.join(',')).join('\r\n')
}
