// Standalone builds can be renamed on disk without breaking mode switches.
export const selfPage=path=>path.endsWith('/play.html')?'./play.html':'./'+path.split('/').at(-1)
export const progressKey='ulu-grove:lessons:v1',copyKey='ulu-grove:practice:v1'
export const fresh=()=>({v:1,done:0,phase:0,choices:{},notes:{},log:[],records:[],selected:1})
const fields=[['planted','goal'],['site'],['layout'],['bed'],['cut'],['scout'],['crop'],['sold'],['buyer','price'],['wage'],['edge','seed'],['revision']]
const options={site:['wet','dry'],layout:['tree','lane'],bed:['kalo','uala'],crop:['cacao','maia'],buyer:['Market','Processor'],planted:[true],cut:[true]}
export function restoreCourse(raw){
 const c=JSON.parse(raw)
 if(c?.v!==1||!Number.isInteger(c.done)||c.done<0||c.done>12||!Number.isInteger(c.phase)||c.phase<0||c.phase>4||
    !Array.isArray(c.log)||c.log.length!==c.done||!Array.isArray(c.records)||c.records.length!==c.done||c.log.some(x=>typeof x!=='string')||
    !c.choices||!c.notes||typeof c.notes!=='object')throw Error('Invalid lesson record')
 for(const [i,group] of fields.entries())for(const k of group){
  const v=c.choices[k]
  if(i<c.done&&v==null)throw Error('Incomplete lesson')
  if(v!=null&&options[k]&&!options[k].includes(v))throw Error('Invalid choice')
  if(v!=null&&['wage','price','sold','seed','edge'].includes(k)&&(!Number.isFinite(v)||v<0||v>100000))throw Error('Invalid number')
 }
 return c
}
export function retry(c,index){
 if(!Number.isInteger(index)||index<0||index>c.done)return
 for(const keys of fields.slice(index))for(const k of keys)delete c.choices[k]
 c.selected=index+1;c.phase=0;c.done=index;c.log.length=index;c.records.length=index
}
export const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const number=(n,places=1)=>n.toLocaleString('en-US',{maximumFractionDigits:places})
export const dollars=v=>v.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0})
export function ledger(rows){
 const sum=k=>rows.reduce((n,r)=>n+r[k],0)
 const low=rows.reduce((a,b)=>b.cumulative<a.cumulative?b:a,{cumulative:0,year:0})
 return {sales:sum('sales'),costs:sum('costs'),net:sum('net'),hours:sum('hours'),reserve:-low.cumulative,year:low.year}
}
export function journalText(c,readings,cash){
 const lines=['ʻUlu Grove · Start Here','Practice block of 40 × 30 m on Hawaiʻi Island. Estimates use example rates. This independent exercise is not a GoFarm credential.','']
 for(const [i,text] of c.log.entries()){
  const r=readings[i]
  lines.push((i+1)+'. '+r.title,text,'Field work — '+r.field,'My notes — '+(c.notes[i+1]||'Open for field observations'),...r.links.map(x=>x.title+' · '+x.url),'')
 }
 if(c.done>=10){
  lines.push('Working layout B · illustrative dollars for all crops, before any optional storm','Year | Sales | Costs | Net | Running balance | Hours | ʻUlu sold (lb)',
   ...cash.map(r=>[r.year,...['sales','costs','net','cumulative','hours','sold'].map(k=>number(r[k],2))].join(' | ')),
   'Check labor, fixed costs, equipment, debt and payment timing locally. This block covers about 0.30 acre. Redraw the one-acre design before budgeting it.')
 }
 return lines.join('\n')
}
export function download(name,body,type='text/plain;charset=utf-8'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([body],{type}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export const clipSrc=id=>globalThis.groveHints?.[id]||'hints/'+id+'.mp4'
