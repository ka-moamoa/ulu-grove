import {sequence,select,num,windFields,syncWind,readWind} from './windControls.js'
import {card,compass,frameImpact,sampleSeries,sites,treeHeight,peakIndex,hst} from './fieldwork.js'
import {near} from './siteData.js'
import {stormMs} from './time.js'
import {passage} from './recovery.js'
import {markersFor} from './treeCare.js'

const $=id=>document.getElementById(id)
const fmt=(n,d=1)=>n.toLocaleString('en-US',{maximumFractionDigits:d})
const lbs=n=>fmt(n)+' lb'
const pct=n=>n==null?'—':fmt(n)+'%'
const layout=i=>'AB'[i]
const wind=(kt,from)=>kt?fmt(kt)+' kt'+(from==null?'':' from '+card(from)):'Calm'
const label=w=>w.event>=4?(w.event===4?'Iselle':'Hone')+' · WRF · '+near(w.pin):
 w.event===2?'Hone · WeatherNext run '+(w.member+1):w.event===3?'Custom wind':
 (w.event===0?'Iselle':'Hone')+' · '+sites[w.station].name
const zeros=Array(48).fill(0)
const set=(id,v)=>{const el=$(id);if(el&&el.textContent!==v)el.textContent=v}

export function planDialog(state,title,button){
 const {weather:w,layouts}=state.field
 const barrier=(l,i)=>`<fieldset class="planEdges">
   <legend>Layout ${layout(i)}</legend>
   <div class="rcBreak">
    <div class="rcEdges">${compass.map((name,j)=>`<label><input name="edge${i}" value="${j}" type="checkbox" ${l.edges[j]?'checked':''}>${name}</label>`).join('')}</div>
    ${num('Height (m)','height'+i,l.height,10,1)}
   </div><small id="shelter${i}"></small>
  </fieldset>`
 return title('One storm, two layouts')+`<form id="planStorm">
  <div class="planLocation">${button('guidepin',w.pin?near(w.pin)+' · Move pin':'Drop a pin','pin')}<small>${w.pin?'Both layouts share this site.':'Choose a site to use local wind replays.'}</small></div>
  <div class="rcFields">
   ${select('Storm year','year',sequence(10).map(y=>'Year '+y),w.apply||5,1)}
   ${select('Time to full yield','years',sequence(5).map(n=>n===1?'1 year':n+' years'),w.recovery??(w.apply?1:3),1)}
  </div>
  ${windFields(w)}
  <h3>Windbreaks</h3>
  <small>Choose each layout’s edges. Leave all four clear for an open field.</small>
  ${layouts.map(barrier).join('')}
  <div class="dialogbar"><button class="btn lime" type="submit">Play A and B</button>
   <button type="submit" name="saveOnly" class="btn">Save storm</button>
   ${w.apply?button('unstorm','Remove storm','x'):''}</div>
  <p class="mini">Tap tree markers after the storm to change recovery or replant. Individual choices stay in the plan until you remove the storm. Rates are illustrative.</p>
  <button type="button" data-action="severe" class="linkTrial">Severe storm test · Tree loss and replanting</button><br>
  <button type="button" data-action="recovery" class="linkTrial">Try one planting with and without a windbreak</button>
 </form>`
}
export function bindPlan(state,data,apply){
 const form=$('planStorm'),val=k=>Number(form.elements.namedItem(k).value)
 const read=()=>({
  weather:{...readWind(form,state.field.weather),apply:val('year'),recovery:val('years')},
  layouts:state.field.layouts.map((l,i)=>({...l,height:val('height'+i),edges:Array.from(form.querySelectorAll('[name=edge'+i+']'),el=>Number(el.checked))}))
 })
 function update(){
  syncWind(form)
  if(!form.matches(':valid'))return
  const {weather:w,layouts}=read()
  const frames=sampleSeries(w),peak=frames[peakIndex(frames)]
  for(const [i,l] of layouts.entries()){
   const a=data[i][w.apply-1],hit=frameImpact(a,l,w,peak,a.grazing)
   const tops=hit.tree.map(t=>treeHeight(a.details[t.id]))
   const mean=hit.tree.reduce((n,t)=>n+t.kt,0)/hit.tree.length
   let hint=!peak.kt?'Calm at peak':hit.hit+' of '+a.trees+' in lee · '+fmt((1-mean/peak.kt)*100)+'% mean wind reduction'
   if(!a.trees)hint='No trees planted yet'
   else if(!l.edges.some(Boolean))hint=a.trees+' trees · No windbreak'
   else if(l.height<=Math.min(...tops))hint=`Treetops reach ${fmt(Math.min(...tops))} m or higher. Try a taller row.`
   set('shelter'+i,`Year ${w.apply} · ${hint}`)
  }
 }
 form.addEventListener('input',update)
 form.addEventListener('change',update)
 form.addEventListener('invalid',e=>{if(e.target.closest('details'))form.querySelector('details').open=true},true)
 form.onsubmit=e=>{
  e.preventDefault()
  apply(read(),e.submitter?.name!=='saveOnly')
 }
 update()
}

export function compareMarkup(ic){
 return `<div class="planPanes">${[0,1].map(i=>`<div class="planHalf">
  <div class="planStats">
   <div><strong>Layout ${layout(i)}</strong><small id="sideTrees${i}"></small></div>
   <div class="planYield"><strong id="sideYield${i}"></strong><small id="sideLoss${i}"></small></div>
   <div class="rcMeter"><div id="sideMeter${i}"></div></div>
  </div>
  <div class="planViewport" id="planView${i}"></div>
 </div>`).join('')}</div>
 <div class="planBanner">
  <button data-action="planstorm" id="stormSource">${ic('wind')}<span id="planSource"></span></button>
  <div><strong id="planStatus"></strong><small id="planNote"></small></div>
  <button data-action="replayplanned" class="btn">${ic('play')}<span>Replay storm</span></button>
  <div class="rcProgress"><div id="planProgress"></div></div>
 </div>`
}
export const measurePair=()=>[0,1].map(i=>{
 const {x,y,width,height}=$('planView'+i).getBoundingClientRect()
 return {x,y,width,height}
})

// Keep original tree ages during the storm. Only blend residual damage on
// later intervals so trees don't shed leaves before the wind arrives.
export function plannedFrame(sim,year,phase,progress){
 const storm=progress===null?null:passage(sim,progress)
 const rows=sim.rows.map(r=>r[year-1]),next=sim.rows.map(r=>r[Math.min(year,9)])
 const damage=storm?.damage||rows.map((r,i)=>r.damage.map((v,k)=>year<sim.year?0:v+(next[i].damage[k]-v)*phase))
 const fall=storm?Math.max(0,Math.min(1,(progress-.36)/.29)):1
 const felled=rows.map((r,i)=>r.damage.map((_,id)=>year===sim.year&&r.details[id]?.kind==='ulu'&&sim.field.layouts[i].care?.[id]?.replant!=null?fall:0))
 return {storm,rows,next,damage,phase,progress,felled,fallFrom:sim.peak.from,markers:markersFor(sim,year,storm,progress),from:storm?.from??sim.peak.from??0,
  kt:storm?.kt??0,peak:sim.peak.kt,seconds:(progress??0)*stormMs/1000,
  wind:storm?.wind||[zeros,zeros],stormYear:sim.year,recoveryYears:sim.years}
}

export function paintStorm(sim,frame,mode,plan,paired){
 const {rows,storm,progress}=frame,year=rows[0].year,age=year-sim.year
 const status=storm?wind(storm.kt,storm.from):age<0?'Storm in year '+sim.year:age===0?'After the storm':
  frame.markers.some(side=>side.some(m=>m.kind!=='hurt'))?'Tree loss · Tap a marker':
  age<sim.years?'Recovery · '+age+' of '+sim.years+' years':rows.some(r=>r.lost>.001)?'Individual recovery':'Back to baseline'
 const yields=storm?.lb||rows.map(r=>r.lb)
 const source=label(sim.weather)
 const losses=rows.map((r,i)=>!r.base?'No baseline crop':r.base-yields[i]<.0001?'Full harvest':pct(100*(1-yields[i]/r.base))+' lost')
 set('yearsub',storm?'Storm':age>=0&&age<sim.years&&frame.phase===0?(age?'Recovery':'After storm'):frame.phase*12+1e-9>=1?'+'+Math.min(11,Math.floor(frame.phase*12+1e-9))+' mo':'of 10 years')
 if(paired){
  set('planSource',source)
  set('planStatus',`Year ${year} · ${status}`)
  const note=storm&&storm.utc!=null?hst(storm.utc):age<0?'Peak '+wind(sim.peak.kt,sim.peak.from):
   'No-storm harvest · A '+lbs(rows[0].base)+' / B '+lbs(rows[1].base)
  set('planNote',note)
  $('planProgress').style.transform='scaleX('+(progress??0)+')'
  for(const [i,l] of sim.field.layouts.entries()){
   const r=rows[i]
   const edges=compass.filter((_,j)=>l.edges[j]).map(name=>name[0]).join('+')
   let detail=edges?edges+' · '+l.height+' m':'No windbreak'
   if(storm&&r.trees)detail=fmt(storm.wind[i].reduce((a,b)=>a+b,0)/r.trees)+' kt at crowns'
   set('sideTrees'+i,`${r.trees} ʻulu · ${detail}`)
   set('sideYield'+i,lbs(yields[i]));set('sideLoss'+i,losses[i])
   $('sideMeter'+i).style.transform='scaleX('+(r.base?yields[i]/r.base:0)+')'
  }
 }else if(mode!=='split'){
  set('groveYield',fmt(yields[plan]))
  set('singleEffect',status+(age>=0&&rows[plan].base?' · '+losses[plan]:''))
 }
 for(let i=0;i<2;i++){
  set('keyYield'+i,lbs(yields[i]))
  const bar=$('stormBar'+i)
  if(bar){
   const h=Math.max(1.3,Number(bar.dataset.scale)*(storm?yields[i]:sim.rows[i][sim.year-1].lb))
   bar.setAttribute('height',h);bar.setAttribute('y',46-h)
  }
 }
}

export function stormReport(sim){
 if(!sim)return ''
 const {rows,year,years,weather}=sim,end=year+years
 const hits=rows.map((r,i)=>frameImpact(r[year-1],sim.field.layouts[i],weather,sim.peak,r[year-1].grazing))
 const mean=i=>hits[i].tree.reduce((s,t)=>s+t.kt,0)/hits[i].tree.length
 const outcomes=sim.field.layouts.map((l,i)=>Object.entries(l.care||{}).filter(([id])=>rows[i][year-1].details[id]?.kind==='ulu').map(([,v])=>v))
 const line=(label,fn)=>`<tr><td>${label}</td>${rows.map((r,i)=>`<td class="${i?'b':'a'}">${fn(r,i)}</td>`).join('')}</tr>`
 return `<section id="sharedReport"><h3>Shared storm · Year ${year}</h3>
 <p>${label(weather)} · Peak ${wind(sim.peak.kt,sim.peak.from)}<br>Each layout is compared with its own harvest without this storm.</p>
 <table><thead><tr><th>Impact</th><th class="a">A</th><th class="b">B</th></tr></thead><tbody>
 ${line('Trees when the storm hits',r=>r[year-1].trees)}
 ${line('Mean crown wind at peak',(_,i)=>hits[i].tree.length?fmt(mean(i))+' kt':'—')}
 ${line('Mean speed reduction',(_,i)=>hits[i].tree.length&&sim.peak.kt?pct(100*(1-mean(i)/sim.peak.kt)):'—')}
 ${line('Trees marked lost',(_,i)=>outcomes[i].filter(t=>t.replant!=null).length)}
 ${line('Replanted by year 10',(_,i)=>outcomes[i].filter(t=>t.replant&&year+t.replant<=10).length)}
 ${line('Storm-year baseline',r=>lbs(r[year-1].base))}
 ${line('Storm-year harvest',r=>lbs(r[year-1].lb))}
 ${line('Storm-year harvest kept',r=>pct(r[year-1].retainedPct))}
 ${line('Ten-year baseline',r=>lbs(r[9].baseTotal))}
 ${line('Total lost through year 10',r=>lbs(r[9].lostTotal))}
 ${line('Ten-year harvest kept',r=>pct(r[9].retainedTotalPct))}
 </tbody></table>
 <h3>Harvest lost during recovery</h3>
 <table><thead><tr><th>Year</th><th>A · lb lost</th><th>B · lb lost</th><th>A kept</th><th>B kept</th></tr></thead><tbody>
 ${rows[0].slice(year-1,sim.field.layouts.some(l=>l.care)?10:end).map(a=>{const b=rows[1][a.year-1];return `<tr><td>${a.year}</td><td>${fmt(a.lost)}</td><td>${fmt(b.lost)}</td><td>${pct(a.retainedPct)}</td><td>${pct(b.retainedPct)}</td></tr>`}).join('')}</tbody></table>
 <p class="mini">Default survivor recovery ends in year ${end}${end>10?', beyond this report':''}. A dash means no baseline crop. Estimates include any manual setback. Replacements grow from age one. Lost trees leave the canopy and grazing calculation the year after impact.</p>
 <div class="dialogbar"><button class="btn" data-action="severe">Test catastrophic loss</button></div></section>`
}
