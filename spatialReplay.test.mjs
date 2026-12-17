import test from 'node:test'
import assert from 'node:assert/strict'
import {windEvent} from './atlas/wind/wind.js'
import {project,restore,sampleSeries} from './src/fieldwork.js'
import {passage,plannedStorm} from './src/recovery.js'
import {fallSpeed,localGust,localWet,patchField,sampleTree} from './src/stormRisk.js'
import {riskExample,windExample} from './src/windScenario.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' differs from '+b)
function scenario(overrides={}){
 const d=riskExample()
 d.field.weather.auto.patches={gust:45,wet:35,radius:17,gustCell:20,wetCell:18,...overrides}
 return d
}
function checkReplay(sim){
 const start=passage(sim,0),mid=passage(sim,.51),end=passage(sim,1)
 for(const [side,rows] of sim.rows.entries()){
  const a=rows[sim.year-1]
  near(start.lb[side],a.base)
  assert.ok(start.felled[side].every(v=>v===0))
  near(end.lb[side],a.lb)
  assert.deepEqual(end.damage[side],a.damage)
  assert.deepEqual(end.felled[side],a.outcomes.map(o=>Number(!!o?.lost)))
  assert.equal(end.rowFall[side],Number(a.storm.failureIndex!==-1))
 }
 assert.deepEqual(passage(sim,.51),mid)
 assert.deepEqual(passage(sim,0),start)
 assert.deepEqual(passage(sim,1),end)
}

test('spatial settings round-trip independently and reject malformed fields and incompatible modes',()=>{
 const d=scenario(),r=restore(JSON.parse(JSON.stringify(d)))
 assert.deepEqual(r,d)
 r.field.weather.auto.patches.gustCell=0
 assert.equal(d.field.weather.auto.patches.gustCell,20)
 for(const [key,min,max] of [['radius',5,40],['gust',0,80],['wet',0,60],['gustCell',0,47],['wetCell',0,47]]){
  for(const v of [min,max])assert.deepEqual(restore(scenario({[key]:v})),scenario({[key]:v}))
  for(const v of [min-1,max+1,min+.5,String(min),null,NaN,true])assert.throws(()=>restore(scenario({[key]:v})))
 }
 for(const patches of [null,{},[],{...d.field.weather.auto.patches,extra:1}]){
  const bad=scenario()
  bad.field.weather.auto.patches=patches
  assert.throws(()=>restore(bad))
 }
 const legacy=windExample()
 legacy.field.weather.auto.patches=d.field.weather.auto.patches
 assert.throws(()=>restore(legacy))
})

test('identical locations get paired gusts and wet patches before layout shelter, with no change outside both',()=>{
 const d=scenario(),w=d.field.weather
 const original=structuredClone(d),rows=project(d),control=project(riskExample())
 assert.deepEqual(d,original)
 const a=rows[0][4],b=rows[1][4]
 assert.equal(localGust(w,40),0)
 assert.equal(localWet(w,40),0)
 assert.ok(localGust(w,20)>localGust(w,18)&&localGust(w,18)>0)
 assert.ok(localWet(w,18)>localWet(w,20)&&localWet(w,20)>0)
 for(const [id,o] of a.outcomes.entries())if(o){
  const x=a.storm.worst[id],y=b.storm.worst[id]
  assert.equal(o.draw,b.outcomes[id].draw)
  assert.equal(x.boost,y.boost)
  assert.equal(x.weakening,y.weakening)
  assert.ok(y.kt<x.kt)
  for(const side of [0,1]){
   const hit=rows[side][4],base=control[side][4]
   near(hit.storm.peaks[id],base.storm.peaks[id]*(1+localGust(w,id)))
   if(!x.boost&&!x.weakening)assert.deepEqual(hit.outcomes[id],base.outcomes[id])
  }
 }
 d.field.layouts.reverse()
 assert.deepEqual(project(d),[rows[1],rows[0]])
 d.field.layouts[0]=structuredClone(d.field.layouts[1])
 const sim=plannedStorm(d)
 assert.deepEqual(sim.rows[0],sim.rows[1])
 assert.deepEqual(sim.sides[0],sim.sides[1])
 const before=patchField(w)
 d.plans[0][20]=null
 assert.deepEqual(plannedStorm(d).patches,before)
})

test('wet soil changes structural resistance without inventing wind or changing the lesser crop penalty',()=>{
 const base=project(riskExample()),wet=project(scenario({gust:0}))
 for(const i of [0,1]){
  const a=base[i][4],b=wet[i][4]
  assert.deepEqual(a.storm.peaks,b.storm.peaks)
  assert.equal(a.outcomes[18].risk.penalty,b.outcomes[18].risk.penalty)
  assert.ok(b.outcomes[18].risk.lost>a.outcomes[18].risk.lost)
 }
 const d=scenario({gust:80,wet:60}),w=d.field.weather
 w.speed=0
 const sim=plannedStorm(d)
 for(const series of sim.rows){
  assert.ok(series[4].outcomes.every(o=>!o||o.kind==='none'))
  assert.equal(series[9].total,series[9].baseTotal)
 }
 for(const t of [.1,.5,.8])assert.equal(passage(sim,t).pulse,0)
 checkReplay(sim)
})

test('the local pulse crosses exposure limits later under shelter and recovery never begins mid-storm',()=>{
 const d=scenario(),w=d.field.weather
 w.auto.seed=4
 const sim=plannedStorm(d),before=passage(sim,.25),peak=passage(sim,.5),after=passage(sim,.8)
 assert.deepEqual([before.pulse,peak.pulse,after.pulse],[0,1,0])
 const times=[]
 for(const side of [0,1]){
  const seq=sim.sides[side],cross=seq.falls.find(f=>f.id===20)
  assert.ok(cross.automatic&&cross.at>.29&&cross.at<.49)
  times.push(cross.at)
  near(passage(sim,cross.at).wind[side][20],fallSpeed(w,20))
  assert.equal(passage(sim,cross.at-.001).felled[side][20],0)
  assert.ok(passage(sim,cross.at+.001).felled[side][20]>0)
  near(peak.wind[side][20],before.wind[side][20]*(1+localGust(w,20)))
  near(peak.wind[side][40],before.wind[side][40])
  near(after.wind[side][20],before.wind[side][20]*after.envelope)
  assert.deepEqual(after.damage[side],peak.damage[side])
  assert.equal(after.felled[side][20],1)
 }
 assert.ok(times[1]>times[0])
 checkReplay(sim)
})

test('the regional wind controls barrier failure independently of the localized burst',()=>{
 const d=scenario(),w=d.field.weather
 Object.assign(w.auto,{seed:4,fail:111})
 const standing=plannedStorm(d)
 assert.ok(passage(standing,.5).wind[1][20]>w.auto.fail)
 assert.equal(standing.sides[1].failAt,null)
 w.auto.fail=70
 const sim=plannedStorm(d),t=sim.sides[1].failAt
 near(passage(sim,t).kt,70)
 assert.deepEqual(passage(sim,t-.001).failed,[false,false])
 assert.deepEqual(passage(sim,t+.001).failed,[false,true])
 assert.deepEqual(sim.sides[0].falls,sim.sides[1].falls)
 assert.deepEqual(passage(sim,.5).wind[0],passage(sim,.5).wind[1])
 checkReplay(sim)
})

test('all six sources use exactly one shared regional peak, preserve raw samples and honor first crossings',()=>{
 for(let event=0;event<=5;event++){
  const d=scenario(),w=d.field.weather
  w.event=event
  Object.assign(w.auto,{seed:13,midpoint:25,replace:80,fail:25})
  const raw=structuredClone(w)
  delete raw.auto.patches
  const frames=sampleSeries(raw),sim=plannedStorm(d)
  if(event>=4)assert.deepEqual(frames,windEvent(w.pin.lat,w.pin.lon,event-4))
  assert.deepEqual(sim.frames.map(({burst,...s})=>s),frames)
  assert.equal(sim.frames.filter(o=>o.burst).length,1)
  assert.ok(sim.frames[sim.peakIndex].burst)
  const control=plannedStorm({...d,field:{...d.field,weather:raw}})
  for(const [side,rows] of sim.rows.entries()){
   const a=rows[4],trace=sim.trace[side]
   for(const [id,o] of a.outcomes.entries())if(o){
    for(const [j,obs] of trace.entries()){
     const factor=j===sim.peakIndex?1+localGust(w,id):1
     near(obs.wind[id],control.trace[side][j].wind[id]*factor)
    }
    const peak=Math.max(...trace.map(s=>s.wind[id]))
    near(a.storm.peaks[id],peak)
    assert.equal(o.kind,sampleTree(peak,w,id).kind)
    const first=trace.findIndex(s=>sampleTree(s.wind[id],w,id).kind==='lost')
    assert.equal(o.crossing,first)
    if(first>=0)assert.equal(sim.fallFrom[side][id],frames[first].from??0)
   }
  }
  checkReplay(sim)
 }
})

test('individual retention and gap overrides keep the original shared storm and match subsequent production',()=>{
 const d=scenario()
 d.field.weather.auto.seed=4
 const original=plannedStorm(d)
 d.field.layouts[0].care={20:{years:1},0:{replant:0}}
 const sim=plannedStorm(restore(d)),a=sim.rows[0]
 assert.deepEqual(sim.patches,original.patches)
 assert.deepEqual(sim.rows[1],original.rows[1])
 assert.equal(a[4].outcomes[20].autoLost,true)
 assert.equal(a[4].outcomes[20].lost,false)
 assert.equal(a[4].damage[20],1)
 assert.equal(a[5].damage[20],0)
 assert.ok(a[5].details[20].lb>0)
 assert.equal(a[4].outcomes[0].autoLost,false)
 assert.equal(a[4].outcomes[0].lost,true)
 assert.ok(!a[9].details[0])
 checkReplay(sim)
})
