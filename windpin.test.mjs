import test from 'node:test'
import assert from 'node:assert/strict'
import {eventName,eventOptions,peakIndex,project,restore,results,sampleSeries,start,storm} from './src/fieldwork.js'
import {compareText,fieldPanels,impactDialog,locationMap,region,research} from './src/fieldUI.js'
import {windEvent} from './atlas/wind/wind.js'

const east={lat:19.7203,lon:-155.0485}
const west={lat:19.7388,lon:-156.0456}
const plan=(event,pin)=>{
 const d=start()
 Object.assign(d.field.weather,{event,pin})
 return d
}

test('only a valid, covered pin adds WRF choices and existing event IDs stay stable',()=>{
 const names=eventOptions(storm())
 assert.deepEqual(names,['Iselle · 2014','Hone · 2024','Hone · WeatherNext 2 Mini','Custom wind'])
 for(const pin of [null,{},[19,-155],{lat:20.31,lon:-155},{lat:19,lon:-154.77}]){
  assert.deepEqual(eventOptions({...storm(),pin}),names)
 }
 const available=eventOptions({...storm(),pin:east})
 assert.equal(available.length,6)
 assert.deepEqual(available.slice(0,4),names)
 for(let event=0;event<4;event++){
  const w={...storm(),event}
  assert.deepEqual(sampleSeries(w),sampleSeries({...w,pin:east}))
 }
 assert.match(available[4],/Iselle.*WRF/)
 assert.match(available[5],/Hone.*WRF/)
})

test('restoration accepts only finite numeric island bounds and copies just the coordinates',()=>{
 for(const pin of [19,[],{},'19,-155',{...east,lat:18.8699},{...east,lat:20.3001},
    {...east,lon:-156.1001},{...east,lon:-154.7799},{...east,lon:NaN},{...east,lat:Infinity},
    {...east,lat:'19.7203'},{...east,lon:'<svg onload=alert(1)>'}]){
  assert.throws(()=>restore(plan(0,pin)))
 }
 const d=plan(4,{...east,label:'invalid HTML'})
 assert.deepEqual(restore(d).field.weather.pin,east)
 assert.deepEqual(restore(plan(5,west)),plan(5,west))
 assert.deepEqual(restore(plan(3,null)),plan(3,null))
 for(const event of [4,5]){
  assert.throws(()=>restore(plan(event,null)))
  assert.throws(()=>sampleSeries({...storm(),event}))
 }
 assert.throws(()=>restore(plan(6,east)))
})

test('pin selects the correct 24 hourly forecasts independently of airport and regional grid',()=>{
 for(const event of [4,5]){
  const w={...storm(),event,pin:east}
  const frames=sampleSeries(w)
  assert.equal(frames.length,24)
  assert.deepEqual(frames,windEvent(east.lat,east.lon,event-4))
  assert.deepEqual(frames,sampleSeries({...w,station:2,grid:4,member:3}))
  assert.notDeepEqual(frames,sampleSeries({...w,pin:west}))
  const first=Date.parse(event===4?'2014-08-08T00:00:00Z':'2024-08-25T00:00:00Z')
  frames.forEach(({utc,from,kt,gust,mm},i)=>{
   assert.equal(utc,first+3600000*i)
   assert.ok(kt>0 && from>=0 && from<360)
   assert.equal(gust,null)
   assert.equal(mm,null)
  })
  const peak=frames[peakIndex(frames)]
  assert.equal(peak.kt.toFixed(2),event===4?'16.15':'17.10')
  assert.equal(peak.from.toFixed(2),event===4?'326.79':'42.83')
 }
})

test('replay, reports and CSV identify the model, keep samples separate and omit pin coordinates',()=>{
 for(const event of [4,5]){
  const d=plan(event,east),w=d.field.weather
  const data=project(d)
  const {left,right}=fieldPanels(d,data,'storms',0,8,6,true,()=>'',()=>'')
  assert.match(left,/Your pin/)
  assert.notEqual(locationMap(w),locationMap({...w,pin:west}))
  assert.doesNotMatch(left+right,/data-place|data-field="station"|data-field="grid"|Gust unknown/)
  assert.match(right,/Hour 7 of 24 · Archived WRF model/)
  assert.match(right,/No gusts/)
  assert.match(right,/max="23"/)
  assert.match(region(w),/Pinned site/)
  for(const text of [compareText(d,data,8),impactDialog(d,data,8,t=>t),results(d)]){
   assert.ok(text.includes(eventName(w)))
   assert.match(text,/model/i)
   assert.match(text,/no gusts/i)
   assert.ok(!text.includes(String(east.lat)) && !text.includes(String(east.lon)))
  }
  const [header,...rows]=results(d).split('\r\n').map(line=>line.split(','))
  assert.equal(rows.length,20)
  assert.ok(rows.every(row=>row.length===header.length && row[header.indexOf('member')]===''))
  assert.equal(rows[7][header.indexOf('wind_peak_kt')],event===4?'16.15':'17.10')
  w.apply=8
  const applied=project(d)
  for(const i of [0,1]){
   assert.equal(applied[i][7].lb,data[i][7].storm.remaining)
   assert.equal(applied[i][8].lb,data[i][8].lb)
  }
 }
 assert.match(research(t=>t),/pacioos\.hawaii\.edu\/metadata\/wrf_hi/)
})
