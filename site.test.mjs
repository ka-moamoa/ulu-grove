import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {inflate,decodeElevation,terrain,decodeRoads,width} from './atlas/terrain/terrain.js'
import {soil} from './atlas/soil/soil.js'
import {rain} from './atlas/rain/rain.js'
import {cells} from './src/model.js'
import {start,restore,results} from './src/fieldwork.js'
import {initialPin,lookup,places,edgesFor,parseCoords,proposal,rowAxis} from './src/siteData.js'

const file=name=>readFileSync(new URL('./atlas/terrain/'+name,import.meta.url))
const grid=decodeElevation(await inflate(file('island.gz')))
const atlas={terrain:(lat,lon)=>terrain(grid,lat,lon),soil,rain}

test('the decoded mosaic matches the original half-meter 3DEP crop cell for cell',()=>{
 assert.equal(createHash('sha256').update(grid).digest('hex'),'363c3a5f9993a596854ca408927aa0a70a6fdda5692d6954abc49b0ba7ff4d40')
 assert.equal(atlas.terrain(19.8207,-155.4681).z,4204.5)
 assert.equal(atlas.terrain(19.69,-155.13).z,278.5)
 assert.equal(atlas.terrain(19.61,-155.96).z,166.5)
 assert.equal(atlas.terrain(20.23,-155.8).z,143.5)
 assert.equal(atlas.terrain(19.2,-154.8),null)
 assert.equal(atlas.terrain(NaN,-155.1),null)
 assert.equal(atlas.terrain(21.1,-155.1),null)
})
test('grade has the correct sign on both axes, honors mask boundaries and limits the drawing only',()=>{
 const arr=new Uint16Array(5*width)
 for(let y=0;y<5;y++)for(let x=0;x<5;x++)arr[y*width+x]=100+30*x
 const read=()=>terrain(arr,20.30-2.5/3600,-156.10+2.5/3600)
 assert.equal(read().aspect,270)
 assert.ok(read().grade>50)
 assert.ok(Math.abs(read().east-.22)<1e-6)
 for(let y=0;y<5;y++)for(let x=0;x<5;x++)arr[y*width+x]=100+5*y
 assert.equal(read().aspect,0)
 assert.ok(read().south>0)
 arr[width+2]=0
 assert.equal(read().grade,null)
})
test('all area shortcuts are on mapped land with four layers and local profile flags',()=>{
 for(const [name,lat,lon] of places){
  const p=lookup(atlas,{lat,lon})
  assert.ok(p?.t&&p.s&&p.r&&p.w,name)
  assert.equal(p.w.count,8571)
  assert.ok(p.r.monthly.length===12&&p.r.annual>0)
 }
 const p=lookup(atlas,initialPin)
 assert.equal(p.wet,true)
 assert.equal(p.r.annual,4707)
 assert.equal(p.s.drainage,'Well drained')
 assert.deepEqual(p.weatherEdge,[1,1,0,0])
 assert.ok(lookup(atlas,{lat:20.022,lon:-155.666}).high)
 assert.ok(lookup(atlas,{lat:19.643,lon:-155.98}).dry)
 assert.equal(lookup(atlas,{lat:19.2,lon:-154.8}),null)
})
test('direction of origin drives the suggested barrier, aspect chooses a perpendicular axis',()=>{
 assert.deepEqual([0,45,90,135,180,225,270,315,null].map(rowAxis),[2,3,0,1,2,3,0,1,null])
 assert.deepEqual(edgesFor(0),[1,0,0,0])
 assert.deepEqual(edgesFor(225),[0,0,1,1])
 assert.deepEqual(edgesFor(315),[1,0,0,1])
 assert.deepEqual(edgesFor(null),[0,0,0,0])
})
test('four different row templates maintain minimum spacing and documented row intervals',()=>{
 const shapes=new Set()
 for(let axis=0;axis<4;axis++){
  const p=proposal({axis})
  shapes.add(JSON.stringify(p.plan))
  const trees=cells.filter(c=>p.plan[c.id]?.kind==='ulu')
  assert.equal(p.trees,axis%2?8:12)
  assert.equal(p.beds,p.trees)
  let closest=Infinity,along=Infinity,across=Infinity
  const r=axis*Math.PI/4
  for(const a of trees)for(const b of trees){
   if(a===b)continue
   const x=a.x-b.x,z=a.z-b.z,d=Math.abs(Math.cos(r)*x+Math.sin(r)*z)
   closest=Math.min(closest,Math.hypot(x,z))
   if(d<.001)along=Math.min(along,Math.hypot(x,z))
   else across=Math.min(across,d)
  }
  assert.ok(closest>=10)
  assert.equal(+along.toFixed(1),axis%2?14.1:10)
  assert.equal(+across.toFixed(1),axis%2?10.6:10)
 }
 assert.equal(shapes.size,4)
})
test('coordinates stay in JSON and mapped values reach both layouts in the CSV',()=>{
 assert.deepEqual(parseCoords('19.69° N, 155.13° W'),initialPin)
 assert.deepEqual(parseCoords('19.69, -155.13'),initialPin)
 assert.equal(parseCoords('19.69, unknown'),null)
 const d=start()
 d.field.weather.pin={lat:19.68921,lon:-155.13012}
 d.field.weather.event=5
 assert.deepEqual(restore(d),d)
 const p=lookup(atlas,d.field.weather.pin)
 const text=results(d,p)
 const [keys,...rows]=text.split('\r\n').map(line=>line.split(','))
 assert.equal(rows.length,20)
 assert.ok(rows.every(r=>r.length===keys.length&&+r[keys.indexOf('usgs_elevation_m')]===p.t.z))
 assert.ok(!text.includes('19.68921')&&!text.includes('155.13012'))
})
test('Census road lines decode into the same raster projection as the pin',async()=>{
 const roads=decodeRoads(await inflate(file('roads.gz')))
 assert.equal(roads.length,14015)
 assert.ok(roads.every(r=>r.xy.length>=4&&r.xmax>=r.xmin&&r.ymax>=r.ymin))
})
