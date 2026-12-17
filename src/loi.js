import * as T from 'three'
import {cells} from './model.js'

// Coordinates in metres: v follows the steeper downhill grid axis and u
// crosses it toward the lower side of the bed. A small constructed fall
// keeps water moving on flat land or in the unpinned north-to-south demo.
// These are illustrative terraces, not surveyed water sources or depths.
const pool=1.82, ditch=.235, gate=.215, offset=1.35
export function watercourse(plots,east,south,paths=[]){
 const across=Math.abs(east)>Math.abs(south)
 const along=across?Math.abs(east):Math.abs(south)
 const cross=across?Math.abs(south):Math.abs(east)
 const limit=across?20:15
 const sx=east>0?-1:1,sz=south>0?-1:1
 const ground=(u,v)=>-cross*u-along*v
 // Lift the pool above the uphill corner. Level each channel cross-section.
 // At every gate, both edges of the feed are higher than the pool and
 // both edges of the return lower, even on a diagonal grade.
 const base=(u,v)=>ground(u,v)+.24-.004*v
 const channel=(u,v)=>base(u,v)+.90*along-.49*cross
 const lanes=new Map()
 function join(u,v,feed){
  if(!lanes.has(u))lanes.set(u,{u,start:limit,end:-limit,feeds:[],returns:[]})
  const lane=lanes.get(u)
  lane.start=Math.min(lane.start,feed?-limit:v-gate)
  lane.end=Math.max(lane.end,feed?v+gate:limit)
  const gaps=feed?lane.feeds:lane.returns
  gaps.push(v)
 }
 const uv=({x,z})=>({u:across?z*sz:x*sx,v:across?x*sx:z*sz})
 const plotsWithWater=plots.map(plot=>{
  const {id}=plot,{u,v}=uv(plot)
  const y=base(u,v)+2*(along+cross)
  join(u-2.5,v-offset,true)
  join(u+2.5,v+offset,false)
  return {id,u,v,y,lift:y-ground(u,v)}
 })
 // Only connected path cells on opposite banks need a crossing.
 const track=paths.map(uv)
 for(const lane of lanes.values()){
  lane.crossings=track.filter(({u,v})=>u===lane.u-2.5&&v>=lane.start+2&&v<=lane.end-2&&
   track.some(p=>p.u===lane.u+2.5&&p.v===v)).map(p=>p.v)
 }
 // The scene will apply its ground shear once to everything under the root.
 function point(u,v,y){
  return [(across?v:u)*sx,y-ground(u,v),(across?u:v)*sz]
 }
 return {point,ground,channel,plots:plotsWithWater,lanes:[...lanes.values()]}
}

// One lit surface for every pool and channel in this layout. Use the
// standard material's shadows, mist and storm lighting. Flow coordinates
// follow each strip downstream, so highlights never run backwards on turns.
function waterMaterial(clock){
 const mat=new T.MeshPhongMaterial({side:T.DoubleSide,shininess:65,specular:0x69989c})
 mat.onBeforeCompile=shader=>{
  shader.uniforms.seconds=clock
  shader.vertexShader='attribute vec3 flow; varying vec3 stream;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n stream=flow;')
  shader.fragmentShader='varying vec3 stream; uniform float seconds;\n'+shader.fragmentShader.replace(
   '#include <color_fragment>',`
   vec2 p=stream.xy;
   float t=seconds;
   float shimmer, edge;
   if(stream.z<0.5){
    // Soft reflections in shallow water, ripples spreading from the inlet.
    float dist=length(p+vec2(${pool},${offset}));
    float wav=sin(13.*dist-4.8*t+0.8*sin(6.*p.y-t));
    float riffle=sin(p.y*19.-t*2.7+1.5*sin(p.x*6.-t)) + sin(12.*p.x-1.7*t);
    shimmer=.58*smoothstep(.64,1.,wav)*(1.-smoothstep(.12,1.8,dist))
      +.46*smoothstep(1.48,2.,riffle);
    edge=smoothstep(1.58,${pool},max(abs(p.x),abs(p.y)));
   }else{
    // Two scales of traveling crests through the ʻauwai and side openings.
    float run=p.y-t*(stream.z>1.5?.67:.96);
    float drift=p.x+.24*sin(3.9*run);
    float crest=sin(5.*run-1.15*drift*drift)+.33*cos(9.*p.x+3.*run);
    shimmer=.92*smoothstep(.58,1.26,crest)+.29*smoothstep(.81,1.,sin(14.*run+3.*p.x));
    edge=smoothstep(.56,1.,abs(p.x));
   }
   float sky=1.-abs(dot(normalize(vViewPosition),normalize(vNormal)));
   float wave=.5+.5*sin(3.7*p.y-t*1.4+sin(5.*p.x-t));
   vec3 lagoon=mix(vec3(.014,.27,.35),vec3(.082,.56,.64),.32+.40*wave+.26*sky);
   diffuseColor.rgb=mix(lagoon*(1.-.47*edge),vec3(.78,1.,.98),min(.96,shimmer*(1.-.6*edge)));
   totalEmissiveRadiance+=diffuseColor.rgb*.20;
   `)
 }
 return mat
}

function geometry(route){
 const {ground,point,channel}=route
 const soil=[],colors=[],water=[],flows=[]
 const wet=new T.Color(0x725336),earth=new T.Color(0x926540),grass=new T.Color(0x899143)
 const stone=new T.Color(0x635f53)
 function quad(a,b,c,d,col,light){
  soil.push(...a,...b,...c,...a,...c,...d)
  for(let i=0;i<6;i++)colors.push(col.r*light,col.g*light,col.b*light)
 }
 // Top of the water. The last argument differentiates a still pool, main
 // current and the short spillways cut through the two opposing banks.
 function sheet(a,b,c,d,half,start,end,type){
  water.push(...a,...b,...c,...a,...c,...d)
  flows.push(-half,start,type,half,start,type,half,end,type,
             -half,start,type,half,end,type,-half,end,type)
 }
 // Mounded kuāuna with a grass crown, wet inside edge and sloping fill.
 // The outside of the embankment always lands on the original ground.
 function bank(start,end,section){
  const count=Math.ceil((end-start)*2.3)
  let a=section(start)
  for(let i=1;i<=count;i++){
   const b=section(start+(end-start)*i/count)
   const light=.96+.105*Math.sin(15*b[0][0]+18*b[0][2])
   quad(a[0],b[0],b[1],a[1],wet,light)
   quad(a[1],b[1],b[2],a[2],grass,light)
   quad(a[2],b[2],b[3],a[3],earth,light)
   a=b
  }
 }
 function profile(y,outer,at){
  const [u,v]=at(outer)
  return [point(...at(0),y-.025),point(...at(.24*outer),y+.115),
    point(...at(.63*outer),y+.116),point(u,v,ground(u,v)-.016)]
 }
 for(const {u,v,y} of route.plots){
  const corner=(i,j)=>point(u+i*pool,v+j*pool,y)
  sheet(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),pool,-pool,pool,0)
  for(const side of [-1,1]){
   // Miter the four corners, but leave openings at opposite ends.
   const stretch=(s,d)=>s===-pool||s===pool?s+Math.sign(s)*d:s
   bank(-pool,pool,s=>profile(y,.25,d=>[u+stretch(s,d),v+side*(pool+d)]))
   const edge=s=>profile(y,.25,d=>[u+side*(pool+d),v+stretch(s,d)])
   const center=side*offset
   bank(-pool,center-gate,edge)
   bank(center+gate,pool,edge)
   const lane=u+side*2.5,inner=u+side*pool,outer=lane-side*ditch
   const lip=s=>point(inner,v+center+s,y)
   const mouth=s=>point(outer,v+center+s,channel(lane,v+center+s))
   const [a,b]=side<0?[mouth,lip]:[lip,mouth]
   sheet(a(-gate),a(gate),b(gate),b(-gate),1,0,Math.abs(outer-inner),2)
   for(const sign of [-1,1]){
    const z=v+center+sign*gate
    // Stone cheeks run down either side of the inlet and return.
    const p=profile(y,.105,d=>[inner,z+sign*d])
    const q=profile(channel(lane,z),.105,d=>[outer,z+sign*d])
    for(let k=0;k<3;k++)quad(p[k],q[k],q[k+1],p[k+1],wet,k===1?1.65:1)
   }
  }
 }
 for(const {u,start,end,feeds,returns,crossings} of route.lanes){
  const p=(side,v)=>point(u+side*ditch,v,channel(u,v))
  sheet(p(-1,start),p(1,start),p(1,end),p(-1,end),1,start,end,1)
  for(const side of [-1,1]){
   const edge=v=>profile(channel(u,v),.16,d=>[u+side*(ditch+d),v])
   let cursor=start
   const gaps=side>0?feeds:returns
   for(const v of gaps.sort((a,b)=>a-b)){
    bank(cursor,v-gate,edge)
    cursor=v+gate
   }
   bank(cursor,end,edge)
   const v=side<0?start:end
   if((side<0?feeds:returns).length){
    // Water emerges from / disappears under a short stone cover at the
    // field boundary. Only the inner bends are capped with soil.
    const at=(x,d,h)=>point(u+x,v-side*d,channel(u,v-side*d)+h)
    quad(at(-.38,0,.21),at(.38,0,.21),at(.38,.31,.21),at(-.38,.31,.21),stone,1.32)
    quad(at(-.38,.31,.21),at(.38,.31,.21),at(.38,.31,.105),at(-.38,.31,.105),stone,.87)
    quad(at(-.38,0,.21),at(.38,0,.21),at(.38,0,-.62),at(-.38,0,-.62),stone,.45)
    for(const x of [-.38,.38])quad(at(x,0,.21),at(x,.31,.21),at(x,.31,-.62),at(x,0,-.62),stone,.93)
   }else bank(-ditch,ditch,x=>profile(channel(u,v),.15,d=>[u+x*(1+d/ditch),v+side*d]))
  }
  // A short plank deck, with ramps meeting the road on either side.
  // The water surface continues uninterrupted below the deck.
  const timber=new T.Color(0xa6774d)
  for(const center of crossings){
   const at=(x,z,lower=0)=>{
    const v=center+z
    const t=Math.max(0,(Math.abs(x)-.6))
    const y=(channel(u,v)+.18)*(1-t)+(ground(u+Math.sign(x)*1.6,v)+.04)*t
    return point(u+x,v,y-lower)
   }
   for(let i=-8;i<8;i++){
    const x=i*.2,y=x+.2,light=.9+.09*Math.cos(i*3)
    quad(at(x,-2),at(x,2),at(y,2),at(y,-2),timber,light)
    for(const z of [-2,2])quad(at(x,z),at(y,z),at(y,z,.10),at(x,z,.10),wet,.9)
   }
  }
 }
 function batch(positions,name,attributes){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute(name,new T.Float32BufferAttribute(attributes,3))
  geo.computeVertexNormals()
  return geo
 }
 return [batch(soil,'color',colors),batch(water,'flow',flows)]
}

export function irrigation(root,clock){
 const banks=new T.Mesh(new T.BufferGeometry(),new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}))
 const water=new T.Mesh(new T.BufferGeometry(),waterMaterial(clock))
 banks.name='Kuāuna';water.name='Loʻi and ʻauwai'
 banks.castShadow=banks.receiveShadow=water.receiveShadow=true
 banks.visible=water.visible=false
 root.add(banks,water)
 let key=''
 function update(models,east,south,level){
  const active=cells.filter(({id})=>models[id].g.visible&&models[id].kind==='kalo')
  const paths=active.length?cells.filter(({id})=>models[id].g.visible&&models[id].kind==='path'):[]
  const signature=east+','+south+':'+active.map(c=>c.id).join(',')+':'+paths.map(c=>c.id).join(',')
  if(signature===key)return
  key=signature
  banks.visible=water.visible=active.length>0
  if(!active.length)return
  const route=watercourse(active,east,south,paths)
  for(const {id,lift} of route.plots){
   const crop=models[id].body
   crop.position.y=lift
   // Only the leaves grow during interpolation. Cancel the ground shear
   // below that uniform scale so all stems stay rooted in the same plane.
   const stems=crop.getObjectByName('bed')
   stems.matrixAutoUpdate=false
   stems.matrix.copy(level)
   stems.matrixWorldNeedsUpdate=true
  }
  banks.geometry.dispose()
  water.geometry.dispose()
  ;[banks.geometry,water.geometry]=geometry(route)
 }
 return {update,water}
}
