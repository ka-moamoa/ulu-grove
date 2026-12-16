import {width as W,height as H,north,west,scale} from '../atlas/terrain/terrain.js'
import {wind} from '../atlas/wind/wind.js'
import {places} from './siteData.js'

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const ratio=.948
const xy=p=>[(p.lon-west)*scale,(north-p.lat)*scale]
const coords=(x,y)=>({lat:north-y/scale,lon:west+x/scale})
const ramp=(v,stops)=>{
 let j=1
 while(j<stops.length-1&&v>stops[j][0])j++
 const a=stops[j-1],b=stops[j],f=clamp((v-a[0])/(b[0]-a[0]),0,1)
 return [1,2,3].map(k=>Math.round(a[k]+(b[k]-a[k])*f))
}
const land=[[0,144,179,104],[135,109,163,91],[430,64,133,87],[840,45,107,81],[1300,81,127,87],[1800,143,157,93],[2400,175,152,111],[3000,143,113,98],[3640,178,152,135],[4210,248,236,204]]
const precip=[[0,214,162,82],[650,241,215,127],[1400,165,205,116],[2400,58,171,145],[3800,57,135,184],[5600,62,73,152],[7300,136,127,194]]
const breeze=[[0,73,94,122],[2,64,140,163],[4,102,192,179],[6,222,220,126],[8,229,139,77],[12,189,78,77]]
const colors=(p,n,k=1)=>Array.from({length:n},(_,i)=>ramp(i/k,p))
const ramps=[colors(land,4210),colors(precip,8000),null,colors(breeze,1300,100)]
const unclassified=[137,139,135]
const soilColor=d=>!d?unclassified:d.includes('poorly')?[80,151,197]:d.includes('excessively')?[212,166,103]:d.includes('well')?[99,167,113]:unclassified
const towns=[...places,['Mauna Kea',19.8207,-155.4681],['Mauna Loa',19.475,-155.608]]
export function relief(grid,x,y,stride){
 const k=y*W+x,s=stride,t=W*s,v=grid[k]
 if(!(grid[k+s]&&grid[k-s]&&grid[k+t]&&grid[k-t]))return 1.13
 const dx=(grid[k+s]-grid[k-s])/(s*84)
 const dz=(grid[k+t]-grid[k-t])/(s*84)
 const shade=(.79+.54*dx+.64*dz)/Math.sqrt(1+dx*dx+dz*dz)
 const ridge=(v*4-grid[k+s]-grid[k-s]-grid[k+t]-grid[k-t])/(s*130)
 return clamp(.99+(shade-.79)*1.7+ridge,.42,1.43)
}
export function mapView(canvas,base,initial,choose){
 const ctx=canvas.getContext('2d'),buffer=document.createElement('canvas'),c=buffer.getContext('2d')
 let pin=initial,cx=W*.50,cy=H*.49,z=1,layer=0,w,h,unit,dx,dy,job=0,last='',precise=false
 const pts=new Map()
 const map=(x,y)=>[(x-cx)*dx+w/2,(y-cy)*dy+h/2]
 const world=(u,v)=>[(u-w/2)/dx+cx,(v-h/2)/dy+cy]
 const mouse=e=>{const box=canvas.getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top]}
 const project=p=>map(...xy(p))
 function raster(){
  const res=precise?Math.min(1.4,devicePixelRatio):.64
  const nw=Math.round(w*res),nh=Math.round(h*res)
  const key=[cx,cy,z,layer,nw,nh].join('/')
  if(key===last)return
  last=key;buffer.width=nw;buffer.height=nh
  const img=c.createImageData(nw,nh),pixels=img.data,grid=base.grid
  const step=clamp(Math.round(1/dy*.4),1,4)
  let j=0
  for(let v=0;v<nh;v++){
   const y=Math.floor(cy+((v+.5)/nh-.5)*h/dy)
   if(y<0||y>=H){j+=4*nw;continue}
   const lat=north-(y+.5)/scale
   for(let u=0;u<nw;u++,j+=4){
    const x=Math.floor(cx+((u+.5)/nw-.5)*w/dx)
    if(x<0||x>=W)continue
    const q=grid[y*W+x]
    if(!q)continue
    const lon=west+(x+.5)/scale
    let rgb
    if(layer===0)rgb=ramps[0][Math.max(0,(q>>1)-8)]
    if(layer===1)rgb=ramps[1][base.annualRain(lat,lon)]
    if(layer===2)rgb=soilColor(base.soil(lat,lon)?.drainage?.toLowerCase())
    if(layer===3)rgb=ramps[3][Math.round(100*wind(lat,lon)?.speed)]
    rgb??=unclassified
    const sh=1+(relief(grid,x,y,step)-1)*(layer===0?1:.52)
    pixels[j]=rgb[0]*sh;pixels[j+1]=rgb[1]*sh;pixels[j+2]=rgb[2]*sh;pixels[j+3]=255
   }
  }
  c.putImageData(img,0,0)
 }
 function label(t,x,y,size,tone,align='center'){
  ctx.font='750 '+size+'px Manrope,sans-serif';ctx.textAlign=align;ctx.textBaseline='middle'
  ctx.strokeStyle='#102c31db';ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeText(t,x,y)
  ctx.fillStyle=tone;ctx.fillText(t,x,y)
 }
 function render(){
  job=0
  const dpr=Math.min(2,devicePixelRatio||1)
  w=canvas.clientWidth;h=canvas.clientHeight
  if(!w||!h)return
  unit=Math.min((w-28)/(W*ratio),(h-30)/H)
  dy=unit*z;dx=dy*ratio
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  ctx.setTransform(dpr,0,0,dpr,0,0)
  const [left,top]=world(0,0),[right,bottom]=world(w,h)
  const tick=3600*(z<2?.25:z<6?.1:z<18?.05:z<60?.01:.0025)
  ctx.beginPath()
  for(let i=Math.ceil(left/tick)*tick;i<right;i+=tick){
   const [x]=map(i,0);ctx.moveTo(x,0);ctx.lineTo(x,h)
  }
  for(let i=Math.ceil(top/tick)*tick;i<bottom;i+=tick){
   const y=map(0,i)[1];ctx.moveTo(0,y);ctx.lineTo(w,y)
  }
  ctx.strokeStyle='#adfff014';ctx.lineWidth=1;ctx.stroke()
  raster()
  ctx.drawImage(buffer,0,0,w,h)
  const shown=[]
  ctx.lineJoin=ctx.lineCap='round'
  for(const major of (z>4?[0,1]:[1])){
   ctx.beginPath()
   for(const road of base.roads){
    if(road.main!==major||road.xmax<left||road.ymax<top||road.xmin>right||road.ymin>bottom)continue
    const {xy:arr}=road
    let x=0,y=0
    for(let i=0;i<arr.length;i+=2){
     x=(arr[i]-cx)*dx+w/2;y=(arr[i+1]-cy)*dy+h/2
     if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)
     if(i&&road.name&&z>17&&x>50&&x<w-65&&y>30&&y<h-45&&shown.length<12&&
         !shown.some(a=>a.name===road.name||Math.abs(a.x-x)<132&&Math.abs(a.y-y)<65))shown.push({x,y,name:road.name})
    }
   }
   const weight=major?Math.min(3,.65+z*.112):Math.min(2,.35+z*.032)
   ctx.strokeStyle='#24352459';ctx.lineWidth=weight+1.1;ctx.stroke()
   ctx.strokeStyle=major?'#ffe9b8db':'#f5f4e9b5';ctx.lineWidth=weight;ctx.stroke()
  }
  for(const item of shown)label(item.name,item.x,item.y-6,10,'#fdf7dc')
  if(layer===3){
   const skip=clamp(Math.ceil(52/(dy*198)),1,5)
   for(let i=0;i<30;i+=skip)for(let j=0;j<25;j+=skip){
    const p={lat:18.79+i*.055,lon:-156.13+j*.06},[x,y]=project(p)
    if(x<0||x>w||y<0||y>h||!base.terrain(p.lat,p.lon))continue
    const dir=wind(p.lat,p.lon)?.from
    if(dir==null)continue
    ctx.save();ctx.translate(x,y);ctx.rotate(dir*Math.PI/180)
    ctx.lineWidth=1.8;ctx.strokeStyle='#133548';ctx.beginPath()
    ctx.moveTo(0,-9);ctx.lineTo(0,9);ctx.moveTo(-5,3);ctx.lineTo(0,9);ctx.lineTo(5,3)
    ctx.stroke();ctx.restore()
   }
  }
  const [px,py]=project(pin),drawn=[]
  for(const [i,[name,lat,lon]] of towns.entries()){
   const summit=i>=places.length
   if(!summit&&i>7&&z<1.65||i>16&&!summit&&z<3.8)continue
   const [x,y]=project({lat,lon})
   if(x<0||x>w||y<0||y>h)continue
   let offset=x<w*.25?'right':x>w*.75?'left':'center'
   if(x<80)offset='left'
   if(x>w-80)offset='right'
   const lx=x+(offset==='right'?-8:offset==='left'?8:0),ly=y+(offset==='center'?-13:0)
   if(drawn.some(([a,b])=>Math.abs(a-lx)<86&&Math.abs(b-ly)<21)||Math.hypot(x-px,y-py)<31)continue
   drawn.push([lx,ly]);ctx.fillStyle='#fffcf0';ctx.strokeStyle='#0b302e';ctx.lineWidth=1.5;ctx.beginPath()
   ctx.arc(x,y,summit?2.3:3.2,0,Math.PI*2);ctx.fill();ctx.stroke()
   label(name,lx,ly,w<450?10:summit?11:12,summit?'#eee1c9':'#fffef8',offset)
  }
  const mx=dx/29.2,my=dy/30.75
  if(z>=45){ctx.fillStyle='#d8ff892b';ctx.strokeStyle='#e7ffab';ctx.lineWidth=2;ctx.fillRect(px-20*mx,py-15*my,40*mx,30*my);ctx.strokeRect(px-20*mx,py-15*my,40*mx,30*my)}
  ctx.save();ctx.translate(px,py)
  ctx.shadowColor='#112b32';ctx.shadowBlur=7
  ctx.strokeStyle='#faffd5';ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.stroke()
  ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-3,-5,-13,-13,-13,-21);ctx.arc(0,-21,13,Math.PI,Math.PI*2);ctx.bezierCurveTo(13,-13,3,-5,0,0)
  ctx.fillStyle='#d6ff88';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#17362b';ctx.stroke()
  ctx.shadowBlur=0;ctx.fillStyle='#18382c';ctx.beginPath();ctx.arc(0,-21,4.6,0,Math.PI*2);ctx.fill();ctx.restore()
  const km=dy*1000/30.75
  const size=[20,10,5,2,1,.5,.2,.1,.05,.02,.01].find(n=>n*km<Math.min(100,w*.27))??.01
  const sx=w-18-size*km
  ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sx,h-21);ctx.lineTo(sx,h-16);ctx.lineTo(w-18,h-16);ctx.lineTo(w-18,h-21);ctx.stroke()
  label(size>=1?size+' km':Math.round(size*1000)+' m',w-18,h-31,11,'white','right')
 }
 let timer
 function request(fast=false){
  precise=!fast
  if(!job)job=requestAnimationFrame(render)
  clearTimeout(timer)
  if(fast)timer=setTimeout(()=>request(),125)
 }
 function center(x,y){
  cx=clamp(x,0,W);cy=clamp(y,0,H);request(true)
 }
 function zoom(k,u=w/2,v=h/2){
  const [x,y]=world(u,v),next=clamp(z*k,1,420)
  center(x+(cx-x)*z/next,y+(cy-y)*z/next);z=next
  if(z===1)center(W*.5,H*.49)
 }
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0026),...mouse(e))}
 let down,drag=false,lastDist
 const span=()=>{const [a,b]=pts.values();return Math.hypot(a[0]-b[0],a[1]-b[1])}
 canvas.onpointerdown=e=>{
  const m=mouse(e);pts.set(e.pointerId,m);canvas.setPointerCapture(e.pointerId)
  if(pts.size>1){drag=true;lastDist=span();return}
  drag=false;down=[...m,cx,cy]
 }
 canvas.onpointermove=e=>{
  if(!pts.has(e.pointerId)||!down)return
  const m=mouse(e);pts.set(e.pointerId,m)
  if(pts.size>=2){
   const dist=span(),[a,b]=pts.values()
   zoom(dist/Math.max(1,lastDist),(a[0]+b[0])/2,(a[1]+b[1])/2);lastDist=dist;return
  }
  const [x,y,a,b]=down
  if(Math.hypot(m[0]-x,m[1]-y)>5)drag=true
  if(drag)center(a-(m[0]-x)/dx,b-(m[1]-y)/dy)
 }
 canvas.onpointerup=e=>{
  if(!drag&&down)choose(coords(...world(...mouse(e))))
  pts.delete(e.pointerId);down=pts.size?[...pts.values().next().value,cx,cy]:null
 }
 canvas.onpointercancel=()=>{pts.clear();down=null}
 canvas.onkeydown=e=>{
  const a={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(!a)return
  e.preventDefault()
  const k=e.shiftKey?10:1,[x,y]=xy(pin)
  choose(coords(x+a[0]*k,y+a[1]*k))
 }
 const resize=new ResizeObserver(()=>request())
 resize.observe(canvas);request()
 return {
  locate(p,focus=false){pin=p;if(focus){z=Math.max(z,6);center(...xy(p))}request()},
  layer(i){layer=i;request()},
  zoom(k){if(k===0){z=1;center(W*.5,H*.49)}else{if(k>1)center(...xy(pin));zoom(k)}},
  close(){clearTimeout(timer);cancelAnimationFrame(job);resize.disconnect()}
 }
}
