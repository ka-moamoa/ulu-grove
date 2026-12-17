import {test} from 'node:test'
import assert from 'node:assert/strict'
import {entry} from './src/model.js'
import {pruneDefaults} from './src/growth.js'
import {start,project,restore,autoDefaults} from './src/fieldwork.js'
import {specs} from './src/species.js'
import {budgetYears,cleanBudget,nursery,budgetHTML,budgetCSV} from './src/budget.js'
import {breakeven} from './src/budgetEngine.js'
import {addShare,farmShare,readShare,totalSupply} from './src/budgetCoop.js'

const empty=()=>{
 const d=start()
 d.plans[0].fill(null)
 d.field.layouts[0].edges.fill(0)
 d.budget=cleanBudget()
 return d
}
const fixture=state=>({state,data:project(state),year:5,plan:0})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' ≠ '+b)
const sum=a=>a.reduce((n,x)=>n+x,0)

test('budget restore validates rates, excludes extra fields, and leaves old plans untouched',()=>{
 const d=empty()
 assert.equal(restore(start()).budget,undefined)
 const raw=structuredClone(d)
 raw.budget.notes='private'
 assert.deepEqual(restore(raw).budget,d.budget)
 for(const [key,val] of [['year',2020.3],['wage','1'],['spacing',0],['sale',101],['overhead',null]]){
  assert.throws(()=>cleanBudget({...d.budget,[key]:val}))
 }
 for(const v of [-1,NaN,Infinity,undefined,'1']) {
  raw.budget.crops.ulu.price=v
  assert.throws(()=>restore(raw))
 }
 const duplicate=cleanBudget()
 duplicate.crops.ulu.price=0
 assert.notEqual(duplicate.crops.ulu.price,cleanBudget().crops.ulu.price)
})

test('ʻulu monthly harvest, pruning, and net reconcile with the orchard and the labor ledger',()=>{
 const d=empty()
 d.plans[0][1]={...entry('ulu',2),prune:pruneDefaults('ulu')}
 Object.assign(d.budget,{wage:30,sale:75})
 d.budget.crops.ulu.price=2
 const ctx=fixture(d),rows=budgetYears(ctx,0)
 assert.equal(rows[0].cost,0)
 assert.ok(rows.some(r=>sum(r.labor.prune)>0))
 let balance=0
 rows.forEach((r,j)=>{
  const a=ctx.data[0][j]
  near(r.revenue,a.lb*.75*2)
  near(sum(r.labor.prune),a.details[1]?.pruned?d.budget.crops.ulu.prune:0)
  near(sum(r.labor.pick),a.lb/60)
  near(r.hours,sum(Object.values(r.labor).flat()))
  near(r.hours,sum(Object.values(r.crops).map(c=>c.hours)))
  near(r.cost,r.hours*30+r.materials+r.upkeep)
  near(r.net,r.revenue-r.cost)
  near(r.cumulative,balance+=r.net)
  near(r.stormLoss,0)
 })
 assert.equal(breakeven(budgetYears(fixture(empty()),0)),null)
 assert.equal(breakeven([{year:1,cost:0,revenue:0,cumulative:0},{year:2,cost:3,revenue:6,cumulative:3}]),2)
})

test('rental is charged once per tree actually cut and pruning penalizes yield once',()=>{
 const d=empty(),budget=d.budget
 for(const [id,kind] of ['ulu','avocado'].entries()){
  d.plans[0][id]={...entry(kind),prune:{...pruneDefaults(kind),first:10,atHeight:2,atWidth:2,height:2,width:2,loss:40}}
 }
 budget.rental=18.75
 const ctx=fixture(d),rows=budgetYears(ctx,0),last=rows.at(-1)
 const plain=structuredClone(d)
 plain.budget.rental=0
 const free=budgetYears(fixture(plain),0)
 assert.equal(last.pruningVisits,2)
 assert.equal(last.equipment,37.5)
 near(free.at(-1).net-last.net,37.5)
 assert.equal(rows[8].equipment,0)
 near(last.crops.ulu.lb,200*.6)
 const tree=ctx.data[0][9].details[1]
 near(last.crops.avocado.lb,budget.crops.avocado.lb*tree.lightFactor*.6)
 const csv=budgetCSV(ctx,'annual').split('\r\n').map(r=>r.split(','))
 assert.equal(+csv[10][csv[0].indexOf('equipment_usd')],37.5)
})

test('first harvest can cross years, annual beds repeat, successors replace prior stock',()=>{
 const d=empty(),b=d.budget
 d.plans[0][0]={...entry('kalo'),month:0,end:2,next:entry('niu',4)}
 d.plans[0][1]=entry('uala')
 b.crops.kalo.count=23
 const ctx=fixture(d),rows=budgetYears(ctx,0),stocks=nursery(ctx,0)
 assert.ok(rows[0].crops.kalo.monthly[10]>0)
 assert.equal(rows[0].crops.uala.lb,0)
 assert.ok(rows[1].crops.uala.monthly[3]>0)
 assert.deepEqual(stocks.filter(s=>s.kind==='kalo').map(s=>[s.year,s.count,s.unit]),[[1,23,'huli'],[2,23,'huli']])
 assert.equal(stocks.find(s=>s.kind==='niu').year,4)
 assert.equal(rows[2].crops.kalo,undefined)
 assert.equal(rows[2].crops.niu,undefined)
})

test('net losses use matched no-storm planting, windbreak renewal and delayed tree replacement',()=>{
 const d=empty()
 d.plans[0][0]=entry('ulu')
 d.plans[0][1]=entry('ulu')
 d.plans[0][2]=entry('uala')
 Object.assign(d.field.layouts[0],{edges:[1,1,0,0],care:{0:{replant:2},1:{replant:0}}})
 Object.assign(d.field.weather,{apply:5,event:3,speed:90,auto:{...autoDefaults,fail:40,limit:80}})
 const ctx=fixture(d),rows=budgetYears(ctx,0)
 const safe=structuredClone(d)
 safe.field.weather.apply=0
 const base=budgetYears(fixture(safe),0)
 assert.deepEqual(nursery(ctx,0).filter(s=>s.replacement).map(s=>[s.year,s.kind,s.count]),[[6,'windbreak',35],[7,'ulu',1]])
 assert.equal(rows[6].replacements,d.budget.crops.ulu.materials)
 assert.equal(rows[4].crops.ulu.lb,0)
 assert.equal(rows[5].crops.ulu,undefined)
 assert.equal(rows[6].crops.ulu.lb,0)
 rows.forEach((r,j)=>{
  near(r.grossLoss,base[j].revenue-r.revenue)
  near(r.stormLoss,base[j].net-r.net)
 })
})

test('supply handoff excludes private data and rejects duplicates and invalid files',()=>{
 const d=start()
 d.budget=cleanBudget()
 d.plans[0].fill(null)
 Object.keys(specs).forEach((k,i)=>d.plans[0][i]=entry(k))
 const rows=budgetYears(fixture(d),0)
 const a=farmShare(rows,'a'.repeat(32)),b=structuredClone(a)
 b.id='b'.repeat(32)
 b.start+=2
 const raw=JSON.stringify(a)
 assert.doesNotMatch(raw,/pin|cost|plan|wage|location|lat|layout|path|windbreak|price|name/)
 assert.deepEqual(readShare(raw),a)
 const farms=[]
 addShare(farms,b,a)
 assert.throws(()=>addShare(farms,a,a))
 assert.throws(()=>addShare(farms,b,a))
 for(const wrong of [{...a,id:'bad'},{...a,name:'farm'},{...a,start:-1},{...a,years:[]}]){
  assert.throws(()=>readShare(JSON.stringify(wrong)))
 }
 for(const wrong of [-1,'0',true,null,1e8]){
  const x=structuredClone(a)
  x.years[9].sold.ulu[0]=wrong
  assert.throws(()=>readShare(JSON.stringify(x)))
 }
 const combined=totalSupply([a,b])
 assert.equal(combined.length,12)
 assert.deepEqual(combined.map(y=>y.n),[1,1,2,2,2,2,2,2,2,2,1,1])
 assert.equal(combined[2].starts.kalo,72)
 near(sum(combined[9].sold.ulu),sum(a.years[9].sold.ulu)+sum(b.years[7].sold.ulu))
})

test('all planning tabs and both layouts in CSV have complete numbers',()=>{
 const ctx=fixture(start())
 for(const tab of ['budget','coop','nursery'])assert.doesNotMatch(budgetHTML({...ctx,tab}),/NaN|undefined|Infinity/)
 for(const type of ['annual','crops','labor','nursery','supply']){
  const raw=budgetCSV(ctx,type)
  assert.doesNotMatch(raw,/NaN|undefined|Infinity/)
  const [header,...rows]=raw.split('\r\n')
  const columns=header.split(',').length
  assert.ok(rows.every(row=>row.split(',').length===columns))
  if(type==='annual')assert.equal(rows.length,20)
  if(type==='labor')assert.equal(rows.length,240)
 }
})
