// Local metric coordinates. A cell is an editing handle, not a soil observation.
import {specs,isCrown,isBed} from './species.js'
import {plantAt,growth,cleanPrune} from './growth.js'
import {sunlight} from './sunlight.js'
export {radius,plantAt} from './growth.js'
export const names=Object.fromEntries(Object.entries(specs).map(([k,s])=>[k,s.name]))
export const varieties=['Unspecified','ʻUlu Maoli','Maʻafala','Puaʻa','Otea','Fiti']
export const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
export const cells=Array.from({length:48},(_,id)=>{
 const r=Math.floor(id/8),c=id%8
 return {id,x:(c-3.5)*5,z:(r-2.5)*5,r,c,label:'ABCDEFGH'[c]+(r+1)}
})
export const zones=['clear','wind','wet','dry']
export const zoneNames=['Unmarked','Exposed edge','Slow drainage','Dry pocket']
// https://ulu.coop/cultivars, conditional annual reference, lb/tree. Index 0 is pre-planting.
export const reference=[0,0,0,0,0,5,40,75,125,175,200]
export const defaults=()=>({width:8,loss:0,event:7,delay:0})
export const siteDemo=()=>cells.map(({r,c})=>c===7?1:r>=4&&c<3?2:r<=1&&c<3?3:0)
export const entry=(kind,start=1,v=0)=>({kind,start,v,month:kind==='kalo'?3:10})
export function starter(b=0){
 return cells.map(({r,c})=>{
  if((r===0||r===5||!b&&r===2)&&c%2===0)return entry('ulu',1,c%4?2:1)
  if(r===2&&c%2===1||r===3)return entry(c%4<2?'kalo':'uala')
  return null
 })
}
// A terrace remains reserved from its planting year, even after the first harvest.
export const loiCount=a=>a.details.filter(d=>d?.kind==='kalo').length
export function windowFor({kind,month,start}){
 // Illustrative wetland timing from Robert Kahele's Waipiʻo oral history.
 const [a,b]=kind==='kalo'?[10,12]:[5,6]
 const range=Array.from({length:b-a+1},(_,i)=>(month+a+i)%12)
 const first=months[range[0]],last=months[range.at(-1)]
 const w={text:first+'–'+last,peak:range.some(i=>i>=8),check:range.includes(7),following:month+a>=12,cross:month+a<12&&month+b>=12}
 if(kind==='kalo'&&start)w.firstHarvest=w.cross?first+' Y'+start+'–'+last+' Y'+(start+1):w.text+' · Y'+(start+1)
 return w
}
export function annual(year,p,s){
 const age=year-p.start+1
 return (reference[age-s.delay]||0)*(p.prune&&age>0?growth(p,year,s).yieldFactor:1)*(year===s.event?(100-s.loss)/100:1)
}
export function evaluate(plan,year,s,site,lat){
 const trees=[],crowns=[],beds=[],paths=[],marks=[0,0,0,0], details=[]
 let lb=0,close=0
 for(const cell of cells){
  const p=plantAt(plan[cell.id],year)
  if(!p)continue
  const age=year-p.start+1
  const d={...cell,...p,age,...growth(p,year,s)}
  if(p.kind==='ulu'){
   d.lb=annual(year,p,s)
   lb+=d.lb
   trees.push(d)
  }
  if(isCrown(p.kind)){
   for(const t of crowns)if(d.layer===t.layer&&Math.hypot(t.x-d.x,t.z-d.z)<t.radius+d.radius)close++
   crowns.push(d)
  }else if(isBed(p.kind))beds.push(d)
  else paths.push(d)
  if(p.kind!=='path')marks[site[cell.id]]++
  details[cell.id]=d
 }
 const inside=(x,z)=>crowns.some(t=>(x-t.x)**2+(z-t.z)**2<t.radius**2)
 // 25 cm centre-point samples count the union only once, clipped to each bed or whole field.
 let covered=0,open=0
 for(let i=0;i<160;i++)for(let j=0;j<120;j++)if(inside((i+.5)/4-20,(j+.5)/4-15))covered++
 for(let d of beds){
  let n=0
  for(let i=0;i<16;i++)for(let j=0;j<16;j++)if(!inside(d.x+(i+.5)/4-2,d.z+(j+.5)/4-2))n++
  d.open=n/16
  open+=d.open
 }
 const a={year,lb,woody:crowns.length,paths:paths.length,trees:trees.length,beds:beds.length,open,area:beds.length*16,overlap:beds.filter(d=>d.open<16).length,cover:covered/192,close,marks,details}
 a.light=sunlight(a,lat)
 return a
}
export function run(plan,s,site,lat){
 let total=0
 return Array.from({length:10},(_,i)=>{
  const a=evaluate(plan,i+1,s,site,lat)
  total+=a.lb
  return {...a,total}
 })
}
export const initial=()=>({version:1,plans:[starter(0),starter(1)],settings:defaults(),site:siteDemo()})
const int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b
function cleanPlant(p,second=false){
 if(!p||typeof p.kind!=='string'||!Object.hasOwn(names,p.kind)||!int(p.start,1,10)||!int(p.month,0,11)||!int(p.v,0,varieties.length-1))throw Error('Invalid planting.')
 const out={kind:p.kind,start:p.start,month:p.month,v:p.v}
 if(p.prune!==undefined)out.prune=cleanPrune(p.kind,p.prune)
 if(p.end!==undefined||p.next!==undefined){
  if(second||p.kind==='ulu'||p.kind==='path'||!int(p.end,p.start,10))throw Error('Invalid end year.')
  out.end=p.end
  if(p.next!==undefined){
   out.next=cleanPlant(p.next,true)
   if(out.next.start<=p.end)throw Error('Overlapping succession.')
  }
 }
 return out
}
export function parse(data){
 const s=data?.settings,plans=data?.plans,site=data?.site
 if(data?.version!==1||!s||!int(s.width,6,12)||!int(s.loss,0,100)||!int(s.delay,0,2)||!int(s.event,1,10)
 ||!Array.isArray(plans)||plans.length!==2||!plans.every(a=>Array.isArray(a)&&a.length===48&&a.every(p=>p===null||p&&typeof p.kind==='string'&&Object.hasOwn(names,p.kind)&&int(p.start,1,10)&&int(p.month,0,11)&&int(p.v,0,varieties.length-1)))
 ||!Array.isArray(site)||site.length!==48||!site.every(n=>int(n,0,3)))throw Error('Choose an unmodified ʻUlu Grove plan file.')
 const {width,loss,delay,event}=s
 return {version:1,plans:plans.map(a=>a.map(p=>p&&cleanPlant(p))),settings:{width,loss,delay,event},site:site.slice()}
}
export function table(data){
 const {plans,settings:s,site}=data
 const rows=[['layout','year','ulu_trees','ulu_scenario_lb','cumulative_lb','crown_cover_pct','crown_pairs_overlapping','bed_area_m2','beds_outside_crowns_m2','beds_touched','wind_marks_planted','wet_marks_planted','dry_marks_planted','assumed_width_m','delay_yr','stress_yr','stress_loss_pct']]
 plans.forEach((p,i)=>run(p,s,site).forEach(a=>rows.push(['AB'[i],a.year,a.trees,+a.lb.toFixed(2),+a.total.toFixed(2),a.cover.toFixed(2),a.close,a.area,a.open,a.overlap,...a.marks.slice(1),s.width,s.delay,s.event,s.loss])))
 return rows.map(r=>r.join(',')).join('\r\n')
}
