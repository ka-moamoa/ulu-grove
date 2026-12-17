import {annual,cells} from './model.js'
import {patchRiskCases} from './stormRisk.js'

// Within one shared field each square has its own draw. The A/B pairing
// doesn't change either layout's conditional loss-count distribution.
function addTree(counts,p){
 counts.push(0)
 for(let k=counts.length-1;k>0;k--)counts[k]=counts[k]*(1-p)+counts[k-1]*p
 counts[0]*=1-p
}
function quantile(counts,q){
 let sum=0
 for(let k=0;k<counts.length;k++){
  sum+=counts[k]
  if(sum+1e-14>=q)return k
 }
 return counts.length-1
}

// Start from the original decade, including subsequent plantings. Only
// subtract losses from sites occupied by an ʻulu when the storm arrives.
function conditionalSummary(rows,w,settings,risks,scenario){
 const impact=rows[w.apply-1],counts=[1]
 const probabilities=[]
 let lost=0,damaged=0,total=rows.at(-1).baseTotal
 for(const [id,o] of (impact?.outcomes??[]).entries()){
  if(!o)continue
  const tree=impact.details[id]
  // Forced retention turns a would-be loss into severe injury. It fixes
  // recovery time but still lets the initial damage vary across runs.
  let risk=risks?risks[id][scenario]:o.risk
  if(o.manual)risk=o.lost||!risk?null:{...risk,lost:0,major:risk.major+risk.lost}
  const p=risk?risk.lost:Number(o.lost)
  probabilities.push(p)
  addTree(counts,p)
  lost+=p
  damaged+=risk?risk.major+(risk.penalty>0?risk.minor:0):Number(!o.lost&&impact.damage[id]>0)
  const years=o.years??w.recovery??1
  const newTree=risk&&w.auto.replant?{...tree,start:w.apply+w.auto.replant}:null
  for(let j=w.apply-1;j<rows.length;j++){
   const row=rows[j],base=annual(row.year,tree,settings)
   if(!risk){
    // Explicit gaps and replacements follow the saved schedule.
    total-=base-(row.details[id]?.lb??0)
    continue
   }
   const replacement=newTree?annual(row.year,newTree,settings):0
   const carry=Math.max(0,1-(row.year-w.apply)/years)
   total-=p*(base-replacement)+base*carry*(risk.major+risk.minor*risk.penalty)
  }
 }
 return {total:Math.max(0,total),lost,damaged,counts,probabilities}
}

const threeOrMore=counts=>Math.min(1,counts.slice(3).reduce((a,b)=>a+b,0))
// Find an interpretable joint loss event. Exclude grower-fixed outcomes
// so an intentional gap cannot dominate this comparison.
function nearbyPair(impact,risks){
 let pair=null
 const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length
 for(const [i,r] of risks.entries()){
  if(!r||impact.outcomes[i].manual)continue
  for(let j=0;j<i;j++){
   const s=risks[j]
   if(!s||impact.outcomes[j].manual)continue
   const a=cells[j],b=cells[i]
   if(Math.hypot(a.x-b.x,a.z-b.z)>10)continue
   const joint=mean(r.map((v,k)=>v.lost*s[k].lost))
   if(joint>(pair?.joint??0))pair={name:a.label+' + '+b.label,joint,independent:mean(r.map(x=>x.lost))*mean(s.map(x=>x.lost))}
  }
 }
 return pair
}
function summarize({total,lost,damaged,counts}){
 return {total,lost,damaged,any:1-counts[0],low:quantile(counts,.1),high:quantile(counts,.9)}
}

export function riskSummary(rows,w,settings){
 if(!w.auto?.patches)return summarize(conditionalSummary(rows,w,settings))
 const impact=rows[w.apply-1]
 const risks=(impact?.outcomes??[]).map((o,id)=>o&&patchRiskCases(impact.storm,w,id))
 // Scenario j uses the same gust and wet-ground strengths for every tree.
 // Evaluate crop penalties and the count distribution before mixing cases.
 const n=risks.find(Boolean)?.length??1
 const cases=Array.from({length:n},(_,j)=>conditionalSummary(rows,w,settings,risks,j))
 const mean=fn=>cases.reduce((sum,s)=>sum+fn(s),0)/n
 const counts=cases[0].counts.map((_,k)=>mean(s=>s.counts[k]))
 // Keep each tree's marginal risk but remove the shared variation for
 // comparison. This counterfactual changes clustering, not mean exposure.
 const independent=[1]
 for(const i of cases[0].probabilities.keys())addTree(independent,mean(s=>s.probabilities[i]))
 const summary=summarize({total:mean(s=>s.total),lost:mean(s=>s.lost),damaged:mean(s=>s.damaged),counts})
 const pair=nearbyPair(impact,risks)
 return {...summary,three:threeOrMore(counts),independentThree:threeOrMore(independent),...(pair?{pair}:{})}
}
