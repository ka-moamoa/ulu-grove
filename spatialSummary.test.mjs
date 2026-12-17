import test from 'node:test'
import assert from 'node:assert/strict'
import {entry} from './src/model.js'
import {project} from './src/fieldwork.js'
import {riskExample} from './src/windScenario.js'
import {patchRiskCases} from './src/stormRisk.js'
import {riskSummary} from './src/riskSummary.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} differs from ${b}`)
const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length
const product=xs=>xs.reduce((a,b)=>a*b,1)
const ids=[18,19,20]
function orchard(){
 const d=riskExample()
 d.field.weather.auto.patches={gust:45,wet:35,radius:17,gustCell:20,wetCell:18}
 d.field.weather.auto.replace=65
 d.plans[0]=Array.from({length:48},(_,i)=>ids.includes(i)?entry('ulu'):null)
 return d
}

test('a shared footprint mixes count distributions before evaluating the loss range',()=>{
 const d=orchard(),w=d.field.weather,[rows]=project(d)
 const cases=ids.map(id=>patchRiskCases(rows[4].storm,w,id))
 assert.ok(cases.every(c=>c.length===9))
 const counts=[0,0,0,0]
 let lost=0,damaged=0,total=0
 for(let j=0;j<9;j++){
  // Explicitly enumerate all eight possible loss combinations among
  // three trees. A case index is common to all three in each combination.
  const risks=cases.map(xs=>xs[j])
  for(let mask=0;mask<8;mask++){
   const hit=i=>mask&(1<<i)
   const k=risks.filter((_,i)=>hit(i)).length
   counts[k]+=product(risks.map((p,i)=>hit(i)?p.lost:1-p.lost))/9
  }
  for(const p of risks){
   lost+=p.lost/9
   damaged+=(p.major+p.minor)/9
   // At impact the three age-five trees have identical 620 lb decade
   // benchmarks, with only 5 lb over the decade for a year-six replant.
   const shock=5+40*2/3+75/3
   total+=(620-615*p.lost-shock*(p.major+p.minor*p.penalty))/9
  }
 }
 const s=riskSummary(rows,w,d.settings)
 near(s.total,total)
 near(s.damaged,damaged)
 near(s.lost,lost)
 near(s.any,1-counts[0])
 near(s.three,counts[3])
 near(s.independentThree,product(cases.map(c=>mean(c.map(p=>p.lost)))))
 const bestPair=Math.max(...cases.flatMap((v,i)=>cases.slice(0,i).map(u=>mean(u.map((r,k)=>r.lost*v[k].lost)))))
 near(s.pair.joint,bestPair)
 assert.ok(s.pair.joint>s.pair.independent)
 // Here mixing the shared fields moves the 90th percentile from 2 to 3.
 assert.ok(s.three>.1&&s.independentThree<.1)
 const cdf=counts.map((_,i)=>counts.slice(0,i+1).reduce((a,b)=>a+b))
 assert.equal(s.low,cdf.findIndex(x=>x>=.1))
 assert.equal(s.high,cdf.findIndex(x=>x>=.9))
})

test('changing run number preserves each layout’s distribution across shared fields',()=>{
 const d=riskExample(),w=d.field.weather
 w.auto.patches={gust:45,wet:35,radius:17,gustCell:20,wetCell:18}
 const report=()=>project(d).map(rows=>riskSummary(rows,w,d.settings))
 const [a,b]=report()
 assert.ok(a.lost>b.lost&&a.total<b.total)
 w.auto.seed=17
 assert.deepEqual(report(),[a,b])
})

test('forced retention, gaps and replant schedules apply in every patch case',()=>{
 const d=orchard(),w=d.field.weather
 d.field.layouts[0].care={18:{years:1},19:{replant:0},20:{replant:1}}
 const [rows]=project(d),s=riskSummary(rows,w,d.settings)
 const cases=patchRiskCases(rows[4].storm,w,18)
 near(s.total,620+5-5*mean(cases.map(p=>p.lost+p.major+p.minor*p.penalty)))
 near(s.damaged,mean(cases.map(p=>p.major+p.minor+p.lost)))
 assert.deepEqual([s.lost,s.low,s.high,s.any,s.three,s.independentThree],[2,2,2,1,0,0])
 d.field.layouts[0].care[18]={replant:0}
 const fixed=riskSummary(project(d)[0],w,d.settings)
 assert.deepEqual(fixed,{total:5,lost:3,damaged:0,low:3,high:3,any:1,three:1,independentThree:1})
})

test('an empty impact cohort has zero cluster risk and preserves later plantings',()=>{
 const d=orchard(),w=d.field.weather
 d.plans[0].fill(null)
 d.plans[0][18]=entry('ulu',6)
 const [rows]=project(d)
 assert.deepEqual(riskSummary(rows,w,d.settings),{total:5,lost:0,damaged:0,low:0,high:0,any:0,three:0,independentThree:0})
})
