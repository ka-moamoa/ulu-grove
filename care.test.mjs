import test from 'node:test'
import assert from 'node:assert/strict'
import {entry,run} from './src/model.js'
import {eventImpact,project,restore,results,start,visit} from './src/fieldwork.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' differs from '+b)
function field(care){
 const d=start()
 Object.assign(d.field.weather,{event:3,speed:30,bearing:90,loss:25,apply:5,recovery:3})
 if(care)d.field.layouts[1].care=care
 return d
}
function csv(d){
 const [keys,...rows]=results(d).split('\r\n').map(s=>s.split(','))
 assert.equal(rows.length,20)
 assert.equal(new Set(keys).size,keys.length)
 return rows.map(row=>{
  assert.equal(row.length,keys.length)
  return Object.fromEntries(keys.map((k,i)=>[k,row[i]]))
 })
}

test('care survives a JSON round trip without adding fields to untouched layouts or aliasing input',()=>{
 const d=field({0:{years:1},4:{years:5},6:{replant:0},47:{replant:5}})
 const copy=restore(JSON.parse(JSON.stringify(d)))
 assert.deepEqual(copy,d)
 assert.ok(!Object.hasOwn(copy.field.layouts[0],'care'))
 const direct=restore(d)
 direct.field.layouts[1].care[0].years=4
 delete direct.field.layouts[1].care[47]
 assert.deepEqual(d.field.layouts[1].care[0],{years:1})
 assert.deepEqual(d.field.layouts[1].care[47],{replant:5})
 assert.deepEqual(restore(field({})),field({}))
 assert.deepEqual(restore(start()),start())
})

test('restoration rejects noncanonical cell numbers, ambiguous actions and invalid delays',()=>{
 const d=field()
 const bad=care=>{
  d.field.layouts[1].care=care
  assert.throws(()=>restore(d))
 }
 for(const value of [null,'1',false,[],1])bad(value)
 for(const key of ['','-1','48','1.2','01','1e0','+1','1 ','A1','NaN','__proto__'])bad({[key]:{years:2}})
 for(const action of [null,[],1,{},{unknown:1},{years:2,replant:0},{years:1,name:'x'},{years:0}])bad({0:action})
 for(const kind of ['years','replant']){
  for(const value of [-1,6,1.5,'3',null,false,NaN,Infinity])bad({0:{[kind]:value}})
 }
})

test('individual recovery times share the original impact and change only the selected survivors',()=>{
 const d=field({0:{years:1},2:{years:5}})
 Object.assign(d.settings,{event:6,loss:50})
 const before=structuredClone(d)
 const plain=structuredClone(d)
 delete plain.field.layouts[1].care
 const ordinary=project(plain),[a,b]=project(d)
 assert.deepEqual(a,ordinary[0])
 assert.deepEqual(b.slice(0,4),ordinary[1].slice(0,4))
 // Recovery choices are metadata on the impact row. Only later harvests change.
 const {outcomes,...atImpact}=b[4],{outcomes:defaultOutcomes,...control}=ordinary[1][4]
 assert.deepEqual(atImpact,control)
 assert.deepEqual([outcomes[0].years,outcomes[2].years],[1,5])
 assert.equal(defaultOutcomes[0].manual,false)
 assert.equal(outcomes[0].manual,true)
 assert.equal(b[4].damage[0],.25)
 assert.equal(b[4].damage[2],.25)
 for(let i=5;i<10;i++){
  assert.equal(b[i].damage[0],0)
  near(b[i].damage[2],.25*(9-i)/5)
  assert.equal(b[i].damage[4],ordinary[1][i].damage[4])
  assert.equal(b[i].base,ordinary[1][i].base)
  assert.equal(b[i].potential,b[i].base)
  assert.deepEqual(b[i].storm,ordinary[1][i].storm)
 }
 near(b[5].details[0].lb,20)
 near(b[5].details[2].lb,16)
 near(b[5].details[4].lb,20*(1-.25*2/3))
 near(b[8].lost,175*.25/5)
 near(b[9].lost,0)
 assert.deepEqual(d,before)
})

test('impact keeps the original crowns, then gaps and age-reset replants change geometry, pasture and previews',()=>{
 const d=field({40:{replant:0},42:{replant:2},44:{replant:1},46:{years:1}})
 const {herd,weather,layouts}=d.field
 layouts[1].guard=false
 Object.assign(d.settings,{event:10,loss:20})
 const original=structuredClone(d)
 const before=run(d.plans[1],d.settings,d.site)
 const changed=structuredClone(d.plans[1])
 changed[40]=null
 changed[42].start=7
 changed[44].start=6
 const later=run(changed,d.settings,d.site)
 const b=project(d)[1]
 assert.equal(b[4].trees,8)
 assert.equal(b[4].lb,5*5*.75)
 for(const id of [40,42,44]){
  assert.equal(b[4].damage[id],1)
  assert.equal(b[4].details[id].baseLb,5)
  assert.equal(b[4].details[id].lb,0)
  for(const r of b.slice(5))assert.equal(r.damage[id],0)
 }
 assert.equal(b[5].trees,6)
 assert.equal(b[5].details[40],undefined)
 assert.equal(b[5].details[42],undefined)
 assert.equal(b[5].details[44].age,1)
 assert.equal(b[5].grazing.flags[40],'grass')
 assert.equal(b[5].grazing.flags[44],'defer')
 assert.equal(b[6].details[42].age,1)
 assert.equal(b[9].details[44].age,5)
 assert.equal(b[9].details[44].lb,4)
 assert.equal(b[9].details[44].v,d.plans[1][44].v)
 assert.equal(b[9].details[42].lb,0)
 assert.equal(b[9].details[40],undefined)
 assert.equal(b[9].lb,5*160+4)
 let total=0,lost=0
 for(const [i,r] of b.entries()){
  const actual=i<5?before[i]:later[i]
  for(const key of ['trees','cover','close','open','area','overlap','marks'])assert.deepEqual(r[key],actual[key])
  assert.deepEqual(r.grazing,visit(actual,layouts[1],herd))
  assert.deepEqual(r.storm,eventImpact(actual,layouts[1],weather))
  assert.deepEqual(r.storm,eventImpact(r,layouts[1],weather))
  near(r.base,before[i].lb)
  near(r.baseTotal,before[i].total)
  near(r.potential,actual.lb)
  near(r.storm.remaining,r.potential*.75)
  near(r.lb+r.lost,r.base)
  near(r.total,total+=r.lb)
  near(r.lostTotal,lost+=r.lost)
  near(r.total+r.lostTotal,r.baseTotal)
  const trees=r.details.filter(t=>t?.kind==='ulu')
  near(trees.reduce((sum,t)=>sum+t.lb,0),r.lb)
  for(const t of trees){
   near(t.baseLb,actual.details[t.id].lb)
   near(t.lb,t.baseLb*(1-r.damage[t.id]))
  }
  if(r.base)near(r.retainedPct,100*r.lb/r.base)
  else assert.equal(r.retainedPct,null)
  if(r.baseTotal)near(r.retainedTotalPct,100*r.total/r.baseTotal)
  else assert.equal(r.retainedTotalPct,null)
 }
 assert.deepEqual(d,original)
})

test('care never changes an empty cell, co-crop or planting added after a storm, and is dormant without a storm',()=>{
 const d=field()
 d.plans[1][1]=entry('ulu',6)
 d.plans[1][3]=entry('kalo')
 d.plans[1][5]=entry('uala')
 const original=project(d),exported=results(d)
 d.field.layouts[1].care={1:{replant:0},3:{replant:2},5:{years:4},7:{replant:1}}
 assert.deepEqual(project(d),original)
 assert.equal(results(d),exported)
 d.field.layouts[1].care[0]={replant:0}
 d.field.weather.apply=0
 const quiet=project(d)
 assert.ok(quiet.flat().every(r=>r.lb===r.base&&r.damage.every(v=>v===0)))
 delete d.field.layouts[1].care
 assert.deepEqual(project(d),quiet)
})

test('a first-year loss can delay first bearing and a year-ten loss does not create an extra annual row',()=>{
 const d=field({0:{replant:5}})
 d.plans[1].fill(null)
 d.plans[1][0]=entry('ulu')
 d.field.weather.apply=1
 const first=project(d)[1]
 assert.equal(first[0].damage[0],1)
 assert.equal(first[0].lost,0)
 assert.deepEqual(first.map(r=>r.trees),[1,0,0,0,0,1,1,1,1,1])
 assert.equal(first[4].lost,5)
 assert.equal(first[9].lb,5)
 assert.equal(first[9].lost,195)
 d.field.weather.apply=10
 const last=project(d)[1]
 assert.equal(last.length,10)
 assert.equal(last[9].trees,1)
 assert.equal(last[9].lb,0)
 assert.equal(last[9].lostTotal,200)
})

test('annual CSV reports actual geometry and treatment alongside the original benchmark without the pin',()=>{
 const d=field({0:{years:2},40:{replant:0},42:{replant:2}})
 d.field.weather.pin={lat:19.69447,lon:-155.12347}
 const rows=csv(d),b=project(d)[1]
 assert.doesNotMatch(results(d),/19\.69447|155\.12347|undefined|NaN/)
 assert.ok(rows.slice(0,14).every(line=>line.care_actions===''))
 const [impact,gap,replaced]=rows.slice(14)
 assert.equal(impact.care_recovery_overrides,'1')
 assert.equal(impact.care_lost_trees,'2')
 assert.equal(impact.care_gaps,'0')
 assert.equal(gap.care_gaps,'2')
 assert.equal(gap.care_replacements,'0')
 assert.equal(replaced.care_gaps,'1')
 assert.equal(replaced.care_replacements,'1')
 assert.match(replaced.care_actions,/A1 recover 2y/)
 assert.match(replaced.care_actions,/A6 leave gap/)
 assert.match(replaced.care_actions,/C6 replant \+2y/)
 for(const [i,line] of rows.slice(10).entries()){
  const r=b[i]
  assert.equal(+line.ulu_trees,r.trees)
  assert.equal(line.crown_cover_pct,r.cover.toFixed(2))
  assert.equal(+line.crown_pairs_overlapping,r.close)
  assert.equal(+line.beds_outside_crowns_m2,r.open)
  assert.equal(+line.beds_touched,r.overlap)
  assert.equal(+line.wet_marks_planted,r.marks[2])
  assert.equal(+line.paddock_m2,r.grazing.area)
  assert.equal(line.healthy_benchmark_lb,r.base.toFixed(2))
  assert.equal(line.before_storm_lb,r.potential.toFixed(2))
  assert.equal(line.after_storm_if_applied_lb,r.storm.remaining.toFixed(2))
  assert.equal(line.ulu_scenario_lb,r.lb.toFixed(2))
  assert.equal(line.actual_cumulative_storm_loss_lb,r.lostTotal.toFixed(2))
 }
})
