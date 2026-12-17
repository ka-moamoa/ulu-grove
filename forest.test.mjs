import test from 'node:test'
import assert from 'node:assert/strict'
import {crop} from './src/crops.js'
import {cropFrame,crownColors,laneMask,sunColor} from './src/forest.js'
import {specs,isBed,isCrown,layers} from './src/species.js'
import {growth} from './src/growth.js'
import {cells,defaults,entry} from './src/model.js'
import {watercourse} from './src/loi.js'

const near=(a,b,epsilon=1e-5)=>assert.ok(Math.abs(a-b)<epsilon,`${a} != ${b}`)
const frame=(p,year)=>({...p,...growth(p,year,defaults())})

test('all catalogue plants have a batched, grounded model at their specified mature size',()=>{
 for(const [kind,s] of Object.entries(specs)){
  const plant=crop(kind,105)
  assert.equal(plant.name,kind)
  assert.equal(plant.children.length,kind==='ulu'?2:1)
  assert.equal(!!plant.getObjectByName('fruit'),kind==='ulu')
  const geo=plant.children[0].geometry,p=geo.attributes.position
  assert.ok(p.count>0&&p.count%3===0)
  for(const attr of Object.values(geo.attributes))assert.ok(attr.array.every(Number.isFinite))
  geo.computeBoundingBox()
  if(kind==='path')continue
  near(geo.boundingBox.min.y,0)
  near(geo.boundingBox.max.y,s.height)
  if(isCrown(kind)){
   let r=0
   for(let i=0;i<p.count;i++)r=Math.max(r,Math.hypot(p.getX(i),p.getZ(i)))
   near(r,s.width/2,kind==='ulu'?.07:1e-5)
  }
  if(isBed(kind))for(const axis of ['x','z']){
   assert.ok(geo.boundingBox.min[axis]>=-2&&geo.boundingBox.max[axis]<=2)
  }
 }
})

test('the definitive frame for each year matches the model, including independent pruning cuts',()=>{
 const p={...entry('koa'),prune:{first:6,every:1,height:6,width:7,atHeight:7,atWidth:8,loss:0}}
 const a=frame(p,7),b=frame(p,8)
 assert.equal(b.pruned,true)
 const at=t=>cropFrame(a,b,t)
 near(at(0).height,a.height)
 near(at(.8).height,b.beforeH)
 near(at(.8).radius,b.beforeW/2)
 near(at(1).height,b.height)
 near(at(1).radius,b.radius)
 assert.ok(at(.9).height<at(.8).height)
 near(at(.9).height,(b.beforeH+b.height)/2)
 assert.equal(at(.9).fruit,0)
 const sprout=frame(entry('maia'),1),adult=frame(entry('maia'),2)
 near(cropFrame(sprout,adult,.5).height,(sprout.height+adult.height)/2)
})

test('succession clears the previous model, then grows the new one from ground level',()=>{
 const a=frame(entry('kalo'),4),b=frame(entry('avocado',5),5)
 assert.equal(cropFrame(null,null,.7),null)
 assert.equal(cropFrame(a,b,.25).kind,'kalo')
 near(cropFrame(a,b,.25).presence,.5)
 assert.equal(cropFrame(a,b,.5),null)
 assert.equal(cropFrame(a,b,.75).kind,'avocado')
 near(cropFrame(a,b,.75).radius,b.radius/2)
 assert.deepEqual(cropFrame(a,b,1),cropFrame(b,b,0))
 assert.equal(cropFrame(b,frame(entry('avocado',6),6),.5),null)
 const before={...frame(entry('ulu'),5),lb:0,baseLb:5}
 assert.equal(cropFrame(before,before,0).fruit,0)
 assert.equal(cropFrame(before,before,0,true).fruit,1)
})

test('roads span 5 m in every orientation without connecting opposite boundaries',()=>{
 const all=cells.map(()=>true)
 assert.equal(laneMask(0,all),6)
 assert.equal(laneMask(7,all),12)
 assert.equal(laneMask(8,all),7)
 assert.equal(laneMask(13,all),15)
 assert.equal(laneMask(47,all),9)
 for(let mask=0;mask<16;mask++){
  const g=crop('path',103+mask,mask).children[0].geometry
  g.computeBoundingBox()
  for(const axis of ['x','z']){
   near(g.boundingBox.min[axis],-2.5)
   near(g.boundingBox.max[axis],2.5)
  }
 }
})

test('a path crosses the ʻauwai only with connecting tiles on both banks, including pinned slopes',()=>{
 const spans=(east,south,...ids)=>watercourse([cells[19]],east,south,ids.map(i=>cells[i])).lanes.flatMap(l=>l.crossings)
 assert.equal(spans(0,0,27,28).length,1)
 assert.equal(spans(0,0,27).length,0)
 assert.equal(spans(0,0,27,35).length,0)
 assert.equal(spans(-.22,0,20,28).length,1)
 assert.equal(spans(.22,0,18,26).length,1)
})

test('coverage distinguishes every layer and sunlight has three stable legend stops',()=>{
 assert.equal(new Set(crownColors).size,layers.length)
 assert.deepEqual([0,.5,1].map(v=>sunColor(v).getHex()),[0x3c467c,0x60bf9c,0xffe077])
})
