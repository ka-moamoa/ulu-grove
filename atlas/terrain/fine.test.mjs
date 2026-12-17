import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

const dir=new URL('../../docs/relief/',import.meta.url)
const read=name=>readFileSync(new URL(name,dir))
function mock(t,fetch,offline){
  const restore={fetch:globalThis.fetch,groveRelief:globalThis.groveRelief}
  t.after(()=>Object.assign(globalThis,restore))
  globalThis.fetch=fetch
  globalThis.groveRelief=offline
}
function close(z,expected){
  assert.ok(Number.isFinite(z)&&Math.abs(z-expected)<1e-5,`${z} ≠ ${expected} m`)
}

test('real 3DEP samples agree with independent rasterio reads across USGS degree seams',async t=>{
  const {loadRelief}=await import('./fine.js?usgs')
  mock(t,async path=>new Response(read(path.slice(7))))
  // Source cells rounded to 0.2 m, then bilinear interpolation at the pin.
  for(const [lat,lon,z] of [
    [19.69,-155.13,277.9],[19.61,-155.96,168.35],[20.02,-155.67,811.9],
    [19.8207,-155.4681,4206.66704],[19.33,-155.02,3.5],[20.23,-155.8,142.45],
    [19.5,-155,278],[19,-155.6,41.2],[20,-155.7,747.8],[19.7,-156,180.55]
  ]){
    const at=await loadRelief({lat,lon})
    close(at(lat,lon),z)
  }
})

test('tile corner has a full 250 m buffer, shares requests and keeps coordinates local',async t=>{
  const {loadRelief}=await import('./fine.js?corner')
  const urls=[]
  mock(t,async (path,options)=>{
    urls.push(path)
    assert.equal(options.referrerPolicy,'no-referrer')
    return new Response(read(path.slice(7)))
  })
  const pin={lat:19.5,lon:-155.5}
  const [a,b]=await Promise.all([loadRelief(pin),loadRelief(pin)])
  await loadRelief(pin)
  assert.deepEqual(urls.sort(),['relief/5-7.gz','relief/5-8.gz','relief/6-7.gz','relief/6-8.gz'])
  close(a(pin.lat,pin.lon),3210.4)
  close(a(19.5,-155.499999),3210.38488)
  close(b(19.5,-155.500001),3210.41512)
  close(a(pin.lat+250/110700,pin.lon+250/104500),3195.7301435)
  close(b(pin.lat-250/110700,pin.lon-250/104500),3242.5161512)
  assert.equal(a(19.9,-155.7),null)
  assert.equal(a(NaN,pin.lon),null)
})

test('standalone lookup works without network, including near ocean and missing data',async t=>{
  const {loadRelief}=await import('./fine.js?offline')
  let count=0
  mock(t,async()=>{count++},{
    '9-6.gz':read('9-6.gz').toString('base64'),
    '10-5.gz':read('10-5.gz').toString('base64')
  })
  const at=await loadRelief({lat:19.69,lon:-155.13})
  close(at(19.69,-155.13),277.9)
  const coast=await loadRelief({lat:19.72,lon:-155.08})
  assert.ok(coast(19.72,-155.08)>0)
  assert.equal(coast(19.75,-155.04),null)
  for(const pin of [null,{lat:19.5,lon:-155.5},{lat:30,lon:-155.13},{lat:Infinity,lon:-155.13}]){
    const missing=await loadRelief(pin)
    assert.equal(missing(19.5,-155.5),null)
  }
  assert.equal(count,0)
})

test('invalid or unavailable chunks retry cleanly and pre-decompressed responses work',async t=>{
  const {loadRelief}=await import('./fine.js?retry')
  const pin={lat:19.69,lon:-155.13}
  const raw=gunzipSync(read('9-6.gz'))
  const responses=[new Response(null,{status:404}),new Response(raw.slice(0,-1)),new Response(raw)]
  mock(t,async()=>responses.shift())
  for(const expected of [null,null,277.9]){
    const at=await loadRelief(pin)
    const z=at(pin.lat,pin.lon)
    if(expected===null) assert.equal(z,null)
    else close(z,expected)
  }
})

test('the loader covers the entire packaged island and skips empty ocean chunks',async t=>{
  const {loadRelief}=await import('./fine.js?coverage')
  const urls=[]
  mock(t,async path=>{urls.push(path.slice(7)); return new Response(null,{status:404})})
  for(let x=0;x<14;x++) for(let y=0;y<15;y++){
    await loadRelief({lat:20.25-y/10,lon:-156.05+x/10})
  }
  assert.equal(urls.length,126)
  assert.deepEqual(urls.sort(),readdirSync(dir).filter(k=>k.endsWith('.gz')).sort())
})
