// A scenario for conditional risk given a selected storm. The assumptions
// and their observational context are documented in STORM-EVIDENCE.md.
export const riskDefaults={midpoint:120,replace:20,seed:1,replant:1,canopy:15,fail:0}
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

// Four disjoint outcomes. Severe injury can mean replacement or survival.
// A lesser hit affects only trees escaping severe injury. The penalty is
// the share lost conditional on a lesser hit, anchored at 30 kt.
export function probabilities(v,w){
 const {midpoint,replace}=w.auto
 const severe=odds(v)/(odds(v)+odds(midpoint))
 const lost=severe*replace/100
 const minor=w.loss?(1-severe)*v*v/(v*v+35*35):0
 const penalty=v>0?1-(1-w.loss/100)**((v/30)**2):0
 return {none:Math.max(0,1-severe-minor),minor,major:severe-lost,lost,penalty}
}
export function sampleTree(v,w,id){
 const risk=probabilities(v,w)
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
 return draw>=share?Infinity:scale*Math.log1p(odds(w.auto.midpoint)*draw/(share-draw))
}
