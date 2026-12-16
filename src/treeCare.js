import {cells,annual} from './model.js'
import {windExplanation} from './windScenario.js'

const $=id=>document.getElementById(id)
const pct=n=>n>0&&n<.005?'<1%':n<1&&n>=.995?'>99%':Math.round(n*100)+'%'
const pounds=n=>n.toLocaleString('en-US',{maximumFractionDigits:1})+' lb'
const years=[1,2,3,4,5]
const choices=arr=>arr.map(([v,label])=>`<option value="${v}">${label}</option>`).join('')
const subject=(sim,side,id)=>{
 const s=sim.severe,custom=s?s.care[id]:sim.trial?null:sim.field.layouts[side].care?.[id]
 const outcome=sim.rows[side][sim.year-1].outcomes?.[id]
 const lost=s?s.lostIds[side].includes(id):!!outcome?.lost
 const delay=lost?(s?custom?.replant??s.replant:outcome.replant):null
 return {lost,delay,custom,regrow:custom?.years??sim.years,plant:delay?sim.year+delay:null}
}
const safelyFallen=(storm,side,id,p)=>storm.felled?storm.felled[side][id]>=.5:p>=.55
export function markersFor(sim,year,storm,progress){
 if(year<sim.year)return [[],[]]
 return sim.rows.map((rows,side)=>{
  const now=rows[year-1],out=[]
  for(const t of rows[sim.year-1].details)if(t?.kind==='ulu'){
   const id=t.id,{lost,plant}=subject(sim,side,id)
   const fraction=storm?storm.damage[side][id]:now.damage[id]
   let kind,label,title
   if(lost&&(!storm||safelyFallen(storm,side,id,progress))){
    if(!plant||year<plant){
     kind='lost';label='×';title='Tree lost · '+(plant?'Replant in year '+plant:'Gap left open')
    }else{
     kind='new';label='Y'+(year-plant+1);title='Replacement · Age '+(year-plant+1)+' · '+pounds(now.details[id]?.lb??0)
    }
   }else if(fraction>1e-6){
    kind='hurt';label=(fraction<.005?'<1%':fraction>=.995&&fraction<1?'>99%':'−'+pct(fraction));title='Yield penalty '+pct(fraction)
   }else continue
   const view=sim.severe||sim.trial?(side?'Open':'With row'):'Layout '+'AB'[side]
   out.push({id,kind,label,title:view+' · '+t.label+' · '+title+' · Inspect tree'})
  }
  return out
 })
}

export function treeDialog({sim,year,id,side,save,preview,trial=false}){
 const box=$('careBox'),s=sim.severe
 const rows=sim.rows[side],now=rows[year-1],hit=rows[sim.year-1].details[id]
 if(hit?.kind!=='ulu')return
 const {lost,plant,custom,regrow}=subject(sim,side,id)
 const caption=trial?(side?'Open field':'Windbreak side'):'Layout '+'AB'[side]
 const status=lost?plant&&year>=plant?'Replacement · Age '+(year-plant+1):'Tree lost':
  now.damage[id]>0?'Reduced yield · '+pct(now.damage[id])+' penalty':'No current penalty'
 const regular=!(trial||s)
 const target=lost?'replant':'years'
 const previous=s?custom?.[target]:custom?.replant??custom?.years
 const option=previous!=null?(lost?'r':'y')+previous:'default'
 const options=[['default',s?'Use trial settings':'Use the shared storm model']]
 if(regular||!lost)for(const n of years)options.push(['y'+n,'Survives · Full yield in year '+(sim.year+n)])
 if(regular||lost){
  options.push(['r0','Lost · Leave this space open'])
  for(const n of years)options.push(['r'+n,'Lost · Replant in year '+(sim.year+n)])
 }
 const values=rows.slice(sim.year-1).map(r=>{
  const original=annual(r.year,hit,sim.settings)
  return `<tr class="${r.year===year?'current':''}"><td>${r.year}</td><td>${pounds(original)}</td><td>${pounds(r.details[id]?.lb||0)}</td></tr>`
 }).join('')
 box.innerHTML=`<form id="careForm">
 <div class="head"><h2 id="careTitle">${caption} · ʻUlu ${cells[id].label}</h2><button type="button" id="cancelCare" aria-label="Close">×</button></div>
 <h3 class="gold">Year ${year} · ${status}</h3>
 <p>${lost?(plant?(year<plant?'Replant in year ':'Replanted in year ')+plant+'. First potential crop in year '+(plant+4+sim.settings.delay)+'.':'The tree stays out of production until replanted.'):
 rows[sim.year-1].damage[id]===0?'This tree escaped damage in year '+sim.year+'.':
 'The tree survives the storm in year '+sim.year+'. Its assumed yield penalty ends in year '+(sim.year+regrow)+'.'} These numbers show annual outcomes after the wind passes.</p>
 ${regular?windExplanation(sim,side,id):''}
 ${save?`<label>Tree outcome<select id="careChoice">${choices(options)}</select></label>
 <p id="carePreview" aria-live="polite"></p><p id="careDelta"></p>
 <small>${s?'Applies in this trial to this cell on both sides wherever the same type of damage occurs. Settings reset individual choices.':'Saved for this planting and storm. Removing the storm clears individual choices.'} A shorter recovery is a scenario. No treatment benefit has been measured here.</small>
 <div class="dialogbar"><button class="btn lime" type="submit" id="saveCare">Apply to this tree</button></div>`:'<small>In this comparison every tree survives. Use the main A/B timeline to change an individual tree’s outcome or the severe test to explore orchard loss.</small>'}
 <h3>Current harvest by year</h3><table><thead><tr><th>Year</th><th>Without storm</th><th>With storm</th></tr></thead><tbody>${values}</tbody></table>
 </form>`
 const select=$('careChoice')
 if(select){
  const total=series=>series.reduce((sum,r)=>sum+(r.details[id]?.lb||0),0)
  const original=total(rows)
  select.value=option
  select.onchange=()=>{
   const code=select.value,n=Number(code.slice(1))
   const key=code==='default'?target:code[0]==='r'?'replant':'years'
   const after=code===option?original:total(preview(code==='default'?null:{[key]:n},key))
   const delta=after-original
   $('careDelta').textContent='Ten years at this square · '+pounds(after)+(Math.abs(delta)<.001?'':' ('+(delta>0?'+':'−')+pounds(Math.abs(delta))+' vs current plan)')
   $('carePreview').textContent=code==='default'?'Use the original scenario for this tree.':
    code[0]==='r'?n?'First potential crop in year '+(sim.year+n+4+sim.settings.delay)+'. The replacement starts at age one.':'No further crop from this square.':
    'The initial damage stays the same. The penalty declines over '+n+(n===1?' year.':' years.')
  }
  select.onchange()
 }
 $('careForm').onsubmit=e=>{
  e.preventDefault()
  if(!save)return
  const code=select.value,key=code==='default'?target:code[0]==='r'?'replant':'years'
  box.close()
  save(code==='default'?null:{[key]:Number(code.slice(1))},key)
 }
 $('cancelCare').onclick=()=>box.close()
 box.onclick=e=>{if(e.target===box)box.close()}
 box.showModal()
 box.scrollTop=0
}
