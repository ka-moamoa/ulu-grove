import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {flock} from './src/songbirds.js'
import {starter,evaluate,defaults,siteDemo} from './src/model.js'

const ids=['apapane','amakihi','iiwi','aki']
const details=evaluate(starter(),9,defaults(),siteDemo(),19.5).details
function view(aspect){
 const camera=new T.PerspectiveCamera(39,aspect,.4,700)
 const dist=Math.max(59,82/aspect)
 camera.position.set(.256*dist,.636*dist+1.6,.727*dist)
 camera.lookAt(0,1.6,0)
 camera.updateMatrixWorld()
 return camera
}

test('all eligible birds can be spotted and perched within the first 20 seconds',()=>{
 for(const camera of [view(1440/900),view(390/844)]){
  const scene=new T.Scene(),birds=flock(scene),opts={details,ids,camera}
  const start=634.3,seen=new Set(),trees=structuredClone(details)
  for(let i=0;i<120;i++){
   birds.tick(start+i/6,opts)
   const list=birds.targets()
   assert.ok(list.length===1||list.length===2)
   assert.equal(new Set(list.map(hit=>hit.id)).size,list.length)
   for(const {id,position} of list){
    assert.ok(ids.includes(id))
    assert.ok(position instanceof T.Vector3)
    assert.ok(position.toArray().every(Number.isFinite))
    if(!scene.getObjectByName(id).getObjectByName('feet').visible)continue
    const q=position.clone().project(camera)
    if(Math.abs(q.x)<.85&&Math.abs(q.y)<.75&&Math.abs(q.z)<1)seen.add(id)
   }
   if(i===0)assert.ok(seen.has('apapane'))
  }
  assert.deepEqual([...seen],ids)
  assert.deepEqual(details,trees)
  scene.traverse(m=>{
   if(!m.geometry)return
   for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite),m.name)
  })
 }
})

test('perch stays on the same branch through camera movement, tracks terrain and releases on takeoff',()=>{
 const scene=new T.Scene(),birds=flock(scene),camera=view(1.6)
 const opts={ids,details,camera,rise:(x,z)=>x*.1-z*.15}
 birds.tick(0,opts)
 const landing=birds.targets()[0].position
 const twig=scene.getObjectByName('perch'),root=scene.getObjectByName('apapane')
 const tree=details.find(d=>d&&d.x===twig.position.x&&d.z===twig.position.z)
 assert.ok(tree)
 assert.ok(Math.abs(twig.position.y-tree.height-opts.rise(tree.x,tree.z)-.32)<1e-6)
 camera.position.x*=-1;camera.lookAt(0,0,0);camera.updateMatrixWorld()
 birds.tick(3,opts)
 assert.ok(landing.equals(birds.targets()[0].position))
 assert.ok(root.getObjectByName('folded wing').visible)
 birds.tick(5.5,opts)
 assert.ok(landing.distanceTo(birds.targets()[0].position)>2)
 const wing=root.getObjectByName('inner wing'),angle=wing.rotation.x
 assert.ok(wing.visible&&!root.getObjectByName('feet').visible)
 birds.tick(5.57,opts)
 assert.notEqual(wing.rotation.x,angle)
})

test('a lone visitor circles without a perch, duplicate and unknown IDs never create additional birds',()=>{
 const scene=new T.Scene(),birds=flock(scene),camera=view(1.6)
 const opts={ids:['aki','aki','unknown'],details:[],camera}
 let previous
 for(let i=0;i<500;i++){
  birds.tick(i/20,opts)
  const list=birds.targets()
  assert.deepEqual(list.map(hit=>hit.id),['aki'])
  const p=list[0].position
  assert.ok(p.y>4)
  if(previous)assert.ok(previous.distanceTo(p)<.5)
  previous=p
 }
 assert.ok(!scene.getObjectByName('perch').visible)
 const model=scene.getObjectByName('aki')
 birds.hide()
 assert.deepEqual(birds.targets(),[])
 assert.ok(!model.parent.visible)
 birds.tick(30,opts)
 assert.equal(scene.getObjectByName('aki'),model)
 birds.tick(31,{...opts,ids:[]})
 assert.deepEqual(birds.targets(),[])
 birds.tick(32,{...opts,ids:['apapane']})
 assert.deepEqual(birds.targets().map(hit=>hit.id),['apapane'])
 assert.ok(!model.visible)
})
