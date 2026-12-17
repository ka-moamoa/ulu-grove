import {createElement,ArrowRight,Check,ChevronRight,Lock,BookOpen,List,Play,Download,MapPin,Sun,RotateCcw,X,NotebookPen,Columns2,ChartNoAxesCombined,Clock3,Trees} from 'lucide'
import {practiceSites,practiceResults,stormPractice} from './practice.js'
import {readings} from './courseReadings.js'
import {progressKey,copyKey,selfPage,fresh,restoreCourse,retry,ledger,journalText,download,clipSrc,esc,number as n,dollars as money} from './training.js'
import {makeScene} from './scene.js'
import {project,compass} from './fieldwork.js'
import {plannedStorm} from './recovery.js'
import {plannedFrame} from './planStorm.js'
import {trialFrame,yearMs,stormMs} from './time.js'
import {cells} from './model.js'
import {specs} from './species.js'

const $=id=>document.getElementById(id)
const appPath=selfPage(location.pathname),bookPath=appPath==='./play.html'?'course.html':'https://ka-moamoa.github.io/ulu-grove/course.html'
const icon=node=>createElement(node,{'aria-hidden':'true'}).outerHTML
const btn=(action,label,v='',cls='')=>`<button class="${cls}" data-do="${action}" data-value="${esc(v)}">${label}</button>`
const mainBtn=(action,label,v='')=>btn(action,label+icon(ArrowRight),v,'lime learnPrimary')
const row=(a,b)=>`<div class="learnRow"><span>${a}</span><b>${b}</b></div>`
const opts=(action,list,selected)=>`<div class="learnOpts">${list.map(([id,title,desc])=>btn(action,`<span>${title}${desc?`<small>${desc}</small>`:''}</span>${icon(id===selected?Check:ChevronRight)}`,id,id===selected?'on':'')).join('')}</div>`
const links=r=>r.links.map(l=>`<a href="${l.url}" target="_blank" rel="noreferrer">${l.title}</a>`).join(' · ')
const title=i=>readings[i-1].title
const removed=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const wins=['Time controls unlocked','Site details unlocked','Layout comparison unlocked','Water decision saved','Sun view unlocked','Scouting record saved','Companion crop saved','Saleable share saved','Buyer and price saved','Budget unlocked','Storm comparison recorded','Plan review complete']
const stages=[1,1,8,5,8,8,8,8,8,10,5,10]

export function learn(){
 document.title='Start Here · ʻUlu Grove'
 let c=fresh(),memory=false,restoreError=false
 try{const prev=localStorage.getItem(progressKey);if(prev)c=restoreCourse(prev)}catch{restoreError=true}
 let m=c.selected=Number.isInteger(c.selected)&&c.selected>=1&&c.selected<=Math.min(c.done+1,12)?c.selected:Math.min(12,c.done+1)
 const current=()=>m<=c.done?c.records[m-1]:c.choices
 let results,sim=null,side=1,year=1,lens='grove',target=null,playing=0,skip,focusAfter=false
 const root=document.querySelector('main'),canvas=$('field')
 const logo=document.querySelector('.logo').outerHTML
 root.insertAdjacentHTML('beforeend',`<div id="learnHUD">
  <div id="learnBar">
   <div class="learnBrand pane">${logo}<strong>ʻUlu Grove</strong><span>Start Here</span></div>
   <button id="lessonList" class="pane" data-do="list" aria-haspopup="dialog">${icon(List)} Lessons</button>
   <button class="pane" data-do="free">Free Play ${icon(ArrowRight)}</button>
  </div>
  <div id="learnYear" class="pane"></div>
  <svg id="learnMark" class="chart" aria-hidden="true"><polygon/></svg>
  <button id="learnSpot" data-do="spot" hidden></button>
  <section id="learnPanel" class="pane" aria-label="Guided practice"></section>
  <div id="learnDock" class="pane" aria-label="Unlocked tools"></div>
  <div id="learnToast" role="status" hidden></div>
  </div><dialog id="lessonDialog" aria-labelledby="learningTitle"></dialog>`)
 canvas.setAttribute('aria-label','Practice orchard. Drag to rotate. Each highlighted planting has a matching button.')
 const box=$('lessonDialog'),panel=$('learnPanel'),spot=$('learnSpot'),dock=$('learnDock')
 canvas.dataset.tutor='1'
 const scene=makeScene(canvas,hit,()=>{})
 scene.setLabels(point)
 const overflow=()=>{
  const more=$('moreSteps')
  if(more)more.hidden=panel.scrollHeight-panel.clientHeight<3
 }
 new ResizeObserver(()=>{root.style.setProperty('--panelHeight',panel.offsetHeight+'px');overflow()}).observe(panel)
 panel.addEventListener('scroll',overflow)
 new MutationObserver(overflow).observe(panel,{childList:true,subtree:true})
 new ResizeObserver(()=>{scene.resize()}).observe(canvas)
 let lastToast=0
 function toast(t){
  $('learnToast').hidden=false;$('learnToast').textContent=t
  clearTimeout(lastToast);lastToast=setTimeout(()=>$('learnToast').hidden=true,4300)
 }
 function persist(){
  c.selected=m
  try{localStorage.setItem(progressKey,JSON.stringify(c))}catch{if(!memory)toast('Storage unavailable. Download your field notes before leaving.');memory=true}
 }
 function modal(heading,body){
  box.innerHTML=`<div class="head"><h2 id="learningTitle">${heading}</h2><button aria-label="Close" data-do="close">${icon(X)}</button></div><div id="learnDialogBody">${body}</div>`
  for(const a of box.querySelectorAll('a[href^="./play.html"]'))a.setAttribute('href',a.getAttribute('href').replace('./play.html',appPath))
  if(!box.open)box.showModal()
  box.scrollTop=0
  box.querySelector('[data-do=close]').focus({preventScroll:true})
 }
 function close(){if(box.open)box.close()}
 box.addEventListener('close',()=>{if(!box.open)box.replaceChildren()})
 function load(){
  const choices=current()
  sim=null
  if(m===11&&choices.edge!=null){
   const state=stormPractice(choices,choices.edge,choices.seed)
   const data=project(state)
   sim=plannedStorm(state,data)
   results={state,data,site:practiceSites[choices.site]}
  }else results=practiceResults(choices)
 }
 function draw(y=year,t=0,storm=null){
  year=y
  const {state,data}=results,rec=data[side][year-1],sun=lens==='sun'
  scene.view({mode:lens,plan:side,split:.5,active:-1,editing:false,paired:false,tool:'inspect'})
  scene.update(data[0][year-1],data[1][year-1],state.site,state.field,null,null,results.site?.terrain??null,sun?{key:'sun',weights:rec.light.ground.map(h=>h/rec.light.hours)}:null)
  if(sim)scene.passage({...plannedFrame(sim,year,t,storm),markers:null})
  else if(t)scene.tween(data[0][year],data[1][year],t)
  $('learnYear').innerHTML=`<b>Year ${year}</b>${m>=3&&current().layout?`<span>Layout ${'AB'[side]}</span>`:''}<span>${storm!=null?'Storm':n(rec.lb)+' lb ʻulu'}</span>`
 }
 function resetView(){
  lens='grove';side=1
  year=m===1?(c.done||c.phase>=2?5:1):m===11?(c.done>=11||c.phase?6:4):stages[m-1]
  scene.control('home')
 }
 function point(){
  if(!target||playing)return
  const {id,high}=target,rect=canvas.getBoundingClientRect()
  const pos=scene.project(id,high||0)
  const mobile=innerWidth<=760,edge=mobile?66:panel.getBoundingClientRect().right+58
  const x=Math.max(edge,Math.min(innerWidth-70,pos[0]+rect.left))
  const y=Math.max(132,Math.min((mobile?panel.getBoundingClientRect().top:rect.bottom)-20,pos[1]+rect.top))
  spot.style.left=x+'px';spot.style.top=y+'px'
  const cell=cells[id]
  const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dz])=>{
   const [x,y]=scene.project({x:cell.x+2.47*dx,z:cell.z+2.47*dz},.16)
   return [x+rect.left,y+rect.top].join(',')
  })
  $('learnMark').querySelector('polygon').setAttribute('points',pts.join(' '))
 }
 function mark(id,label,active=false){
  const tree=results.data[side][year-1].details[id]
  const high=tree?.height?tree.height*.78:0
  target={id,high,active}
  spot.hidden=false;spot.disabled=!active
  spot.textContent=label;spot.classList.toggle('isTask',active)
  $('learnMark').removeAttribute('hidden')
  point()
 }
 function clearMark(){
  target=null;spot.hidden=true;$('learnMark').setAttribute('hidden','')
 }
 function hit(i){
  if(target?.active&&i===target.id)act('spot')
  else if(target?.active)toast('Tap the highlighted '+cells[target.id].label+' marker.')
  else if(i>=0){
   const a=results.data[side][year-1].details[i]
   toast(cells[i].label+' · '+(a?specs[a.kind].name+(a.kind==='ulu'?' · '+n(a.lb)+' lb':''):'Open ground'))
  }
 }
 function animate(from,to,finish){
  close();clearMark()
  if(removed()){finish();return}
  const start=performance.now(),event=!!sim
  const duration=event?5700:3400
  const end=()=>{cancelAnimationFrame(playing);playing=0;skip=null;finish()}
  skip=end
  panel.innerHTML=`<h2>${event?'Watch the east edge':'Watch C3 grow'}</h2><p>${event?'The wind arrives from the right in year 5. Watch what the windbreak shields.':'Each tree grows for four years before the first modeled harvest.'}</p><progress max="1" value="0" aria-label="Time lapse"></progress>${btn('skip','Show the result','','learnSub')}`
  dock.hidden=true
  function step(now){
   const u=Math.min(1,(now-start)/duration)
   if(u>=1){end();return}
   const t=event?trialFrame((from-1)*yearMs+u*((to-from)*yearMs+stormMs),5):{year:Math.floor(from+u*(to-from)),phase:(u*(to-from))%1}
   if(year!==t.year)draw(t.year,t.phase,t.progress)
   else if(event)scene.passage({...plannedFrame(sim,t.year,t.phase,t.progress),markers:null})
   else scene.tween(results.data[0][year],results.data[1][year],t.phase)
   panel.querySelector('progress').value=u
   playing=requestAnimationFrame(step)
  }
  playing=requestAnimationFrame(step)
 }
 function complete(text){
  if(c.done!==m-1)return
  c.log.push(text);c.records.push(structuredClone(current()))
  c.done=m;c.phase=0
  render()
 }
 function start(i){
  close();m=i;resetView();render()
 }
 function noteInput(){
  return `<label class="learnNote">Your field notes<textarea id="noteText" rows="3" maxlength="1800" placeholder="What would you check with a grower?">${esc(c.notes[m])}</textarea></label>`
 }
 function detail(){
  const r=readings[m-1]
  modal(r.title,`<p>${r.field}</p><p><a href="${bookPath}#module-${m}" target="_blank" rel="noopener">Open this workbook exercise</a></p>${noteInput()}<h3>Read before the visit</h3><p>${links(r)}</p><small>${memory?'Memory only. Save a copy before leaving.':'Saved in this browser. Leave out names and exact locations.'}</small><div class="lessonButtons">${btn('close','Back to the field','','lime btn')}${btn('notes','Save notes','','btn')}</div>`)
 }
 function list(){
  modal('Your lessons',`<p>${Math.min(c.done,10)} of 10 core lessons complete. Two optional sessions follow. This is independent practice based on <a href="https://gofarmhawaii.org/agorchard-courses/" target="_blank" rel="noreferrer">GoFarm Hawaiʻi topics</a>.</p>
  <div class="courseIndex">${readings.map((r,i)=>`${i===10?'<h3>Optional field exercises</h3>':''}<button data-do="jump" data-value="${i+1}" ${i>c.done?'disabled':''} class="${m===i+1?'on':''}"><b>${i+1}</b><span>${r.title}<small>${i<c.done?'Review':i===c.done?'Continue':'Unlocks after lesson '+i}</small></span>${icon(i<c.done?Check:i>c.done?Lock:ChevronRight)}</button>`).join('')}</div>
  <div class="lessonButtons">${btn('notes',icon(Download)+' Save notes','','btn')}${btn('export','Save lesson '+m+' plan','','btn')}${btn('redo','Start over',1,'btn')}</div>
  <p><a href="${bookPath}" target="_blank" rel="noopener">Open the field workbook</a> · <a href="https://gofarmhawaii.org/gofarm-training-program/" target="_blank" rel="noreferrer">GoFarm training</a></p>
  <small>Course progress and practice choices stay in this browser. Free Play has separate storage.</small>`)
 }
 function cashFlow(){
  const rows=practiceResults(current()).cash[1],a=ledger(rows)
  modal(m>=11?'Original B · Before storm test':'Cash flow · Layout B',`<p>All crops, sample rates, dollars. The largest year-end gap is ${money(a.reserve)}${a.year?' in year '+a.year:''}. Monthly bills can require more cash.</p>
  <div class="scrollCash"><table><thead><tr><th>Year</th><th>Sales</th><th>Costs</th><th>Net</th><th>Balance</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r.year}</td><td>${money(r.sales)}</td><td>${money(r.costs)}</td><td>${money(r.net)}</td><td>${money(r.cumulative)}</td></tr>`).join('')}</tbody></table></div>
  <p>Includes ${n(a.hours)} hours of labor. Check rent, overhead, loan payments and buyer terms before treating this as a farm budget.</p>
  <div class="lessonButtons">${btn('close','Return','','btn lime')}${btn('notes','Save notes','','btn')}</div>`)
 }
 function notes(){
  let text=journalText(c,readings,practiceResults(c.choices).cash[1])
  if(c.notes[c.done+1])text+='\nField note in progress · '+c.notes[c.done+1]
  download('ulu-grove-learning-journal.txt',text)
 }
 function explain(t){
  $('learnFeedback').textContent=t
  $('learnFeedback').scrollIntoView({block:'nearest'})
 }
 function help(){
  const key=['',c.phase===0?'plant':c.phase===1?'grow':'lessons','site','lane','water','prune',c.phase?'note':'scout','sun','harvest','rate',c.phase?'cash':'rate',c.phase?'swap':'storm','note'][m]
  const hints={
   plant:'Tap the lime C3 marker. The highlighted square is five metres across.',
   grow:'Press Grow to year 5. Watch one tree reach its first harvest.',
   site:'Tap a town name to place this practice orchard at that example pin.',
   lane:'Choose how to use D3 in B. The other choice will be in A.',
   water:'The demo assumes reliable flow. Select the bed that fits your own water plan.',
   prune:'Tap Prune C3 to see how the smaller crown changes light and fruit.',
   scout:'Select the marker on C3 to read the crew’s report.',
   note:'Use Field task to record observations. In the final review, write your revision in the lesson itself.',
   sun:'Choose Sun in the tools below. Yellow means more ground light. Select Continue to return.',
   harvest:'Choose the share of harvested fruit you can sell. Use the numbers as examples only.',
   rate:'Tap the number to edit it, then use the green button to calculate. The same gesture works for price and wages.',
   cash:'Choose View all ten years. Compare costs and sales, then look for the lowest running balance.',
   storm:'Tap an edge to replay the storm. Watch the row on the side facing the wind.',
   swap:'Use Show A or Show B to switch between layouts. Your planting choices stay the same.',
   lessons:'Open Lessons to revisit decisions, save a plan or see which tools unlock next.'
  }
  const extra=['','Choose one goal for the early years.','Use the lower June rainfall value.','Switch layouts to compare the same square.','A loʻi needs a reliable source and a way for water to leave.','Tap C3 to try one pruning rule. Look at the bed beside it.','Tap the C3 flag and record observations before guessing a cause.','Choose a crop to see the light it would receive at D4.','Multiply harvested pounds by the fraction you can sell.','Pick a buyer and try a price per pound sold.','Charge for your time. Look for a negative balance in the early years.','The wind moves from east to west. Try a barrier on the incoming side.','Name a change and an observation you could use to test it.']
  const clip=key,text=hints[key]
  modal('Show me',`<p>${m===1&&c.phase<2?'':extra[m]}</p><video controls muted playsinline loop ${removed()?'':'autoplay'} src="${clipSrc(clip)}" aria-label="${esc(text)}"></video><p>${text}</p>${btn('close','Try it','','btn lime')}`)
 }

 function prompt(){
  const q=current(),p=c.phase,s=results.site
  switch(m){
   case 1:
    if(!p){
     mark(18,'Plant ʻulu · C3',true)
     return '<p>Four ʻulu trees are already growing. Tap C3 to plant your own breadfruit tree beside the ʻuala bed.</p><small>Practice plot · 40 × 30 m on Hawaiʻi Island</small>'
    }
    if(p===1){
     mark(18,'C3 · Planted')
     return `<p>Your tree is in the ground. When can you count on a first crop? Watch the next four years.</p><button class="lime learnPrimary" id="growCrop" data-do="grow">${icon(Play)} Grow to year 5</button>`
    }
    mark(18,'C3 · 5 lb')
    return `<p>C3 has its first <b>5 lb</b> in year 5. The five trees together give 25 lb in this example. What do you want this farm to do while the trees grow?</p>${opts('goal',[['Food','Grow food for home'],['Income','Earn early income'],['Habitat','Build shade and habitat']])}`
   case 2:
    if(!p)return `<p>Try the same trees at one of two real map pins. These are long-term averages. Pick your practice site.</p>${opts('site',Object.entries(practiceSites).map(([k,s])=>[k,s.name,n(s.rain)+' mm rain per year · '+n(s.elevation)+' m elevation']))}`
    return `<p>You chose ${s.name}. Both soils are mapped as well drained. Which place has less rain to rely on in June?</p>${opts('rain',[['wet','Laupāhoehoe','202 mm in June'],['dry','Nāʻālehu','32 mm in June']])}<small>UH rainfall averages, 1978–2007. Check seasonal water access on site.</small>`
   case 3:
    mark(19,'D3 · 5 × 5 m')
    return `<p>The access lane stops short at D2. Use D3 for one more tree or extend the lane for a harvest cart.</p>${opts('layout',[['lane','Extend the lane','Keep 25 m² clear'],['tree','Plant another ʻulu','Check access when the crown fills in']])}<small>Your choice goes in B. Try the alternative in A.</small>`
   case 4:
    mark(20,'E3 · Bed')
    if(!p)return `<p>${s.name} averages ${n(s.rain)} mm of rain a year. Before planning a flooded loʻi at E3, what else do you need?</p>${opts('water',[['rain','Annual rainfall and a low spot'],['flow','Reliable flow, permission and an outlet']])}`
    return `<p>Choose a practice bed. A loʻi assumes a level terrace with cool water moving through an ʻauwai. You still need to check the site.</p>${opts('bed',[['kalo','Loʻi kalo','Assume a verified water supply for this exercise'],['uala','ʻUala','Use a drained bed and plan irrigation']])}`
   case 5:{
    const tree=results.data[1][7].details[18]
    mark(18,p?'C3 · Pruned':'Prune C3',!p)
    if(!p)return `<p>The tree at C3 is ${n(tree.height)} m tall. Tap <b>Prune C3</b> to try a smaller crown in year 8. Watch the ʻuala bed at B3, just to its left.</p>${row('C3 fruit',n(tree.lb)+' lb')}${row('B3 sunlight',n(results.data[1][7].details[17].sun)+' h/day')}`
    return `<p>The cut lowers C3 to ${n(tree.height)} m. What did better access and more light cost this year?</p>${row('C3 fruit','125 → '+n(tree.lb,2)+' lb')}${row('B3 sunlight',n(practiceResults({...q,cut:false}).data[1][7].details[17].sun)+' → '+n(results.data[1][7].details[17].sun)+' h/day')}${opts('cutcheck',[['same','No change in harvest'],['less','Less fruit at C3']])}`
   }
   case 6:
    mark(18,p?'C3 · Check leaves':'Inspect C3',!p)
    if(!p)return '<p>On a practice scouting walk, a crew member flags a change at C3. Tap the tree to read their observation.</p><small>This is a scouting exercise. The game doesn’t simulate disease.</small>'
    return `<p>The note says “brown patches on three lower leaves at C3 after rain.” What is the best next entry in your field log?</p>${opts('scout',[['diagnose','Assume the entire orchard has the same disease'],['record','Record date and location, photograph leaves and compare nearby trees']])}`
   case 7:
    mark(27,'D4 · Understory')
    return `<p>What could grow beside the ʻulu? Try one companion crop at D4. Check its light as the canopy closes.</p>${opts('crop',[['cacao','Cacao','Example light target · 4 h/day'],['maia','Maiʻa','Example light target · 6 h/day']])}<small>These targets are planning assumptions. Verify local needs with a grower.</small>`
   case 8:
    if(!p)return `<p>A buyer wants mature, firm breadfruit. A few fruit show pest damage. Which lot would you prepare for pickup?</p>${opts('grade',[['clean','Sound fruit that meets the buyer’s grade','Set rejects aside and keep a lot record'],['total','Every pound from the trees','Count the entire harvest as a sale']])}`
    return `<p>Layout B produces ${n(results.data[1][7].lb,2)} lb of ʻulu in year 8. Choose a share you expect to sell after sorting and losses.</p>${opts('sold',[[80,'80% sold'],[90,'90% sold']])}<small>This budget uses one sold percentage for all crops. Verify each buyer’s requirements.</small>`
   case 9:
    if(!p)return `<p>You have about ${n(results.cash[1][7].sold)} lb of saleable ʻulu in year 8. Choose a buyer to interview.</p>${opts('buyer',[['Processor','Processor','Ask about grade, volume and delivery days'],['Market','Farmers market','Ask about stall costs, staffing and unsold fruit']])}`
    return `<p>${q.buyer} · Try a price per pound sold. This is a hypothetical deal. Check transport, fees and when you’ll be paid.</p>${numeric('price','Price per lb ($)',2,.01,'Estimate sales')}`
   case 10:
    if(!p)return `<p>Include your own time. Your plan uses ${n(ledger(results.cash[1]).hours)} hours over the decade. What should each hour cost?</p>${numeric('wage','Hourly labor ($)',22,.01,'Run the budget')}`
    return `${cashSummary()}<p>Which figure tells you how much cash you may need before the farm pays for itself?</p>${opts('finance',[['sales','Total sales'],['gap','Largest running shortfall']])}${btn('cash','View all ten years','','learnSub')}`
   case 11:
    if(!p)return `<p>Copy B into two trials. A stays open. Choose an edge for one 8 m windbreak in B. A simulated 110-knot wind arrives from the east in year 5.</p><div class="edgeLearn">${compass.map((edge,i)=>btn('edge',edge,i,'btn')).join('')}</div><small>North is up. Same draw in both layouts. This custom wind ignores local gust and soil differences.</small>`
    return `<p>${compass[q.edge]} edge · Draw ${q.seed}. Compare the two outcomes. A surviving tree can still lose fruit.</p>${stormRows()}<div class="lessonButtons">${btn('newseed','New draw','','btn')}${btn('edgeReset','Move row','','btn')}</div>${mainBtn('recordStorm','Record this test')}`
   case 12:
    return `<p>Your goal was ${esc(q.goal.toLowerCase())}. The 0.30-acre block has a modeled 10-year balance of ${money(ledger(results.cash[1]).net)}. <a href="${bookPath}#acre" target="_blank" rel="noopener">Sketch one acre</a> and <a href="${bookPath}#cash" target="_blank" rel="noopener">budget a year</a> with a grower.</p>
     <form data-form="revision"><label class="learnNote">What would you change, and what field evidence would help you decide?<textarea required rows="3" id="revision" maxlength="900" placeholder="I would change… because…">${esc(c.draft)}</textarea></label>
     <button class="lime learnPrimary">Save my revision ${icon(Check)}</button></form>`
  }
 }
 function numeric(k,label,v,step,text){
  return `<form data-form="${k}"><label class="learnInput">${label}<input aria-label="${label}" id="rateValue" type="number" required min="0" max="100000" step="${step}" inputmode="decimal" value="${esc(c.inputs?.[k]??v)}"></label><button class="lime learnPrimary">${text} ${icon(ArrowRight)}</button></form>`
 }
 function cashSummary(){
  const a=ledger(results.cash[1])
  return row('10-year sales',money(a.sales))+row('Costs incl. labor',money(a.costs))+row('Net · all crops',money(a.net))+row('Largest year-end gap',money(a.reserve))
 }
 function stormRows(){
  const rows=results.data,loss=r=>r[4].outcomes.filter(o=>o?.lost).length
  return row('A · no row / B · one row','A / B')+row('Trees lost in year 5',rows.map(loss).join(' / '))+row('Year 6 fruit (lb)',rows.map(r=>n(r[5].lb)).join(' / '))+row('10-year fruit (lb)',rows.map(r=>n(r[9].total)).join(' / '))
 }
 function endCard(){
  const next=m===12?'Save my field notes':m===10?'Try a storm':m===11?'Review the plan':title(m+1)
  const summary=m===10?cashSummary():m===11?stormRows():''
  const extra=m===10?`<p>Core lessons complete. Bring your figures to a coach.</p><div class="lessonButtons">${btn('cash','Cash flow','','btn')}${btn('notes','Save notes','','btn')}</div>`:
   m===12?`<p>Take your notes and plan to the <a href="${bookPath}#acre" target="_blank" rel="noopener">one-acre exercise</a>.</p>${btn('free','Try this orchard in Free Play','','btn')}`:''
  return `<p>${esc(c.log[m-1])}</p>${summary}
   <div class="unlocked">${icon(Check)}${wins[m-1]}</div>
   ${m<c.done?mainBtn('jump',c.done===12?'Back to final review':'Resume lesson '+(c.done+1),Math.min(12,c.done+1)):m===12?mainBtn('notes',next):mainBtn('next',next)}${extra}
   <div class="underRow">${btn('redo','Retry lesson',m,'learnSub')}${btn('detail',icon(NotebookPen)+' Field task','','learnSub')}</div>`
 }
 function tools(){
  const tool=(k,l,i)=>btn(k,icon(i)+`<span>${l}</span>`,'','learnTool')
  const t=[tool('home','View',RotateCcw)]
  if(c.done>=1)t.push(tool('time','Time',Clock3))
  if(results.site&&c.done>=2)t.push(tool('siteInfo','Site',MapPin))
  if((m>=3&&c.done>=3)||m===11)t.push(tool('swap','Show '+(side?'A':'B'),Columns2))
  if(m>=5&&c.done>=5)t.push(lens==='sun'?tool('sun','Grove',Trees):tool('sun','Sun',Sun))
  if(m>=10&&c.done>=10)t.push(tool('cash','Budget',ChartNoAxesCombined))
  dock.innerHTML=t.join('');dock.hidden=c.done===0
  for(const b of dock.querySelectorAll('button'))b.title=b.textContent
 }
 function render(){
  clearMark();load();draw()
  const r=readings[m-1],done=c.done>=m
  const text=done?endCard():prompt()
  panel.innerHTML=`<div class="learnTitle"><h2 tabindex="-1">${r.title}</h2></div>
   <div class="learnProgress"><progress value="${m<=10?Math.min(c.done,10):c.done-10}" max="${m<=10?10:2}"></progress><span>${m<=10?'Lesson '+m+' of 10':'Optional '+(m-10)+' of 2'}</span><button hidden id="moreSteps" data-do="scroll">More below ↓</button></div>
   ${text}<div role="status" id="learnFeedback"></div>
   ${done?'':`<div class="underRow">${btn('help',icon(Play)+' Show me','','learnSub')}${btn('detail',icon(BookOpen)+' Field task','','learnSub')}</div>`}`
  panel.scrollTop=0
  $('lessonList').innerHTML=icon(List)+' Lessons'
  tools();persist()
  if(focusAfter)panel.querySelector('h2').focus({preventScroll:true})
 }

 function free(){
  let existing=false
  try{existing=!!localStorage.getItem(copyKey)}catch{}
  modal('Move into Free Play',`<p>You can now use every tool. Start with the same trees and year.${sim?' This copy includes the storm trial.':''} Your lessons and your regular field stay separate.</p>
   ${existing?'<a class="btn lime freeLink" href="./play.html?practice=1">Resume my practice copy</a>':''}
   ${mainBtn(existing?'confirmCopy':'copy',existing?'Make a fresh practice copy':'Use this orchard')}
   <a class="btn freeLink" href="./play.html">Open my regular Free Play field</a>
   <p>Use <b>Start Here</b> in the upper left to resume your lesson. Edits in Free Play won’t change your course work.</p>${btn('close','Stay in this lesson','','learnSub')}`)
 }
 function handoff(){
  const snapshot={state:results.state,year,plan:side,tip:true}
  try{
   localStorage.setItem(copyKey,JSON.stringify(snapshot))
   location.href=appPath+'?practice=1'
  }catch{
   modal('Save a copy first',`<p>Local storage is unavailable. Save the practice plan, open Free Play and choose Save → Open plan to bring it in.</p>${btn('export','Save plan','','btn lime')} <a href="./play.html">Open Free Play</a>`)
  }
 }
 function changePhase(p){
  c.phase=p;resetView();render()
 }
 function testStorm(edge,seed){
  Object.assign(c.choices,{edge,seed});load();side=1;lens='grove';scene.control('home')
  draw(4)
  animate(4,6,()=>changePhase(1))
 }
 function act(action,v){
  const q=c.choices
  if(playing){if(action==='skip')skip();else if(action==='free'||action==='list'){skip();act(action,v)}return}
  switch(action){
   case 'scroll':panel.scrollTop+=panel.clientHeight*.7;return
   case 'help':return help()
   case 'list':return list()
   case 'close':return close()
   case 'free':return free()
   case 'confirmCopy':return modal('Replace your practice copy?',`<p>Any Free Play edits in that copy will be replaced. The regular field and lesson notes stay as they are.</p>${mainBtn('copy','Replace practice copy')}${btn('free','Go back','','learnSub')}`)
   case 'copy':return handoff()
   case 'notes':return notes()
   case 'export':return download('ulu-grove-practice.json',JSON.stringify(results.state,null,2),'application/json')
   case 'jump':if(+v<=c.done+1)return start(+v);return
   case 'redo':return modal('Retry from lesson '+v+'?',`<p>This reopens the decision and clears later course results. Field notes and both Free Play saves stay intact.</p>${mainBtn('reset','Retry from here',v)}${btn('close','Cancel','','learnSub')}`)
   case 'reset':retry(c,+v-1);c.inputs={};c.draft='';return start(+v)
   case 'next':return start(m+1)
   case 'detail':return detail()
   case 'home':scene.control(lens==='sun'?'above':'home');return
   case 'time':return modal('Visit a year',`<p>Explore the current planting. Return to the lesson year to continue the task.</p><div class="yearLearn">${Array.from({length:10},(_,i)=>btn('year',i+1,i+1,'btn'+(i+1===year?' on':''))).join('')}</div>${btn('back','Return to lesson year','','btn lime')}`)
   case 'year':close();draw(+v);preview();return
   case 'sun':lens=lens==='sun'?'grove':'sun';scene.control(lens==='sun'?'above':'home');draw();preview();return
   case 'swap':side=1-side;draw();preview();return
   case 'back':close();resetView();render();return
   case 'cash':return cashFlow()
   case 'siteInfo':{
    const s=results.site
    return modal(s.name,`<p>Practice pin · Hawaiʻi Island</p>${row('Rain per year',n(s.rain)+' mm')}${row('Elevation',n(s.elevation)+' m')}${row('Grade',n(s.grade)+'%')}${row('Mapped soil',s.drainage)}${row('Strong winds often from',s.wind)}
    <p>Wind direction is the most common in the strongest tenth of archived regional model samples. Check it on the ground. ${s.boundary?'This pin is near a soil map boundary.':''}</p><p><a href="https://github.com/ka-moamoa/ulu-grove/tree/main/atlas" target="_blank" rel="noreferrer">Maps and sources</a></p>${btn('close','Return','','btn lime')}`)
   }
   case 'spot':
    if(!target?.active)return
    if(m===1)q.planted=true
    if(m===5)q.cut=true
    return changePhase(1)
   case 'grow':return animate(1,5,()=>changePhase(2))
   case 'goal':
    q.goal=v
    return complete(v+' is your goal. C3 starts with four years of care before its first 5 lb in this example. '+({Food:'Plan something to eat between the rows.',Income:'Find a crop or another source of cash for those years.',Habitat:'Check how the canopy changes the ground below.'})[v])
   case 'site':q.site=v;return changePhase(1)
   case 'rain':
    if(v!=='dry')return explain('Compare the June numbers. The smaller one means less rainfall in that month.')
    return complete('Nāʻālehu averages 32 mm in June. You chose '+results.site.name+'. '+(q.site==='dry'?'Its annual rain falls below the Co-op’s example range for ʻulu. Check water supply and cost before planting.':'Check runoff on the sloping site, even with well-drained soil.')+' The yield table assumes suitable conditions at either pin.')
   case 'layout':{
    q.layout=v
    const [a,b]=practiceResults(q).data.map(r=>r[9])
    return complete((v==='tree'?'B adds an ʻulu and A extends the lane.':'B extends the lane and A adds an ʻulu.')+' The tree adds '+n(Math.abs(a.total-b.total))+' lb over ten years at the benchmark. The lane keeps 25 m² clear. Tap Show A below to compare.')
   }
   case 'water':
    if(v!=='flow')return explain('A wet spot can hold stagnant water. Trace a dependable inlet and outlet and check permission first.')
    return changePhase(1)
   case 'bed':
    q.bed=v
    return complete(v==='kalo'?'E3 now holds a 4 × 4 m loʻi. The game assumes flowing water. Walk the ʻauwai and check the slope, outlet and dry-season supply before committing.':'You reserved E3 for ʻuala. Check soil drainage, planting material and moisture on the site before setting the planting month.')
   case 'cutcheck':
    if(v!=='less')return explain('Compare the fruit at C3 before and after the cut. The model takes 15% off in year 8.')
    return complete('The example cut costs 18.75 lb this year. B3 gains light and C3 is easier to reach. Check next year’s growth before choosing a pruning schedule.')
   case 'scout':
    if(v!=='record')return explain('A symptom alone can have several causes. Collect evidence and check nearby trees before seeking a diagnosis.')
    q.scout='C3'
    return complete('C3 · Three lower leaves show brown patches in the exercise. Compare the location, pattern and timing with nearby trees. Ask Extension or a grower to review your notes before acting.')
   case 'crop':{
    q.crop=v
    const r=practiceResults(q).data[1],hours=r[7].details[27].sun,sp=specs[v]
    return complete(sp.name+' at D4 gets '+n(hours)+' modeled clear-sky hours per day at crop height in year 8. The practice minimum is '+sp.sun+' h. '+(hours<sp.sun?'Try a brighter spot.':'Check heat and seasonal shade too.')+' Sun shows light at ground level.')
   }
   case 'grade':
    if(v!=='clean')return explain('Total pounds include rejects. Set aside damaged fruit and confirm handling and food safety requirements with the buyer.')
    return changePhase(1)
   case 'sold':{
    q.sold=+v
    const r=practiceResults(q)
    return complete('At '+v+'% sold, '+n(r.data[1][7].lb)+' lb harvested in year 8 becomes '+n(r.cash[1][7].sold)+' lb of ʻulu for sale. Track harvest date, rejects, grade and delivery for each lot.')
   }
   case 'buyer':q.buyer=v;return changePhase(1)
   case 'price':
    q.price=+v
    return complete(q.buyer+' scenario · '+n(results.cash[1][7].sold)+' lb × $'+q.price.toFixed(2)+' per lb gives about '+money(results.cash[1][7].sold*q.price)+' in year 8 ʻulu sales, before costs. Confirm the assumed volume and price with a buyer.')
   case 'wage':q.wage=+v;return changePhase(1)
   case 'finance':{
    if(v!=='gap')return explain('Sales leave out expenses. Look at the lowest running balance to see how much funding might be needed.')
    const a=ledger(results.cash[1]),b=ledger(practiceResults({...q,wage:q.wage+1}).cash[1])
    return complete('At $'+q.wage.toFixed(2)+'/h, the 10-year balance is '+money(a.net)+'. Adding $1/h lowers it by '+money(a.net-b.net)+'. Allow for earlier bills and check fixed costs, debt and land rent.')
   }
   case 'edge':return testStorm(+v,q.seed||1)
   case 'newseed':return testStorm(q.edge,q.seed%999999+1)
   case 'edgeReset':delete q.edge;return changePhase(0)
   case 'recordStorm':{
    const [a,b]=results.data
    const diff=b[9].total-a[9].total
    const change=Math.abs(diff)<.05?'Both harvests match. A row still costs time and materials. Which edge faces this wind?':'B gave '+n(Math.abs(diff))+' lb '+(diff>0?'more':'less')+' in this run.'
    return complete(compass[q.edge]+' row · Draw '+q.seed+'. '+change+' Lesson 12 returns to the original plan.')
   }
   case 'revision':q.revision=v;c.draft='';return complete(v)
  }
 }
 function preview(){
  clearMark();tools()
  const r=results.data[side][year-1]
  const message=lens==='sun'?'Yellow shows more direct light at ground level. Compare your crop’s height before interpreting shade.':sim?'A is open. B has a row on the '+compass[current().edge].toLowerCase()+' edge.':'This view leaves your planting decisions unchanged.'
  const stats=sim?stormRows():row('ʻUlu harvest',n(r.lb)+' lb')+row('Crown cover',n(r.cover)+'%')+row('Open bed area',n(r.open)+' of '+r.area+' m²')
  panel.innerHTML=`<h2>Layout ${'AB'[side]} · Year ${year}</h2><p>${message}</p>${stats}${mainBtn('back',m<=c.done?'Back to my result':'Continue lesson '+m)}`
  panel.scrollTop=0
 }
 function handle(e){
  const button=e.target.closest('button[data-do]')
  if(!button)return
  e.preventDefault()
  focusAfter=e.detail===0
  act(button.dataset.do,button.dataset.value)
 }
 $('learnHUD').addEventListener('click',handle);box.addEventListener('click',handle)
 root.addEventListener('input',e=>{
  if(e.target.id==='rateValue'){
   c.inputs??={};c.inputs[e.target.form.dataset.form]=e.target.value;persist()
  }
  if(e.target.id==='noteText'){c.notes[m]=e.target.value;persist()}
  if(e.target.id==='revision'){c.draft=e.target.value;persist()}
 })
 panel.addEventListener('submit',e=>{
  e.preventDefault()
  const action=e.target.dataset.form
  const v=action==='revision'?$('revision').value.trim():$('rateValue').valueAsNumber
  if(v==='')return explain('Write one change and a way to check it.')
  act(action,v)
 })
 window.addEventListener('pageshow',e=>{if(e.persisted){close();render()}})
 resetView();render();$('loading').hidden=true
 if(restoreError)toast('The previous lesson record could not be loaded. Your Free Play plans are separate.')
}
