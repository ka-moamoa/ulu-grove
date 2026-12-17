import test from 'node:test'
import assert from 'node:assert/strict'
import {cells} from './src/model.js'
import {riskExample} from './src/windScenario.js'
import {riskSummary} from './src/riskSummary.js'
import {project} from './src/fieldwork.js'
import {lessonField,evidence} from './src/lesson.js'

// Keep the recorded teaser, the interactive story, and the stated effect sizes
// in sync with the simulation when the orchard model is updated.
test('the east wind story at G6 distinguishes run one from the expected gain',()=>{
 const example=riskExample(),w=example.field.weather
 const i=cells.findIndex(c=>c.label==='G6')
 assert.deepEqual([w.apply,w.bearing,w.speed,w.auto.seed],[5,90,110,1])
 const rows=project(example)
 const event=rows.map(s=>s[4].outcomes[i])
 assert.deepEqual(event.map(o=>o.kind),['lost','major'])
 assert.deepEqual(event.map(o=>(o.risk.lost*100).toFixed(2)),['7.93','7.08'])
 assert.deepEqual(event.map(o=>(o.draw*100).toFixed(2)),['7.23','7.23'])
 assert.deepEqual(rows.map(s=>[4,5,6,9].map(y=>Math.round(s[y].details[i].lb))),[[0,0,0,5],[0,13,50,200]])
 assert.deepEqual(rows.map(s=>Math.round(s[9].total)),[6311,6889])
 const [a,b]=rows.map(s=>riskSummary(s,w,example.settings).total)
 assert.equal(Math.round(b-a),89)
})
test('the classroom holds the open layout and wind fixed across edge revisions',()=>{
 const first=lessonField(),[control]=project(first)
 assert.equal(first.field.weather.bearing,45)
 for(let i=0;i<4;i++){
  const game=lessonField(i,1)
  assert.deepEqual(game.plans[0],game.plans[1])
  const [a,b]=project(game)
  assert.deepEqual(evidence(a),evidence(control))
  assert.deepEqual(a[4].outcomes.map(o=>o?.draw),b[4].outcomes.map(o=>o?.draw))
 }
})
