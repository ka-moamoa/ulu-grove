import {specs,canPrune} from './species.js'
import {run} from './model.js'

// Illustrative USD / labor rates for a single occupied cell (or one windbreak
// seedling). These are editable starting points, never farm or Co-op records.
// Stock, name of unit, starts, annual lb, USD/lb, materials USD, upkeep USD,
// planting h, annual care h, pruning h, minutes/lb harvested.
const seeds={
 ulu:['tree',1,0,1.25,35,18,1,.8,.75,1],
 niu:['seedling',1,70,1,28,12,1,.6,0,2],
 avocado:['tree',1,85,1.50,40,20,1,1,.5,2],
 koa:['seedling',1,0,0,12,5,.5,.25,.5,0],
 aalii:['seedling',1,0,0,9,4,.4,.25,.25,0],
 maia:['sucker',1,45,1.1,12,8,.75,.6,.25,2],
 cacao:['tree',1,4,5,18,10,.7,.7,.5,5],
 noni:['seedling',1,35,.6,12,6,.5,.6,.25,1],
 ki:['cutting',1,8,2,5,3,.25,.25,.25,4],
 awapuhi:['rhizome',16,30,2,14,9,1,1,0,3],
 olena:['rhizome',16,40,2,14,9,1,1,0,3],
 kalo:['huli',36,65,1.5,18,16,2,3,0,3],
 uala:['slip',36,55,1.25,9,12,1.5,2,0,3],
 cover:['seed lot',1,0,0,6,3,.25,.25,0,0],
 path:['5 m section',1,0,0,10,4,.5,.25,0,0],
 windbreak:['seedling',1,0,0,8,2,.33,.1,0,0]
}
export const kinds=Object.keys(seeds)
export const cropName=k=>k==='windbreak'?'Windbreak':specs[k].name
export const productive=k=>k!=='windbreak'&&!!specs[k].bear
export const unit=k=>seeds[k][0]
export const general={
 year:['Start year',2027,1900,2200,1],
 sale:['Sold (%)',90,0,100],
 wage:['Labor ($/h)',22],
 rental:['Rental ($/tree pruned)',0],
 overhead:['Fixed ($/yr)',0],
 spacing:['Windbreak spacing (m)',2,.25,40]
}
export const rates={
 count:['Starts per cell',1,10000,1],lb:['Mature lb/yr'],price:['$/lb sold'],
 materials:['Planting ($)'],upkeep:['Upkeep ($/yr)'],plant:['Planting (h)'],
 care:['Care (h/yr)'],prune:['Prune (h/yr)'],pick:['Harvest (min/lb)']
}
export function editable(k,key){
 if(key==='count')return seeds[k][1]>1
 if(key==='lb')return productive(k)&&k!=='ulu'
 if(key==='price'||key==='pick')return productive(k)
 if(key==='prune')return canPrune(k)
 return true
}
function value(v,min=0,max=100000,step){
 if(!Number.isFinite(v)||v<min||v>max||step===1&&!Number.isInteger(v))throw Error('Check the budget values in this file.')
 return v
}
export function cleanBudget(raw){
 const b={crops:{}}
 for(const [key,[,def,...limits]] of Object.entries(general))b[key]=value(raw===undefined?def:raw?.[key],...limits)
 for(const k of kinds){
  const row=b.crops[k]={}
  Object.entries(rates).forEach(([key,[,...limits]],i)=>{
   const x=raw===undefined||!editable(k,key)?seeds[k][i+1]:raw?.crops?.[k]?.[key]
   row[key]=value(x,...limits)
  })
 }
 return b
}

const zeros=()=>Array(12).fill(0)
const annualBeds={kalo:10,uala:5}
const edges=[40,30,40,30]
const sum=xs=>xs.reduce((a,b)=>a+b,0)
function output(d,rate){
 if(d.kind==='ulu')return Math.max(0,d.lb)
 const {mature}=specs[d.kind]
 const bear=annualBeds[d.kind]?1:specs[d.kind].bear
 if(!bear||d.age<bear)return 0
 const frac=Math.min(1,(d.age-bear+1)/Math.max(1,mature-bear+1))
 return rate.lb*frac*(d.lightFactor??1)*(d.yieldFactor??1)
}
function harvest(d,lb){
 const monthly=zeros()
 const lag=annualBeds[d.kind]
 if(lag){
  if(d.age===1&&d.month+lag>=12)return monthly
  monthly[(d.month+lag)%12]=lb
 }else if(d.kind==='ulu'){
  // Illustrative distribution around the Co-op calendar's Aug–Nov peak.
  ;[.05,.1,.2,.25,.2,.15,.05].forEach((f,i)=>monthly[i+5]=f*lb)
 }else{
  const start=d.age===1?d.month:0
  monthly.fill(lb/(12-start),start)
 }
 return monthly
}

function annual(snapshot,b,wind,replaceWind,fell){
 const {year,details}=snapshot
 const labor={plant:zeros(),care:zeros(),prune:zeros(),pick:zeros()}
 const crops={},stock=[]
 let materials=0,upkeep=0,replacements=0,pruningVisits=0
 function charge(k,n,month,newStarts,pruned,replacing,harvested,fresh=newStarts){
  const rate=b.crops[k]
  const crop=crops[k]??={lb:0,sold:0,revenue:0,monthly:zeros(),materials:0,upkeep:0,equipment:0,hours:0}
  if(newStarts){
   const cost=n*rate.materials
   materials+=cost
   crop.materials+=cost
   if(replacing)replacements+=cost
   stock.push({year,month,kind:k,count:n*rate.count,unit:unit(k),replacement:replacing,materials:cost})
   labor.plant[month]+=n*rate.plant
   crop.hours+=n*rate.plant
  }
  const first=fresh?month:0
  upkeep+=n*rate.upkeep
  crop.upkeep+=n*rate.upkeep
  crop.hours+=n*rate.care
  for(let m=first;m<12;m++)labor.care[m]+=n*rate.care/(12-first)
  if(pruned){
   pruningVisits+=n
   crop.equipment+=b.rental*n
   labor.prune[Math.max(1,first)]+=rate.prune*n
   crop.hours+=n*rate.prune
  }
  if(!harvested)return
  for(const [m,lb] of harvested.entries()){
   const hours=lb*rate.pick/60
   labor.pick[m]+=hours
   crop.hours+=hours
   crop.lb+=lb
   crop.sold+=lb*b.sale/100
   crop.monthly[m]+=lb*b.sale/100
  }
  crop.revenue=crop.sold*rate.price
 }
 for(const d of details){
  if(!d)continue
  const {kind:k}=d
  const start=d.age===1
  charge(k,1,d.month,start||!!annualBeds[k],!!d.pruned,
    !!(start&&k==='ulu'&&fell.get(d.id)===year),harvest(d,output(d,b.crops[k])),start)
 }
 if(wind)charge('windbreak',wind,0,year===1||replaceWind,false,replaceWind,null)
 const hours=sum(Object.values(labor).map(sum))
 const revenue=sum(Object.values(crops).map(c=>c.revenue))
 const wages=hours*b.wage
 const equipment=pruningVisits*b.rental
 const cost=materials+upkeep+wages+equipment+b.overhead
 return {year,calendar:b.year+year-1,crops,stock,materials,replacements,upkeep,labor,hours,wages,
  pruningVisits,equipment,overhead:b.overhead,revenue,cost,net:revenue-cost}
}

export function budgetYears(ctx,i){
 const {state,data}=ctx,b=cleanBudget(state.budget)
 const series=data[i],storm=state.field.weather.apply
 const wind=state.field.layouts[i].edges.reduce((n,on,i)=>n+(on?Math.ceil(edges[i]/b.spacing):0),0)
 const base=storm?run(state.plans[i],state.settings,state.site,state.field.weather.pin?.lat):null
 const fell=new Map()
 if(storm)series[storm-1].outcomes?.forEach((o,id)=>{
  if(o?.lost&&o.replant)fell.set(id,storm+o.replant)
 })
 let cumulative=0
 return series.map((a,j)=>{
  const replaceWind=!!storm&&a.year===storm+1&&series[storm-1].storm.failureIndex>=0
  const row=annual(a,b,wind,replaceWind,fell)
  const baseline=storm&&a.year>=storm?annual(base[j],b,wind,false,new Map()):row
  row.grossLoss=baseline.revenue-row.revenue
  row.stormLoss=baseline.net-row.net
  row.cumulative=cumulative+=row.net
  return row
 })
}
export function nursery(ctx,i){
 const groups=new Map()
 for(const s of budgetYears(ctx,i).flatMap(a=>a.stock)){
  const key=[s.year,s.month,s.kind,s.replacement].join('/')
  if(!groups.has(key))groups.set(key,{...s})
  else{
   const group=groups.get(key)
   group.count+=s.count
   group.materials+=s.materials
  }
 }
 return [...groups.values()].sort((a,b)=>a.year-b.year||a.month-b.month||a.kind.localeCompare(b.kind))
}
export function breakeven(rows){
 const first=rows.findIndex(r=>r.cost>0||r.revenue>0)
 return first<0?null:rows.slice(first).find(r=>r.cumulative>=0)?.year??null
}
