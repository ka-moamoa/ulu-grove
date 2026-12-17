import * as T from 'three'

// Both cameras see the same two field-sized planes. Surface coordinates
// keep the ground wash on the slope and clip the gust trails at the fence.
const vertexShader=`
 varying vec2 field;
 void main(){
  field=position.xz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`

const fragmentShader=`
 varying vec2 field;
 uniform vec4 gust,wet; // x, z, radius, fractional strength
 uniform vec2 downwind;
 uniform sampler2D exposure;
 uniform bool mapped;
 uniform float seconds,pulse;

 float weight(float d){
  float w=max(0.,1.-d*d);
  return w*w;
 }
 float stroke(float d,float width){
  float aa=max(.025,.65*fwidth(d));
  return 1.-smoothstep(width-aa,width+aa,abs(d));
 }

 void main(){
  vec2 g=field-gust.xy;
  float rg=length(g)/gust.z;
  float wind=sqrt(gust.w);
  vec2 uv=field/vec2(40.,30.)+.5;
  vec2 score=texture2D(exposure,uv).rg;
  // Suppress the faint tail for legibility without changing the model.
  float gustWeight=mapped?score.r*score.r:weight(rg);
  #ifdef STREAMS
   // Tapered streamlines travel downwind. Vary the speed and spacing
   // across the plume, using event time so the same frame always repeats.
   float along=dot(g,downwind);
   float across=dot(g,vec2(-downwind.y,downwind.x));
   float bend=.23*sin(along*.8-seconds*2.+across*.55);
   float lane=(across+bend)/1.18;
   float phase=fract(floor(lane+.5)*.618034);
   float travel=fract((along-seconds*(6.+phase*4.))/9.+phase);
   float tip=smoothstep(.15,.64,travel)*(1.-smoothstep(.65,.70,travel));
   float line=stroke(fract(lane+.5)-.5,.085*tip);
   float alpha=wind*sqrt(gustWeight)*(.65+.75*pulse)*line*tip;
   gl_FragColor=vec4(1.,.84,.32,alpha);
  #else
   float rw=length(field-wet.xy)/wet.z;
   float water=sqrt(wet.w);
   float ripple=stroke((rw-.57)*wet.z-.22*sin(seconds*3.),.075);
   float shore=stroke((rw-1.)*wet.z,.095);
   if(mapped){
    shore=stroke(score.g-.72,.009);
    ripple=stroke(score.g-.88-.02*sin(seconds*3.),.008);
   }
   float pool=water*(1.07*(mapped?score.g*score.g:weight(rw))+.24*ripple);
   // Use a solid water line and a broken wind line so both boundaries
   // remain legible even when the two patches coincide.
   float angle=atan(g.y,g.x+.00001);
   float dash=smoothstep(-.2,.08,cos(angle*round(gust.z*2.7)));
   float rim=stroke((rg-1.)*gust.z,.11)*dash;
   if(mapped)rim=stroke(score.r-.72,.009)*dash;
   float glow=wind*(.82+.28*pulse)*gustWeight;
   // Interleave the colors in the overlap instead of making a gray patch.
   float stripe=(mapped ? .42 : .8)*min(pool,glow)*cos(2.8*dot(g,vec2(-downwind.y,downwind.x)));
   float blue=pool+min(1.,water*2.)*.9*shore-stripe;
   float gold=glow+min(1.,wind*2.)*.98*rim+stripe;
   vec3 cool=mix(vec3(.002,.32,.91),vec3(.19,.92,1.),max(shore,ripple));
   vec3 warm=mix(vec3(1.,.37,.008),vec3(1.,.76,.15),rim);
   vec3 tint=mix(cool,warm,gold/max(.001,blue+gold));
   gl_FragColor=vec4(tint,min(mapped ? .79 : .92,blue+gold));
  #endif
  #include <colorspace_fragment>
 }`

export function patchView(surface){
 const gust=new T.Vector4(),wet=new T.Vector4(),downwind=new T.Vector2()
 // One texel per planting square. All camera views sample the same
 // north-up exposure grid as the risk calculation. Interpolate for display.
 const pixels=new Uint8Array(48*2),texture=new T.DataTexture(pixels,8,6,T.RGFormat)
 texture.magFilter=texture.minFilter=T.LinearFilter
 texture.needsUpdate=true
 let current
 const uniforms={exposure:{value:texture},mapped:{value:false},gust:{value:gust},wet:{value:wet},downwind:{value:downwind},
  seconds:{value:0},pulse:{value:0}}
 const geometry=new T.PlaneGeometry(40,30).rotateX(-Math.PI/2)
 function layer(streams){
  const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
   defines:streams?{STREAMS:1}:{},transparent:true,depthWrite:false})
  const plane=new T.Mesh(geometry,mat)
  plane.position.y=streams?.94:.09
  plane.renderOrder=streams?5:3
  plane.visible=false
  surface.add(plane)
  return plane
 }
 const ground=layer(false),air=layer(true)
 function setZone(v,p){
  if(p?.strength>0&&p.radius>0)v.set(p.x,p.z,p.radius,p.strength)
  else v.set(0,0,1,0)
 }
 return function draw(p,seconds=0,reduced=false){
  setZone(gust,p?.gust);setZone(wet,p?.wet)
  ground.visible=gust.w>0||wet.w>0
  air.visible=gust.w>0
  if(!ground.visible)return
  uniforms.mapped.value=!!p.surface
  if(p.surface&&current!==p.surface){
   current=p.surface
   for(let i=0;i<48;i++){
    pixels[i*2]=Math.round(255*current.gust[i])
    pixels[i*2+1]=Math.round(255*current.wet[i])
   }
   texture.needsUpdate=true
  }
  const r=(p.from??0)*Math.PI/180
  downwind.set(-Math.sin(r),Math.cos(r))
  uniforms.seconds.value=p.active&&!reduced?seconds:0
  uniforms.pulse.value=p.active&&!reduced?(p.pulse??0):0
 }
}
