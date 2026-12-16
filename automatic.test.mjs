import test from 'node:test'
import assert from 'node:assert/strict'
import {windExample} from './src/windScenario.js'
import {entry,run} from './src/model.js'
import {naalehuExample,project,restore,results,sampleSeries,start,visit} from './src/fieldwork.js'
import {experiment,passage,plannedStorm} from './src/recovery.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' differs from '+b)
const losses=a=>a.outcomes.filter(o=>o?.lost).length
const trees=a=>a.details.filter(t=>t?.kind==='ulu')
function field(auto={},weather={}){
 const d=start()
 d.field.layouts[0].height=8
 Object.assign(d.field.weather,{
  event:3,speed:70,bearing:90,apply:5,recovery:3,loss:0,reduction:30,
  auto:{limit:70,replant:1,canopy:0,fail:0,...auto},...weather
 })
 return d
}
function checkEnd(sim){
 const first=passage(sim,0),last=passage(sim,1)
 for(const [i,series] of sim.rows.entries()){
  const a=series[sim.year-1]
  near(first.lb[i],a.base)
  assert.ok(first.felled[i].every(v=>v===0))
  assert.equal(first.rowFall[i],0)
  near(last.lb[i],a.lb)
  assert.deepEqual(last.damage[i],a.damage)
  assert.deepEqual(last.felled[i],a.outcomes.map(o=>Number(!!o?.lost)))
 }
}

test('moving G1 in the wind example changes the fate of E1 without changing the storm or layout A',()=>{
 const d=windExample()
 const before=project(d)
 const sheltered=before[1][4]
 assert.equal(sheltered.storm.worst[4].blocker,6)
 assert.equal(sheltered.outcomes[4].lost,false)
 assert.deepEqual(before.map(rows=>losses(rows[4])),[12,2])
 d.plans[1][14]=d.plans[1][6]
 d.plans[1][6]=null
 const after=project(d)
 const exposed=after[1][4]
 assert.equal(exposed.storm.worst[4].blocker,null)
 assert.equal(exposed.outcomes[4].lost,true)
 assert.deepEqual(after.map(rows=>losses(rows[4])),[12,3])
 assert.deepEqual(after[0],before[0])
 assert.ok(after[1][9].total<before[1][9].total)
 checkEnd(plannedStorm(d))
})

test('automatic settings round trip by value and reject invalid thresholds, percentages and delays',()=>{
 const legacy=naalehuExample()
 assert.deepEqual(restore(legacy),legacy)
 for(const auto of [{limit:1,replant:0,canopy:0,fail:0},{limit:160,replant:5,canopy:40,fail:160}]){
  const d=field(auto)
  assert.deepEqual(restore(JSON.parse(JSON.stringify(d))),d)
  const copy=restore(d)
  copy.field.weather.auto.limit=99
  assert.deepEqual(d.field.weather.auto,auto)
 }
 for(const [key,min,max] of [['limit',1,160],['replant',0,5],['canopy',0,40],['fail',0,160]]){
  for(const value of [min-1,max+1,null,NaN,Infinity,1.5,'1',true,undefined]){
   assert.throws(()=>restore(field({[key]:value})),key+' should reject '+value)
  }
 }
 for(const auto of [null,false,'on',[],{},1])assert.throws(()=>restore(field({},{auto})))
})

test('east row protects real A while open B reaches the inclusive threshold despite zero ordinary crop loss',()=>{
 const d=field(),before=structuredClone(d)
 const rows=project(d),[a,b]=rows.map(series=>series[4])
 assert.deepEqual([a.trees,b.trees],[12,8])
 assert.deepEqual([losses(a),losses(b)],[0,8])
 assert.deepEqual([a.lb,b.lb],[60,0])
 assert.deepEqual(rows.map(series=>series[9].lb),[2400,40])
 // At 37.5 m downwind the first tree is in the 2–5 height band.
 const h=6.5*(.1+.9*(.095+.0905*5)),reduction=30*30/(11*8)*(1-h/8)
 const w=a.storm.worst[0]
 assert.equal(w.index,0)
 assert.equal(w.from,90)
 assert.equal(w.edge,1)
 assert.equal(w.open,70)
 near(w.height,h)
 near(w.distance,37.5)
 near(w.rowPct,reduction)
 near(w.canopyPct,0)
 near(w.kt,70*(1-reduction/100))
 assert.equal(w.failed,false)
 assert.equal(a.storm.failureIndex,-1)
 assert.equal(b.storm.worst[0].rowPct,0)
 for(const hit of [a,b]){
  assert.equal(hit.outcomes.length,48)
  assert.equal(hit.outcomes[17],null) // kalo
  assert.equal(hit.outcomes[3],null) // empty
  for(const t of trees(hit)){
   const o=hit.outcomes[t.id]
   assert.equal(o.lost,hit===b)
   assert.equal(o.manual,false)
   assert.equal(o.autoLost,hit===b)
   assert.equal(o.crossing,hit===b?0:-1)
   assert.equal(o.replant,hit===b?1:null)
   near(hit.storm.peaks[t.id],hit.storm.worst[t.id].kt)
  }
 }
 const sim=plannedStorm(d,rows)
 assert.equal(sim.rows,rows)
 checkEnd(sim)
 assert.deepEqual(d,before)

 d.field.weather.bearing=270
 assert.deepEqual(project(d).map(series=>losses(series[4])),[12,8])
 d.field.weather.bearing=90
 d.field.weather.auto.fail=70
 const failed=plannedStorm(d)
 const hit=failed.rows[0][4]
 assert.equal(hit.storm.failureIndex,0)
 assert.equal(hit.storm.worst[0].failed,true)
 assert.equal(hit.storm.worst[0].rowPct,0)
 assert.equal(losses(hit),12)
 assert.equal(passage(failed,1).rowFall[0],1)
 checkEnd(failed)
})

test('off, first year, final year and total fruit loss are separate from tree loss',()=>{
 const d=field({limit:71,replant:0},{apply:0,loss:100})
 assert.equal(plannedStorm(d),null)
 assert.ok(project(d).flat().every(a=>a.lb===a.base&&a.lost===0))
 const w=d.field.weather
 w.apply=5
 const b=project(d)[1]
 assert.equal(b[4].lb,0)
 assert.equal(losses(b[4]),0)
 assert.equal(b[9].lb,1600)
 w.apply=1
 w.auto.limit=70
 d.plans[1][1]=entry('ulu',2)
 let sim=plannedStorm(d)
 const first=sim.rows[1]
 assert.equal(losses(first[0]),8)
 assert.equal(first[0].outcomes[1],null)
 assert.equal(first[0].lost,0)
 assert.equal(first[1].trees,1)
 assert.equal(first[9].lb,175)
 checkEnd(sim)
 w.apply=10
 w.auto.replant=5
 sim=plannedStorm(d)
 assert.equal(losses(sim.rows[1][9]),9)
 assert.equal(sim.rows[1][9].lb,0)
 assert.ok(sim.rows[1].slice(0,9).every(a=>a.base===a.lb))
 checkEnd(sim)
 w.speed=0
 w.auto.limit=1
 assert.ok(project(d).flat().every(a=>a.lb===a.base))
})

test('a real turning replay crosses the local threshold only on the last sample behind the east row',()=>{
 // In this six-frame member, the strongest free wind (24.18 kt) is
 // sheltered at cell 16. The last 22.71 kt sample enters from the south.
 const d=field({limit:22},{event:2,grid:1,member:1,reduction:75})
 d.plans[1][16]=entry('ulu')
 const sim=plannedStorm(d),[a,b]=sim.rows.map(rows=>rows[4])
 assert.equal(sim.frames.length,6)
 assert.equal(sim.peakIndex,1)
 assert.equal(a.outcomes[16].crossing,5)
 assert.equal(b.outcomes[16].crossing,1)
 assert.equal(a.storm.worst[16].index,5)
 assert.equal(a.storm.worst[16].edge,2)
 near(a.storm.worst[16].kt,sim.frames[5].kt)
 near(a.storm.worst[16].from,sim.frames[5].from)
 near(a.storm.worst[16].rowPct,0)
 const before=passage(sim,.77)
 assert.equal(before.index,4)
 assert.equal(before.felled[0][16],0)
 assert.equal(before.felled[1][16],1)
 const hit=passage(sim,.82),exit=passage(sim,.95)
 assert.equal(hit.index,5)
 assert.equal(hit.damage[0][16],1)
 near(hit.fallFrom[0][16],sim.frames[5].from)
 assert.ok(hit.felled[0][16]>0&&hit.felled[0][16]<1)
 assert.ok(exit.wind[0][16]<22)
 assert.equal(exit.damage[0][16],1)
 assert.ok(exit.felled[0][16]>hit.felled[0][16])
 assert.equal(passage(sim,.99).felled[0][16],1)
 checkEnd(sim)
 assert.deepEqual(passage(sim,.77),before,'Reverse seek should undo later damage')
})

test('row failure starts on the first free-wind crossing and persists as the wind turns and weakens',()=>{
 const d=field({limit:24,fail:24},{event:2,grid:1,member:1,reduction:75})
 d.field.layouts[0].edges.fill(1)
 const sim=plannedStorm(d),a=sim.rows[0][4]
 assert.equal(a.storm.failureIndex,1)
 assert.equal(a.outcomes[16].crossing,1)
 assert.equal(a.storm.worst[16].failed,true)
 const frames=sampleSeries(d.field.weather)
 assert.ok(sim.trace[0][0].wind[16]<frames[0].kt)
 for(let i=1;i<frames.length;i++)near(sim.trace[0][i].wind[16],frames[i].kt)
 assert.equal(passage(sim,.15).rowFall[0],0)
 assert.equal(passage(sim,1).rowFall[0],1)
 checkEnd(sim)
 d.field.weather.auto.fail=25
 const intact=plannedStorm(d)
 assert.equal(intact.rows[0][4].storm.failureIndex,-1)
 assert.equal(intact.rows[0][4].outcomes[16].lost,false)
 assert.equal(passage(intact,1).rowFall[0],0)
})

test('windward trees shade downwind crowns according to height, size and spacing, even without edge rows',()=>{
 const d=field({canopy:40,limit:65})
 // Three adjacent trees in the middle row. A has an additional east row.
 for(const plan of d.plans){
  plan.fill(null)
  for(const id of [18,19,20])plan[id]=entry('ulu')
 }
 const sim=plannedStorm(d),[a,b]=sim.rows.map(rows=>rows[4])
 const radius=4*(.095+.0905*5),height=6.5*(.1+.9*radius/4)
 const pct=40*(1-5/(6*height))*radius/4
 for(const hit of [a,b]){
  const [west,center,east]=hit.storm.worst.slice(18,21)
  assert.equal(west.blocker,19)
  assert.equal(center.blocker,20)
  assert.equal(east.blocker,null)
  near(west.canopyPct,pct)
  near(center.canopyPct,pct)
  near(east.canopyPct,0)
  near(west.kt,70*(1-west.rowPct/100)*(1-pct/100))
 }
 assert.ok(a.storm.worst[18].kt<b.storm.worst[18].kt)
 assert.equal(b.storm.worst[18].rowPct,0)
 assert.deepEqual(b.outcomes.slice(18,21).map(o=>o.lost),[false,false,true])
 checkEnd(sim)
 d.field.weather.bearing=270
 const west=project(d)[1][4]
 assert.deepEqual(west.outcomes.slice(18,21).map(o=>o.lost),[true,false,false])
 assert.equal(west.storm.worst[20].blocker,19)
 d.field.weather.bearing=90
 d.plans[1][19]=null
 const farther=project(d)[1][4].storm.worst[18]
 assert.equal(farther.blocker,20)
 near(farther.canopyPct,40*(1-10/(6*height))*radius/4)
 d.plans[1][20]=null
 d.plans[1][21]=entry('ulu',5)
 const young=project(d)[1][4].storm.worst[18]
 assert.equal(young.blocker,null,'A seedling fifteen metres away cannot reach this tree')
 d.plans[1][19]=entry('ulu',5)
 const close=project(d)[1][4].storm.worst[18]
 assert.equal(close.blocker,19)
 assert.ok(close.canopyPct>0&&close.canopyPct<farther.canopyPct)
 d.field.weather.auto.canopy=0
 assert.equal(losses(project(d)[1][4]),3)
})

test('a station replay uses the first speed crossing for felling, independent of gusts and the later peak',()=>{
 const d=field({limit:20},{event:0,station:0})
 const sim=plannedStorm(d)
 const {frames}=sim,hit=sim.rows[1][4]
 const crossing=frames.findIndex(f=>f.kt>=20)
 const gust=frames.findIndex(f=>f.gust>=20)
 assert.ok(gust>=0&&gust<crossing&&crossing<sim.peakIndex)
 assert.equal(hit.outcomes[0].crossing,crossing)
 assert.equal(hit.storm.worst[0].index,sim.peakIndex)
 const at=i=>passage(sim,.08+.84*(i+.5)/frames.length)
 assert.equal(at(gust).damage[1][0],0)
 assert.equal(at(crossing-1).felled[1][0],0)
 assert.equal(at(crossing).damage[1][0],1)
 assert.ok(at(crossing).felled[1][0]>0)
 near(at(sim.peakIndex).fallFrom[1][0],frames[crossing].from)
 checkEnd(sim)
})

test('custom wind ramp preserves shelter until the exact failure speed, then losses persist through calm',()=>{
 const d=field({fail:40,limit:40},{speed:80})
 const sim=plannedStorm(d)
 // Halfway through the 0.22 entrance ramp the eased wind is exactly 40 kt.
 const before=passage(sim,.109),at=passage(sim,.11),after=passage(sim,.12)
 assert.ok(before.kt<40&&before.wind[0][0]<before.kt)
 assert.equal(before.damage[0][0],0)
 assert.equal(before.felled[0][0],0)
 assert.equal(before.rowFall[0],0)
 near(at.kt,40)
 near(at.wind[0][0],40)
 assert.equal(at.damage[0][0],1)
 assert.ok(after.rowFall[0]>0&&after.rowFall[0]<1)
 assert.ok(after.felled[0][0]>0&&after.felled[0][0]<1)
 assert.equal(after.rowFall[1],0,'Open B has no row to lose')
 assert.equal(sim.rows[1][4].storm.failureIndex,-1)
 for(const p of [.5,.9,1]){
  const f=passage(sim,p)
  assert.deepEqual(f.lb,[0,0])
  assert.equal(f.felled[0][0],1)
  assert.equal(f.rowFall[0],1)
 }
 checkEnd(sim)
})

test('manual care keeps an exposed tree or removes a sheltered one, rebuilding geometry and grazing after impact',()=>{
 const d=field({},{loss:5})
 const [a,b]=d.field.layouts
 a.care={0:{replant:0}}
 b.guard=false
 b.care={0:{years:1},2:{replant:2},40:{replant:0},1:{replant:0},17:{years:1}}
 d.plans[1][1]=entry('ulu',6)
 Object.assign(d.settings,{event:10,loss:20})
 const original=structuredClone(d)
 const sim=plannedStorm(restore(JSON.parse(JSON.stringify(d))))
 const [protectedRows,openRows]=sim.rows
 const hit=openRows[4]
 assert.deepEqual(hit.outcomes[0],{manual:true,autoLost:true,lost:false,years:1,crossing:0,replant:null})
 assert.equal(hit.outcomes[2].replant,2)
 assert.equal(hit.outcomes[40].replant,0)
 assert.equal(hit.outcomes[1],null)
 assert.equal(hit.outcomes[17],null)
 assert.equal(protectedRows[4].outcomes[0].autoLost,false)
 assert.equal(protectedRows[4].outcomes[0].lost,true)
 assert.equal(protectedRows[5].details[0],undefined)
 assert.equal(hit.storm.remaining,0)
 near(hit.lb,5*(1-.05*(70/30)**2))
 assert.equal(openRows[5].details[0].lb,40)
 assert.equal(openRows[5].details[1].age,1)
 assert.equal(openRows[5].details[2],undefined)
 assert.equal(openRows[6].details[2].age,1)
 assert.equal(openRows[5].grazing.flags[40],'grass')
 assert.equal(openRows[5].grazing.flags[42],'defer')
 checkEnd(sim)
 // Independently rebuild the planting that should exist after the storm.
 const later=structuredClone(d.plans[1])
 later[40]=null
 later[2].start=7
 for(const id of [4,6,42,44,46])later[id].start=6
 const baseline=run(d.plans[1],d.settings,d.site),rebuilt=run(later,d.settings,d.site)
 for(const [j,row] of openRows.entries()){
  const actual=j<5?baseline[j]:rebuilt[j]
  for(const k of ['trees','cover','area','close','open','overlap','marks'])assert.deepEqual(row[k],actual[k])
  assert.deepEqual(row.grazing,visit(actual,b,d.field.herd))
  near(row.potential,actual.lb)
  near(row.lb,trees(row).reduce((n,t)=>n+t.lb,0))
  near(row.lb+row.lost,baseline[j].lb)
  near(row.total+row.lostTotal,baseline[j].total)
 }
 const [columns,...lines]=results(d).split('\r\n').map(s=>s.split(','))
 assert.equal(lines.length,20)
 const records=lines.map(row=>{
  assert.equal(row.length,columns.length)
  return Object.fromEntries(columns.map((k,i)=>[k,row[i]]))
 })
 const storm=records[14],next=records[15]
 assert.equal(+storm.auto_limit_kt,70)
 assert.equal(+storm.auto_lost_trees,8)
 assert.equal(+storm.effective_lost_trees,7)
 assert.equal(+next.effective_gaps,2)
 assert.equal(+next.effective_replacements,5)
 assert.equal(+records[16].effective_replacements,6)
 assert.equal(+records[19].ulu_scenario_lb,openRows[9].lb)
 assert.deepEqual(d,original)
})

test('automatic failures are opt-in and do not leak into the same-planting trial',()=>{
 const d=field({limit:1,canopy:40,fail:1,replant:0},{loss:10})
 d.field.layouts[0].care={0:{replant:0}}
 const legacy=structuredClone(d)
 delete legacy.field.weather.auto
 delete legacy.field.layouts[0].care
 const normal=plannedStorm(legacy)
 assert.deepEqual(normal.rows.map(rows=>losses(rows[4])),[0,0])
 checkEnd(normal)
 assert.doesNotMatch(results(legacy),/auto_limit_kt/)
 const matched=experiment(d,0,{weather:d.field.weather})
 const plain=experiment(legacy,0,{weather:legacy.field.weather})
 assert.deepEqual(matched.rows,plain.rows)
 for(const p of [0,.12,.5,.97,1])assert.deepEqual(passage(matched,p),passage(plain,p))
})
