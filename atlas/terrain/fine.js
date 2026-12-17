import {inflate} from './terrain.js'

const SIZE=1080, SCALE=10800, NORTH=20.30, WEST=-156.10
// Inclusive ranges of nonempty 0.1° chunks from fine.py. Skip ocean-only areas.
const columns=[[1,3],[1,7],[1,8],[1,9],[0,10],[0,11],[0,13],[1,12],
               [1,12],[1,12],[1,10],[1,7],[1,5],[3,5],[5,5]]
const cache=new Map()
const absent=()=>null

function decode(bytes){
  const data=new Uint16Array(SIZE*SIZE)
  if(bytes.length<data.length||bytes.length>data.length*3) throw Error('Invalid relief size')
  let p=0
  for(let i=0;i<data.length;i++){
    const r=bytes[p++]
    if(r===128){
      data[i]=bytes[p++]|bytes[p++]<<8
    }else{
      const a=data[i-1],b=data[i-SIZE],c=data[i-SIZE-1]
      const pred=i<SIZE?(i===0?0:a):i%SIZE===0?b:
        Math.max(Math.min(a,b),Math.min(Math.max(a,b),a+b-c))
      data[i]=pred+(r>127?r-256:r)
    }
    if(data[i]>21540) throw Error('Invalid relief height')
  }
  if(p!==bytes.length) throw Error('Incomplete relief chunk')
  return data
}

async function readChunk(name){
  let bytes
  if(globalThis.groveRelief){
    // A standalone file never needs to send a tile request.
    const encoded=globalThis.groveRelief[name]
    if(!encoded) throw Error('Missing offline relief')
    const raw=atob(encoded)
    bytes=new Uint8Array(raw.length)
    for(let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i)
  }else{
    const response=await fetch('relief/'+name,{
      referrerPolicy:'no-referrer',signal:globalThis.AbortSignal?.timeout?.(8000)
    })
    if(!response.ok) throw Error('Relief unavailable')
    bytes=new Uint8Array(await response.arrayBuffer())
  }
  // Some static servers apply Content-Encoding and the browser inflates first.
  return decode(bytes[0]===31&&bytes[1]===139?await inflate(bytes):bytes)
}

function chunk(name){
  // Share simultaneous requests. Leave failures retryable on the next pin.
  let pending=cache.get(name)
  if(pending) cache.delete(name)
  else pending=readChunk(name).catch(()=>{
    if(cache.get(name)===pending) cache.delete(name)
    return null
  })
  cache.set(name,pending)
  if(cache.size>8) cache.delete(cache.keys().next().value)
  return pending
}

/** Preload the neighborhood and return a synchronous elevation sampler (m).
 *  Missing land, unavailable files and coordinates outside the loaded tiles
 *  return null. The field model can use its coarser atlas as a fallback.
 */
export async function loadRelief(pin){
  if(!Number.isFinite(pin?.lat)||!Number.isFinite(pin?.lon)) return absent
  const u=(pin.lon-WEST)*SCALE, v=(NORTH-pin.lat)*SCALE
  if(u<0||v<0||u>=14*SIZE||v>=columns.length*SIZE) return absent
  // 36 cells cover >330 m even east-west, including interpolation at seams.
  const tiles=new Map(), pending=[]
  for(let y=Math.floor((v-36)/SIZE);y<=Math.floor((v+36)/SIZE);y++){
    if(!columns[y]) continue
    for(let x=Math.floor((u-36)/SIZE);x<=Math.floor((u+36)/SIZE);x++){
      if(x<columns[y][0]||x>columns[y][1]) continue
      pending.push(chunk(x+'-'+y+'.gz').then(data=>tiles.set(y*14+x,data)))
    }
  }
  await Promise.all(pending)
  function at(x,y){
    if(x<0||y<0||x>=14*SIZE||y>=columns.length*SIZE) return 0
    const tile=tiles.get(Math.floor(y/SIZE)*14+Math.floor(x/SIZE))
    return tile?.[(y%SIZE)*SIZE+x%SIZE]||0
  }
  return (lat,lon)=>{
    if(!Number.isFinite(lat)||!Number.isFinite(lon)) return null
    // Sample cell centers. Avoid creating cliffs by mixing land with ocean zero.
    const u=(lon-WEST)*SCALE-.5, v=(NORTH-lat)*SCALE-.5
    const x=Math.floor(u), y=Math.floor(v), dx=u-x, dy=v-y
    const a=at(x,y),b=at(x+1,y),c=at(x,y+1),d=at(x+1,y+1)
    if(!a||!b||!c||!d) return null
    return ((a+(b-a)*dx)*(1-dy)+(c+(d-c)*dx)*dy-40)/5
  }
}
