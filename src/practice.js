import wetGround from '../data/laupahoehoe.json' with {type:'json'}
import {entry} from './model.js'
import {pruneDefaults} from './growth.js'
import {start,project,useScreen} from './fieldwork.js'
import {riskDefaults} from './stormRisk.js'
import {cleanBudget,budgetYears} from './budgetEngine.js'

// Public town shortcuts, not farm surveys. Rain is mm/year, driest is the
// June mean in mm, elevation in m, grade in %. Wind and windShare describe
// the leading direction in the fastest tenth of the 2023–25 WRF samples.
// The atlas parity test verifies both summaries and both 10 m ground grids
// against lookup() + sampleGround(). No atlas download is needed to teach.
export const practiceSites=Object.freeze({
 wet:Object.freeze({name:'Laupāhoehoe',lat:19.983,lon:-155.24,rain:3885,driest:202,elevation:176.5,grade:18.5,drainage:'Well drained',boundary:false,wind:'SE',windShare:90.1,
  terrain:Object.freeze({z:176.5,grade:18.476931455523527,aspect:26.99762182970869,east:-.08387668007038117,south:.16463414634146342})}),
 dry:Object.freeze({name:'Nāʻālehu',lat:19.064,lon:-155.583,rain:1105,driest:32,elevation:218,grade:8.4,drainage:'Well drained',boundary:true,wind:'E',windShare:67.4,
  terrain:Object.freeze({z:218,grade:8.40019080796578,aspect:160.67362674517665,east:-.02780032978504261,south:-.07926829268292683})})
})
const dryGround={
 resolution:10,
 partial:false,
 wet:[80,83,84,81,80,81,84,87,90,93,93,90,88,88,89,92,99,101,100,97,93,90,90,94,111,111,109,104,99,93,92,95,125,122,118,111,104,97,94,96,133,131,126,117,109,101,97,97],
 rise:[148,131,122,119,110,95,76,52,89,77,70,71,66,56,41,20,32,26,25,29,31,29,19,0,-33,-32,-27,-16,-8,-1,-6,-21,-108,-98,-84,-65,-49,-35,-34,-45,-171,-155,-135,-110,-89,-72,-67,-74],
 east:[-49,-30,-19,-18,-23,-33,-42,-49,-39,-21,-12,-10,-15,-26,-35,-42,-29,-11,-1,2,-3,-14,-26,-36,-17,2,13,16,11,-2,-16,-30,-3,18,29,31,25,10,-6,-22,11,31,41,42,34,18,2,-15],
 south:[-126,-118,-110,-103,-96,-89,-82,-77,-121,-111,-102,-94,-85,-74,-65,-60,-128,-115,-103,-92,-79,-65,-55,-49,-130,-116,-103,-90,-78,-64,-54,-47,-127,-114,-102,-90,-79,-70,-61,-53,-116,-106,-96,-87,-80,-74,-68,-61],
 p90:733
}
const siteFor=choice=>Object.hasOwn(practiceSites,choice)?practiceSites[choice]:null

function value(raw,fallback,max=100000){
 if(typeof raw==='string'&&raw.trim())raw=Number(raw)
 return Number.isFinite(raw)&&raw>=0&&raw<=max?raw:fallback
}

// A and B are independent plans. Rebuild them from choices so that replay,
// revisiting a lesson and trying a different answer never stack effects.
export function practice(choices={}){
 const state=start(),w=state.field.weather,site=siteFor(choices.site)
 state.site.fill(0)
 w.auto={...riskDefaults}
 if(site){
  w.pin={lat:site.lat,lon:site.lon}
  w.ground=structuredClone(choices.site==='wet'?wetGround:dryGround)
  w.station=choices.site==='wet'?0:2
  w.event=4 // Preview the local archived wind. No storm is scheduled.
  useScreen(w)
 }
 for(const [i,plan] of state.plans.entries()){
  const layout=state.field.layouts[i]
  layout.edges.fill(0)
  plan.fill(null)
  for(const id of [1,6,41,46])plan[id]=entry('ulu') // B1, G1, B6, G6
  for(const id of [17,21])plan[id]=entry('uala') // B3 and F3
  // An existing lane from the north edge ends just above D3.
  for(const id of [3,11])plan[id]=entry('path')
  if(choices.planted===true){
   plan[18]=entry('ulu')
   if(i===1&&choices.cut===true)plan[18].prune={...pruneDefaults('ulu'),first:8,every:5}
  }
  if(choices.layout==='tree'||choices.layout==='lane'){
   const tree=i===1?choices.layout==='tree':choices.layout==='lane'
   plan[19]=entry(tree?'ulu':'path')
  }
  if(choices.bed==='kalo'||choices.bed==='uala')plan[20]=entry(choices.bed)
  if(choices.crop==='cacao')plan[27]=entry('cacao')
  if(choices.crop==='maiʻa'||choices.crop==='maia')plan[27]=entry('maia')
 }
 const budget=state.budget=cleanBudget()
 budget.crops.ulu.price=value(choices.price,budget.crops.ulu.price)
 budget.wage=value(choices.wage,budget.wage)
 budget.sale=value(choices.sold,budget.sale,100)
 return state
}

export function practiceResults(choices={}){
 const state=practice(choices),data=project(state)
 // Revenue and costs include all crops. The buyer exercise uses ʻulu lb only.
 const cash=data.map((_,i)=>budgetYears({state,data},i).map(row=>({
  year:row.year,sales:row.revenue,costs:row.cost,net:row.net,cumulative:row.cumulative,
  hours:row.hours,sold:row.crops.ulu.sold
 })))
 return {state,data,cash,site:siteFor(choices.site)}
}

// A separate experiment on the learner’s B planting. Keep the pin for
// terrain and solar geometry, but disable mapped gusts and wetness. This
// isolates one barrier in an illustrative uniform easterly wind.
export function stormPractice(choices={},edge=1,seed=1){
 const state=practice(choices),w=state.field.weather
 state.plans[0]=structuredClone(state.plans[1])
 const [a,b]=state.field.layouts
 a.height=b.height=8
 b.edges[Number.isInteger(edge)&&edge>=0&&edge<4?edge:1]=1
 delete w.mapped
 const draw=Number.isInteger(seed)&&seed>=1&&seed<=999999?seed:1
 Object.assign(w,{event:3,bearing:90,speed:110,loss:15,apply:5,recovery:3,auto:{...riskDefaults,seed:draw}})
 return state
}
