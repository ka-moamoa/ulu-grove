import test from 'node:test'
import assert from 'node:assert/strict'
import {drawFor,fallSpeed,probabilities,sampleTree} from './src/stormRisk.js'
import {riskExample,windExample} from './src/windScenario.js'
import {project,restore,results} from './src/fieldwork.js'
import {plannedStorm,passage} from './src/recovery.js'
import {riskSummary} from './src/riskSummary.js'

const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' differs from '+b)
const ranks=['none','minor','major','lost']
const severity=o=>ranks.indexOf(o.kind)
const summary=(rows,d)=>riskSummary(rows,d.field.weather,d.settings)

test('smooth exposure risks close at calm, cross 70 kt continuously and separate damage from loss',()=>{
 const w=riskExample().field.weather
 assert.deepEqual(probabilities(0,w),{none:1,minor:0,major:0,lost:0,penalty:0})
 near(probabilities(30,w).penalty,w.loss/100)
 const mid=probabilities(w.auto.midpoint,w)
 near(mid.lost+mid.major,.5)
 near(mid.lost,.5*w.auto.replace/100)
 const lower=probabilities(69.999,w),upper=probabilities(70.001,w)
 for(const k of ranks)near(lower[k],upper[k],.0001)
 assert.ok(lower.lost>0&&upper.lost<1)
 let last=probabilities(0,w)
 for(let v=1;v<=180;v++){
  const r=probabilities(v,w)
  near(r.none+r.minor+r.major+r.lost,1)
  assert.ok(Object.values(r).every(x=>x>=0&&x<=1))
  assert.ok(r.lost>=last.lost&&r.major+r.lost>=last.major+last.lost&&r.none<=last.none)
  last=r
 }
 w.auto.replace=0
 assert.equal(probabilities(150,w).lost,0)
 w.auto.replace=100
 assert.equal(probabilities(150,w).major,0)
 w.loss=0
 assert.equal(probabilities(80,w).minor,0)
 assert.ok(probabilities(80,w).lost>0)
})

test('a shared draw moves only toward worse outcomes as exposure rises, matching the fall speed',()=>{
 const w=riskExample().field.weather
 for(let id=0;id<48;id++){
  const draw=drawFor(w.auto.seed,id),limit=fallSpeed(w,id)
  assert.ok(draw>0&&draw<1)
  let previous=sampleTree(0,w,id)
  for(let v=1;v<=160;v++){
   const current=sampleTree(v,w,id)
   assert.equal(current.draw,draw)
   assert.equal(current.kind==='lost',v>limit)
   assert.ok(severity(current)>=severity(previous)&&current.shock>=previous.shock)
   previous=current
  }
 }
})

test('probability plans validate their own schema, and fixed-threshold plans retain their inputs',()=>{
 for(const d of [riskExample(),windExample()])assert.deepEqual(restore(JSON.parse(JSON.stringify(d))),d)
 for(const bad of [{seed:0},{seed:1000000},{seed:2.5},{seed:'1'},{midpoint:19},{midpoint:201},{replace:-1},{replace:101},{limit:70}]){
  const d=riskExample()
  Object.assign(d.field.weather.auto,bad)
  assert.throws(()=>restore(d))
 }
 const d=riskExample()
 delete d.field.weather.auto.replace
 assert.throws(()=>restore(d))
})

test('paired layouts share cell draws, withstand swaps and replay, and differ only when shelter differs',()=>{
 const d=riskExample(),copy=structuredClone(d)
 const [a,b]=project(d)
 assert.deepEqual(d,copy)
 for(const [id,o] of a[4].outcomes.entries())if(o){
  const p=b[4].outcomes[id]
  assert.equal(p.draw,o.draw)
  assert.ok(p.risk.lost<=o.risk.lost&&severity(p)<=severity(o))
 }
 assert.ok(summary(a,d).lost>summary(b,d).lost)
 d.field.layouts.reverse()
 assert.deepEqual(project(d),[b,a])
 d.field.layouts[0]=structuredClone(d.field.layouts[1])
 assert.deepEqual(project(d),[a,a])
 d.field.weather.auto.seed++
 const [other]=project(d)
 assert.notDeepEqual(other[4].outcomes,a[4].outcomes)
 assert.deepEqual(summary(other,d),summary(a,d))
})

test('all six wind sources agree between playback, scrubbing and annual outcomes',()=>{
 for(let event=0;event<6;event++){
  const d=riskExample(),w=d.field.weather
  w.event=event
  Object.assign(w.auto,{midpoint:30,replace:70})
  const sim=plannedStorm(d),end=passage(sim,1)
  const first=passage(sim,0)
  for(const [i,rows] of sim.rows.entries()){
   const a=rows[w.apply-1]
   near(first.lb[i],a.base)
   near(end.lb[i],a.lb)
   assert.deepEqual(end.damage[i],a.damage)
   for(const [id,o] of a.outcomes.entries())if(o){
    const peak=Math.max(...sim.trace[i].map(t=>t.wind[id]))
    assert.equal(o.kind,sampleTree(peak,w,id).kind)
    assert.equal(o.crossing,sim.trace[i].findIndex(t=>sampleTree(t.wind[id],w,id).kind==='lost'))
    assert.equal(end.felled[i][id],Number(o.kind==='lost'))
   }
  }
  const middle=passage(sim,.52)
  passage(sim,.81)
  assert.deepEqual(passage(sim,.52),middle)
 }
})

test('12,000 runs converge to exact expected loss counts, harvest and chance of any loss',()=>{
 const d=riskExample(),w=d.field.weather,runs=12000
 for(const rows of project(d)){
  const expected=summary(rows,d),a=rows[4]
  const ids=a.details.filter(p=>p?.kind==='ulu').map(p=>p.id)
  let lost=0,damaged=0,any=0,total=0
  for(let seed=1;seed<=runs;seed++){
   w.auto.seed=seed
   let count=0
   for(const id of ids){
    const {kind,shock}=sampleTree(a.storm.peaks[id],w,id)
    // Equal-age example: surviving trees yield 620 lb minus the shock
    // in Y5–7. Age-one replacements in Y6 only bear 5 lb by Y10.
    if(kind==='lost'){count++;total+=5}
    else{
     if(kind!=='none')damaged++
     total+=620-shock*(5+40*2/3+75/3)
    }
   }
   lost+=count
   if(count>0)any++
  }
  near(lost/runs,expected.lost,.04)
  near(damaged/runs,expected.damaged,.06)
  near(any/runs,expected.any,.02)
  near(total/runs,expected.total,25)
 }
})

test('row failure removes shelter mid-ramp, leaving identical risk for identical plantings',()=>{
 const d=riskExample(),w=d.field.weather
 w.auto.fail=70
 const sim=plannedStorm(d)
 const at=sim.sides[1].failAt
 assert.ok(at>0&&at<.22)
 assert.deepEqual(passage(sim,at-.001).failed,[false,false])
 assert.deepEqual(passage(sim,at+.001).failed,[false,true])
 assert.deepEqual(passage(sim,1).rowFall,[0,1])
 assert.deepEqual(sim.rows[0][4].outcomes,sim.rows[1][4].outcomes)
})

test('manual care overrides the draw, keeps the underlying risk and exports conditional results',()=>{
 const d=riskExample(),w=d.field.weather
 const [base]=project(d),a=base[4]
 const keep=a.outcomes.findIndex(o=>o?.lost),remove=a.outcomes.findIndex(o=>o&&!o.lost)
 assert.ok(keep>=0&&remove>=0)
 d.field.layouts[0].care={[keep]:{years:1},[remove]:{replant:0}}
 const [rows]=project(restore(d)),hit=rows[4]
 assert.equal(hit.outcomes[keep].lost,false)
 assert.equal(hit.outcomes[remove].lost,true)
 assert.deepEqual(hit.outcomes[keep].risk,a.outcomes[keep].risk)
 assert.equal(rows[5].damage[keep],0)
 assert.ok(!rows[9].details[remove])
 const s=summary(rows,d)
 near(s.lost,summary(base,d).lost+1-a.outcomes[keep].risk.lost-a.outcomes[remove].risk.lost)
 assert.equal(s.any,1)
 const [header,...data]=results(d).trim().split(/\r?\n/).map(line=>line.split(','))
 assert.equal(data.length,20)
 assert.ok(data.every(line=>line.length===header.length))
 const read=k=>data[4][header.indexOf(k)]
 assert.equal(read('auto_limit_kt'),'')
 assert.equal(+read('storm_run'),w.auto.seed)
 near(+read('expected_trees_lost'),s.lost,.00006)
 near(+read('expected_ten_year_lb'),s.total,.006)
 assert.equal(+read('chance_any_loss_pct'),100)
 w.auto.seed++
 near(summary(project(d)[0],d).total,s.total)
})
