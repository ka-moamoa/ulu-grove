import {sequence,select,num,windFields,syncWind,readWind} from './windControls.js'
import {experiment,passage,recoveryCSV} from './recovery.js'
import {card,compass,sites,hst,treeHeight} from './fieldwork.js'
import {yearMs,stormMs,durationMs,trialFrame,trialTime} from './time.js'
import {stormMethods} from './stormMethods.js'
import {severeTrial,severeFrame,severeCSV} from './severe.js'
import {severeGuide,severeSettings,severeReport,bindSevere,evidence} from './severeUI.js'
import {markersFor,treeDialog} from './treeCare.js'

const $=id=>document.getElementById(id)
const fmt=(n,d=1)=>n.toLocaleString('en-US',{maximumFractionDigits:d})
const lbs=n=>fmt(n)+' lb'
const change=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str}
const zeros=Array(48).fill(0)
const sides=l=>compass.filter((_,i)=>l.edges[i]).join(' + ')
const wind=(kt,from)=>kt>0?fmt(kt)+' kt'+(from==null?'':' from '+card(from)):'Calm'
const percent=(n,base)=>base?fmt(100*n/base,1)+'%':'—'
const label=w=>w.event===3?'Custom wind':w.event===2?'WeatherNext · Run '+(w.member+1):
 w.event>=4?['Iselle','Hone'][w.event-4]+' · Pin WRF':(w.event?'Hone':'Iselle')+' · '+sites[w.station].name

// The regular planner stays mounted below this view. Its two plans, year,
// site and any single-year loss are never overwritten by the paired run.
export function openTrial({state,plan,terrain,scene,ic,save,onExit,inherit,autoplay,severe=false}){
 const view=$('trialView'),box=$('rcPanel'),field=$('field')
 const oldLabel=field.getAttribute('aria-label')
 const w=state.field.weather,l=state.field.layouts[plan]
 const useSelected=inherit||w.event>=4||w.apply>0
 const active=useSelected&&l.edges.some(Boolean)
 let sim=severe?severeTrial(state,plan,{year:w.apply||5}):experiment(state,plan,{
  weather:useSelected?w:{event:3,speed:45,bearing:90,loss:25,reduction:30},
  year:useSelected&&w.apply?w.apply:5,years:w.apply?w.recovery??1:3,
  edges:active?l.edges:[0,1,0,0],height:active?l.height:8
 })
 let elapsed=0,last=0,playing=false,raf=0,rects,current,renderedYear=0,step=0
 const btn=(name,title,icon,css='')=>`<button type="button" data-rc="${name}" class="btn ${css}">${ic(icon)}<span>${title}</span></button>`
 const small=(name,title,icon)=>`<button type="button" data-rc="${name}" class="rcSmall" title="${title}" aria-label="${title}">${ic(icon)}</button>`
 const half=(side,title)=>`<div class="rcHalf">
  <div class="rcStats"><div><strong>${title}</strong><small id="rcName${side}"></small></div>
   <div class="rcAmount"><strong id="rcYield${side}"></strong><small id="rcLoss${side}"></small></div>
   <div class="rcMeter"><div id="rcMeter${side}"></div></div>
  </div>
  <div class="rcViewport" id="rcView${side}"></div>
 </div>`
 view.innerHTML=`<div class="rcTop">
  ${small('back','Return to planner','back')}
  <div class="rcTitle"><h2>${severe?'Severe storm':'Storm recovery'}</h2><small id="rcSetup"></small></div>
  <div class="rcOptions">${small('home','Reset camera','home')+small('guide','How recovery works','book')+btn('settings','Settings','tune')+btn('report','Results','report','lime')}</div>
 </div>
 <div class="rcPair">${half(0,'With windbreak')+half(1,'Without windbreak')}</div>
 <div class="rcRibbon">
  <i id="rcGust">${ic('wind')}</i>
  <div class="rcState"><strong id="rcState"></strong><small id="rcNote"></small></div>
  <div class="rcSaved"><strong id="rcSaved"></strong><small id="rcSavedLabel"></small></div>
  ${btn('replay','Watch storm','play')}
  <div class="rcProgress"><div id="rcProgress"></div></div>
 </div>`
 view.hidden=false
 document.body.classList.add('recovering')
 field.setAttribute('aria-label','Two views of the same grove. Drag to orbit both and scroll to zoom.')
 scene.view({mode:'recovery',plan:0,split:.5,active:-1,editing:false,tool:'inspect'})
 function measure(){
  rects=[0,1].map(i=>{
   const r=$('rcView'+i).getBoundingClientRect()
   return {x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)}
  })
 }
 function layout(){
  measure()
  const W=$('graph').clientWidth||600
  step=W/10
  const mark=step*(sim.year-.5),bar=Math.min(22,step*.31)
  let bars=''
  sim.rows[0].forEach((a,j)=>{
   const x=(j+.5)*step
   for(let side=0;side<=1;side++){
    const r=sim.rows[side][j],h=r.base?36*r.lb/r.base:0
    bars+=`<rect x="${x+(side?1:-bar-1)}" y="9" width="${bar}" height="36" fill="#ffffff0d" rx="1"/>
    <rect ${a.year===sim.year?`id="rcBar${side}"`:''} x="${x+(side?1:-bar-1)}" y="${45-h}" width="${bar}" height="${h}" rx="1" fill="${side?'#ffbc77':'#c8f582'}"/>`
   }
   bars+=`<text x="${x}" y="63" font-family="Plex,monospace" font-size="11.5" text-anchor="middle" fill="${a.year===sim.year?'#ffcb8a':'#d4e3db'}">${a.year}</text>`
  })
  $('graph').innerHTML=`<svg class="chart" viewBox="0 0 ${W} 68" preserveAspectRatio="none" aria-hidden="true">
  <rect x="${mark-step*.47}" width="${step*.94}" height="68" rx="4" fill="#ffbd7926"/>
  <path d="M0 46H${W}" stroke="#ffffff38"/>${bars}
  <g id="playhead"><path d="M0 4V49" stroke="#fff" stroke-width="1.5"/><circle cy="4" r="3.7" fill="#fff"/></g></svg>`
  $('keys').innerHTML='<strong>Harvest retained</strong><div><i></i>With <b id="rcKey0"></b></div><div><i></i>Without <b id="rcKey1"></b></div>'
  $('keys').title='Share of each year’s no-storm harvest. Empty years have no baseline crop.'
 }
 function playButton(){
  const b=$('play')
  b.innerHTML=ic(playing?'pause':'play')
  b.setAttribute('aria-label',playing?'Pause years':'Play years')
  b.title=playing?'Pause the comparison':elapsed===durationMs?'Play again from year one':'Play the storm comparison'
 }
 function pause(){
  playing=false;cancelAnimationFrame(raf);playButton()
 }
 function tick(now){
  if(!playing)return
  elapsed=Math.min(durationMs,elapsed+Math.max(0,now-last)*Number($('speed').value))
  last=Math.max(last,now);paint()
  if(elapsed===durationMs)pause()
  else raf=requestAnimationFrame(tick)
 }
 function play(){
  if(playing)return pause()
  if(elapsed===durationMs){elapsed=0;paint()}
  playing=true;last=performance.now();playButton();raf=requestAnimationFrame(tick)
 }
 function restart(auto){
  pause()
  elapsed=Math.max(0,(sim.year-2)*yearMs)
  paint()
  if(auto)play()
 }
 function setup(auto){
  const s=sim.severe
  change('rcSetup',s?`What if · Layout ${'AB'[sim.plan]} · ${s.losses[1]} of ${s.atRisk} lost in open · ${s.failed?'Row fails':s.saved+' spared by row'}`:
   `Layout ${'AB'[sim.plan]} · ${label(sim.weather)} · ${sim.years}-year scenario`)
  renderedYear=0
  layout()
  restart(auto)
 }
 function paint(){
  current=trialFrame(elapsed,sim.year)
  const {year,phase,progress}=current
  const rows=sim.rows.map(r=>r[year-1]),next=sim.rows.map(r=>r[Math.min(year,9)])
  const stress=severe?severeFrame(sim,year,progress):null
  const storm=stress?stress.storm:progress===null?null:passage(sim,progress)
  if(year!==renderedYear){
   renderedYear=year
   scene.update(rows[0],rows[1],state.site,sim.field,null,null,terrain)
   change('year','Year '+year)
  }
  const damage=storm?.damage||rows.map((r,i)=>r.damage.map((v,k)=>year<sim.year?0:v+(next[i].damage[k]-v)*phase))
  const from=storm?.from??sim.peak.from??0
  scene.passage({next,phase,progress,from,kt:storm?.kt??0,peak:sim.peak.kt,
   felled:stress?.felled,rowFall:stress?.rowFall,fallFrom:stress?.fallFrom,displayForce:storm?.force,markers:markersFor(sim,year,storm,progress),
   seconds:progress===null?0:progress*stormMs/1000,damage,wind:storm?.wind||[zeros,zeros],rects,
   stormYear:sim.year,recoveryYears:sim.years})
  const base=rows[0].base,yields=storm?.lb||rows.map(r=>r.lb)
  const l=sim.field.layouts[0],trees=rows[0].trees
  const edge=`${l.edges.filter(Boolean).length>1?compass.filter((n,i)=>l.edges[i]).map(n=>n[0]).join("+"):sides(l)} · ${l.height} m`
  const months=Math.min(11,Math.floor(phase*12+1e-9))
  $('scrub').value=year+phase
  $('scrub').setAttribute('aria-valuetext','Year '+year+(storm?', storm in progress':months?', plus '+months+' months':''))
  $('playhead').setAttribute('transform',`translate(${(year-.5+phase)*step} 0)`)
  change('yearsub',storm?'Storm':months?'+'+months+' mo':'of 10 years')
  for(let i=0;i<2;i++){
   const mean=!severe&&storm&&trees?storm.wind[i].reduce((a,b)=>a+b,0)/trees:null
   const speed=mean==null?'':fmt(mean)+' kt at crowns'
   const s=sim.severe
   const name=severe?(year<sim.year?(i===0?l.edges.some(Boolean)?edge:'No row':trees+' ʻulu · Same planting'):
    s.losses[i]+' lost · '+rows[i].replacements+' replanted'):
    i===0?edge+(speed?' · '+speed:' high'):speed||`Same layout · ${trees} ʻulu`
   change('rcName'+i,name)
   change('rcYield'+i,lbs(yields[i]))
   change('rcLoss'+i,!base?'No baseline crop':base-yields[i]<.00001?'Full harvest':percent(base-yields[i],base)+' lost')
   change('rcKey'+i,percent(yields[i],base))
   $('rcMeter'+i).style.transform='scaleX('+(base?yields[i]/base:0)+')'
   const hit=sim.rows[i][sim.year-1]
   const h=hit.base?36*(storm?yields[i]:hit.lb)/hit.base:0
   $('rcBar'+i).setAttribute('y',45-h);$('rcBar'+i).setAttribute('height',h)
  }
  const before=year<sim.year,end=year>=sim.year+sim.years
  const diff=yields[0]-yields[1],total=sim.rows[0][9].total-sim.rows[1][9].total
  const s=sim.severe
  const status=severe?(before?'Storm in year '+s.year:storm?'Storm from '+card(s.bearing)+(s.failed?' · Row fails':''):
   year===s.year?'Full crop lost':end?'Year '+year+' · Orchard after storm':'Year '+year+' · Recovery'):
   storm?'Storm passing · '+wind(storm.kt,storm.from):before?'Storm in year '+sim.year:end?'Recovery complete':
   year===sim.year?'After the storm':'Recovery · Year '+(year-sim.year)+' of '+sim.years
  let note=`Year ${year} baseline · ${lbs(base)}`
  if(severe)note=before?'Assumed losses · Change in Settings':storm?'Hypothetical damage':'Tap a marker to inspect or replant'
  else if(before)note=label(sim.weather)+' · '+wind(sim.peak.kt,sim.peak.from)+' peak'
  else if(storm&&sim.frames.length>1)note=label(sim.weather)+' · '+hst(storm.utc)
  else if(!rows[0].trees)note='No ʻulu planted this year'
  else if(!base)note='No harvest due this year'
  if(!severe&&!storm&&year===sim.year&&base&&sim.peak.kt>0&&rows[0].details.every(t=>t?.kind!=='ulu'||treeHeight(t)>=l.height))
   note='Treetops reach above the row. Try a taller windbreak.'
  change('rcState',status);change('rcNote',note)
  change('rcSaved',severe?lbs(total):before?sim.years+' years':end?lbs(total):lbs(diff))
  change('rcSavedLabel',severe?'10-year difference':before?'Recovery assumption':end?'Saved over 10 years':'Saved this year')
  $('rcProgress').style.transform='scaleX('+(storm?progress:0)+')'
  view.classList.toggle('inStorm',!!storm)
  const replay=view.querySelector('[data-rc=replay] span')
  const replayText=before&&!playing?'Watch storm':'Replay storm'
  if(replay.textContent!==replayText)replay.textContent=replayText
 }
 function redraw(t){
  terrain=t;renderedYear=0;layout();paint()
 }
 function show(name){
  pause()
  const title=severe?{report:'Cost of tree loss',settings:'Severe storm assumptions',guide:'How trees recover'}[name]:{report:'Ten-year harvest',settings:'Storm settings',guide:'How storm recovery works'}[name]
  box.innerHTML=`<div class="rcDialog"><div class="head"><h2 id="rcTitle">${title}</h2>${small('close','Close dialog','x')}</div>
   ${severe?(name==='settings'?severeSettings(sim):name==='report'?severeReport(sim,current.year,btn):severeGuide()):
    name==='settings'?settings(sim):name==='report'?report(sim,current.year,btn):stormMethods(sim.years)+evidence()}
  </div>`
  if(!box.open)box.showModal()
  box.scrollTop=0
  if(name==='settings'){
   const apply=next=>{box.close();sim=next;setup(true)}
   if(severe)bindSevere(box,state,apply)
   else bindSettings(box,state,sim,apply)
  }
 }
 function click(e){
  const action=e.target.closest('[data-rc]')?.dataset.rc
  if(action==='back')onExit()
  if(action==='close'||e.target===box)box.close()
  if(action==='home')scene.control('home')
  if(action==='replay'){
   pause();elapsed=Math.max(0,(sim.year-1)*yearMs-650);paint();play()
  }
  if(['settings','guide','report'].includes(action))show(action)
  if(action==='csv'){
   if(severe)save('ulu-severe-scenario.csv',severeCSV(sim),'text/csv')
   else save('ulu-storm-recovery.csv',recoveryCSV(sim),'text/csv')
  }
 }
 view.onclick=box.onclick=click
 setup(autoplay&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
 // A wrapped wind reading can resize the field on compact phones.
 const observer=new ResizeObserver(()=>{measure();paint()})
 observer.observe($('rcView0'));observer.observe($('rcView1'))
 function inspect(side,id){
  pause()
  // A choice applies to the outcome at this year's end, not a transient gust.
  if(current.progress!=null){elapsed=trialTime(sim.year,sim.year);paint()}
  const updated=(value,key)=>{
   const s=sim.severe,care=structuredClone(s.care)
   if(value)care[id]={...care[id],...value}
   else if(care[id]){
    delete care[id][key]
    if(!Object.keys(care[id]).length)delete care[id]
   }
   const {year,years,height,edges,bearing,lossPct,spared,failed,replant}=s
   return severeTrial(state,sim.plan,{year,years,height,edges,bearing,lossPct,spared,failed,replant,care})
  }
  const save=(value,key)=>{
   sim=updated(value,key)
   renderedYear=0;layout();paint()
  }
  treeDialog({sim,year:current.year,id,side,trial:true,preview:(choice,key)=>updated(choice,key).rows[side],save:severe?save:null})
 }
 return {play,pause,redraw,inspect,position:()=>current.year+current.phase,
  seek(v){pause();elapsed=trialTime(v,sim.year);paint();playButton()},
  close(){
   observer.disconnect()
   pause()
   if(box.open)box.close()
   view.onclick=box.onclick=null
   view.hidden=true;view.replaceChildren();box.replaceChildren()
   $('keys').removeAttribute('title')
   field.setAttribute('aria-label',oldLabel)
   document.body.classList.remove('recovering')
  }
 }
}

function settings(sim){
 const {weather:w,field,plan,year,years}=sim,l=field.layouts[0]
 return `<form id="rcForm">
 <p>Test one planting twice. The trial keeps your planting dates and manual setback. It replaces any applied storm for this preview only.</p>
 <div class="rcFields">
  ${select('Planting','plan',['Layout A','Layout B'],plan)}
  ${select('Storm year','year',sequence(10).map(y=>'Year '+y),year,1)}
  ${select('Time to full yield','years',sequence(5).map(n=>n===1?'1 year':n+' years'),years,1)}
 </div>
 <h3>Windbreak</h3>
 <div class="rcBreak">
  <div class="rcEdges">${compass.map((name,i)=>`<label><input type="checkbox" name="edge" value="${i}" ${l.edges[i]?'checked':''}>${name}</label>`).join('')}</div>
  ${num('Height (m)','height',l.height,10,1)}
 </div>
 <small id="rcEdgeWarning" class="gold" hidden>Select at least one edge.</small>
 <h3>Wind source</h3>
 ${windFields(w)}
 <div class="dialogbar"><button type="submit" class="btn lime">Apply and watch</button><button type="button" data-rc="close" class="btn">Cancel</button></div>
 </form>`
}
function bindSettings(box,state,sim,apply){
 const form=box.querySelector('form'),fields=form.elements
 const num=name=>Number(fields.namedItem(name).value)
 const edges=()=>Array.from(form.querySelectorAll('[name=edge]'),el=>Number(el.checked))
 function sync(){
  syncWind(form)
  $('rcEdgeWarning').hidden=edges().some(Boolean)
  form.querySelector('[type=submit]').disabled=!edges().some(Boolean)
 }
 form.onchange=sync;sync()
 form.addEventListener('invalid',e=>{if(e.target.closest('details'))$('rcAssumptions').open=true},true)
 form.onsubmit=e=>{
  e.preventDefault()
  if(!edges().some(Boolean))return
  const weather=readWind(form,sim.weather)
  apply(experiment(state,num('plan'),{weather,edges:edges(),height:num('height'),year:num('year'),years:num('years')}))
 }
}

function report(sim,year,btn){
 const [a,b]=sim.rows,withRow=a[9].total,without=b[9].total
 const base=a.reduce((sum,row)=>sum+row.base,0),end=sim.year+sim.years
 const {weather:w,peak}=sim,l=sim.field.layouts[0]
 const d=withRow-without
 const source=w.event===2?'WeatherNext · Hone · Run '+(w.member+1):label(w)
 const issue=!a[sim.year-1].trees?'No trees were in the ground during this storm.':
  !peak.kt?'This wind sequence was calm.':!w.loss?'Loss at 30 kt is set to zero.':
  !w.reduction?'Maximum wind reduction is set to zero.':
  !base?'There is no harvest in this plan.':
  [a,b].every(rows=>rows[sim.year-1].base&&rows[sim.year-1].lb<.001)?'Both sides lost the full crop. This formula caps losses at 100% and assumes every tree survives. Try the severe storm test to explore replacement.':
  'Check when trees bear, which edges face the wind and whether treetops rise above the row.'
 return `<p>Layout ${'AB'[sim.plan]} · ${sides(l)} windbreak, ${l.height} m high<br>Year ${sim.year} · ${source} · Peak ${wind(peak.kt,peak.from)}</p>
 <h3>${d>.001?(d<.05?'Under 0.1 lb':lbs(d))+' more ʻulu over ten years':'Same ten-year harvest'}</h3>
 <p>${d>.001?`The storm and recovery cost ${lbs(base-withRow)} with the windbreak and ${lbs(base-without)} without it.`:issue}</p>
 <table class="rcReport"><thead><tr><th>Year</th><th>No storm</th><th class="a">With</th><th class="gold">Without</th><th>Saved</th></tr></thead>
 <tbody>${a.map((r,j)=>`<tr class="${j+1===year?'current':''} ${j+1===sim.year?'hit':''}"><td>${j+1}${j+1===sim.year?' *':''}</td><td>${fmt(r.base)}</td><td>${fmt(r.lb)}</td><td>${fmt(b[j].lb)}</td><td>${fmt(r.lb-b[j].lb)}</td></tr>`).join('')}</tbody>
 <tfoot><tr><td>Total</td><td>${fmt(base)}</td><td>${fmt(withRow)}</td><td>${fmt(without)}</td><td>${fmt(d)}</td></tr></tfoot></table>
 <small>* Storm year. All figures are pounds of ʻulu. Differences use unrounded values.</small>
 <p>In this scenario, the yield penalty reaches zero in year ${end}${end>10?', beyond the end of this chart':''}. Each tree returns to its age-based harvest. Fruit lost in previous years stays lost.</p>
 <p class="mini">The test assumes ${w.loss}% loss at 30 kt and up to ${w.reduction}% wind reduction. The no-storm column includes any manual setback. Your saved layouts stay unchanged.</p>
 <div class="dialogbar">${btn('csv','Export CSV','down','lime')+btn('settings','Settings','tune')+btn('guide','Methods','book')}</div>`
}
