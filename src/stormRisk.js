import {screen} from './siteEffects.js'
import {cells} from './model.js'

// A scenario for conditional risk given a selected storm. The assumptions
// and their observational context are documented in STORM-EVIDENCE.md.
export const riskDefaults={midpoint:120,replace:20,seed:1,replant:1,canopy:15,fail:0}
export const patchDefaults={gust:45,wet:35,radius:17,gustCell:20,wetCell:18}
const scale=24
const odds=v=>Math.expm1(v/scale)

// Stable uniform variate in (0,1) for each run and square. The lowbias32
// integer mixer has no state, so editing, seeking and layout order cannot
// shift subsequent draws. Same square, same draw on both sides.
export function drawFor(seed,id){
 let x=seed*64+id
 x=Math.imul(x^(x>>>16),0x7feb352d)
 x=Math.imul(x^(x>>>15),0x846ca68b)
 return (((x^(x>>>16))>>>0)+.5)/4294967296
}

// Two extra draws outside the 48 tree slots. All trees and both layouts
// share one gust intensity and one ground response for the entire event.
const level=(w,slot)=>1+Math.floor(3*drawFor(w.auto.seed,slot))
function weight(id,center,radius){
 const dx=cells[id].x-cells[center].x,dz=cells[id].z-cells[center].z
 return Math.max(0,1-(dx*dx+dz*dz)/(radius*radius))**2
}
export function localGust(w,id,intensity=level(w,48)){
 const p=w.auto.patches
 return p.gust*intensity/300*(w.mapped?screen(w.ground,w.mapped.from).gust[id]:weight(id,p.gustCell,p.radius))
}
export function localWet(w,id,intensity=level(w,49)){
 const p=w.auto.patches
 return p.wet*intensity/300*(w.mapped?screen(w.ground,w.mapped.from).wet[id]:weight(id,p.wetCell,p.radius))
}
export function patchField(w){
 const p=w.auto?.patches
 if(!p)return null
 const point=(id,strength)=>({...cells[id],strength,radius:p.radius})
 const result={gust:point(p.gustCell,localGust(w,p.gustCell)),wet:point(p.wetCell,localWet(w,p.wetCell))}
 if(w.mapped){
  const shape=screen(w.ground,w.mapped.from)
  result.surface=shape
  for(const key of ['gust','wet'])result[key].uniform=Math.min(...shape[key])>.93||!result[key].strength
 }
 return result
}

// Only the peak regional sample receives an extra gust. A different
// sample can dominate after accounting for shelter. Store both base
// speeds so the nine cases need no further ray tracing.
export function patchRiskCases(storm,w,id){
 const cases=[]
 for(let gust=1;gust<=3;gust++){
  const v=Math.max(storm.basePeaks[id],storm.atPeak[id]*(1+localGust(w,id,gust)))
  for(let wet=1;wet<=3;wet++)cases.push(probabilities(v,w,localWet(w,id,wet)))
 }
 return cases
}

// Four disjoint outcomes. Severe injury can mean replacement or survival.
// A lesser hit affects only trees escaping severe injury. The penalty is
// the share lost conditional on a lesser hit, anchored at 30 kt.
export function probabilities(v,w,weakening=0){
 const {midpoint,replace}=w.auto
 // Wind load scales with v². Change resistance for structural risk only.
 // Keep measured/replayed wind, windbreak failure and fruit loss separate.
 const demand=odds(v/Math.sqrt(1-weakening))
 const severe=demand/(demand+odds(midpoint))
 const lost=severe*replace/100
 const minor=w.loss?(1-severe)*v*v/(v*v+35*35):0
 const penalty=v>0?1-(1-w.loss/100)**((v/30)**2):0
 return {none:Math.max(0,1-severe-minor),minor,major:severe-lost,lost,penalty}
}
export function sampleTree(v,w,id){
 const risk=probabilities(v,w,w.auto.patches?localWet(w,id):0)
 const draw=drawFor(w.auto.seed,id)
 const severe=risk.lost+risk.major
 const kind=draw<risk.lost?'lost':draw<severe?'major':draw<severe+risk.minor?'minor':'none'
 const shock=kind==='none'?0:kind==='minor'?risk.penalty:1
 return {risk,draw,kind,shock}
}
// Invert the replacement probability for a smooth first wind sample.
// Later observations remain discrete. This never resamples a tree.
export function fallSpeed(w,id){
 if(!w.auto?.seed)return w.auto?.limit??Infinity
 const draw=drawFor(w.auto.seed,id),share=w.auto.replace/100
 const factor=w.auto.patches?Math.sqrt(1-localWet(w,id)):1
 return draw>=share?Infinity:factor*scale*Math.log1p(odds(w.auto.midpoint)*draw/(share-draw))
}
