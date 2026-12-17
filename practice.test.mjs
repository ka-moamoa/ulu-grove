import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadRelief} from './atlas/terrain/fine.js'
import {inflate,decodeElevation,terrain} from './atlas/terrain/terrain.js'
import {soil} from './atlas/soil/soil.js'
import {rain} from './atlas/rain/rain.js'
import {sampleGround} from './src/siteEffects.js'
import {lookup,places,windLabel} from './src/siteData.js'
import {practice,practiceResults,practiceSites,stormPractice} from './src/practice.js'
import {access} from './src/orchard.js'
import {project,restore} from './src/fieldwork.js'
import {budgetYears} from './src/budgetEngine.js'

const roundtrip=state=>assert.deepEqual(restore(JSON.parse(JSON.stringify(state))),state)
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
const setup={planted:true,site:'wet',layout:'lane',bed:'kalo',cut:true,crop:'cacao',sold:80,wage:22,price:2}

test('practice begins with four trees and grows a fifth from the square the learner plants',()=>{
 const empty=practiceResults()
 assert.equal(empty.site,null)
 assert.equal(empty.state.field.weather.apply,0)
 assert.deepEqual(empty.state.plans[0],empty.state.plans[1])
 assert.equal(empty.data[0][0].trees,4)
 for(const p of empty.state.plans)for(const id of [18,19,20,27])assert.equal(p[id],null)
 const {state,data}=practiceResults({planted:true})
 roundtrip(state)
 for(const rows of data){
  assert.deepEqual(rows.slice(0,5).map(r=>r.lb),[0,0,0,0,25])
  assert.equal(rows[4].details[18].lb,5)
  assert.equal(rows[9].details[18].lb,200)
 }
 assert.equal(empty.state.plans[0][18],null)
 assert.notEqual(state.plans[0][18],state.plans[1][18])
})

test('both practice sites match atlas rain, soil, wind, terrain and the full local ground screen',async t=>{
 globalThis.groveRelief=new Proxy({},{get:(_,tile)=>
  readFileSync(new URL('./docs/relief/'+tile,import.meta.url)).toString('base64')})
 t.after(()=>{delete globalThis.groveRelief})
 const grid=decodeElevation(await inflate(readFileSync(new URL('./atlas/terrain/island.gz',import.meta.url))))
 const atlas={soil,rain,terrain:(lat,lon)=>terrain(grid,lat,lon)}
 for(const site of ['wet','dry']){
  const state=practice({site}),w=state.field.weather
  roundtrip(state)
  const p=lookup(atlas,w.pin)
  const [name]=places.find(([,lat,lon])=>lat===w.pin.lat&&lon===w.pin.lon)
  assert.deepEqual(practiceSites[site],{
   name,...w.pin,rain:p.r.annual,driest:p.r.driest,elevation:p.t.z,grade:+p.t.grade.toFixed(1),
   drainage:p.s.drainage,boundary:p.boundary,wind:windLabel(p.w.strongFrom),windShare:p.w.strongShare,terrain:p.t
  })
  assert.equal(p.r.dryMonth,6)
  const ground=sampleGround(atlas,p,await loadRelief(w.pin))
  assert.equal(ground.resolution,10)
  assert.deepEqual(w.ground,ground)
  assert.equal(w.apply,0)
  w.ground.wet.fill(0)
  assert.deepEqual(practice({site}).field.weather.ground,ground)
 }
})

test('choices travel into real saved plans, and the year-eight cut changes both light and harvest',()=>{
 for(const layout of ['lane','tree']){
  const opts={...setup,layout}
  const {state,data}=practiceResults(opts)
  const no=practiceResults({...opts,cut:false})
  roundtrip(state)
  assert.deepEqual(data[0][7],no.data[0][7])
  const [a,b]=state.plans
  assert.equal(a[19].kind,layout==='tree'?'path':'ulu')
  assert.equal(b[19].kind,layout==='tree'?'ulu':'path')
  assert.ok(access(data[layout==='tree'?0:1][7]).find(v=>v.id===19).connected)
  for(const p of [a,b]){
   assert.equal(p[20].kind,'kalo')
   assert.equal(p[27].kind,'cacao')
  }
  const year=data[1][7],control=no.data[1][7]
  assert.ok(year.details[17].sun>control.details[17].sun)
  assert.equal(year.details[18].height,4)
  assert.equal(year.details[18].lb,106.25)
  assert.equal(control.details[18].lb,125)
  assert.equal(data[1][9].details[18].lb,200)
  assert.equal(data[1].filter(r=>r.details[18].pruned).length,1)
 }
 const other=practice({...setup,bed:'uala',crop:'maiʻa'})
 assert.equal(other.plans[1][27].kind,'maia')
 assert.equal(other.plans[1][20].kind,'uala')
 assert.deepEqual(other,practice({...setup,bed:'uala',crop:'maia'}))
 roundtrip(other)
})

test('cash follows the Free Play budget on both sides, with breadfruit pounds separate from all sales',()=>{
 const report=practiceResults(setup)
 const higher=practiceResults({...setup,price:3})
 const volunteer=practiceResults({...setup,wage:0})
 const none=practiceResults({...setup,sold:0})
 for(const [i,series] of report.cash.entries()){
  assert.equal(series.length,10)
  const ledger=budgetYears(report,i)
  let total=0
  for(const [j,r] of series.entries()){
   assert.equal(r.year,j+1)
   assert.equal(r.sales,ledger[j].revenue)
   assert.equal(r.costs,ledger[j].cost)
   assert.equal(r.hours,ledger[j].hours)
   close(r.sold,report.data[i][j].lb*.8)
   close(r.net,r.sales-r.costs)
   close(r.cumulative,total+=r.net)
   close(higher.cash[i][j].net-r.net,r.sold)
   close(volunteer.cash[i][j].net-r.net,22*r.hours)
   assert.equal(none.cash[i][j].sales,0)
   assert.equal(none.cash[i][j].sold,0)
  }
  assert.ok(series[9].sales>series[9].sold*2)
 }
 roundtrip(practice({price:Infinity,sold:-1,wage:'',crop:'unknown'}))
})

test('storm replay isolates shelter on a copy of B while retaining the chosen practice site and rates',()=>{
 const practicePlan=practice(setup)
 const w=stormPractice(setup)
 roundtrip(w)
 assert.ok(w.field.weather.ground)
 assert.deepEqual(w.field.weather.pin,practicePlan.field.weather.pin)
 assert.equal(w.field.weather.mapped,undefined)
 assert.equal(w.field.weather.auto.patches,undefined)
 assert.equal(w.field.weather.apply,5)
 assert.equal(w.field.weather.speed,110)
 assert.equal(w.field.weather.bearing,90)
 assert.deepEqual(w.budget,practicePlan.budget)
 assert.deepEqual(w.plans,[practicePlan.plans[1],practicePlan.plans[1]])
 assert.notEqual(w.plans[0][18],w.plans[1][18])
 const [a,b]=project(w)
 assert.equal(a[4].outcomes[46].kind,'lost')
 assert.equal(b[4].outcomes[46].kind,'major')
 assert.equal(a[4].outcomes[46].draw,b[4].outcomes[46].draw)
 assert.equal(a[5].details[46].age,1)
 assert.equal(b[5].details[46].age,6)
 for(const edge of [0,1,2,3]){
  const retry=stormPractice(setup,edge,2)
  assert.equal(retry.field.weather.auto.seed,2)
  assert.deepEqual(retry.field.layouts[0].edges,[0,0,0,0])
  assert.deepEqual(retry.field.layouts[1].edges,[0,1,2,3].map(n=>Number(n===edge)))
 }
 assert.deepEqual(practicePlan,practice(setup))
})
