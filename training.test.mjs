import assert from 'node:assert/strict'
import test from 'node:test'
import {readdirSync} from 'node:fs'
import {fresh,restoreCourse,retry,ledger,journalText,selfPage} from './src/training.js'
import {readings} from './src/courseReadings.js'

test('progress survives reload, retry retains field observations and clears dependent choices',()=>{
 const c=fresh()
 c.choices={planted:true,goal:'Food',site:'dry',layout:'lane',bed:'kalo'}
 c.notes={3:'Measure my cart.'}
 c.log=['One','Two','Three','Four']
 c.records=[{},{},{},{}]
 c.done=4
 c.selected=4
 const restored=restoreCourse(JSON.stringify(c))
 assert.deepEqual(restored,c)
 retry(restored,2)
 assert.equal(restored.selected,3)
 assert.equal(restored.done,2)
 assert.equal(restored.log.length,2)
 assert.equal(restored.records.length,2)
 assert.deepEqual(restored.choices,{planted:true,goal:'Food',site:'dry'})
 assert.deepEqual(restored.notes,c.notes)
 assert.doesNotThrow(()=>restoreCourse(JSON.stringify(restored)))
 assert.ok(journalText(restored,readings,[]).includes(readings[1].field))
})
test('incomplete or corrupted progress cannot unlock lessons',()=>{
 const c={...fresh(),done:1,records:[{}],log:['done']}
 assert.throws(()=>restoreCourse(JSON.stringify(c)))
 assert.throws(()=>restoreCourse(JSON.stringify({...fresh(),done:15})))
 assert.throws(()=>restoreCourse(JSON.stringify({...fresh(),choices:{price:-1}})))
})
test('largest year-end gap is distinct from total expenses and final net',()=>{
 const rows=[[-50,-50],[-15,-65],[90,25]].map(([net,cumulative],i)=>({year:i+1,net,cumulative,sales:100,costs:100-net,hours:2}))
 assert.deepEqual(ledger(rows),{sales:300,costs:275,net:25,hours:6,reserve:65,year:2})
})
test('course content includes field references and both short help libraries',()=>{
 assert.equal(readings.length,12)
 for(const r of readings){
  assert.ok(r.field&&r.title&&r.links.length>=2)
  assert.ok(r.links.every(link=>new URL(link.url).protocol==='https:'))
 }
 const clips=readdirSync('docs/hints').filter(f=>f.endsWith('.mp4'))
 for(const id of 'bridge budget cash compare edit grow harvest lane lessons map note plant prune rate save scout site storm sun swap time water'.split(' '))assert.ok(clips.includes(id+'.mp4'))
 assert.equal(selfPage('/work/Ulu%20Grove.html'),'./Ulu%20Grove.html')
})
