import test from 'node:test'
import assert from 'node:assert/strict'
import {entry,run} from './src/model.js'
import {eventImpact,frameImpact,peakIndex,sampleSeries,start,storm,visit} from './src/fieldwork.js'
import {experiment,passage,recoveryCSV} from './src/recovery.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} differs from ${b}`)
const custom=(extras={})=>({...storm(),event:3,bearing:90,speed:30,...extras})
function freeze(obj){
 if(obj&&typeof obj==='object'){
  Object.values(obj).forEach(freeze)
  Object.freeze(obj)
 }
 return obj
}
function csv(sim){
 const [keys,...lines]=recoveryCSV(sim).split('\r\n').map(s=>s.split(','))
 assert.equal(new Set(keys).size,keys.length)
 assert.equal(lines.length,10)
 return lines.map(r=>{
  assert.equal(r.length,keys.length)
  return Object.fromEntries(keys.map((key,i)=>[key,r[i]]))
 })
}

test('both sides copy only the chosen orchard and keep the saved storm out of the preview',()=>{
 const d=start()
 d.field.layouts[1].mask[8]=true
 d.field.weather.apply=5
 d.settings.event=5
 d.settings.loss=25
 const opts={year:5,years:3,height:8,edges:[0,0,1,0],weather:custom({apply:5})}
 const original=JSON.stringify([d,opts])
 const sim=experiment(freeze(d),1,freeze(opts))
 assert.equal(sim.plan,1)
 assert.equal(sim.weather.apply,0)
 assert.deepEqual(sim.field.layouts[0].edges,[0,0,1,0])
 assert.deepEqual(sim.field.layouts[1].edges,[0,0,0,0])
 for(const l of sim.field.layouts){
  assert.equal(l.height,8)
  assert.deepEqual(l.mask,d.field.layouts[1].mask)
  assert.notEqual(l.mask,d.field.layouts[1].mask)
 }
 assert.notEqual(sim.field.layouts[0].mask,sim.field.layouts[1].mask)
 const baseline=run(d.plans[1],d.settings,d.site)
 for(const side of sim.rows){
  assert.equal(side.length,10)
  let sum=0
  for(const [i,a] of side.entries()){
   assert.equal(a.year,i+1)
   assert.equal(a.damage.length,48)
   assert.deepEqual(a.details,baseline[i].details)
   assert.equal(a.base,baseline[i].lb)
   near(a.lb+a.lost,a.base)
   sum+=a.lb
   near(a.total,sum)
  }
  near(side[4].base,8*5*.75)
  near(side[4].lb,8*5*.75*.75)
 }
 assert.deepEqual(sim.rows[0],sim.rows[1]) // A south row cannot block a due east wind.
 passage(sim,.5)
 recoveryCSV(sim)
 assert.equal(JSON.stringify([d,opts]),original)
})

test('damaged nonbearing trees carry a fraction into bearing years, later plantings stay undamaged',()=>{
 const d=start()
 d.plans[0]=Array(48).fill(null)
 d.plans[0][0]=entry('ulu',1)
 d.plans[0][1]=entry('ulu',5)
 d.plans[0][2]=entry('kalo',1)
 const sim=experiment(d,0,{year:4,years:7,weather:custom()})
 for(const rows of sim.rows){
  assert.equal(rows[3].lost,0)
  assert.ok(rows[3].damage[0]>0)
  for(const [i,row] of rows.entries()){
   const factor=i<3?0:(10-i)/7
   near(row.damage[0],rows[3].damage[0]*factor)
   assert.equal(row.damage[1],0)
   assert.equal(row.damage[2],0)
   near(row.lost,row.details[0].lb*row.damage[0])
  }
  near(rows[8].base,175+5)
 }
 near(sim.rows[1][3].damage[0],.25)
 near(sim.rows[1][4].lost,5*.25*6/7)
 const s=experiment(d,0,{year:4,years:3,weather:custom()})
 assert.deepEqual(s.rows[0].map(a=>a.carry),[0,0,0,1,2/3,1/3,0,0,0,0])
 assert.equal(s.rows[1][6].lb,s.rows[1][6].base)
})

test('sampled replays use each true wind vector, shelter and cumulative maximum on either side',()=>{
 const d=start()
 const sim=experiment(d,0,{year:8,years:3,height:9,edges:[1,1,0,0]})
 const frames=sampleSeries(d.field.weather)
 assert.deepEqual(sim.frames,frames)
 assert.deepEqual(sim.peak,frames[peakIndex(frames)])
 assert.equal(sim.peak.kt,28)
 assert.equal(sim.peak.gust,47)
 const a=run(d.plans[0],d.settings,d.site)[7]
 for(const [j,layout] of sim.field.layouts.entries()){
  const g=visit(a,layout,d.field.herd)
  const check=eventImpact(a,layout,sim.weather,frames,g)
  const highest=Array(48).fill(0)
  for(const [i,frame] of frames.entries()){
   const p=.08+.84*(i+.5)/frames.length
   const current=passage(sim,p)
   assert.equal(current.index,i)
   assert.equal(current.kt,frame.kt)
   assert.equal(current.from,frame.from)
   assert.equal(current.utc,frame.utc)
   const impact=frameImpact(a,layout,sim.weather,frame,g)
   for(const t of impact.tree){
    near(current.wind[j][t.id],t.kt)
    highest[t.id]=Math.max(highest[t.id],t.kt)
   }
   for(const [id,speed] of highest.entries())near(current.damage[j][id],Math.min(1,.25*(speed/30)**2))
  }
  near(sim.rows[j][7].lost,check.lost)
  near(sim.rows[j][7].lb,check.remaining)
  assert.equal(passage(sim,1).lb[j],sim.rows[j][7].lb)
  assert.deepEqual(passage(sim,1).damage[j],sim.rows[j][7].damage)
 }
 assert.ok(sim.rows[0][7].lb>sim.rows[1][7].lb)
 for(let i=0;i<10;i++)assert.ok(sim.rows[0][i].lb>=sim.rows[1][i].lb)
})

test('custom storm rises and falls smoothly without undoing damage or depending on playback order',()=>{
 const sim=experiment(start(),0,{weather:custom()})
 const atStart=passage(sim,0),rising=passage(sim,.11),top=passage(sim,.5),end=passage(sim,1)
 assert.equal(atStart.kt,0)
 assert.deepEqual(atStart.lb,[60,60])
 near(rising.kt,15)
 near(rising.damage[1][0],.25/4)
 near(top.kt,30)
 near(top.lb[1],45)
 assert.equal(end.kt,0)
 assert.deepEqual(end.lb,top.lb)
 assert.deepEqual(end.damage,top.damage)
 assert.deepEqual(passage(sim,-1),atStart)
 assert.deepEqual(passage(sim,2),end)
 assert.deepEqual(passage(sim,.11),rising)
 top.damage[1][0]=0
 assert.equal(passage(sim,.5).damage[1][0],.25)
})

test('loss caps and boundary years remain finite, including empty or delayed plans',()=>{
 for(const years of [0,1]){
  const sim=experiment(start(),0,{year:8,years,weather:custom({speed:120,loss:100}),edges:[0,0,0,0]})
  assert.deepEqual(sim.rows[0],sim.rows[1])
  assert.equal(sim.rows[1][7].lb,0)
  assert.equal(sim.rows[1][8].lb,sim.rows[1][8].base)
 }
 const d=start()
 d.plans[0].fill(null)
 d.settings.delay=2
 const empty=experiment(d,0,{year:1})
 assert.deepEqual(passage(empty,1).lb,[0,0])
 assert.ok(empty.rows.flat().every(a=>a.lb===0&&a.damage.every(f=>f===0)))
 const last=experiment(d,1,{year:10,weather:custom({reduction:0})})
 assert.deepEqual(last.rows[0],last.rows[1])
 assert.equal(last.rows[1][9].base,8*125)
 near(last.rows[1][9].lost,8*125*.25)
 const calm=experiment(d,1,{weather:custom({speed:0})})
 assert.ok(calm.rows.flat().every(a=>a.base===a.lb))
})

test('CSV has one paired line per year and omits exact coordinates and site fields for every weather source',()=>{
 const pin={lat:19.72031,lon:-155.04851}
 const d=start()
 d.field.weather.pin=pin
 for(const event of [0,1,2,3,4,5]){
  const sim=experiment(d,0,{year:7,years:2,weather:{event}})
  const rows=csv(sim)
  const content=recoveryCSV(sim)
  assert.ok(!content.includes(String(pin.lat))&&!content.includes(String(pin.lon)))
  assert.doesNotMatch(content,/ssurgo|latitude|longitude/i)
  assert.equal(rows[0].source_layout,'A')
  assert.equal(rows[6].barrier_edges,'East')
  assert.equal(Number(rows[6].wind_samples),sim.frames.length)
  assert.equal(Number(rows[6].shock_remaining_fraction),1)
  assert.equal(Number(rows[7].shock_remaining_fraction),.5)
  assert.equal(Number(rows[8].shock_remaining_fraction),0)
  assert.equal(rows[6].with_barrier_yield_lb,sim.rows[0][6].lb.toFixed(2))
  assert.equal(rows[6].without_barrier_loss_lb,sim.rows[1][6].lost.toFixed(2))
  assert.equal(rows[9].cumulative_with_minus_without_lb,(sim.rows[0][9].total-sim.rows[1][9].total).toFixed(2))
  for(const j of [0,1])assert.equal(passage(sim,1).lb[j],sim.rows[j][6].lb)
 }
})

test('invalid inputs cannot silently create a false storm or invalid arithmetic',()=>{
 const d=start()
 for(const opts of [null,{year:0},{year:11},{year:2.1},{years:-1},{years:NaN},{years:11},
  {height:0},{height:11},{edges:[]},{edges:[1,0,,1]},{edges:[0,2,0,1]},
  {weather:null},{weather:{event:4}},{weather:{event:6}},{weather:{loss:101}},
  {weather:{reduction:76}},{weather:{bearing:-10}},{weather:{speed:Infinity}}]){
  assert.throws(()=>experiment(d,0,opts))
 }
 assert.throws(()=>experiment(d,2))
 assert.throws(()=>passage(experiment(d,0),NaN))
})
