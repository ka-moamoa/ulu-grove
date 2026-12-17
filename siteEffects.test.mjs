import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadRelief} from './atlas/terrain/fine.js'
import {lookup,places} from './src/siteData.js'
import {route,sampleGround,screen} from './src/siteEffects.js'
import {peakIndex,project,restore,results,sampleSeries,useScreen} from './src/fieldwork.js'
import {localGust,localWet,patchField,sampleTree} from './src/stormRisk.js'
import {plannedStorm,passage} from './src/recovery.js'
import {placeExample} from './src/windScenario.js'

const json=value=>JSON.parse(JSON.stringify(value))
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} differs from ${b}`)

// Controlled surfaces use metres east and south of the same pin.
const pin={lat:19.75,lon:-155.3}
function ground({fine=()=>100,coarse=()=>100,soil=()=> 'Well drained',annual=2000,p90=5}={}){
  const coordinates=fn=>(lat,lon)=>fn((lon-pin.lon)*111320*Math.cos(pin.lat*Math.PI/180),(pin.lat-lat)*110700)
  const atlas={
    terrain:coordinates((x,z)=>{const h=coarse(x,z);return h==null?null:{z:h}}),
    soil:coordinates((x,z)=>({drainage:soil(x,z)}))
  }
  const profile={pin,t:{z:100},r:annual==null?null:{annual},w:p90==null?null:{p90}}
  return sampleGround(atlas,profile,coordinates(fine))
}

test('runoff splits by slope, reaches a sink, and never wraps or crosses a gap',()=>{
  const a=route([2,1,1,1],2)
  near(a[1]-1,(a[3]-1)*Math.SQRT2)
  near(a[1]+a[2]+a[3],4)
  assert.deepEqual(route([3,2,1,null,null,null,0,0,0],3),[1,2,3,0,0,0,1,1,1])
  assert.deepEqual(route([null,null,3,1,null,null,null,null,null],3),[0,0,1,1,0,0,0,0,0])
})

test('a southwest-facing slope is wetter downhill and more exposed to winds from the west and south',()=>{
  const g=ground({fine:(x,z)=>100+.07*x-.04*z})
  assert.equal(g.resolution,10)
  assert.ok(g.east.every(v=>v===70)&&g.south.every(v=>v===-40))
  const southwest=40,northeast=7
  assert.ok(g.rise[southwest]<0&&g.rise[northeast]>0)
  assert.ok(g.wet[southwest]>g.wet[northeast])
  assert.ok(screen(g,270).patches.gust>screen(g,90).patches.gust)
  assert.ok(screen(g,180).patches.gust>screen(g,0).patches.gust)
  assert.deepEqual(screen(g,0).wet,screen(g,180).wet)
})

test('rainfall, drainage and the regional wind percentile affect their own parts of the screen',()=>{
  const dry=ground({annual:500}),rainy=ground({annual:4000}),windy=ground({annual:500,p90:9})
  assert.ok(rainy.wet.every((v,i)=>v>dry.wet[i]))
  assert.equal(screen(dry,90).patches.gust,screen(rainy,90).patches.gust)
  assert.deepEqual(dry.wet,windy.wet)
  assert.ok(screen(windy,90).patches.gust>screen(dry,90).patches.gust)
  const split=ground({soil:x=>x<0?'Excessively drained':'Very poorly drained'})
  assert.ok(split.wet[0]<split.wet[7])
  const w=placeExample().field.weather
  w.ground=split
  useScreen(w)
  assert.ok(localWet(w,7)>localWet(w,0))
  assert.ok(sampleTree(50,w,7).risk.lost>sampleTree(50,w,0).risk.lost)
  assert.equal(sampleTree(50,w,7).risk.penalty,sampleTree(50,w,0).risk.penalty)
  assert.equal(patchField(w).gust.uniform,true)
  assert.equal(patchField(w).wet.uniform,false)
})

test('a central missing elevation switches the whole grid to coarse terrain and missing layers stay explicit',()=>{
  const fallback=ground({fine:(x,z)=>x===0&&z===0?null:100+x})
  assert.equal(fallback.resolution,30)
  assert.ok(fallback.east.every(v=>v===0))
  const coast=ground({fine:()=>null,coarse:x=>x>10?null:100,soil:()=>null,annual:null,p90:null})
  assert.equal(coast.partial,true)
  assert.equal(coast.p90,null)
  assert.ok(coast.wet.every(v=>v===coast.wet[0]),'Missing terrain should not invent a wet strip')
  assert.ok(coast.rise.every(v=>v===0))
  for(const layer of ['wet','gust']){
    const values=screen(coast,90)[layer]
    assert.equal(values.length,48)
    assert.ok(values.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
  }
  assert.equal(ground({soil:()=>null}).partial,true)
  assert.equal(ground({fine:x=>x>90?null:100}).resolution,10)
})

test('the Laupāhoehoe example reproduces the local USGS, SSURGO, rainfall and WRF lookup',async t=>{
  globalThis.window={}
  globalThis.groveRelief=new Proxy({},{
    get:(_,name)=>readFileSync(new URL('./docs/relief/'+name,import.meta.url)).toString('base64')
  })
  t.after(()=>{delete globalThis.window;delete globalThis.groveRelief})
  await import('./docs/atlas.js')
  const atlas=await window.openGroveAtlas()
  const d=placeExample(),w=d.field.weather,profile=lookup(atlas,w.pin)
  const terrain=sampleGround(atlas,profile,await loadRelief(w.pin))
  assert.equal(terrain.resolution,10)
  assert.equal(terrain.partial,false)
  assert.deepEqual(json(terrain),w.ground)
  const frames=sampleSeries(w)
  assert.equal(frames.length,24)
  assert.equal(w.mapped.from,frames[peakIndex(frames)].from)
  assert.equal(w.mapped.rainMm,55.6)
  const base=screen(terrain,w.mapped.from).patches
  assert.deepEqual(w.auto.patches,{...base,wet:Math.round(base.wet*(.65+.70*.556))})
  const hone={...w,event:5,auto:{...w.auto}}
  useScreen(hone)
  assert.equal(hone.mapped.rainMm,90.7)
  assert.ok(hone.auto.patches.wet>w.auto.patches.wet)
  assert.equal(hone.auto.patches.wetCell,w.auto.patches.wetCell)
  const csv=results(d,profile)
  assert.ok(!csv.includes(String(w.pin.lat))&&!csv.includes(String(w.pin.lon)))
  const [columns,...rows]=csv.split('\r\n').map(row=>row.split(','))
  assert.equal(rows.length,20)
  for(const row of rows){
    assert.equal(row.length,columns.length)
    const value=key=>row[columns.indexOf(key)]
    assert.equal(value('terrain_sample_m'),'10')
    assert.equal(value('storm_pattern'),'site screen')
    assert.equal(value('partial_inputs'),'false')
    assert.equal(value('radius_m'),'')
    assert.equal(value('wrf_rain_24h_before_peak_mm'),'55.6')
    assert.equal(value('flooded_loi_count'),'6')
    assert.equal(value('loi_water_supply'),'assumed flowing water')
    assert.equal(value('ssurgo_drainage'),profile.s.drainage)
    assert.equal(Number(value('wrf_p90_ms')),profile.w.p90)
    assert.equal(Number(value('UH_Rainfall_Atlas_of_Hawaii_1978_2007_mm_yr')),profile.r.annual)
  }
  await t.test('every public town shortcut can save and reopen both WRF events',async()=>{
    for(const [name,lat,lon] of places){
      const plan=placeExample(),weather=plan.field.weather
      weather.pin={lat,lon}
      const profile=lookup(atlas,weather.pin)
      assert.ok(profile,name)
      weather.ground=sampleGround(atlas,profile,await loadRelief(weather.pin))
      for(const event of [4,5]){
        weather.event=event
        useScreen(weather)
        const saved=json(plan)
        assert.deepEqual(restore(saved),saved,name)
      }
    }
  })
})

test('turning the storm updates exposure without altering ground, and calm wind gives no gust',()=>{
  const d=placeExample(),w=d.field.weather,before=structuredClone(w.ground)
  Object.assign(w,{event:3,bearing:90,speed:50})
  const east=useScreen(w)
  w.bearing=270
  const west=useScreen(w)
  assert.equal(w.mapped.from,270)
  assert.notDeepEqual(east.gust,west.gust)
  assert.deepEqual(east.wet,west.wet)
  w.speed=0
  useScreen(w)
  assert.equal(w.mapped.from,null)
  assert.equal(w.auto.patches.gust,0)
  assert.deepEqual(w.ground,before)
  assert.deepEqual(restore(json(d)),d)
})

test('JSON preserves mapped and manual choices and rejects incompatible coordinates, fields and modes',()=>{
  const d=placeExample(),saved=restore(json(d))
  assert.deepEqual(saved,d)
  saved.field.weather.ground.wet[1]=0
  assert.notEqual(d.field.weather.ground.wet[1],0)
  for(const invalidate of [
    w=>delete w.pin,w=>delete w.ground,w=>delete w.auto.patches,
    w=>w.mapped.from++,w=>w.ground.resolution=5,w=>w.ground.partial='no',
    w=>w.ground.rise.pop(),w=>w.ground.south[0]=NaN,w=>w.ground.east[0]=.1,
    w=>w.ground.wet[0]=601,w=>w.ground.p90=-1
  ]){
    const copy=structuredClone(d)
    invalidate(copy.field.weather)
    assert.throws(()=>restore(copy),/Invalid field settings/)
  }
  const w=d.field.weather
  delete w.mapped
  w.auto.patches.gustCell=14
  assert.deepEqual(restore(json(d)),d)
  assert.match(results(d),/,manual circles,/)
  delete w.auto.patches
  assert.deepEqual(restore(json(d)),d)
  assert.match(results(d),/,off,/)
})

test('the same year-five surfaces and tree draws reach both layouts before windbreak shelter',()=>{
  const d=placeExample(),before=structuredClone(d),w=d.field.weather
  const rows=project(d),[a,b]=rows.map(series=>series[w.apply-1])
  assert.equal(w.apply,5)
  assert.ok(a.storm.peaks.some((speed,id)=>speed>b.storm.peaks[id]))
  for(const [id,outcome] of a.outcomes.entries())if(outcome){
    assert.equal(outcome.draw,b.outcomes[id].draw)
    for(const hit of [a,b]){
      const storm=hit.storm
      near(storm.peaks[id],Math.max(storm.basePeaks[id],storm.atPeak[id]*(1+localGust(w,id))))
      near(storm.worst[id].weakening,localWet(w,id))
    }
  }
  const sim=plannedStorm(d,rows)
  const final=passage(sim,1)
  assert.deepEqual(final.damage,[a.damage,b.damage])
  passage(sim,.3)
  assert.deepEqual(passage(sim,1),final)
  assert.deepEqual(d,before)
  const edited=restore(json(d)),id=a.outcomes.findIndex(o=>o&&!o.lost)
  edited.field.layouts[0].care={[id]:{replant:0}}
  const history=structuredClone(edited)
  const after=project(edited)
  assert.ok(after[0][w.apply-1].outcomes[id].manual)
  assert.ok(after[0][w.apply].details[id]==null)
  assert.deepEqual(after[1],rows[1])
  assert.deepEqual(edited,history)
  assert.deepEqual(d,before)
})
