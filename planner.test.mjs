import {test} from 'node:test'
import assert from 'node:assert/strict'
import {entry,defaults,run,evaluate,plantAt} from './src/model.js'
import {growth,pruneDefaults} from './src/growth.js'
import {specs} from './src/species.js'
import {access,tasks,template,applyDesign,siteAdvice,forestExample} from './src/orchard.js'
import {severeTrial} from './src/severe.js'
import {frameImpact,restore,project,results,start} from './src/fieldwork.js'
import {placeExample} from './src/windScenario.js'
import {budgetYears} from './src/budgetEngine.js'
import {sunPath} from './src/sunlight.js'

const empty=()=>Array(48).fill(null)
const year=(p,y,lat)=>evaluate(p,y,defaults(),Array(48).fill(0),lat)
const succession=()=>({...entry('cover'),end:2,next:{...entry('ulu',3),prune:pruneDefaults('ulu')}})
test('reference canopy, independent cutting triggers, impact and regrowth are distinct',()=>{
 const p={...entry('ulu'),prune:{first:7,every:4,height:3,width:5,atHeight:4,atWidth:12,loss:30}}
 const a=run([p,...empty().slice(1)],defaults(),Array(48).fill(0))
 const tree=j=>a[j-1].details[0]
 assert.equal(tree(6).pruned,false)
 assert.equal(tree(7).pruned,true)
 assert.equal(tree(7).height,3)
 assert.equal(tree(7).radius,2.5)
 assert.equal(a[6].lb,75*.7)
 assert.equal(a[7].lb,125*.85)
 assert.equal(a[8].lb,175)
 assert.equal(tree(10).height,6.5)
 assert.equal(tree(10).radius,4)
 assert.equal(tasks(a)[6].cut[0].id,0)
 assert.equal(tasks(a)[7].regrow[0].id,0)
 const wide={...p,prune:{...p.prune,atHeight:15,atWidth:5}}
 assert(growth(wide,7,defaults()).pruned)
})
test('successor ʻulu can be lost, deferred and replanted in both trials',()=>{
 const d=start()
 d.plans[0]=empty()
 d.plans[0][0]=succession()
 d.field.layouts[0].care={0:{replant:2}}
 Object.assign(d.field.weather,{apply:5,pin:{lat:19.02,lon:-155.71}})
 const regular=project(d)[0],severe=severeTrial(d,0,{replant:2}).rows[1]
 for(const series of [regular,severe]){
  assert.equal(series[0].details[0].kind,'cover')
  assert.equal(series[2].details[0].age,1)
  assert.equal(series[5].details[0],undefined)
  assert.equal(series[6].details[0].age,1)
  assert.equal(series[9].lb,0)
  assert.equal(series[9].light.lat,19.02)
 }
 const r=restore(d)
 assert.deepEqual(r.plans,d.plans)
 assert.equal(plantAt(r.plans[0][0],3).kind,'ulu')
})
test('year gaps, no nested succession or impossible cuts in saved plans',()=>{
 const d=start(),q=succession()
 d.plans[1][2]=q
 q.next.start=5
 assert.equal(plantAt(q,4),null)
 assert.deepEqual(restore(d),d)
 q.next.prune.width=12
 assert.throws(()=>restore(d))
 q.next.prune=pruneDefaults('ulu')
 q.end=5
 assert.throws(()=>restore(d))
 q.end=2
 q.next.next=entry('niu',7)
 assert.throws(()=>restore(d))
 delete q.next.next
 q.next.kind='kalo'
 assert.throws(()=>restore(d))
})
test('real latitude and season change rays, top and ground hours differ and stay bounded',()=>{
 const days=lat=>sunPath(lat,5)
 assert(days(20).length>sunPath(20,11).length)
 assert.notEqual(days(19)[1].z,days(20)[1].z)
 const p=empty()
 const open=year(p,10,19.6)
 assert(open.light.ground.every(h=>h===open.light.hours))
 p[20]=entry('koa')
 const plot=year(p,10,19.6)
 assert.equal(plot.details[20].sun,open.light.hours)
 assert(plot.light.ground[20]<plot.details[20].sun)
 for(const m of plot.light.seasons)assert(m.ground.every(h=>h>=0&&h<=m.hours))
 const q=empty()
 for(let i=0;i<48;i++)q[i]=entry('koa')
 q[20]=entry('uala')
 const dark=year(q,10,19.6)
 assert(dark.details[20].lightFactor<1)
 assert(siteAdvice('uala',null,dark.details[20]).some(s=>s.includes('direct sun')))
})
test('mixed crowns shelter ʻulu, with lower shelter from a cut blocker',()=>{
 const d=start(),p=d.plans[0]=empty()
 p[16]=entry('ulu')
 p[17]=entry('koa')
 const w=d.field.weather,l=d.field.layouts[0]
 w.auto={canopy:30}
 const impact=()=>{
  const a=year(p,10)
  return frameImpact(a,l,w,{from:90,kt:45},{perCell:Array(48).fill(0)}).tree
 }
 const raw=impact()
 assert.equal(raw.length,1)
 assert.equal(raw[0].blocker,17)
 p[17].prune={...pruneDefaults('koa'),first:10,height:2,width:2}
 const trimmed=impact()
 assert(trimmed[0].kt>raw[0].kt)
})
test('equipment strip sees crowns, islands and connected lanes',()=>{
 const p=empty()
 for(const i of [3,11,19,27,46])p[i]=entry('path')
 p[20]=entry('ulu')
 const a=year(p,10)
 const lane=(id,w)=>access(a,w).find(l=>l.id===id)
 assert.equal(lane(19,1).conflict.length,0)
 assert.equal(lane(19,4).conflict[0].id,20)
 assert.equal(lane(27,4).connected,true)
 p[46]=null;p[38]=entry('path')
 assert.equal(access(year(p,10)).find(l=>l.id===38).connected,false)
 assert.equal(a.beds,0)
 assert.equal(a.area,0)
})
test('four original plans with five strata, a preserved storm and an accessible lane',()=>{
 const d=forestExample(placeExample)
 for(let i=0;i<4;i++)assert.equal(template(i).length,48)
 assert.equal(d.field.weather.apply,5)
 const a=project(d)[1][7]
 assert.equal(a.details.filter(t=>t?.kind==='kalo').length,2)
 assert.equal(new Set(a.details.filter(t=>t&&t.kind!=='path').map(t=>specs[t.kind].layer)).size,5)
 assert(access(a).every(t=>t.connected))
 const before=structuredClone(d.field.weather)
 applyDesign(d,0,2)
 assert.deepEqual(d.field.weather,before)
 assert.equal(d.field.layouts[0].mask.filter(Boolean).length,16)
 assert.deepEqual(restore(d),d)
})
test('main results agree with annual budget and site constraints prompt field visits',()=>{
 const d=forestExample(placeExample),data=project(d)
 const rows=results(d).split('\r\n').map(s=>s.split(','))
 assert.equal(rows.length,21)
 assert(rows.every(row=>row.length===rows[0].length))
 const budget=budgetYears({state:d,data},1)[7]
 assert.equal(rows[18][rows[0].indexOf('net_usd')],budget.net.toFixed(2))
 assert.equal(rows[18][rows[0].indexOf('pruning_visits')],String(budget.pruningVisits))
 assert.equal(siteAdvice('ulu',{s:{drainage:'Poorly drained'},r:{annual:4400},t:{z:1050}}).length,3)
 assert(siteAdvice('kalo',null).some(s=>s.includes('water source')))
})
