import {test} from 'node:test'
import assert from 'node:assert/strict'
import {entry} from './src/model.js'
import {guideSections} from './src/guide.js'
import {start,edgeTrial,project} from './src/fieldwork.js'

function guide(state,year,plan=0,profile=null,data=project(state)){
 const sections=guideSections({state,data,year,plan,profile,trial:false})
 return Object.fromEntries(sections.map(s=>[s.id,s]))
}

test('the guide always reads the current layout and year without changing the model',()=>{
 for(const state of [start(),edgeTrial()]){
  const data=project(state),saved=JSON.stringify({state,data})
  for(let year=1;year<=10;year++){
   for(let plan=0;plan<2;plan++){
    const sections=guide(state,year,plan,null,data)
    assert.deepEqual(Object.keys(sections),['harvest','layout','site','pasture','storms','build'])
    assert.equal(sections.harvest.summary,'Layout '+'AB'[plan]+' · Year '+year+' · '+data[plan][year-1].lb.toLocaleString('en-US')+' lb')
    assert.doesNotMatch(JSON.stringify(sections),/NaN|undefined/)
   }
  }
  assert.equal(JSON.stringify({state,data}),saved)
 }
})
test('two tree ages, a bearing delay, manual loss and an applied storm are explained in order',()=>{
 const state=start()
 state.plans[0].fill(null)
 state.plans[0][1]=entry('ulu',1)
 state.plans[0][2]=entry('ulu',3)
 state.settings={width:8,delay:1,event:8,loss:20}
 state.field.layouts[0].edges=[0,0,0,0]
 Object.assign(state.field.weather,{event:3,speed:30,apply:8,loss:25})
 const {harvest}=guide(state,8)
 assert.match(harvest.html,/1 × 5 \+ 1 × 75 = 80 lb/)
 assert.match(harvest.html,/20% setback leaves 64 lb/)
 assert.match(harvest.html,/storm test removes 16 lb from 64 lb/)
 assert.match(harvest.summary,/48 lb/)
})
test('unknown supply and an empty layout stay explicit and coordinates stay out of the guide',()=>{
 const state=start()
 state.plans[1].fill(null)
 const pin={lat:19.702489,lon:-155.121924}
 state.field.weather.pin=pin
 const sections=guide(state,8,1,{pin})
 assert.match(sections.harvest.html,/No ʻulu trees/)
 assert.match(sections.pasture.html,/Supply stays unknown/)
 assert.match(sections.site.summary,/share your pin/)
 assert.doesNotMatch(JSON.stringify(sections),/19.702489|155.121924/)
})
