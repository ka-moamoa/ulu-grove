import test from 'node:test'
import assert from 'node:assert/strict'
import {entry,run} from './src/model.js'
import {start} from './src/fieldwork.js'
import {severeTrial,severeFrame,severeCSV} from './src/severe.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' differs from '+b)
const sum=values=>values.reduce((a,b)=>a+b,0)
const trees=row=>row.details.filter(t=>t?.kind==='ulu')
function freeze(obj){
 if(obj&&typeof obj==='object'){
  Object.values(obj).forEach(freeze)
  Object.freeze(obj)
 }
 return obj
}
function balances(sim,baseline){
 for(const side of sim.rows){
  assert.equal(side.length,10)
  let total=0,lost=0
  for(const [i,row] of side.entries()){
   assert.equal(row.year,i+1)
   assert.equal(row.trees,trees(row).length)
   near(sum(trees(row).map(t=>t.lb)),row.lb)
   near(row.base,baseline[i].lb)
   assert.ok(row.lb>=0&&row.lb<=row.base)
   near(row.lb+row.lost,row.base)
   near(row.total,total+=row.lb)
   near(row.lostTotal,lost+=row.lost)
   near(row.total+row.lostTotal,baseline[i].total)
  }
 }
}

test('the default severe trial loses the entire crop, then separates surviving and newly planted trees',()=>{
 const d=start(),sim=severeTrial(d,0),[sheltered,open]=sim.rows
 assert.equal(sim.year,5)
 assert.equal(sim.years,3)
 const s=sim.severe
 assert.equal(s.lossPct,100)
 assert.equal(s.spared,6)
 assert.equal(s.saved,6)
 assert.equal(s.eligible,12)
 assert.equal(s.failed,false)
 assert.equal(s.replant,1)
 assert.deepEqual(s.losses,[6,12])
 balances(sim,run(d.plans[0],d.settings,d.site))
 const series=[[0,0,0,0,0,80,300,750,1050,1230],[0,0,0,0,0,0,0,0,0,60]]
 for(const [side,rows] of sim.rows.entries()){
  rows.forEach((row,i)=>near(row.lb,series[side][i]))
  assert.equal(rows[4].lost,60)
  assert.ok(rows.every(row=>row.trees===12))
 }
 assert.equal(trees(sheltered[5]).filter(t=>t.age===6).length,6)
 assert.equal(trees(sheltered[5]).filter(t=>t.age===1).length,6)
 assert.ok(trees(open[5]).every(t=>t.age===1))
 assert.ok(trees(open[9]).every(t=>t.age===5))
})

test('losses round to whole trees and savings cannot exceed losses or the eligible canopy',()=>{
 const d=start()
 // Ten trees. A 25% loss rounds 2.5 up to three. All are within reach.
 d.plans[0][0]=d.plans[0][2]=null
 const half=severeTrial(d,0,{lossPct:25,spared:48})
 assert.deepEqual(half.severe.losses,[0,3])
 assert.equal(half.severe.saved,3)
 assert.equal(half.rows[0][4].lb,0)
 const p=d.plans[0]
 p.fill(null)
 p[0]=entry('ulu',5) // Beyond 10 heights of the 2 m east row.
 p[6]=entry('ulu',5) // Within reach and still short.
 p[7]=entry('ulu',1) // Taller than the row.
 p[15]=entry('kalo')
 const sim=severeTrial(d,0,{height:2,spared:48,replant:0})
 assert.equal(sim.severe.eligible,1)
 assert.equal(sim.severe.saved,1)
 assert.deepEqual(sim.severe.losses,[2,3])
 assert.deepEqual(trees(sim.rows[0][5]).map(t=>t.id),[6])
 assert.equal(sim.rows[1][5].trees,0)
 assert.equal(sim.rows[0][5].details[15].kind,'kalo')
 assert.equal(sim.rows[0][8].lb,5)
})

test('moving a barrier never reshuffles the open casualties or adds a casualty on the sheltered side',()=>{
 const d=start()
 d.plans[0][0]=entry('ulu',5)
 d.plans[0][4]=entry('ulu',2)
 const opts={lossPct:50,spared:3,replant:0}
 const first=severeTrial(d,0,opts)
 const open=severeFrame(first,5).felled[1]
 for(const edges of [[0,1,0,0],[0,0,0,1],[1,1,1,1]]){
  const sim=severeTrial(d,0,{...opts,edges})
  const [withRow,without]=severeFrame(sim,5).felled
  assert.deepEqual(without,open)
  assert.ok(withRow.every((v,i)=>v<=without[i]))
  assert.deepEqual(sim.rows[1],first.rows[1])
  assert.ok(sim.rows[0].every((r,i)=>r.lb>=sim.rows[1][i].lb))
 }
})

test('no shelter, no savings or failed rows give equal outcomes, even with partial losses',()=>{
 for(const opts of [{edges:[0,0,0,0]},{bearing:270},{height:1},{spared:0},{failed:true}]){
  const sim=severeTrial(start(),1,{lossPct:50,replant:0,...opts})
  assert.deepEqual(sim.severe.losses,[4,4])
  assert.equal(sim.severe.saved,0)
  assert.deepEqual(sim.rows[0].map(r=>r.lb),sim.rows[1].map(r=>r.lb))
  assert.deepEqual(severeFrame(sim,5).felled[0],severeFrame(sim,5).felled[1])
  for(const rows of sim.rows){
   assert.equal(rows[4].trees,8)
   assert.equal(rows[5].trees,4)
   near(rows[9].lb,800)
  }
 }
 const all=severeTrial(start(),1,{lossPct:0,years:1})
 assert.deepEqual(all.severe.losses,[0,0])
 assert.equal(all.severe.saved,0)
 for(const rows of all.rows){
  assert.equal(rows[4].lb,0)
  assert.equal(rows[5].lb,320)
 }
})

test('the impact cohort includes nonbearing trees but excludes later plantings and co-crops',()=>{
 const d=start(),p=d.plans[1]
 p.fill(null)
 p[0]=entry('ulu',1)
 p[1]=entry('ulu',4)
 p[2]=entry('ulu',5)
 p[3]=entry('ulu',6)
 p[4]=entry('uala')
 for(const replant of [0,2]){
  const sim=severeTrial(d,1,{year:4,years:5,spared:0,replant})
  assert.deepEqual(sim.severe.losses,[2,2])
  balances(sim,run(p,d.settings,d.site))
  for(const rows of sim.rows){
   assert.equal(rows[3].trees,2)
   assert.equal(rows[4].trees,1)
   assert.equal(rows[5].trees,replant?4:2)
   assert.equal(rows[8].lb,5)
   assert.equal(rows[9].lb,replant?55:45)
   assert.equal(rows[9].details[4].kind,'uala')
  }
 }
})

test('first and last year storms, empty orchards and delayed bearing have finite outcomes',()=>{
 const d=start()
 const first=severeTrial(d,0,{year:1,years:5,replant:5,spared:48,edges:[1,0,0,0],bearing:360,height:10})
 const [withRow,open]=first.rows
 assert.deepEqual(first.severe.losses,[0,12])
 near(withRow[4].lb,48)
 assert.equal(withRow[5].lb,480)
 assert.deepEqual(open.map(r=>r.trees),[12,0,0,0,0,12,12,12,12,12])
 assert.equal(open[9].lb,60)
 balances(first,run(d.plans[0],d.settings,d.site))
 d.settings.delay=2
 const last=severeTrial(d,1,{year:10,replant:0})
 for(const rows of last.rows){
  assert.equal(rows[8].lb,600)
  assert.equal(rows[9].trees,8)
  assert.equal(rows[9].lb,0)
  assert.equal(rows[9].lostTotal,1000)
 }
 d.plans[1].fill(null)
 const empty=severeTrial(d,1,{year:1,bearing:0})
 assert.deepEqual(empty.severe.losses,[0,0])
 assert.equal(empty.severe.saved,0)
 balances(empty,run(d.plans[1],d.settings,d.site))
})

test('the severe scenario preserves the manual setback once and ignores an already applied wind loss',()=>{
 const d=start()
 Object.assign(d.settings,{event:7,loss:50})
 Object.assign(d.field.weather,{apply:6,recovery:5,event:3,speed:90,loss:100})
 const opts={edges:[0,1,0,0],replant:0}
 const original=structuredClone([d,opts])
 const sim=severeTrial(freeze(d),0,freeze(opts))
 balances(sim,run(d.plans[0],d.settings,d.site))
 near(sim.rows[0][5].lb,80)
 near(sim.rows[0][6].base,450)
 near(sim.rows[0][6].lb,150)
 near(sim.rows[0][7].lb,750)
 assert.equal(sim.rows[1][9].lb,0)
 severeFrame(sim,5,.5)
 severeCSV(sim)
 assert.deepEqual([d,opts],original)
})

test('falling trees interpolate only during impact and a failed row stays down across later years',()=>{
 for(const failed of [false,true]){
  const sim=severeTrial(start(),0,{failed}),post=severeFrame(sim,5)
  assert.deepEqual(post.felled.map(sum),sim.severe.losses)
  assert.deepEqual(post.rowFall,[Number(failed),0])
  for(const year of [4,6,10]){
   const frame=severeFrame(sim,year)
   assert.deepEqual(frame.felled.map(sum),[0,0])
   assert.deepEqual(frame.rowFall,[Number(failed&&year>5),0])
  }
  let prior=severeFrame(sim,5,0),moving=false,rowMoving=false
  assert.deepEqual(prior.felled.map(sum),[0,0])
  assert.deepEqual(prior.rowFall,[0,0])
  for(let step=1;step<=40;step++){
   const cur=severeFrame(sim,5,step/40)
   assert.equal(cur.felled.length,2)
   for(const [i,fall] of cur.felled.entries()){
    assert.equal(fall.length,48)
    for(const [id,value] of fall.entries()){
     assert.ok(prior.felled[i][id]<=value&&value<=post.felled[i][id])
     if(value>0)assert.equal(sim.rows[i][4].details[id].kind,'ulu')
     if(value>0&&value<1)moving=true
    }
    assert.ok(prior.rowFall[i]<=cur.rowFall[i]&&cur.rowFall[i]<=post.rowFall[i])
   }
   if(cur.rowFall[0]>0&&cur.rowFall[0]<1)rowMoving=true
   prior=cur
  }
  assert.equal(moving,true)
  assert.equal(rowMoving,failed)
  assert.deepEqual(prior.felled,post.felled)
  assert.deepEqual(prior.rowFall,post.rowFall)
  assert.deepEqual(severeFrame(sim,5).felled,post.felled)
 }
})

test('CSV shows paired annual and cumulative yields, preserves scenario counts and omits pin data',()=>{
 const d=start(),pin={lat:19.72031,lon:-155.04851}
 d.field.weather.pin=pin
 for(const replant of [0,1]){
  const sim=severeTrial(d,1,{replant,spared:3})
  const csv=severeCSV(sim)
  assert.ok(!csv.includes(String(pin.lat))&&!csv.includes(String(pin.lon)))
  assert.doesNotMatch(csv,/latitude|longitude|ssurgo|NaN|Infinity|undefined/i)
  const [keys,...lines]=csv.trimEnd().split(/\r?\n/).map(line=>line.split(','))
  assert.equal(lines.length,10)
  assert.equal(new Set(keys).size,keys.length)
  lines.forEach((line,i)=>{
   assert.equal(line.length,keys.length)
   const r=Object.fromEntries(keys.map((k,j)=>[k,line[j]]))
   const [a,b]=sim.rows.map(rows=>rows[i])
   assert.equal(r.scenario,'severe_assumption')
   for(const [key,value] of Object.entries({year:i+1,lost_with_row:5,lost_open:8,spared_actual:3,replant_delay_years:replant})){
    assert.ok(r[key]?.trim(),key)
    assert.equal(Number(r[key]),value,key)
   }
   for(const [key,value] of Object.entries({no_storm_lb:a.base,with_row_lb:a.lb,open_lb:b.lb,
    difference_lb:a.lb-b.lb,cumulative_with_row_lb:a.total,cumulative_open_lb:b.total})){
    assert.ok(r[key]?.trim()&&Math.abs(Number(r[key])-value)<.0051,key+' in year '+(i+1))
   }
  })
 }
})

test('rejects malformed settings before they can affect either planting',()=>{
 const d=start()
 for(const plan of [-1,2,'0',null])assert.throws(()=>severeTrial(d,plan))
 for(const [key,min,max] of [['year',1,10],['years',1,5],['height',1,10],['bearing',0,360],
  ['lossPct',0,100],['spared',0,48],['replant',0,5]]){
  for(const n of [min-1,max+1,min+.5,String(min),null,NaN,Infinity]){
   assert.throws(()=>severeTrial(d,0,{[key]:n}),key+' = '+n)
  }
 }
 for(const opts of [null,[],{failed:1},{failed:'false'},{edges:[]},{edges:[1,0,,1]},{edges:[0,0,0,2]},{edges:[0,1,0,0,1]}]){
  assert.throws(()=>severeTrial(d,0,opts))
 }
})
