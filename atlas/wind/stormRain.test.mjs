import test from 'node:test'
import assert from 'node:assert/strict'
import {stormRain} from './stormRain.js'
import {wind,windEvent} from './wind.js'
import raw from './stormRain.json' with {type:'json'}

test('24 hourly rates precede each selected UTC wind sample, excluding that hour',()=>{
  // Independent NetCDF sums at 20.000° N, 155.230° W, the nearest WRF
  // center to the Laupāhoehoe pin. The 0 UTC window uses the previous day.
  for(const [event,expected] of [
    [0,[2.2,2.7,15.1,20.9,55.6,90.7,99.5]],
    [1,[.2,.2,6.4,6.4,41.6,90.7,126.4]]
  ]){
    const hours=[0,1,6,7,12,15,23]
    assert.deepEqual(hours.map(h=>stormRain(19.983,-155.24,event,h)),expected)
    const wind=windEvent(19.983,-155.24,event)
    const peak=wind.findIndex(f=>f.kt===Math.max(...wind.map(v=>v.kt)))
    assert.equal(peak,event===0?12:15)
    assert.equal(stormRain(19.983,-155.24,event,peak),event===0?55.6:90.7)
  }
  // Largest 24 h negative-rate adjustment in Hone, 8.9123 → 9.1456 mm.
  assert.equal(stormRain(19.23,-155.89,1,22),9.1)
})

test('every rain record aligns with the wind grid and UTC dates, including real zero totals',()=>{
  assert.deepEqual(raw.days,['2014-08-08','2024-08-25'])
  for(const event of [0,1]){
    const values=[]
    for(let i=0;i<30;i++)for(let j=0;j<25;j++){
      const lat=18.79+i*.055,lon=-156.13+j*.06
      const time=windEvent(lat,lon,event)
      for(let hour=0;hour<24;hour++){
        assert.equal(time[hour].utc,Date.parse(raw.days[event])+hour*3600000)
        const value=stormRain(lat,lon,event,hour)
        assert.ok(Number.isFinite(value)&&value>=0)
        values.push(value)
      }
    }
    assert.equal(Math.min(...values),0)
    assert.equal(Math.max(...values),event===0?318.7:394.1)
  }
  for(const [lat,lon] of [[19.72,-155.048],[19.643,-155.98],[20.022,-155.666]]){
    const center=wind(lat,lon)
    assert.equal(stormRain(lat,lon,1,16),stormRain(center.lat,center.lon,1,16))
  }
})

test('unknown cells, events and hour indices are distinct from zero rain',()=>{
  for(const args of [[18,-155,0,0],[19,-154,1,0],[null,-155,0,0],[19,NaN,1,0],
    [19,-155,2,0],[19,-155,'0',1],[19,-155,1,-1],[19,-155,0,24],
    [19,-155,0,2.5],[19,-155,0,null],[19,-155,1]]){
    assert.equal(stormRain(...args),null)
  }
  assert.equal(stormRain(18.79,-156.13,0,0),0)
})
