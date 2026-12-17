import {specs} from './species.js'
import {acres,cleanEcology,ecologyReport,ecologyCSV,goalProgress,layerNames,maxSpecies,objectives,woodyGenera} from './ecologyModel.js'
export {cleanEcology}

const link=(url,title)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${title}</a>`
const pia=link('https://efotg.sc.egov.usda.gov/api/CPSFile/41142/379_PI_PS_Forest_Farming','NRCS Pacific Islands mixed agroforest specification')
const regenerative=link('https://www.mdpi.com/2071-1050/10/9/3337','Elevitch, Mazaroli & Ragone, Table 4')
const names=values=>values.map(k=>specs[k].name).join(', ')||'None planted'
const fmt=(n,unit='')=>n==null?'—':n.toLocaleString('en-US',{maximumFractionDigits:1})+(unit==='%'?'%':unit?' '+unit:'')
const period=k=>k==='food'?'10-year total':k==='storm'?'Since storm':k==='soil'?'Years 2–10 mean':'Annual mean'
const pair=(items,fn)=>items.map((a,i)=>`<td class="${'ab'[i]}">${fn(a)}</td>`).join('')
const table=(heading,body)=>`<table><thead><tr><th scope="col">${heading}</th><th class="a" scope="col">A</th><th class="b" scope="col">B</th></tr></thead><tbody>${body}</tbody></table>`
const row=(label,items,fn)=>`<tr><th scope="row">${label}</th>${pair(items,fn)}</tr>`
const reportFor=ctx=>ecologyReport(ctx.data,ctx.state.field.weather.apply)
const valuesAt=(report,year)=>report.map(p=>p.years[year-1])

function yearReadout(report,goal,year){
 const selected=valuesAt(report,year)
 return `<strong>Review year ${year}</strong> ${selected.map((a,i)=>`<span class="${'ab'[i]}">${'AB'[i]}&ensp;${fmt(a[goal],objectives[goal].unit)}</span>`).join('')}`
}

function chart(report,goal,year,storm){
 const {measure,unit,note}=objectives[goal]
 const points=report.flatMap(p=>p.years.map(a=>a[goal])).filter(Number.isFinite)
 const max=Math.max(unit==='%'?100:0,...points)
 const scale=!points.length?'No annual ratios available':!max?'Zero in every year':`0 to ${fmt(max,unit)} per year`
 const [a,b]=report.map(p=>p.totals[goal])
 let comparison='The two plans match at this precision.'
 if(a==null||b==null)comparison=goal==='storm'&&!storm?'Schedule a storm to compare harvest retention.':'A comparison needs a baseline harvest in both layouts.'
 else if(fmt(a)!==fmt(b)){
  const lead=a>b?'A':'B'
  const difference=Math.abs(a-b)
  const label=unit==='%'?'percentage points':unit||measure.toLowerCase()
  const displayUnit=fmt(difference)==='1'&&label!=='native species'?label.replace(/s$/,''):label
  comparison=`Layout ${lead} leads by ${fmt(difference,displayUnit)}.`
 }
 const chartBars=report[0].years.map(({year:y})=>{
  const values=valuesAt(report,y).map(r=>r[goal])
  const label=`Year ${y}${storm===y?' · storm':''} · A ${fmt(values[0],unit)} · B ${fmt(values[1],unit)}`
  const bars=values.map((v,i)=>`<i class="${'ab'[i]}" style="height:${max?100*v/max:0}%" ${v==null?'data-missing':''}></i>`).join('')
  return `<button type="button" data-eco-year="${y}" aria-pressed="${y===year}" title="${label}" aria-label="${label}"><span>${bars}</span><b class="${storm===y?'gold':''}">${y}</b></button>`
 }).join('')
 return `<h3>${measure}</h3>
 <div class="ecoResult"><span class="a">A&ensp;${fmt(a,unit)}</span><span class="b">B&ensp;${fmt(b,unit)}</span><small>${period(goal)}</small></div>
 <div class="mini">${comparison}</div>
 <div class="ecoScale"><span>${scale}</span>${storm?`<span class="gold">Storm in year ${storm}</span>`:''}</div>
 <div class="ecoBars" role="group" aria-label="Select a year for ${measure.toLowerCase()}">${chartBars}</div>
 <div class="ecoYear" data-eco-value aria-live="polite">${yearReadout(report,goal,year)}</div>
 <p class="mini">${note}</p>`
}

function summary(report,goal){
 return table('All goals over ten years',Object.entries(objectives).map(([k,o])=>
  `<tr class="${goal===k?'current':''}"><th scope="row">${o.title}<small>${o.measure} · ${period(k).toLowerCase()}</small></th>${pair(report,p=>fmt(p.totals[k],o.unit))}</tr>`).join(''))
}

function diversity(report,year,settings){
 const years=valuesAt(report,year)
 const {species,layers}=settings
 const assess=(n,min)=>min?`${n} <small class="${n>=min?'ecoMet':''}">${n>=min?'Reached':(min-n)+' short'}</small>`:n
 const progress=report.map(p=>goalProgress(p.years,settings))
 const track=progress[0]?table('Personal minimums',row('First year reached',progress,p=>p.first??'—')+
  row('Years meeting all targets',progress,p=>p.met+' of 10')):''
 return track+table(`Year ${year} diversity`,
  row('Distinct species groups',years,a=>assess(a.species.length,species))+
  row('Planting layers',years,a=>assess(a.layers.length,layers))+
  row('Native species',years,a=>a.native)+
  row('Woody genera',years,a=>a.genera))+
  years.map((a,i)=>`<p class="mini"><b class="${'ab'[i]}">Layout ${'AB'[i]}</b> · ${a.layers.map(l=>layerNames[l]).join(', ')||'No layers'}<br>${names(a.species)}</p>`).join('')
}

function nrcs(years){
 const minimum=(key,label,n,unit='')=>row(`${label}<small>At least ${fmt(n,unit)}</small>`,years,a=>
  `${fmt(a[key],unit)}${a[key]!=null&&a[key]<n?'<small>Below</small>':''}`)
 const maximum=(key,label,n,unit='')=>row(`${label}<small>At most ${fmt(n,unit)}</small>`,years,a=>
  `${fmt(a[key],unit)}${a[key]!=null&&a[key]>n?'<small>Review</small>':''}`)
 const absent=years.map((a,i)=>{
  const missing=Object.keys(woodyGenera).filter(k=>!a.species.includes(k))
  return `<p class="mini"><b class="${'ab'[i]}">Layout ${'AB'[i]}</b> · ${missing.length?'Missing groups represented by '+names(missing):'All eight candidate genera represented'}.</p>`
 }).join('')
 return `<p class="mini">The ${pia} (379/612, February 2023) sets these reference values. Only mapped trees and shrubs enter this preliminary review. NRCS determines eligibility.</p>`+
  table(`Year ${years[0].year} · 0.297 acre`,
   minimum('genera','Woody genera',8)+minimum('upperGenera','Overstory genera',4)+minimum('lowerGenera','Understory genera',4)+
   minimum('stems','Trees and shrubs · 150/acre',Math.ceil(acres*150))+
   minimum('over','Overstory · 25/acre',Math.ceil(acres*25))+
   minimum('under','Understory · 125/acre¹',Math.ceil(acres*125))+
   minimum('nativePct','Native plants by count',20,'%')+
   maximum('productPct','Potential nonnative products²',50,'%')+
   maximum('overGroup','Largest upper group²',5)+
   maximum('underGroup','Largest lower group²',20))+
  absent+`<p class="mini">¹ Table 1 lists 125 understory stems per acre. Section 2c describes filling the balance to 150. Confirm the mix with a local planner. Counts round up on 1,200 m².</p>
 <p class="mini">² Treats each nonnative tree or shrub as a potential nontimber product source. Groups connect identical neighbors sharing an edge. Verify planned harvests, rows and spacing in the field.</p>
 <p class="mini">Inventory existing native vegetation. Review land use, forest protections, species approval and lifespan with NRCS. Forest Farming 379 requires at least 10 years of plant life and excludes livestock. Tree/Shrub Establishment 612 requires at least 15 years. The simulation stops at 10.</p>`
}

function research(years){
 return `<p class="mini">${regenerative} (2018) proposes targets for regenerative systems. These research targets are separate from NRCS requirements.</p>`+
  table(`Year ${years[0].year} · proposed targets`,
   row('Woody cover · ≥40%',years,a=>fmt(a.carbon,'%'))+
   row('Woody plants per 100 m² · ≥5¹',years,a=>fmt(a.stems/12))+
   row('200 m² blocks with ≥2 woody layers',years,a=>a.blocks+' of 6')+
   row('Most woody species in 100 m² · ≥8¹',years,a=>a.richest))+
  `<p class="mini">¹ The grid fits four mapped positions per 100 m². Even a full grid cannot represent five stems or eight woody types in that area. Verify smaller plantings, taxonomic diversity and varieties with a field count. The density shown is the plot mean.</p>
  <p class="mini">The layer check uses six fixed 20 × 10 m blocks. The species count uses twelve 10 × 10 m squares. Survey clump spacing, herbs, mulch and continuity over the life of the planting separately.</p>`
}

function targets(key,title,max,value){
 const options=Array.from({length:max+1},(_,n)=>`<option value="${n}" ${n===value?'selected':''}>${n||'Off'}</option>`)
 return `<label>${title} <select data-eco-${key}>${options.join('')}</select></label>`
}

export function ecologyHTML(ctx){
 const settings=cleanEcology(ctx.state.ecology),{goal}=settings
 const report=reportFor(ctx),year=ctx.year,years=valuesAt(report,year)
 const options=Object.entries(objectives).map(([k,o])=>`<option value="${k}" ${k===goal?'selected':''}>${o.title}</option>`)
 return `<div class="ecoPanel">
 <label class="ecoFocus">Design priority <select data-eco-goal>${options.join('')}</select></label>
 <div data-eco-chart>${chart(report,goal,year,ctx.state.field.weather.apply)}</div>
 <details><summary>Compare all eight goals</summary><div data-eco-summary>${summary(report,goal)}</div>
 <p class="mini">Each measure stands on its own. Planting counts and cover describe the design. Field measurements are needed to evaluate ecosystem effects. A dash means no usable comparison.</p></details>
 <h3>Diversity goals</h3>
 <p class="mini">Set your own minimums. Select a year in the chart to check that season in both layouts.</p>
 <div class="ecoInputs">${targets('species','Species',maxSpecies,settings.species)}${targets('layers','Layers',layerNames.length,settings.layers)}
 <button type="button" class="btn lime" data-eco-save disabled>Save goals</button></div>
 <div data-eco-diversity>${diversity(report,year,settings)}</div>
 <details><summary>NRCS mixed agroforest review</summary><div data-eco-nrcs>${nrcs(years)}</div></details>
 <details><summary>Regenerative agroforestry targets</summary><div data-eco-research>${research(years)}</div></details>
 <details><summary>How the measures work</summary>${ecologyGuide()}</details>
 <button type="button" class="btn" data-eco-download>Export both layouts · 10-year CSV</button>
 </div>`
}

export function bindEcology(root,ctx){
 const find=key=>root.querySelector('[data-eco-'+key+']')
 const report=reportFor(ctx),saved=cleanEcology(ctx.state.ecology)
 const settings=()=>cleanEcology({goal:find('goal').value,species:+find('species').value,layers:+find('layers').value})
 let year=ctx.year
 function updateDiversity(){
  const selection=settings()
  find('diversity').innerHTML=diversity(report,year,selection)
  find('save').disabled=Object.keys(saved).every(k=>saved[k]===selection[k])
 }
 find('chart').onclick=event=>{
  const selected=event.target.closest('[data-eco-year]')
  if(!selected)return
  year=Number(selected.dataset.ecoYear)
  find('chart').querySelectorAll('[data-eco-year]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===selected)))
  find('value').innerHTML=yearReadout(report,settings().goal,year)
  const years=valuesAt(report,year)
  find('nrcs').innerHTML=nrcs(years)
  find('research').innerHTML=research(years)
  updateDiversity()
 }
 find('goal').onchange=()=>{
  const {goal}=settings()
  find('chart').innerHTML=chart(report,goal,year,ctx.state.field.weather.apply)
  find('summary').innerHTML=summary(report,goal)
  updateDiversity()
 }
 find('species').onchange=find('layers').onchange=updateDiversity
 find('save').onclick=()=>{
  const selection=settings()
  ctx.commit(state=>{state.ecology=selection})
 }
 find('download').onclick=()=>ctx.save('ulu-grove-ecology.csv',ecologyCSV(report,settings()),'text/csv;charset=utf-8')
}

export function ecologyGuide(){
 return `<h4>Compare one priority at a time</h4>
 <p>Choose a goal to compare both layouts. Selecting a year in the chart updates the diversity and standards tables while the farm clock stays put. Save goals to keep your priority and personal minimums in the plan. The CSV records each year for both layouts. Blank cells indicate unavailable measures.</p>
 <p>Counts use active plantings after reported losses, including the storm year. Survivors stay in the count. A replanted tree returns at age one. Each crop type counts once as a species group, including all ʻulu cultivars together. Access lanes and untyped windbreaks are excluded.</p>
 <p>Layer counts use the design layer of each plant type throughout growth. The overstory includes ʻulu, avocado, niu and koa. The understory includes cacao, noni, kī and ʻaʻaliʻi. Each mapped position contributes one candidate tree or shrub. Maiʻa is herbaceous.</p>
 <h4>Measures and evidence</h4>
 ${Object.values(objectives).map(o=>`<p><b>${o.title}.</b> ${o.note}</p>`).join('')}
 <p>Woody cover counts 25 cm sample points inside at least one tree, palm or shrub crown, clipped to the field. Storm losses remove destroyed trees immediately for this review. Survivor yield penalties alone do not resize crowns. All ecosystem measures are design proxies. Only the food and storm comparison use harvest quantities.</p>
 <ul>
 <li>${link('https://www.fs.usda.gov/psw/publications/documents/psw_gtr250/psw_gtr250.pdf#page=22','US Forest Service on koa')} and ${link('https://nativeplants.hawaii.edu/plants/dodonaea-viscosa/','Native Plants Hawaiʻi on ʻaʻaliʻi')} support the native roles. ${link('https://www.ctahr.hawaii.edu/oc/freepubs/pdf/OF-33.pdf','UH CTAHR describes kī')} as a shrub.</li>
 <li>${link('https://xerces.org/sites/default/files/2018-05/15-029_03_XercesSoc_HabitatInstallGuide_Pacific-Islands-Area_web.pdf','Pacific Islands pollinator guide')}, especially Appendices A and I, and ${link('https://extension.umn.edu/agriculture/specialty-crops/vegetable-farming/cover-crop-selection-for-vegetable-growers','University of Minnesota Extension on white clover')} inform the flower and nitrogen indicators. Confirm local suitability before planting.</li>
 <li>${link('https://www.nrcs.usda.gov/sites/default/files/2022-12/NRCS-Principles-for-High-Functioning-Soils-Factsheet-2021-English.pdf','NRCS soil health principles')} motivate the root and cover measures. The equations are specific to this pilot.</li>
 <li>The ${pia} supplies the structure and diversity checks. ${link('https://www.nrcs.usda.gov/sites/default/files/2022-09/Forest_Farming_379_CPS_NHCP_2020.pdf','Forest Farming 379')} addresses livestock exclusion. Use local NRCS guidance and its vegetation specification for formal planning.</li>
 <li>${regenerative} supplies separate research targets. This grid cannot resolve all of them. No score certifies compliance.</li>
 </ul>`
}
