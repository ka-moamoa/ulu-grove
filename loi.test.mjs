import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {cells,entry,evaluate,defaults,siteDemo,starter} from './src/model.js'
import {crop} from './src/crops.js'
import {irrigation,watercourse} from './src/loi.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' ≠ '+b)
const kalo=crop('kalo')
function layout(){
 const root=new T.Group(),clock={value:0},system=irrigation(root,clock)
 const models=cells.map(()=>({g:new T.Group(),body:kalo.clone(),kind:'kalo'}))
 function grade(east,south){
  const field=new T.Matrix4().set(1,0,0,0,east,1,south,0,0,0,1,0,0,0,0,1)
  system.update(models,east,south,field.clone().invert())
  return field
 }
 return {root,system,models,grade}
}

test('a single loʻi connects to opposite field edges and adjacent plots share a channel',()=>{
 const [c,d]=cells.slice(19)
 const {lanes}=watercourse([c],0,0)
 assert.equal(lanes.length,2)
 assert.equal(lanes[0].start,-15)
 assert.equal(lanes[1].end,15)
 assert.ok(lanes[0].end<c.z&&lanes[1].start>c.z)
 const pair=watercourse([c,d],0,0)
 assert.equal(pair.lanes.length,3)
 const shared=pair.lanes.find(l=>l.feeds.length&&l.returns.length)
 assert.equal(shared.u,c.x+2.5)
 assert.equal(shared.start,-15)
 assert.equal(shared.end,15)
 const hillside=watercourse([c],.15,-.02)
 const supply=hillside.lanes[0]
 assert.equal(hillside.point(supply.u,supply.start,0)[0],20)
})

test('rendered pools stay level and every inlet and outlet falls downstream at any pin bearing',()=>{
 const {system,grade,models}=layout()
 for(const [east,south] of [[0,0],[.22,0],[-.22,0],[0,.22],[0,-.22],[.155,.155],[-.155,.155],[.155,-.155],[-.15,-.16]]){
  const field=grade(east,south)
  const {position,flow}=system.water.geometry.attributes
  const world=i=>new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(field)
  let count=0,connections=0
  for(let i=0;i<position.count;i+=6){
   for(let k=0;k<6;k++)assert.ok(position.getY(i+k)>0)
   const kind=flow.getZ(i)
   if(kind===0){
    const y=world(i).y
    for(let k=1;k<6;k++)near(world(i+k).y,y)
    const {x,z}=cells[count],body=models[count++].body
    const base=field.clone().multiply(new T.Matrix4().makeTranslation(x,0,z))
    body.scale.setScalar(.37)
    body.updateMatrix()
    base.multiply(body.matrix).multiply(body.getObjectByName('bed').matrix)
    for(const v of [-1,1])near(new T.Vector3(v,0,-v).applyMatrix4(base).y,y)
   }else{
    assert.ok(world(i).y>world(i+5).y&&world(i+1).y>world(i+2).y)
    if(kind===2)connections++
   }
  }
  assert.equal(count,cells.length)
  assert.equal(connections,count*2)
 }
})

test('irrigation follows each plan independently, including delayed plantings and dry ʻuala',()=>{
 const a=layout(),b=layout()
 function show(layout,plan,year){
  const data=evaluate(plan,year,defaults(),siteDemo())
  layout.models.forEach((m,i)=>{
   m.g.visible=!!data.details[i]
   m.kind=data.details[i]?.kind
  })
  layout.grade(0,0)
  return layout.system.water.visible
 }
 const plan=cells.map(()=>null)
 plan[0]=entry('uala')
 plan[1]=entry('kalo',5)
 assert.equal(show(a,plan,4),false)
 assert.equal(show(b,starter(),4),true)
 const other=b.system.water.geometry
 assert.equal(show(a,plan,5),true)
 const first=a.system.water.geometry
 show(a,plan,9)
 assert.equal(a.system.water.geometry,first)
 assert.equal(show(a,plan,2),false)
 assert.equal(b.system.water.visible,true)
 assert.equal(b.system.water.geometry,other)
})
