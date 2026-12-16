import {test} from 'node:test'
import assert from 'node:assert/strict'
import {yearMs,rates,advance,snapshot,stepYear,stormMs,durationMs,trialFrame,trialTime} from './src/time.js'

test('a tiny timing error cannot skip the storm or prevent the final frame',()=>{
 for(const y of [1,5,10]){
  const hit=(y-1)*yearMs
  assert.deepEqual(trialFrame(hit-1e-9,y),{year:y,phase:0,progress:0})
  assert.deepEqual(trialFrame(hit+stormMs-1e-9,y),{year:y,phase:0,progress:null})
 }
})
test('the storm takes its own time while the age of both plantings stays fixed',()=>{
 for(const stormYear of [1,5,10]){
  const hit=(stormYear-1)*yearMs
  for(const progress of [0,.1,.5,.95]){
   assert.deepEqual(trialFrame(hit+stormMs*progress,stormYear),{year:stormYear,phase:0,progress})
  }
  assert.deepEqual(trialFrame(hit+stormMs,stormYear),{year:stormYear,phase:0,progress:null})
  assert.deepEqual(trialFrame(durationMs,stormYear),{year:10,phase:0,progress:null})
 }
})
test('seeking directly to a year shows its post-event result, including terminal storms',()=>{
 for(let hit=1;hit<=10;hit++){
  for(let t=1;t<=10;t+=.25){
   const {year,phase,progress}=trialFrame(trialTime(t,hit),hit)
   assert.equal(progress,null)
   assert.equal(year+phase,t)
  }
 }
})

test('each speed takes the expected time with no dependency on frame rate',()=>{
 assert.equal(yearMs,3000)
 assert.deepEqual(rates,[0.25,0.5,1,2,4])
 for(const speed of rates){
  assert.equal(advance(1,yearMs/speed,speed),2)
  const many=Array.from({length:90}).reduce(t=>advance(t,yearMs/90/speed,speed),1)
  assert.ok(Math.abs(many-2)<1e-10)
  assert.deepEqual(snapshot(many),{year:2,phase:0})
 }
})
test('the annual label advances on the exact 2× video frame at each boundary',()=>{
 let position=1
 for(let frame=1;frame<=324;frame++){
  const ms=Math.round(frame*1000/24)-Math.round((frame-1)*1000/24)
  const {year,phase}=snapshot(advance(position,ms,2))
  position=year+phase
  if(frame%36===0)assert.deepEqual([year,phase],[1+frame/36,0])
 }
})
test('a speed change keeps the same point in an interval',()=>{
 const t=advance(5,6000,.25)
 assert.deepEqual(snapshot(t),{year:5,phase:.5})
 assert.equal(advance(t,0,4),t)
 assert.deepEqual(snapshot(advance(t,375,4)),{year:6,phase:0})
})
test('playback stops at ten and never requests a year eleven result',()=>{
 assert.deepEqual(snapshot(advance(9.9,500,4)),{year:10,phase:0})
 assert.equal(advance(10,3000,1),10)
 assert.equal(advance(6,-1,4),6)
 assert.equal(snapshot(9.999).year,9)
})
test('keyboard moves to whole years from either whole or intermediate frames',()=>{
 for(const [key,expected] of Object.entries({ArrowLeft:4,ArrowUp:5,ArrowRight:5,ArrowDown:4,Home:1,End:10})){
  assert.equal(stepYear(4.6,key),expected)
 }
 assert.equal(stepYear(8,'ArrowDown'),7)
 assert.equal(stepYear(1,'ArrowLeft'),1)
 assert.equal(stepYear(10,'ArrowRight'),10)
 assert.equal(stepYear(8,'Tab'),null)
})
