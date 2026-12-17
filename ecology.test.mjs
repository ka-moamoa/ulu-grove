import test from 'node:test'
import assert from 'node:assert/strict'
import {start,project,restore} from './src/fieldwork.js'
import {entry} from './src/model.js'
import {pruneDefaults} from './src/growth.js'
import {cleanEcology,ecologyHTML,ecologyGuide} from './src/ecology.js'
import {ecologyCSV,ecologyReport,goalProgress,objectives,woodyGenera} from './src/ecologyModel.js'

function blank(){
 const state=start()
 for(const plan of state.plans)plan.fill(null)
 return state
}

test('Goals are optional in old plans. Reject unexpected goal names, noninteger targets and impossible counts.',()=>{
 const state=start()
 assert.equal(restore(state).ecology,undefined)
 assert.deepEqual(cleanEcology(),{goal:'food',species:0,layers:0})
 for(const goal of Object.keys(objectives)){
  state.ecology={goal,species:14,layers:5}
  assert.deepEqual(restore(state).ecology,state.ecology)
 }
 for(const invalid of [null,{},{...state.ecology,goal:'constructor'},{...state.ecology,species:15},
  {...state.ecology,layers:2.5},{...state.ecology,species:-1},{...state.ecology,layers:6}]){
  assert.throws(()=>restore({...state,ecology:invalid}),/ecology/)
 }
})

test('Eight woody genera span four overstory and four understory genera. Cultivars count once and lanes are excluded.',()=>{
 const state=blank(),plan=state.plans[0]
 Object.keys(woodyGenera).forEach((kind,i)=>{plan[i]=entry(kind)})
 plan[8]=entry('ulu',1,2)
 plan[9]=entry('maia')
 plan[10]=entry('path')
 plan[11]=entry('cover')
 plan[12]=entry('uala')
 plan[13]=entry('kalo')
 const [a,b]=ecologyReport(project(state))
 const y=a.years[0]
 assert.equal(y.genera,8)
 assert.equal(y.upperGenera,4)
 assert.equal(y.lowerGenera,4)
 assert.equal(y.stems,9)
 assert.equal(y.species.length,12)
 assert.equal(y.native,2)
 assert.equal(y.nativePct,200/9)
 assert.equal(y.productPct,700/9)
 assert.equal(y.nitrogen,2)
 assert.equal(y.pollination,7)
 assert.equal(y.erosion,32)
 assert.equal(y.soil,null)
 assert.equal(a.years[1].soil,1000/48)
 assert.deepEqual(y.layers,[0,1,2,3,4])
 assert.deepEqual(b.years[0].layers,[])
 assert.equal(b.totals.storm,null)
 assert.equal(b.years[0].nativePct,null)
 assert.equal(b.totals.carbon,0)
})

test('A harvest-weighted comparison includes storm-year tree loss and skips unplanted years',()=>{
 const state=blank()
 const p=state.plans[0]
 p[0]=entry('ulu')
 p[1]=entry('ulu',6)
 state.field.weather.apply=5
 state.field.layouts[0].care={0:{replant:2}}
 const data=project(state),[a,b]=ecologyReport(data,5)
 assert.equal(a.years[3].storm,null)
 assert.equal(a.years[4].storm,0)
 assert.equal(a.years[4].stems,0)
 assert.equal(a.years[4].carbon,0)
 assert.equal(a.years[5].stems,1)
 assert.equal(a.years[6].stems,2)
 assert.equal(a.years[6].soil,100/48)
 assert.equal(a.totals.food,data[0].at(-1).total)
 assert.equal(a.totals.storm,100*5/625)
 assert.equal(b.totals.storm,null)
})

test('Track pruning and succession. Overlapping woody cover matches the clipped crown union.',()=>{
 const state=blank()
 for(const plan of state.plans){
  for(let i=0;i<12;i++)plan[i]=entry('ulu')
  plan[13]={...entry('cover'),end:3,next:entry('koa',5)}
 }
 for(const p of state.plans[1])if(p?.kind==='ulu')p.prune=pruneDefaults('ulu')
 const data=project(state),[a,b]=ecologyReport(data)
 assert.ok(Math.abs(a.years[9].carbon-data[0][9].cover)<1e-8)
 assert.ok(a.years[9].carbon>b.years[9].carbon)
 assert.equal(a.years[2].nitrogen,1)
 assert.equal(a.years[3].nitrogen,0)
 assert.equal(a.years[4].nitrogen,1)
 assert.equal(a.years[4].soil,25)
 assert.equal(a.years[5].soil,100*13/48)
 assert.equal(a.years[9].overGroup,12)
 assert.deepEqual(goalProgress(a.years,{species:2,layers:2}),{first:1,met:9})
 assert.deepEqual(goalProgress(a.years,{species:3,layers:2}),{first:null,met:0})
 assert.equal(goalProgress(a.years,cleanEcology()),null)
})

test('Species clumps do not wrap at map edges. Fixed 200 m² blocks only count woody layers.',()=>{
 const state=blank(),p=state.plans[0]
 p[7]=entry('ulu')
 p[8]=entry('ulu')
 p[9]=entry('cacao')
 p[6]=entry('maia')
 const row=ecologyReport(project(state))[0].years[0]
 assert.equal(row.overGroup,1)
 assert.equal(row.blocks,1)
 assert.equal(row.richest,2)
})

test('Both layouts export ten annual records with unavailable ratios blank. Guide and checks are discoverable.',()=>{
 const state=start(),data=project(state),report=ecologyReport(data)
 const csv=ecologyCSV(report,cleanEcology()).split('\r\n')
 assert.equal(csv.length,21)
 assert.ok(csv.every(r=>r.split(',').length===csv[0].split(',').length))
 assert.match(csv[20],/^B,10,food,,,1600,,/)
 const html=ecologyHTML({state,data,year:7})
 assert.match(html,/data-eco-year="7" aria-pressed="true"/)
 assert.match(html,/NRCS mixed agroforest/)
 assert.match(html,/Regenerative agroforestry/)
 assert.doesNotMatch(html,/undefined|NaN/)
 for(const goal of Object.values(objectives))assert.ok(ecologyGuide().includes(goal.title))
})
