import {months} from './model.js'
import {breakeven,budgetYears,cleanBudget,cropName,editable,general,kinds,nursery,rates,unit} from './budgetEngine.js'
import {farmShare,readShare,addShare,totalSupply} from './budgetCoop.js'
export {budgetYears,cleanBudget,nursery}

const fmt=(n,d=0)=>n.toLocaleString('en-US',{maximumFractionDigits:d})
const usd=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0,minimumFractionDigits:0})
const signed=n=>`<span class="${n<0?'gold':'a'}">${usd(n)}</span>`
const num=n=>+n.toFixed(3)
const total=(a,key)=>a.reduce((n,r)=>n+r[key],0)
const sum=arr=>arr.reduce((n,x)=>n+x,0)
const button=(label,action)=>`<button type="button" class="btn" data-budget-action="${action}">${label}</button>`
function table(name,head,rows,current=-1){
 return `<div class="budScroll" tabindex="0" role="region" aria-label="${name}">
  <table><thead><tr>${head.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead>
  <tbody>${rows.map((row,i)=>`<tr class="${i===current?'current':''}">${row.map((v,j)=>j?`<td>${v}</td>`:`<th scope="row">${v}</th>`).join('')}</tr>`).join('')}</tbody></table>
 </div>`
}

const number=(name,label,n,min=0,max=100000,step='any')=>`<label>${label}<input required type="number" name="${name}" step="${step}" min="${min}" max="${max}" value="${n}"></label>`
function editor(b,active){
 const fields=Object.entries(general).map(([key,[label,,...limits]])=>number(key,label,b[key],...limits))
 const crops=[...kinds].sort((a,b)=>Number(active.has(b))-Number(active.has(a)))
 const perCell=crops.map(k=>{
  const inputs=Object.entries(rates).filter(([key])=>editable(k,key)).map(([key,[label,...limits]])=>
    number(k+'.'+key,label,b.crops[k][key],...limits)).join('')
  return `<details><summary>${cropName(k)}${active.has(k)?' · in plan':''}</summary>
   <small>${k==='windbreak'?'Per windbreak seedling.':k==='ulu'?'Per tree. Harvest comes from the orchard model.':
    `Per cell · ${unit(k)} stock.`}</small>
   <div class="budFields">${inputs}</div></details>`
 })
 return `<details class="budSettings"><summary>Edit prices, yield, costs and labor</summary>
 <form>
 <div class="budFields">${fields.join('')}</div>
 <p class="mini">Rates apply to both layouts. For a bed, enter the cost and labor for the whole bed. Changing the number of starts changes the order only. Set the price to zero for crops you keep.</p>
 ${perCell.join('')}
 <div class="budActions"><button class="btn lime" type="submit">Apply to both</button>${button('Load samples','samples')}</div>
 <small>Apply to save changes. Switching views discards unapplied edits.</small>
 </form></details>`
}
function overview(ctx){
 const b=cleanBudget(ctx.state.budget)
 const both=[0,1].map(i=>budgetYears(ctx,i))
 const rows=both[ctx.plan],a=rows[ctx.year-1]
 const active=new Set(both.flatMap(arr=>arr.flatMap(y=>Object.keys(y.crops))))
 const summary=both.map((arr,i)=>{
  const cross=breakeven(arr)
  return [`<span class="${i?'b':'a'}">${'AB'[i]}</span>`,usd(total(arr,'revenue')),usd(total(arr,'cost')),signed(arr.at(-1).cumulative),cross?'Y'+cross:'None',usd(total(arr,'grossLoss')),usd(total(arr,'stormLoss'))]
 })
 const breakdown=Object.entries(a.crops).map(([k,c])=>[cropName(k),fmt(c.lb,1),fmt(c.sold,1),usd(c.revenue),usd(c.materials),usd(c.upkeep),usd(c.equipment),fmt(c.hours,1)])
 const labor=months.map((m,j)=>{
  const h=Object.values(a.labor).map(v=>v[j])
  return [m,...h.map(n=>fmt(n,1)),fmt(sum(h),1)]
 })
 const peak=labor.reduce((best,_,j)=>sum(Object.values(a.labor).map(v=>v[j]))>sum(Object.values(a.labor).map(v=>v[best]))?j:best,0)
 return `<h3>Ten-year operating cash</h3>
 <p class="mini">${ctx.state.budget?'Plan rates':'Sample rates'} · ${fmt(b.sale,1)}% sold · $${fmt(b.wage,2)}/h · $${fmt(b.crops.ulu.price,2)}/lb ʻulu. Illustrative USD only. Check local costs before relying on results.</p>
 ${table('Ten-year comparison',['Plan','Sales','Cost','Net','Break-even','Sales lost','Net lost'],summary,ctx.plan)}
 <p class="mini">Break-even is the first active year with a nonnegative running balance. Losses compare with the same planting without the applied storm. A negative loss is a gain.</p>
 ${editor(b,active)}
 <h3>Layout ${'AB'[ctx.plan]} by year</h3>
 ${table('Annual operations',['Year','Sales','Cost','Net','Running','Hours','Net lost'],rows.map(y=>[
  'Y'+y.year+' · '+y.calendar,usd(y.revenue),usd(y.cost),signed(y.net),signed(y.cumulative),fmt(y.hours,1),usd(y.stormLoss)]),ctx.year-1)}
 <div class="budActions">${button('Annual CSV','annual')}${button('Crops CSV','crops')}${button('Labor CSV','labor')}</div>
 <h3>Year ${a.year} · ${a.calendar}</h3>
 ${breakdown.length?table('Sales and inputs by crop',['Crop','Lb','Sold lb','Sales','Planting','Upkeep','Rental','Hours'],breakdown):'<p>No plants or materials this year.</p>'}
 <p class="mini">Planting ${usd(a.materials)} including ${usd(a.replacements)} in storm replacements. Upkeep ${usd(a.upkeep)}, labor ${usd(a.wages)}, fixed costs ${usd(a.overhead)}. Pruning equipment ${usd(a.equipment)} for ${a.pruningVisits} tree visits.</p>
 <h3>Labor hours${a.hours?' · busiest in '+months[peak]:''}</h3>
 ${table('Monthly labor hours',['Month','Plant','Care','Prune','Harvest','Hours'],labor,a.hours?peak:-1)}
 <p class="mini">Sales assume all marketable pounds are sold. Costs include owner labor at your hourly rate. Livestock, land, irrigation works, financing and taxes are outside the model. See the guide for timing and limits.</p>`
}

function stockList(ctx){
 const rows=nursery(ctx,ctx.plan),b=cleanBudget(ctx.state.budget)
 const current=rows.filter(x=>x.year===ctx.year)
 const report=(title,items)=>items.length?table(title,['Order','Item','Qty','Unit','Materials'],items.map(r=>[
  months[r.month]+' '+(b.year+r.year-1),cropName(r.kind)+(r.replacement?' · replace':''),fmt(r.count),r.unit,usd(r.materials)])):'<p>No new stock needed.</p>'
 return `<h3>Year ${ctx.year} · planting materials</h3>
 <p class="mini">Layout ${'AB'[ctx.plan]} needs ${usd(total(current,'materials'))} in materials this year. Edit rates and bed counts under Budget.</p>
 ${report('Selected year',current)}
 <div class="budActions">${button('Both layouts CSV','nursery')}</div>
 <h3>Ten-year order list</h3>
 <p class="mini">Allow one new set of huli or slips per planted bed each year. Windbreaks use one seedling per ${fmt(b.spacing,2)} m, rounded up per side. A failed windbreak is restocked the next year. Replacement trees follow storm care decisions.</p>
 ${report('All years',rows)}`
}
// Held only in this page. Never merged into plan state or localStorage.
const farms=[]
let id,include=true,focusYear
function liveShare(ctx){
 id??=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
 return farmShare(budgetYears(ctx,ctx.plan),id)
}
const combined=ctx=>totalSupply(include?[liveShare(ctx),...farms]:farms)
function coop(ctx){
 const own=liveShare(ctx),layout='AB'[ctx.plan]
 const via=farms.map((f,i)=>`<li><span>Farm ${f.id.slice(0,6)} · ${f.start}–${f.start+9}</span>${button('Remove','drop-'+i)}</li>`).join('')
 return `<h3>Co-op supply</h3>
 <p class="mini">Share a ten-year estimate from layout ${layout} (${own.start}–${own.start+9}). The file contains monthly saleable pounds, annual crop starts and a random farm code. It omits names, pins, maps, rates and costs. Small totals may still identify a farm.</p>
 <div class="budActions">${button('Save supply file','share')}${button('Add supply files','add')}
 <input hidden type="file" multiple accept=".json,application/json" aria-label="Choose supply files" data-budget-import></div>
 <p class="mini">Files stay in this tab until removed or reloaded. Add one file per farm. Both layouts share a code until reload. Check for repeat farms with new codes.</p>
 <label class="budCheck"><input type="checkbox" data-budget-own ${include?'checked':''}> Include this layout · ${layout}</label>
 <ul class="budFarms">${via}</ul>
 <div role="status" data-budget-note class="mini gold"></div>
 <div data-budget-supply>${supplyView(ctx)}</div>`
}
function supplyView(ctx){
 const data=combined(ctx)
 if(!data.length)return '<p>Include this layout or add a farm to see totals.</p>'
 const year=focusYear??cleanBudget(ctx.state.budget).year+ctx.year-1
 const a=data.find(x=>x.year===year)??data[0]
 const active=kinds.filter(k=>data.some(x=>x.sold[k]))
 const starts=kinds.filter(k=>data.some(x=>x.starts[k]))
 const options=data.map(r=>`<option ${a.year===r.year?'selected':''}>${r.year}</option>`).join('')
 return `<h3>Annual saleable pounds</h3>
 <p class="mini">Each year counts only farms with a plan for that year. Totals assume each grower offers every saleable pound to the co-op.</p>
 ${table('Annual saleable pounds',['Year','Farms',...active.map(cropName),'Total'],data.map(x=>[x.year,x.n,
  ...active.map(k=>fmt(sum(x.sold[k]??[]),1)),fmt(sum(Object.values(x.sold).flat()),1)]),data.indexOf(a))}
 <div class="budActions"><label>Calendar year <select data-budget-focus>${options}</select></label>${button('Supply CSV','supply')}</div>
 <h3>Monthly pounds · ${a.year}</h3>
 ${active.length?table('Monthly saleable pounds',['Month',...active.map(cropName),'Total'],months.map((m,j)=>{
   const values=active.map(k=>a.sold[k]?.[j]??0)
   return [m,...values.map(n=>fmt(n,1)),fmt(sum(values),1)]
 })):'<p>No marketable harvest in these plans.</p>'}
 <h3>Crop starts · ${a.year}</h3>
 ${starts.some(k=>a.starts[k])?table('Crop starts',['Crop','Quantity','Unit'],starts.filter(k=>a.starts[k]).map(k=>[cropName(k),fmt(a.starts[k]),unit(k)])):'<p>No new crops this year.</p>'}`
}
const csv=rows=>rows.map(row=>row.join(',')).join('\r\n')
export function budgetCSV(ctx,what){
 if(what==='supply'){
  const supply=combined(ctx),active=kinds.filter(k=>supply.some(r=>r.sold[k]||r.starts[k]))
  return csv([['year','farms','crop','starts','unit',...months.map(m=>m+'_sold_lb'),'annual_sold_lb'],
   ...supply.flatMap(r=>(active.length?active:['']).map(k=>[
    r.year,r.n,k,r.starts[k]??0,k?unit(k):'',...(r.sold[k]??Array(12).fill(0)).map(num),num(sum(r.sold[k]??[]))]))])
 }
 if(what==='nursery')return csv([['layout','year','calendar','month','kind','count','unit','storm_replacement','materials_usd'],
  ...[0,1].flatMap(i=>nursery(ctx,i).map(s=>['AB'[i],s.year,cleanBudget(ctx.state.budget).year+s.year-1,
   s.month+1,s.kind,s.count,s.unit,Number(s.replacement),num(s.materials)]))])
 const head=['layout','year','calendar']
 const cols={
  annual:['sales_usd','materials_usd','of_materials_replacements_usd','upkeep_usd','hours','labor_usd','pruning_visits','equipment_usd','fixed_usd','cost_usd','net_usd','cumulative_usd','storm_sales_lost_usd','storm_net_lost_usd'],
  labor:['month','plant_h','care_h','prune_h','harvest_h','total_h'],
  crops:['kind','harvest_lb','sold_lb','sales_usd','materials_usd','upkeep_usd','equipment_usd','hours']
 }
 return csv([[...head,...cols[what]],...[0,1].flatMap(i=>budgetYears(ctx,i).flatMap(a=>{
  const base=['AB'[i],a.year,a.calendar]
  if(what==='labor')return months.map((_,j)=>{
   const h=Object.values(a.labor).map(arr=>arr[j])
   return [...base,j+1,...h.map(num),num(sum(h))]
  })
  if(what==='crops')return Object.entries(a.crops).map(([k,c])=>[
   ...base,k,...[c.lb,c.sold,c.revenue,c.materials,c.upkeep,c.equipment,c.hours].map(num)])
  return [[...base,...[a.revenue,a.materials,a.replacements,a.upkeep,a.hours,a.wages,a.pruningVisits,a.equipment,a.overhead,a.cost,a.net,a.cumulative,a.grossLoss,a.stormLoss].map(num)]]
 }))])
}

export function budgetHTML(ctx){
 return `<div class="bud">${ctx.tab==='budget'?overview(ctx):ctx.tab==='nursery'?stockList(ctx):coop(ctx)}</div>`
}

export function bindBudget(root,ctx){
 const el=root.querySelector('.bud')
 if(!el)return
 const form=el.querySelector('form')
 const file=el.querySelector('[data-budget-import]')
 function showTotals(){
  el.querySelector('[data-budget-supply]').innerHTML=supplyView(ctx)
 }
 if(form)form.onsubmit=e=>{
  e.preventDefault()
  const b=cleanBudget()
  for(const input of form.querySelectorAll('input')){
   const [k,key]=input.name.split('.')
   if(key)b.crops[k][key]=input.valueAsNumber
   else b[k]=input.valueAsNumber
  }
  ctx.commit((state=ctx.state)=>{state.budget=cleanBudget(b)})
 }
 el.onclick=e=>{
  const action=e.target.closest('[data-budget-action]')?.dataset.budgetAction
  if(!action)return
  if(action==='samples'){
   const b=cleanBudget()
   for(const input of form.querySelectorAll('input')){
    const [k,key]=input.name.split('.')
    input.value=key?b.crops[k][key]:b[k]
   }
  }else if(action==='share'){
   const x=liveShare(ctx)
   ctx.save('supply-'+x.id.slice(0,6)+'.json',JSON.stringify(x),'application/json')
  }else if(action==='add')file.click()
  else if(action.startsWith('drop-')){
   farms.splice(Number(action.slice(5)),1)
   el.innerHTML=coop(ctx)
   bindBudget(root,ctx)
   el.querySelector('[data-budget-action="add"]').focus({preventScroll:true})
  }else ctx.save('grove-'+action+'.csv',budgetCSV(ctx,action),'text/csv;charset=utf-8')
 }
 el.onchange=async e=>{
  if(e.target.matches('[data-budget-own]')){
   include=e.target.checked
   showTotals()
  }else if(e.target.matches('[data-budget-focus]')){
   focusYear=Number(e.target.value)
   showTotals()
   el.querySelector('[data-budget-focus]').focus({preventScroll:true})
  }else if(e.target===file){
   const list=[...file.files],live=liveShare(ctx)
   file.value=''
   let added=0,duplicates=0,bad=0
   for(const f of list){
    let farm
    try{
     if(f.size>64000)throw Error()
     farm=readShare(await f.text())
    }catch{bad++;continue}
    try{addShare(farms,farm,live);added++}catch{duplicates++}
   }
   el.innerHTML=coop(ctx)
   bindBudget(root,ctx)
   el.querySelector('[data-budget-note]').textContent=`Added ${added}. Already here ${duplicates}. ${bad?'Invalid supply files '+bad+'. Choose supply JSON from the Co-op tab.':''}`
   el.querySelector('[data-budget-action="add"]').focus({preventScroll:true})
  }
 }
}

export function budgetGuide(){
 return `<h4>Budget and stock</h4>
 <p>Both layouts use one editable sample budget in USD. Set your start year, saleable share, hourly labor, fixed cost and rates for each crop. Each bed or tree is one cell. Enter whole-bed costs even if you adjust its starts. The nursery list includes new plantings, annual huli and slips, and storm replacements. Edge lengths divided by spacing round up on each side. We budget a full hedge replacement the year after an applied windbreak failure.</p>
 <p>The orchard supplies ʻulu pounds after pruning, damage and recovery. Other crops use example mature pounds per cell, rising in equal steps from first bearing age to maturity, multiplied by modeled light and pruning factors. Storm damage affects only ʻulu directly. Harvest hours count all pounds. Sales use saleable pounds times price. Operating cash subtracts planting materials, upkeep, labor, pruning equipment and fixed costs. Rental defaults to zero and applies once per tree actually pruned. Break-even is the first active year with a nonnegative cumulative balance, which can later fall again. Storm losses compare with an identical run without that event.</p>
 <p>The <a href="https://ulu.coop/management-calendar" target="_blank" rel="noopener noreferrer">Co-op calendar</a> informs early pruning and an August–November ʻulu peak. We allocate 5, 10, 20, 25, 20, 15 and 5 percent from June through December. Pruning hours fall in February or at planting if later. Care is even across active months. Kalo and ʻuala have one modeled harvest a year after an initial 10 or 5 months respectively. Other co-crops spread evenly across active months.</p>
 <p>Use the <a href="https://ulu.coop/breadfruit-economic-returns-overview" target="_blank" rel="noopener noreferrer">Co-op returns overview</a> for context. These rates are examples, not Co-op prices or financial advice. Livestock, land, water infrastructure, storm cleanup, interest, tax and inflation are excluded unless you add an allowance.</p>
 <h4>Combining farms</h4>
 <p>Share only the supply file with consent. It rounds saleable pounds to tenths for each crop and month, adds annual crop starts and includes a random code for this tab. A and B are alternatives. Import one file per farm. The code blocks repeats until reload. Check for repeats after reload and keep the full plan private. Imports stay in this tab and only overlapping calendar years combine.</p>`
}
