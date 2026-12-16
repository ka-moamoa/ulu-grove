import test from 'node:test'
import assert from 'node:assert/strict'
import {entry,run} from './src/model.js'
import {eventImpact,project,restore,results,start,naalehuExample} from './src/fieldwork.js'
import {experiment,passage,plannedStorm} from './src/recovery.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} differs from ${b}`)
test('the pinned example uses the same Iselle sequence and only exposes trees already planted',()=>{
 const d=naalehuExample()
 assert.deepEqual(restore(d),d)
 const sim=plannedStorm(d)
 assert.equal(sim.frames.length,24)
 assert.equal(sim.weather.event,4)
 assert.deepEqual(sim.rows.map(r=>r[4].trees),[12,8])
 assert.equal(sim.rows[1][5].trees,9)
 assert.equal(sim.rows[1][5].damage[1],0)
 assert.ok(sim.rows[1][4].retainedPct>sim.rows[0][4].retainedPct)
 for(const rows of sim.rows)assert.equal(rows[7].retainedPct,100)
})
function scenario(){
 const d=start()
 Object.assign(d.field.weather,{event:3,bearing:90,speed:30,loss:25,apply:5,recovery:3})
 d.field.layouts[0].height=8
 return d
}
function csv(d){
 const [keys,...lines]=results(d).split('\r\n').map(s=>s.split(','))
 assert.equal(lines.length,20)
 assert.equal(new Set(keys).size,keys.length)
 return lines.map(row=>{
  assert.equal(row.length,keys.length)
  return Object.fromEntries(keys.map((k,i)=>[k,row[i]]))
 })
}

test('retains the legacy one-year result and validates saved recovery duration',()=>{
 const d=scenario()
 delete d.field.weather.recovery
 assert.deepEqual(restore(JSON.parse(JSON.stringify(d))),d)
 const legacy=project(d)
 assert.equal(plannedStorm(d,legacy).years,1)
 assert.deepEqual(legacy[1].map(a=>a.carry),[0,0,0,0,1,0,0,0,0,0])
 d.field.weather.recovery=1
 assert.deepEqual(project(d),legacy)
 for(const recovery of [1,2,3,4,5]){
  d.field.weather.recovery=recovery
  assert.deepEqual(restore(JSON.parse(JSON.stringify(d))),d)
 }
 for(const recovery of [null,0,-1,6,NaN,Infinity,1.2,'3',true]){
  d.field.weather.recovery=recovery
  assert.throws(()=>restore(d))
 }
})

test('uses the actual A and B plans and their own barriers, keeping each preview independent',()=>{
 const d=scenario()
 d.settings.event=6
 d.settings.loss=50
 const source=structuredClone(d)
 const data=project(d)
 assert.equal(data[0][4].trees,12)
 assert.equal(data[1][4].trees,8)
 assert.ok(data[0][4].retainedPct>data[1][4].retainedPct)
 near(data[1][4].base,40)
 near(data[1][4].lost,10)
 near(data[1][4].retainedPct,75)
 near(data[1][5].base,8*40*.5)
 near(data[1][5].lost,8*40*.5*.25*2/3)
 near(data[1][5].storm.lost,8*40*.5*.25)
 near(data[1][6].lost,8*75*.25/3)
 near(data[1][7].lost,0)
 for(const [i,rows] of data.entries()){
  assert.deepEqual(rows.map(a=>a.carry),[0,0,0,0,1,2/3,1/3,0,0,0])
  const expected=run(d.plans[i],d.settings,d.site)
  let total=0,lost=0
  for(const [j,a] of rows.entries()){
   assert.equal(a.damage.length,48)
   assert.equal(a.base,expected[j].lb)
   assert.equal(a.baseTotal,expected[j].total)
   assert.deepEqual(eventImpact(a,d.field.layouts[i],d.field.weather),a.storm)
   assert.ok(a.grazing)
   const trees=a.details.filter(t=>t?.kind==='ulu')
   for(const t of trees){
    near(t.baseLb,expected[j].details[t.id].lb)
    near(t.lb,t.baseLb*(1-a.damage[t.id]))
   }
   near(trees.reduce((s,t)=>s+t.lb,0),a.lb)
   near(a.lb+a.lost,a.base)
   total+=a.lb
   lost+=a.lost
   near(a.total,total)
   near(a.lostTotal,lost)
   near(a.baseTotal,a.total+a.lostTotal)
   if(a.baseTotal)near(a.retainedTotalPct,100*a.total/a.baseTotal)
   else assert.equal(a.retainedTotalPct,null)
  }
 }
 assert.deepEqual(d,source)
})

test('the same storm can damage a nonbearing tree but cannot affect a later planting',()=>{
 const d=scenario()
 d.field.weather.apply=4
 d.field.weather.recovery=5
 d.plans[1].fill(null)
 d.plans[1][2]=entry('ulu',4)
 d.plans[1][3]=entry('ulu',5)
 d.plans[1][4]=entry('kalo',1)
 const b=project(d)[1]
 assert.equal(b[3].damage[2],.25)
 assert.equal(b[3].lost,0)
 assert.equal(b[3].retainedPct,null)
 assert.equal(b[7].details[2].baseLb,5)
 near(b[7].details[2].lb,4.75)
 assert.ok(b.every(row=>row.damage[3]===0&&row.damage[4]===0))
 near(b[8].details[3].lb,5)
 d.field.weather.apply=0
 const clear=project(d)
 assert.equal(plannedStorm(d,clear),null)
 assert.ok(clear.flat().every(a=>a.carry===0&&a.lost===0&&a.lb===a.base&&a.damage.every(x=>x===0)))
 assert.ok(clear[1][7].storm.lost>0)
})

test('passage reaches each distinct plan exactly once for all six weather sources',()=>{
 const d=scenario()
 d.field.weather.pin={lat:19.69,lon:-155.13}
 d.field.weather.apply=8
 d.settings.event=8
 d.settings.loss=10
 for(const event of [0,1,2,3,4,5]){
  d.field.weather.event=event
  const rows=project(d),before=structuredClone(rows)
  const sim=plannedStorm(d,rows)
  assert.equal(sim.rows,rows)
  assert.equal(sim.year,8)
  assert.equal(sim.years,3)
  const first=passage(sim,0),end=passage(sim,1)
  for(const i of [0,1]){
   assert.equal(first.lb[i],rows[i][7].base)
   assert.equal(end.lb[i],rows[i][7].lb)
   assert.deepEqual(end.damage[i],rows[i][7].damage)
   assert.equal(end.lb[i],rows[i][7].storm.remaining)
  }
  assert.deepEqual(rows,before)
 }
})

test('saved and independent trials agree for matching layouts and remain separate when edited',()=>{
 const d=scenario()
 d.plans[1]=structuredClone(d.plans[0])
 const rows=project(d)
 const preview=experiment(d,0,{year:5,years:3,weather:d.field.weather,edges:[0,1,0,0],height:8})
 for(const [i,series] of rows.entries())for(const [j,a] of series.entries()){
  const b=preview.rows[i][j]
  for(const k of ['lb','base','total','carry','lost'])assert.equal(a[k],b[k])
  assert.deepEqual(a.damage,b.damage)
 }
 assert.equal(preview.weather.apply,0)
 assert.equal(d.field.weather.apply,5)
 d.field.layouts[0].edges.fill(0)
 const edited=project(d)
 assert.deepEqual(edited[0].map(a=>a.lb),edited[1].map(a=>a.lb))
 assert.ok(preview.rows[0][4].lb>edited[0][4].lb)
})

test('annual CSV distinguishes active residual losses from fresh hypothetical losses',()=>{
 const d=scenario()
 d.field.weather.pin={lat:19.69447,lon:-155.12347}
 const data=project(d),lines=csv(d)
 assert.doesNotMatch(results(d),/19\.69447|155\.12347|NaN|undefined/)
 assert.equal(lines[0].retained_pct,'')
 assert.equal(lines[0].cumulative_retained_pct,'')
 assert.equal(lines[14].retained_pct,'75.00')
 assert.equal(lines[15].recovery_carry_fraction,'0.666667')
 assert.notEqual(lines[15].actual_storm_loss_lb,lines[15].with_barrier_scenario_loss_lb)
 for(const [j,r] of lines.entries()){
  const a=data[Math.floor(j/10)][j%10]
  assert.equal(r.recovery_years,'3')
  assert.equal(r.actual_storm_loss_lb,a.lost.toFixed(2))
  assert.equal(r.actual_cumulative_storm_loss_lb,a.lostTotal.toFixed(2))
  assert.equal(r.healthy_benchmark_lb,a.base.toFixed(2))
  assert.equal(r.healthy_cumulative_benchmark_lb,a.baseTotal.toFixed(2))
  assert.equal(r.cumulative_retained_pct,a.retainedTotalPct?.toFixed(2)??'')
  assert.equal(r.ulu_scenario_lb,a.lb.toFixed(2))
  assert.equal(r.cumulative_lb,a.total.toFixed(2))
 }
})
