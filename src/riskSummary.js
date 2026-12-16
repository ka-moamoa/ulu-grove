import {annual} from './model.js'

// Exact loss-count distribution given one wind sequence. Each distinct
// cell has its own draw. The A/B pairing doesn't affect either marginal.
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
export function riskSummary(rows,w,settings){
 const impact=rows[w.apply-1],counts=[1]
 let lost=0,damaged=0,total=rows.at(-1).baseTotal
 for(const [id,o] of (impact?.outcomes??[]).entries()){
  if(!o)continue
  const tree=impact.details[id]
  // Forced retention turns a would-be loss into severe injury. It fixes
  // recovery time but still lets the initial damage vary across runs.
  let risk=o.risk
  if(o.manual)risk=o.lost||!risk?null:{...risk,lost:0,major:risk.major+risk.lost}
  const p=risk?risk.lost:Number(o.lost)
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
 return {total:Math.max(0,total),lost,damaged,any:1-counts[0],low:quantile(counts,.1),high:quantile(counts,.9)}
}
