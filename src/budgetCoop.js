import {kinds,productive} from './budgetEngine.js'

// Positive allowlist for the handoff, independent of plan / budget file formats.
// Supply is rounded once, before combining farms. No prices or location fields.
const schema='ulu-grove-supply-v1'
const zero=()=>Array(12).fill(0)
const soldKinds=()=>kinds.filter(productive)
const stockKinds=kinds.filter(k=>k!=='path'&&k!=='windbreak')
const sum=xs=>xs.reduce((a,b)=>a+b,0)
export function farmShare(rows,id){
 const years=rows.map(a=>{
  const sold={},starts={}
  for(const k of soldKinds()){
   const lb=a.crops[k]?.monthly
   if(lb&&sum(lb)>0)sold[k]=lb.map(n=>Math.round(n*10)/10)
  }
  for(const s of a.stock)if(stockKinds.includes(s.kind))starts[s.kind]=(starts[s.kind]??0)+s.count
  return {sold,starts}
 })
 return {schema,id,start:rows[0].calendar,years}
}

const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const fields=(x,allowed)=>object(x)&&Object.keys(x).every(k=>allowed.includes(k))
const valid=(v,max)=>Number.isFinite(v)&&v>=0&&v<=max
export function readShare(raw){
 const x=JSON.parse(raw)
 const ok=fields(x,['schema','id','start','years'])&&x.schema===schema&&
  typeof x.id==='string'&&/^[0-9a-f]{32}$/.test(x.id)&&
  Number.isInteger(x.start)&&x.start>=1900&&x.start<=2200&&
  Array.isArray(x.years)&&x.years.length===10&&x.years.every(row=>
   fields(row,['sold','starts'])&&fields(row.sold,soldKinds())&&fields(row.starts,stockKinds)&&
   Object.values(row.sold).every(values=>Array.isArray(values)&&values.length===12&&values.every(v=>valid(v,4800000)))&&
   Object.values(row.starts).every(v=>Number.isInteger(v)&&valid(v,480000)))
 if(!ok)throw Error('Choose a supply file exported by ʻUlu Grove.')
 return x
}
export function addShare(farms,x,live){
 if(x.id===live.id||farms.some(f=>f.id===x.id))throw Error('That farm is already here.')
 farms.push(x)
}
export function totalSupply(farms){
 const years=new Map()
 for(const farm of farms)for(const [i,row] of farm.years.entries()){
  const year=farm.start+i
  if(!years.has(year))years.set(year,{year,n:0,sold:{},starts:{}})
  const group=years.get(year)
  group.n++
  for(const [k,lb] of Object.entries(row.sold)){
   const current=group.sold[k]??=zero()
   lb.forEach((n,j)=>current[j]+=n)
  }
  for(const [k,v] of Object.entries(row.starts))group.starts[k]=(group.starts[k]??0)+v
 }
 return [...years.values()].sort((a,b)=>a.year-b.year)
}
