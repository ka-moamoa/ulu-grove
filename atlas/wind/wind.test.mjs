import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wind,windEvent} from './wind.js'
import raw from './wind.json' with {type:'json'}

test('a pin resolves to its archived WRF cell and respects the extract bounds',()=>{
  const w=wind(19.72,-155.048)
  assert.equal(w.lat,19.725)
  assert.equal(w.lon,-155.05)
  assert.equal(w.count,Object.values(raw.samples).reduce((s,n)=>s+n,0))
  assert.notDeepEqual(w,wind(19.74,-156.04))
  for(const point of [[18,-155],[21,-156],[20,-156.99],[20,-154],[NaN,0],[null,-155]]) {
    assert.equal(wind(...point),null)
    assert.equal(windEvent(...point,0),null)
  }
  assert.equal(windEvent(19,-155,2),null)
})

test('all 750 grid cells have plausible, internally consistent wind roses and complete storm days',()=>{
  for(let i=0;i<30;i++) for(let j=0;j<25;j++) {
    const lat=18.79+i*.055,lon=-156.13+j*.06
    const w=wind(lat,lon)
    assert.ok(w.speed>0 && w.speed<=w.p90 && w.p90<100)
    assert.ok(w.calmCount>=0 && w.calmCount<w.count && w.strongCount>0)
    for(const [rose,share,from] of [[w.rose,w.share,w.from],[w.strongRose,w.strongShare,w.strongFrom]]) {
      assert.ok(Math.abs(rose.reduce((a,b)=>a+b,0)-100)<=.401)
      assert.equal(Math.max(...rose),share)
      if (from!==null) assert.equal(rose[from/45],share)
    }
    for(const e of [0,1]) {
      const date=Date.parse(e?'2024-08-25':'2014-08-08')
      const series=windEvent(lat,lon,e)
      assert.equal(series.length,24)
      series.forEach(({utc,kt,from,gust,mm},hour)=>{
        assert.equal(utc,date+hour*3600000)
        assert.ok(kt>0 && kt<100 && Number.isFinite(from) && from>=0 && from<360)
        assert.equal(gust,null)
        assert.equal(mm,null)
      })
    }
  }
})

test('at Hilo, Iselle forecast vectors round-trip to their archived components',()=>{
  // UH/PacIOOS nearest cell 19.725 N, 155.05 W, 2014-08-08 10:00 UTC.
  const sample=windEvent(19.72,-155.048,0)[10]
  const angle=sample.from*Math.PI/180, ms=sample.kt*1852/3600
  assert.ok(Math.abs(-ms*Math.sin(angle)+5.72)<1e-7)
  assert.ok(Math.abs(-ms*Math.cos(angle)-2.44)<1e-7)
})
