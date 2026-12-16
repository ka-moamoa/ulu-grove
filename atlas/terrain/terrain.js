export const width=4752,height=5148,north=20.30,west=-156.10,scale=3600
export async function inflate(bytes){
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Uint8Array(await new Response(stream).arrayBuffer())
}
export function decodeElevation(bytes){
 const data=new Uint16Array(width*height)
 let p=0
 for(let i=0;i<data.length;i++){
  const r=bytes[p++]
  if(r===128){data[i]=bytes[p++]|bytes[p++]<<8;continue}
  const a=data[i-1],b=data[i-width],c=data[i-width-1]
  const pred=i<width||i%width===0?0:Math.max(Math.min(a,b),Math.min(Math.max(a,b),a+b-c))
  data[i]=pred+(r>127?r-256:r)
 }
 if(p!==bytes.length)throw Error('Incomplete elevation grid')
 return data
}
// The center and eight neighbors give Horn's weighted gradient. Suppress
// slope at the coast if any contributor lies beyond the elevation mask.
export function terrain(grid,lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon))return null
 const x=Math.floor((lon-west)*scale),y=Math.floor((north-lat)*scale)
 if(x<1||x>=width-1||y<1||y>=height-1)return null
 const i=x+y*width,q=grid[i]
 if(!q)return null
 const z=q*.5-8
 const [a,b,c,d,f,g,h,j]=[-width-1,-width,1-width,-1,1,width-1,width,width+1].map(k=>grid[i+k])
 if(!(a&&b&&c&&d&&f&&g&&h&&j))return {z,grade:null,aspect:null,east:0,south:0}
 const east=(c+2*f+j-a-2*d-g)/(16*111320*Math.cos(lat*Math.PI/180)/scale)
 const south=(g+2*h+j-a-2*b-c)/(16*110700/scale)
 const magnitude=Math.hypot(east,south)
 const aspect=magnitude<.01?null:(Math.atan2(-east,south)*180/Math.PI+360)%360
 const limit=magnitude>.22?.22/magnitude:1
 return {z,grade:100*magnitude,aspect,east:east*limit,south:south*limit}
}
export function decodeRoads(bytes){
 return JSON.parse(new TextDecoder().decode(bytes)).map(arr=>{
  let x=0,y=0,xmin=Infinity,ymin=Infinity,xmax=-Infinity,ymax=-Infinity
  const xy=new Float32Array(arr.length-2)
  for(let i=2;i<arr.length;i+=2){
   x+=arr[i];y+=arr[i+1]
   const u=xy[i-2]=x*scale/50000,v=xy[i-1]=y*scale/50000
   xmin=Math.min(xmin,u);xmax=Math.max(xmax,u);ymin=Math.min(ymin,v);ymax=Math.max(ymax,v)
  }
  return {xy,main:arr[0],name:arr[1],xmin,ymin,xmax,ymax}
 })
}
