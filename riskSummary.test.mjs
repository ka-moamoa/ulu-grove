import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,entry,run,siteDemo} from './src/model.js'
import {riskSummary} from './src/riskSummary.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} differs from ${b}`)
const risk=(lost,major=0,minor=0,penalty=0)=>({lost,major,minor,penalty,none:1-lost-major-minor})
function fixture(risks,{apply=5,replant=1,settings=defaults(),starts=[]}={}){
 const w={apply,recovery:3,auto:{replant}}
 const plan=Array.from({length:48},(_,i)=>i<risks.length?entry('ulu',starts[i]??1):null)
 const rows=run(plan,settings,siteDemo())
 for(const row of rows)row.baseTotal=row.total
 const a=rows[apply-1]
 a.damage=Array(48).fill(0)
 a.outcomes=risks.map(r=>r?{manual:false,lost:false,years:3,replant:null,risk:r}:null)
 return {rows,w,a,summary:()=>riskSummary(rows,w,settings)}
}

test('exact expectation combines all four outcomes and keeps the later planting',()=>{
 const {summary,rows,w}=fixture([risk(.1,.3,.4,.5),null],{starts:[1,6]})
 const copy=structuredClone(rows)
 const s=summary()
 const penalty=5+40*2/3+75/3
 // The second, unexposed tree and any age-one replant both first bear in Y10.
 near(s.total,5+.2*620+.4*(620-penalty/2)+.3*(620-penalty)+.1*5)
 near(s.lost,.1)
 near(s.damaged,.7)
 near(s.any,.1)
 assert.deepEqual([s.low,s.high],[0,0])
 assert.deepEqual(rows,copy)
 w.auto.replant=0
 near(summary().total,s.total-.5)
 w.auto.replant=2
 near(summary().total,s.total-.5)
})

test('loss quantiles use unequal probabilities and count certain losses',()=>{
 const {summary}=fixture([risk(1),risk(.9),risk(.5),risk(.1),risk(0)])
 // Losses 1..4 have probabilities .045, .455, .455, .045.
 const s=summary()
 near(s.lost,2.5)
 near(s.any,1)
 assert.deepEqual([s.low,s.high],[2,3])
 const two=fixture([risk(.2),risk(.4)]).summary()
 near(two.any,.52)
 assert.deepEqual([two.low,two.high],[0,1])
})

test('manual loss fixes a replacement or gap while retained trees still face injury',()=>{
 const {rows,a,summary}=fixture([risk(0),risk(1),risk(0),risk(0,0,.5,.5)])
 for(const [id,o] of a.outcomes.entries()){
  o.manual=true
  o.lost=id%2===0
  a.damage[id]=o.lost?1:id===1?.5:0
 }
 a.details[0].lb=0
 a.details[1].lb*=.5
 a.details[2].lb=0
 for(const row of rows.slice(5)){
  delete row.details[0]
  row.details[2]={lb:row.year===10?5:0}
 }
 const s=summary()
 near(s.total,2*620+5-1.25*(5+40*2/3+75/3))
 assert.deepEqual([s.damaged,s.lost,s.any,s.low,s.high],[1.5,2,1,2,2])
})

test('the final-year storm respects delayed bearing, pre-storm yield and annual setbacks',()=>{
 const settings={...defaults(),delay:1,event:10,loss:40}
 const {summary}=fixture([risk(.3,.2,.2,.5)],{apply:10,settings})
 near(summary().total,5+40+75+125+175*.6*(.3+.2*.5))
})

test('an early storm can cost a full decade, and an empty cohort has zero risk',()=>{
 const lost=fixture([risk(1)],{apply:1,replant:0}).summary()
 assert.equal(lost.total,0)
 const empty=fixture([null],{starts:[6]}).summary()
 assert.deepEqual(empty,{total:5,lost:0,damaged:0,any:0,low:0,high:0})
 const young=fixture([risk(0,1)],{apply:1}).summary()
 assert.equal(young.total,620)
 assert.equal(young.damaged,1)
})
