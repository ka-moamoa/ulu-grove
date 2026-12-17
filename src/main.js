import {playModes,controlHelp} from './handoff.js'
import {copyKey} from './training.js'
import {birding} from './birdUI.js'
import {lessonField,startLesson} from './lesson.js'
import {plannerHTML,bindPlanner,palette,sunLegend,siteChecks} from './planner.js'
import {forestExample,colors,siteAdvice} from './orchard.js'
import {layers,specs,isCrown} from './species.js'
import {plantAt} from './model.js'
import {openMap,loadSiteData,getSite,sitePanels,preview,sources,locationReport} from './placeUI.js'
import {proposal,near,distance} from './siteData.js'
import {fieldPanels,impactDialog,compareText,research,locationMap,region} from './fieldUI.js'
import {useScreen,sites,start,edgeTrial,naalehuExample,restore,project,results,sampleSeries,peakIndex,paddock,compass,card,frameImpact} from './fieldwork.js'
import {Fence,createElement,MapPin,Trees,Layers,Columns2,Save,BookOpen,Shovel,ChevronsLeftRight,Map,Mountain,RotateCw,Plus,Minus,Scan,Trophy,SlidersHorizontal,ChartNoAxesCombined,RotateCcw,Play,Pause,ArrowRight,ArrowLeft,ArrowLeftRight,X,Check,Leaf,MousePointer2,Undo2,Eraser,Copy,Wind,Sun,Droplets,Download,Upload,Move,ChevronRight,TreeDeciduous,Blend} from 'lucide'
import {names,varieties,months,zoneNames,entry,cells,windowFor,loiCount,defaults,siteDemo} from './model.js'
import {makeScene} from './scene.js'
import {guideSections} from './guide.js'
import {advance,rates,snapshot,stepYear,yearMs,trialFrame,trialTime,stormMs} from './time.js'
import {openTrial} from './stormTrial.js'
import {treeDialog} from './treeCare.js'
import {cellNote} from './patchUI.js'
import {riskDefaults,patchField} from './stormRisk.js'
import {placeExample,windExample,riskExample,clusterExample} from './windScenario.js'
import {plannedStorm,passage} from './recovery.js'
import {planDialog,bindPlan,compareMarkup,measurePair,plannedFrame,paintStorm,stormReport} from './planStorm.js'
const icons={fence:Fence,pin:MapPin,trees:Trees,layers:Layers,split:Columns2,save:Save,book:BookOpen,shovel:Shovel,slide:ChevronsLeftRight,map:Map,view:Mountain,turn:RotateCw,plus:Plus,minus:Minus,home:Scan,goal:Trophy,tune:SlidersHorizontal,report:ChartNoAxesCombined,reset:RotateCcw,play:Play,pause:Pause,arrow:ArrowRight,switch:ArrowLeftRight,x:X,check:Check,kalo:Droplets,uala:Leaf,inspect:MousePointer2,undo:Undo2,erase:Eraser,copy:Copy,wind:Wind,sun:Sun,wet:Droplets,down:Download,open:Upload,move:Move,next:ChevronRight,ulu:TreeDeciduous,circles:Blend}
const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)]
icons.back=ArrowLeft
const ic=k=>createElement(icons[k],{'aria-hidden':'true'}).outerHTML
const f=(v,d=0)=>v.toLocaleString('en-US',{maximumFractionDigits:d})
const L=i=>'AB'[i],selected=(a,b)=>a===b?' selected':''
const button=(act,text,icon,classes='')=>`<button type="button" class="btn ${classes}" data-action="${act}">${icon?ic(icon):''}${text}</button>`
const row=(label,x)=>`<div class="stat"><span>${label}</span><b>${x}</b></div>`
const select=(label,key,values,val,offset=0)=>`<label class="row">${label}<select data-prop="${key}">${values.map((v,i)=>`<option value="${i+offset}"${selected(i+offset,val)}>${v}</option>`).join('')}</select></label>`
const link=(url,label)=>`<a href="${url}" rel="noopener noreferrer" target="_blank">${label}</a>`
const guideLink=link('https://ulu.coop/cultivars','Co-op yield table'),calLink=link('https://ulu.coop/co-crop-management-calendar','Co-op calendar')
const yearOptions=Array.from({length:10},(_,i)=>'Year '+(i+1))
const colours=['#e3efd9','#ffac50','#64d6ff','#ffdd6e']
const dot=(n,label)=>`<div><i class="dot" style="background:${n}"></i>${label}</div>`
const query=new URLSearchParams(location.search)
const lesson=query.get('lesson')==='storm'
const copyMode=!lesson&&query.get('practice')==='1'
let intro=false
let classroom
const trial=query.get('trial')==='edges'
const windDemo=!trial&&query.get('example')==='wind'
const riskDemo=!trial&&query.get('example')==='risk'
const clusterDemo=!trial&&query.get('example')==='patches'
const placeDemo=!trial&&query.get('example')==='place'
const forestDemo=!trial&&query.get('example')==='forest'
const example=forestDemo||placeDemo||clusterDemo||riskDemo||windDemo||!trial&&query.get('example')==='naalehu'
function newField(){
 const d=start()
 d.field.weather.auto={...riskDefaults}
 return d
}
let solarMonth=-1
const initialField=lesson?lessonField:forestDemo?()=>forestExample(placeExample):trial?edgeTrial:placeDemo?placeExample:clusterDemo?clusterExample:riskDemo?riskExample:windDemo?windExample:example?naalehuExample:newField
let state=initialField(),history=[],scene,data,mode='grove',year=8,plan=0,active=-1,tool='inspect',editing=false,split=.5,notice,modal='',move=-1,baseYear=1,baseV=0,aim=0
let playing=false,phase=0,rate=1,timer,lastTick,yearStep=0
let profile=null,fetching=false,layer=null
let recovery=null,returnHash=''
let scheduled=null,progress=null,rects=null
const paired=()=>mode==='split'&&!!scheduled&&!recovery
const siteMode=()=>mode==='site'&&!!profile&&!editing
const labMode=()=>mode==='pasture'||mode==='storms'||siteMode()
function syncProfile(){
 const w=state.field.weather
 profile=getSite(w.pin)
 if(!w.pin||profile||fetching)return
 fetching=true
 loadSiteData().then(()=>{
  const p=state.field.weather.pin
  profile=getSite(p)
  if(p&&!profile){
   if(state.field.weather.event>=4)state.field.weather.event=0
   clearPin(state.field.weather);store();recalc()
   signal('Saved point outside mapped land. Choose a new pin.')
  }
  draw()
  if($('planChecks'))$('planChecks').innerHTML=siteChecks(data[plan][year-1],profile)
 }).catch(()=>signal('Site layers unavailable. Reopen the map to retry.')).finally(()=>fetching=false)
}
function applySite(p,ground){
 const w=state.field.weather
 const demo=siteDemo(),wasDemo=!w.pin&&state.site.every((v,i)=>v===demo[i])
 change(()=>{
  w.pin=p.pin
  w.ground=ground
  if(wasDemo)state.site=Array(48).fill(0)
  if(!w.apply){
   w.station=sites.map((s,i)=>[distance(s,p.pin),i]).sort((a,b)=>a[0]-b[0])[0][1]
   w.grid=0
   w.event=w.event===1||w.event===5?5:4
   w.auto??={...riskDefaults}
  }
  if(w.auto?.seed)useScreen(w)
 })
 setMode('site')
 if(w.apply)signal(w.mapped?'Storm updated with this terrain. '+(w.event<4?'Your selected wind source stays active.':'Both layouts share the same wind.'):'Storm settings kept. Choose Probability by exposure for the terrain test.')
}
function clearPin(w){
 if(w.mapped)delete w.auto.patches
 delete w.pin;delete w.ground;delete w.mapped
}
function chooseLocation(){
 stop()
 const d=$('atlas')
 if(!d.open)openMap(state.field.weather.pin,ic,applySite)
}

let frames,frame=0,running=false,loop,lastSource='',lastPins='',prevMode=''
const key=copyMode?copyKey:forestDemo?'ulu-grove:forest:v1':trial?'ulu-grove:edges:v1':placeDemo?'ulu-grove:place:v1':clusterDemo?'ulu-grove:patches:v1':riskDemo?'ulu-grove:risk:v1':windDemo?'ulu-grove:wind:v1':example?'ulu-grove:naalehu:v1':'ulu-grove:plans:v1'
try{
 const local=!lesson&&localStorage.getItem(key)
 if(local){
  const record=JSON.parse(local)
  state=restore(copyMode?record.state:record)
  if(copyMode){
   plan=record.plan===1?1:0
   year=Number.isInteger(record.year)&&record.year>=1&&record.year<=10?record.year:8
   intro=!!record.tip&&!location.hash
  }
 }
}catch{}
all('[data-icon]').forEach(node=>node.innerHTML=ic(node.dataset.icon))
$('planPair').innerHTML=compareMarkup(ic)
const observePair=new ResizeObserver(()=>{
 if(!paired()||!scene)return
 rects=measurePair()
 animateField()
})
observePair.observe($('planView0'));observePair.observe($('planView1'))
function signal(t){$('signal').textContent=t;$('signal').hidden=false;clearTimeout(notice);notice=setTimeout(()=>$('signal').hidden=true,3000)}
function recalc(){
 syncProfile()
 data=project(state)
 scheduled=plannedStorm(state,data);progress=null
 const w=state.field.weather,id=[w.station,w.event,w.member,w.grid,w.speed,w.bearing,w.pin?.lat,w.pin?.lon].join('/')
 frames=sampleSeries(w)
 if(id!==lastSource){frame=peakIndex(frames);lastSource=id}
}
function store(){
 if(lesson)return
 try{localStorage.setItem(key,JSON.stringify(copyMode?{state,year,plan,tip:intro}:state))}catch{signal('Browser storage unavailable. Save a plan file before leaving.')}
}
function change(fn){
 stop();phase=0
 history.push(JSON.stringify(state))
 if(history.length>60)history.shift()
 fn()
 const weather=state.field.weather
 if(weather.mapped)useScreen(weather)
 if(!state.field.weather.apply){dropCare(0);dropCare(1)}
 store();recalc();draw()
}
function undo(){
 if(!history.length)return
 stop();phase=0
 state=JSON.parse(history.pop());store();move=-1;tool='inspect';recalc();draw()
}
function switcher(){
 return `<div class="seg">${[0,1].map(i=>`<button data-layout="${i}" aria-pressed="${i===plan}" class="${i===plan?'on':''}">Layout ${L(i)}</button>`).join('')}</div>`
}
function chart(){
 const both=mode==='split',a=data[plan],n=$('graph').clientWidth||700
 const W=n,H=68,X=i=>W*(i+.5)/10
 const pasture=mode==='pasture',space=v=>pasture?v.grazing.area-v.grazing.under:v.open
 const max=Math.max(1,...data.flat().map(v=>v.year===scheduled?.year?v.base:v.lb)),maxOpen=Math.max(1,...data.flat().map(v=>pasture?v.grazing.area:v.area))
 let bars='',line='',yearText=''
 const w=Math.max(2,Math.min(W*.057,55))
 for(let i=0;i<10;i++){
  const x=X(i),j=year-1===i
  if(both){
   for(let k of [0,1]){
    const h=Math.max(1.3,38*data[k][i].lb/max)
    bars+=`<rect ${scheduled?.year===i+1?`id="stormBar${k}" data-scale="${38/max}"`:''} x="${x-w/2+k*w/2}" y="${46-h}" width="${Math.max(.5,w/2-1)}" height="${h}" rx="1" fill="${k?'#75e6dd':'#c8f582'}" opacity="${j?1:.65}"/>`
   }
  }else{
   const h=Math.max(1.3,35*a[i].lb/max)
   bars+=`<rect ${scheduled?.year===i+1?`id="stormBar${plan}" data-scale="${35/max}"`:''} x="${x-w/2}" y="${46-h}" width="${w}" height="${h}" rx="2" fill="#c8f582" opacity="${j?1:.59}"/>`
   line+=`${i?'L':'M'}${x},${46-38*space(a[i])/maxOpen} `
  }
  yearText+=`<text x="${x}" y="63" fill="${j?'#e0ff9a':'#bfcec8'}" font-family="Plex,monospace" font-size="11.5" text-anchor="middle">${i+1}</text>`
 }
 yearStep=W/10
 if(scheduled){
  const x=X(scheduled.year-1)
  bars=`<rect x="${x-yearStep*.45}" y="0" width="${yearStep*.9}" height="68" rx="4" fill="#ffb65430"/><path d="M${x-4} 2h8l-4 6z" fill="#ffcf8a"/>`+bars
 }
 $('graph').innerHTML=`<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="M0 46H${W}" stroke="#ffffff32"/>${bars}<path d="${line}" stroke="#75e6dd" stroke-width="2.4" fill="none" stroke-linejoin="round"/>${yearText}<g id="playhead"><path d="M0 4V49" stroke="#efffc5" stroke-width="1.5"/><circle cy="4" r="3.7" fill="#d5ff81"/></g></svg>`
 playhead()
 $('year').textContent='Year '+year
 const A=a[year-1]
 $('keys').innerHTML=both?`<div><i></i>A · ʻUlu <b id="keyYield0">${f(data[0][year-1].lb)} lb</b></div><div><i class="line"></i>B · ʻUlu <b id="keyYield1">${f(data[1][year-1].lb)} lb</b></div>`:`<div><i></i>ʻUlu <b id="keyYield${plan}">${f(A.lb)} lb</b></div><div><i class="line"></i>${pasture?'Open pasture':'Open beds'} <b>${f(space(A))} m²</b></div>`
 playButton()
}
function draw(){
 if(recovery){recovery.redraw(profile?.t);return}
 const A=data[plan][year-1],both=mode==='split'
 const isLab=labMode(),w=state.field.weather
 if(!siteMode()||!w.mapped)layer=null
 document.body.classList.toggle('inlab',isLab)
 document.body.classList.toggle('inwind',mode==='storms')
 $('lab').hidden=!isLab;$('fieldkeys').hidden=!isLab
 $('notice').innerHTML=ic('pin')+(w.pin?near(w.pin)+' · Move pin':'Drop a pin · Hawaiʻi Island')
 $('stormButton').innerHTML=ic('wind')+(scheduled?'Storm · Y'+scheduled.year:'Add storm')
 $('stormButton').classList.toggle('on',!!scheduled)
 document.body.classList.toggle('pinnedSite',siteMode())
 document.body.classList.toggle('editing',editing)
 document.body.classList.toggle('lens',['site','crowns','sun'].includes(mode))
 $('tip').hidden=true
 $('summary').hidden=both
 $('comparison').hidden=$('splitter').hidden=!both||paired()
 $('planPair').hidden=!paired()
 document.body.classList.toggle('stormPair',paired())
 $('edit').innerHTML=editing?ic('check')+'Done':ic('shovel')+'Edit layout'
 $('drawer').hidden=!editing
 const loi=loiCount(A)
 $('summary').innerHTML=switcher()+`<div class="read"><span class="sub">Year ${year} · ʻUlu harvest</span><div class="big">${f(A.lb,1)}<span class="unit">lb</span></div></div><div class="sub extra">${A.trees} ʻulu · ${A.woody>A.trees||A.paths?`${A.woody-A.trees} companion crowns · ${A.beds} beds`:`${loi} loʻi kalo · ${A.beds-loi} ${A.details.some(t=>t&&!['ulu','kalo','uala'].includes(t.kind))?'other beds':'ʻuala'}`}</div><hr>${row('10-year ʻulu',f(data[plan][9].total,1)+' lb')}${row('Crown cover',f(A.cover)+'%')}${row('Open beds',f(A.open)+' / '+A.area+' m²')}<button class="more" data-mode="split">Compare A and B ${ic('arrow')}</button>`
 const [a,b]=data.map(r=>r[year-1])
 if(scheduled&&!both&&!isLab){
  $('summary').querySelector('.big').innerHTML=`<span id="groveYield">${f(A.lb,1)}</span><span class="unit">lb</span>`
  $('summary').querySelector('.read').insertAdjacentHTML('beforeend','<button id="singleEffect" data-action="planstorm"></button>')
 }
 $('comparison').innerHTML=`<div>Layout A<b>${f(a.lb)} lb</b><small>${f(a.open)} m² open</small></div><button data-action="report">Year ${year} · ʻUlu<small>${a.lb===b.lb?'Same harvest':L(a.lb>b.lb?0:1)+' +'+f(Math.abs(a.lb-b.lb),1)+' lb'} · Report</small></button><div>Layout B<b>${f(b.lb)} lb</b><small>${f(b.open)} m² open</small></div>`
 $('rail').style.left=split*100+'%'
 $('legend').hidden=siteMode()||mode!=='site'&&mode!=='crowns'
 $('legend').innerHTML=mode==='site'?zoneNames.slice(1).map((v,i)=>dot(colours[i+1],v+' · '+A.marks[i+1]+' planted')).join(''):layers.map((l,i)=>A.details.some(t=>t&&t.kind!=='path'&&t.layer===i)?dot(colors[i],l):'').join('')+`<div>${A.overlap} of ${A.beds} beds touch crowns</div>`
 if(mode==='sun'){$('legend').hidden=false;$('legend').innerHTML=sunLegend(A,solarMonth,active)}
 if(mode==='site'&&!profile&&!editing)$('legend').innerHTML+='<button data-action="mapsite">'+ic('pin')+'Choose a real site</button>'
 all('[data-mode]').forEach(e=>{const on=e.dataset.mode===mode;e.classList.toggle('on',on);e.setAttribute('aria-pressed',on)})
 let out
 if(isLab){
  $('lab').setAttribute('aria-label',siteMode()?'Site plan':mode==='pasture'?'Silvopasture':'Windbreaks')
  out=siteMode()?sitePanels(profile,plan,ic,switcher,w,layer):fieldPanels(state,data,mode,plan,year,frame,running,ic,switcher)
  const sc=prevMode===mode?$('lab').scrollTop:0
  $('summary').innerHTML=out.left
  $('lab').innerHTML=out.right
  $('lab').scrollTop=sc
  $('edit').innerHTML=ic('check')+'Done'
  const map=mode==='storms'&&w.event!==3?'<button class="mapopen" data-action="island" aria-label="Show Hawaiʻi Island map" title="Show Hawaiʻi Island map">'+ic('pin')+'</button>':''
  $('fieldkeys').innerHTML=map+'<button data-cam="home" aria-label="Reset field view" title="Reset field view">'+ic('home')+'</button><button data-cam="above" aria-label="North up" title="North up">'+ic('map')+'</button><button data-action="report" aria-label="10-year report">'+ic('report')+'<span>10-year report</span></button>'
 }
 prevMode=mode
 if(editing)drawer()
 chart()
 if(paired())rects=measurePair()
 scene.view({mode,plan,split,active,editing,paired:paired(),tool:move===-1?tool:'move'})
 const fieldMap=layer?patchField(w):null
 const sun=solarMonth<0?A.light:A.light.seasons[solarMonth]
 const shade=mode==='sun'?{key:'sun',weights:sun.ground.map(h=>h/sun.hours)}:layer?{key:layer,weights:fieldMap[layer].strength?fieldMap.surface[layer]:Array(48).fill(0)}:null
 scene.update(a,b,state.site,state.field,out?.effects,out?.obs,profile?.t,shade)
 animateField()
}
function animateField(){
 if(scheduled){
  const stateNow=plannedFrame(scheduled,year,phase,progress)
  if(paired())stateNow.rects=rects
  if(mode==='storms'&&progress==null){
   // This view steps through individual observations instead of showing
   // the final shelter map continuously after a barrier failure.
   stateNow.rowFall=stateNow.rows.map(a=>Number(a.storm.failureIndex>=0&&frame>=a.storm.failureIndex))
  }
  scene.passage(stateNow)
  paintStorm(scheduled,stateNow,mode,plan,paired())
 }else if(year<10)scene.tween(data[0][year],data[1][year],phase)
}
let lastLabels=''
function drawLabels(){
 if(recovery)return
 const node=$('pointers')
 if(mode==='storms'){
  lastLabels=''
  const l=state.field.layouts[plan],points=[{x:0,z:-15},{x:20,z:0},{x:0,z:15},{x:-20,z:0}]
  const pins=points.map((p,i)=>{
   const [x,y]=scene.project(p,l.edges[i]?l.height+.6:.7)
   return `<button data-field-action="edge${i}" aria-pressed="${!!l.edges[i]}" aria-label="Toggle ${compass[i]} windbreak" title="${compass[i]} windbreak" class="edgepin ${l.edges[i]?'set':''}" style="left:${Math.round(x)}px;top:${Math.round(y)}px">${compass[i][0]}</button>`
  }).join('')
  if(node.innerHTML!==pins&&lastPins!==pins)node.innerHTML=pins
  lastPins=pins;return
 }
 lastPins=''
 if(mode!=='grove'||editing||scheduled&&year>=scheduled.year||innerWidth<970||innerHeight<685){lastLabels='';if(node.firstChild)node.replaceChildren();return}
 const a=data[plan][year-1],taken=[],labels=[]
 for(const kind of ['ulu','kalo','uala',...Object.keys(names).filter(k=>!['ulu','kalo','uala','path'].includes(k))]){
  if(labels.length>=5)break
  const choices=a.details.filter(d=>d&&d.kind===kind)
  let best
  for(let d of choices){
   const radius=kind==='ulu'?d.radius+((data[plan][year]?.details[d.id]?.radius??d.radius)-d.radius)*phase:0
   const [x,y]=scene.project(d.id,kind==='ulu'&&!d.prune?radius*1.6+.6:d.height+.5)
   if(y<125||y>innerHeight-215||x<300||x>innerWidth-95||taken.some(([px,py])=>Math.hypot((x-px)*.68,y-py)<102))continue
   const score=Math.abs(x/innerWidth-({ulu:.39,kalo:.56,uala:.72}[kind]??.5))+Math.abs(y/innerHeight-(kind==='ulu'?.36:.56))
   if(!best||score<best.score)best={x,y,score}
  }
  if(best){
   taken.push([best.x,best.y])
   labels.push(`<span class="maplabel" style="left:${best.x}px;top:${best.y}px"><i class="dot" style="background:${kind==='ulu'?'#cdff83':kind==='kalo'?'#76efdd':'#ffcc72'};margin:0"></i>${names[kind]}</span>`)
  }
 }
 const html=labels.join('')
 if(lastLabels!==html)node.innerHTML=html
 lastLabels=html
}
function tip(i,e){
 if(recovery)return
 if(i<0){$('tip').hidden=true;return}
 const p=plantAt(state.plans[plan][i],year)??(state.plans[plan][i]?.start>year?state.plans[plan][i]:null),d=data[plan][year-1].details[i],t=$('tip')
 t.hidden=false;t.style.left=Math.min(innerWidth-219,e.clientX+13)+'px';t.style.top=Math.max(72,e.clientY-72)+'px'
 if(mode==='sun'){
  const light=data[plan][year-1].light
  t.textContent=cells[i].label+' · '+f((solarMonth<0?light:light.seasons[solarMonth]).ground[i],1)+' h of ground sun'
  return
 }
 if(mode==='pasture'){const g=data[plan][year-1].grazing
  t.textContent=cells[i].label+' · '+({outside:'Add to pasture',bed:'Reserved outside pasture',grass:g.allowed[i]?'Grazing area':'Deferred paddock',guard:'Guarded tree',defer:'Young tree',trunk:'Check bark'})[g.flags[i]];return}
 if(mode==='storms'){
  const a=data[plan][year-1],l=state.field.layouts[plan],w=state.field.weather,obs=frames[frame]
  const failed=a.storm.failureIndex>=0&&frame>=a.storm.failureIndex
  const impact=frameImpact(a,l,w,obs,a.grazing,failed),tree=impact.tree.find(t=>t.id===i)
  const top=tree?'Tree top '+(tree.rowPct?'in lee':tree.canopyPct?'behind a crown':'exposed')+' · '+f(tree.kt,1)+' kt':null
  t.innerHTML=`<b>${cells[i].label} · From ${card(obs.from)}</b><small>${obs.kt?top||(impact.band[i]?'Ground in lee':'Ground exposed'):'Calm'}</small>`;return
 }
 t.innerHTML=`<b>${cells[i].label} · ${p?names[p.kind]:'Open ground'}</b><small>${layer?cellNote(state.field.weather,i):mode==='site'?zoneNames[state.site[i]]:!p?'5 × 5 m square':!d?year<p.start?'Starts in year '+p.start:'No current planting':d.kind==='path'?'5 m access lane':isCrown(d.kind)&&d.kind!=='ulu'?f(d.height,1)+' m tall · '+f(d.sun,1)+' h sun':d.kind==='ulu'?f(d.lb,1)+' lb · '+f(d.radius*2,1)+' m crown':f(d.open,1)+' of 16 m² open'}</small>`
}
function drawer(){
 const root=state.plans[plan][active],p=plantAt(root,year)??root,d=data[plan][year-1].details[active],isSite=mode==='site',z=state.site[active]
 const scroll=$('drawer').scrollTop
 const firstEdit=document.body.dataset.bridge==='3'
 const tools=isSite?[['inspect','Inspect'],['1','Wind','wind'],['2','Wet','wet'],['3','Dry','sun'],['0','Clear','erase'],['undo','Undo']]:[['inspect','Inspect'],['ulu','ʻUlu'],['kalo',names.kalo],['uala','ʻUala'],['erase','Remove'],['undo','Undo']]
 let html=`<div class="head"><h2>${isSite?'Site notes':'Edit layout '+L(plan)}</h2><button data-action="done" aria-label="Close editor">${ic('x')}</button></div>${isSite?'<small>Mark a condition on both layouts. The starting marks are examples.</small>':switcher()}<div class="tools">${tools.map(([k,t,icon])=>`<button data-tool="${k}" class="${tool===k?'on':''}" ${k==='undo'&&!history.length?'disabled':''}>${ic(icon||k)}${t}</button>`).join('')}</div>`
 html+=`<p class="mini">${move!==-1?'Choose an empty destination.':tool==='inspect'?'Select a square to inspect it.':tool==='erase'?'Tap a planting to remove it.':isSite?'Tap squares to mark them.':tool==='kalo'?'Tap an empty square for a 4 × 4 m flooded terrace. Check the water supply and outlet.':'Tap an empty square to plant. Occupied squares open for inspection.'}</p>`
 if(!isSite)html+=`<label class="row">Plant library<select id="plantTool">${palette(Object.hasOwn(specs,tool)?tool:'','All layers')}</select></label>`
 if(move!==-1)html+=button('cancelmove','Cancel move','x')
 if(!isSite&&Object.hasOwn(names,tool)){
  html+=select('Plant in','newyear',yearOptions,baseYear,1)
  html+='<small>'+specs[tool].role+' · '+(tool==='path'?'Keep clear':layers[specs[tool].layer]+' layer · '+specs[tool].sun+' h sun')+'</small>'
  if(tool==='ulu')html+=select('Variety','newv',varieties,baseV)
 }
 if(active>=0){
  html+=`<hr><div class="row"><strong>${cells[active].label} · ${p&&(!p.end||year<=p.end)?names[p.kind]:'Open ground'}</strong><small>${zoneNames[z]}</small></div>`
  if(state.field.weather.mapped)html+=`<p class="mini">Storm scenario · ${cellNote(state.field.weather,active)}</p>`
  if(z)html+=`<p class="mini gold">${['','Check the windward edge and nearby shelter before planting.','Look for standing water after rain and verify drainage in the field.','Check irrigation reach and soil moisture during establishment.'][z]}</p>`
  if(p&&!isSite&&tool==='inspect'){
   html+=button('manage','Schedule & manage','tune','full')
   if(!root.next&&!root.end)html+=select('Starts','start',yearOptions,p.start,1)
   if(p.kind==='ulu'){
    html+=select('Variety','v',varieties,p.v)
    html+=d?row('Year '+year+' harvest',f(d.lb,1)+' lb')+row('Crown diameter',f(d.radius*2,1)+' m'):year<p.start?'<small>Planting is scheduled for a later year.</small>':'<small>This tree was lost in the storm.</small>'
    if(scheduled&&year>=scheduled.year&&data[plan][scheduled.year-1].details[active]?.kind==='ulu')html+=button('inspectcare','Recovery or replacement','ulu','full')
    html+='<p class="mini">The variety label records your choice. All varieties use the same benchmark.</p>'
   }else if((!p.end||year<=p.end)&&['kalo','uala'].includes(p.kind)){
    const w=windowFor(p)
    html+=select('Planting month','month',months,p.month)
    if(p.kind==='kalo'){
     html+=row('First harvest',w.firstHarvest)+'<small>Example at 10–12 months. Timing varies by patch and variety.</small>'
     html+='<p class="mini">This 4 × 4 m loʻi assumes a steady supply of cool water through an ʻauwai. Check water access, terrace grade and the outlet on site.</p>'
    }else html+=row('Harvest window',w.text)+`<small>${w.following?'Following year. ':w.cross?'Crosses New Year. ':''}${w.peak?'Overlaps Sep–Dec. Arrange delivery in advance.':w.check?'Includes August. Confirm with the Co-op.':'Within Jan–Jul. Confirm demand before planting.'} ${calLink}</small>`
    if(d)html+=row(p.kind==='kalo'?'Loʻi outside crowns':'Bed outside crowns',f(d.open,1)+' / 16 m²')
   }
   if(p.next)html+=row('Next · Year '+p.next.start,names[p.next.kind])
   else if(p.end)html+=row('Last season','Year '+p.end)
   if(d&&d.kind!=='path'){
    html+=row(names[d.kind]+' · light',f(d.sun,1)+' h daily')
    if(isCrown(d.kind))html+=row('Height × width',f(d.height,1)+' × '+f(2*d.radius,1)+' m')
    if(d.prune)html+=row(d.pruned?'Pruned this year':'After pruning',f(100*d.yieldFactor)+'% harvest')
    html+='<small>'+siteAdvice(d.kind,profile,d).join(' ')+'</small>'
   }
   html+=`<div class="pair">${button('move','Move','move')}${button('remove','Remove','erase')}</div>`
  }
 }
 if(!isSite)html+=`<hr>${button('farm','Farm plan & templates','map','full')}<div class="pair">${button('copy','Copy '+L(plan)+' to '+L(1-plan),'copy') }${button('empty','Clear '+L(plan),'erase')}</div>`
 else html+=`<hr>${button('restoresite','Restore demo marks','reset','full')}`
 if(isSite&&profile)html=html.replace('The starting marks are examples.','These notes are separate from the mapped layers.').replace('Restore demo marks','Clear field notes')
 if(firstEdit){
  const help=tool==='inspect'?'Choose a crop, then tap an empty square.':tool==='kalo'?'Tap an empty square for a loʻi. Verify water access.':'Tap an empty square to plant in year 1.'
  html=`<div class="head"><h2>Try a planting · ${L(plan)}</h2></div><p class="mini">${help} Undo reverses a change. Done opens the full planner.</p>
  <div class="tools">${tools.filter(([k])=>!['inspect','erase'].includes(k)).map(([k,t,icon])=>`<button data-tool="${k}" class="${tool===k?'on':''}" ${k==='undo'&&!history.length?'disabled':''}>${ic(icon||k)}${t}</button>`).join('')}</div>
  <button class="btn" data-action="done">Done · Show all tools</button>`
 }
 $('drawer').innerHTML=html;$('drawer').scrollTop=scroll
}
function pick(i){
 if(recovery)return
 if(intro&&document.body.dataset.bridge!=='3'){
  signal('Move the timeline, or choose Show all tools to edit freely.');return
 }
 stop()
 $('signal').hidden=true
 if(mode==='split')return
 if(mode==='pasture'){
  const l=state.field.layouts[plan]
  if(data[plan][year-1].details[i]&&data[plan][year-1].details[i].kind!=='ulu'){signal('Companion plants, beds and lanes stay outside the fence.');return}
  change(()=>l.mask[i]=!l.mask[i]);return
 }
 if(mode==='storms'){
  const {r,c}=cells[i]
  if(r===0||r===5||c===0||c===7)fieldAction('edge'+(c===7?1:c===0?3:r===0?0:2))
  else signal('Choose a compass pin or edge to change the windbreak.')
  return
 }
 if(mode==='sun'){active=aim=i;draw();return}
 if(layer){
  active=aim=i
  $('siteReadout').textContent=cells[i].label+' · '+cellNote(state.field.weather,i)
  scene.view({mode,plan,split,active,editing,paired:false,tool})
  return
 }
 const list=state.plans[plan]
 if(document.body.dataset.bridge==='3'){
  if(tool==='inspect'){signal('Choose a crop, then tap an empty square.');return}
  if(list[i]){signal('Already planted. Tap a different square.');return}
 }
 editing=true
 active=i;aim=i
 if(move!==-1){
  if(list[i]){signal('Choose an empty square for this planting.');return}
  const src=move;move=-1;tool='inspect'
  change(()=>{list[i]=list[src];list[src]=null;dropCare(plan,src);dropCare(plan,i)})
 }else if(tool==='inspect')draw()
 else if(mode==='site')change(()=>state.site[i]=Number(tool))
 else if(tool==='erase'){if(list[i])change(()=>{list[i]=null;dropCare(plan,i)});else draw()}
 else if(list[i]){tool='inspect';draw()}
 else {year=Math.max(year,baseYear);change(()=>{list[i]=entry(tool,baseYear,baseV);dropCare(plan,i)})}
}
function pauseFrames(){running=false;clearInterval(loop);const b=document.querySelector('[data-field-action="replay"]');if(b){b.title='Replay wind';b.innerHTML=ic('play');b.setAttribute('aria-label','Replay wind')}}
// Playback interpolates the two existing plans together. A year boundary
// updates the annual results. Frames in between only move the view and clock.
function playButton(){
 const b=$('play')
 b.innerHTML=ic(playing?'pause':'play')
 b.setAttribute('aria-label',playing?'Pause years':'Play years')
 b.title=playing?'Pause time-lapse':year===10&&progress==null?'Replay from year one':phase||progress!=null?'Resume time-lapse':'Play time-lapse'
}
function playhead(){
 $('playhead').setAttribute('transform',`translate(${(year-.5+phase)*yearStep} 0)`)
 $('scrub').value=year+phase
 const months=Math.min(11,Math.floor(phase*12+1e-9))
 const sub=progress!=null?'Storm':months?'+'+months+' mo':'of 10 years'
 if($('yearsub').textContent!==sub)$('yearsub').textContent=sub
 $('scrub').setAttribute('aria-valuetext','Year '+year+(progress!=null?', storm in progress':months?', plus '+months+(months===1?' month':' months'):''))
}
function position(t,moment=snapshot(t)){
 const sample=mode==='storms'&&moment.progress!=null?passage(scheduled,moment.progress).index:frame
 const rebuild=year!==moment.year||frame!==sample
 year=moment.year;phase=moment.phase;progress=moment.progress??null;frame=sample
 if(rebuild)draw()
 else{
  playhead()
  animateField()
 }
}
function stop(){
 if(recovery){recovery.pause();return}
 if(running)pauseFrames()
 if(!playing)return
 cancelAnimationFrame(timer);playing=false;playButton()
}
function tick(now){
 if(!playing)return
 const dt=Math.max(0,now-lastTick)
 lastTick=Math.max(lastTick,now)
 if(scheduled){
  const ms=progress==null?trialTime(year+phase,scheduled.year):(scheduled.year-1)*yearMs+progress*stormMs
  position(null,trialFrame(ms+dt*rate,scheduled.year))
 }else position(advance(year+phase,dt,rate))
 if(year===10&&progress==null){stop();classroom?.finish()}
 else timer=requestAnimationFrame(tick)
}
function play(){
 if(recovery){recovery.play();return}
 if(playing){stop();return}
 if(running)pauseFrames()
 if(year===10&&progress==null)rewind()
 $('tip').hidden=true
 playing=true;playButton()
 lastTick=performance.now()
 timer=requestAnimationFrame(tick)
}
function rewind(){
 stop()
 if(scheduled)position(null,trialFrame(0,scheduled.year))
 else position(1)
}
function schedulePlan({weather,layouts},autoplay){
 close()
 change(()=>{state.field.weather=weather;state.field.layouts=layouts})
 setMode('split')
 rewind()
 if(autoplay)play()
 $('play').focus({preventScroll:true})
}
const speed=$('speed')
speed.innerHTML=rates.map(v=>`<option value="${v}"${selected(v,rate)}>${v}×</option>`).join('')
function readSpeed(){
 rate=Number(speed.value)
 speed.title=`Time-lapse speed · ${yearMs/1000/rate} seconds per year`
}
speed.onchange=readSpeed
readSpeed()
function setMode(m){
 stop()
 if(labMode()&&!['pasture','storms'].includes(m))scene.control('home')
 mode=m;active=move=-1;tool='inspect';editing=false
 if(labMode())scene.control('home')
 if(m==='sun')scene.control('above')
 if(m==='storms')frame=scheduled&&progress!=null?passage(scheduled,progress).index:peakIndex(frames)
 const target=paired()?'#compare':m==='storms'&&state.field.weather.event===2?'#hone':(labMode()||m==='sun'||m==='site'&&state.field.weather.pin)?'#'+m:''
 if(location.hash!==target)try{window.history.replaceState(null,'',location.pathname+location.search+target)}catch{}
 if(mode==='split'){split=.5;$('divider').value=50}
 draw()
}
function save(name,content,type){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type}))
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function startRecovery(autoplay,severe=false){
 if(recovery)return
 stop()
 if($('modal').open)close()
 $('dialogbody').replaceChildren()
 if($('guideBox').open)$('guideBox').close()
 $('tip').hidden=true
 $('signal').hidden=true
 $('pointers').replaceChildren();lastLabels=lastPins=''
 returnHash=['#guide','#recovery','#severe','#planstorm'].includes(location.hash)?'':location.hash
 recovery=openTrial({severe,scene,state,plan,terrain:profile?.t,ic,save,onExit:()=>endRecovery(true),inherit:mode==='storms',autoplay})
 try{window.history.replaceState(null,'',location.pathname+location.search+(severe?'#severe':'#recovery'))}catch{}
}
function endRecovery(back){
 if(!recovery)return
 recovery.close();recovery=null
 if(back)try{window.history.replaceState(null,'',location.pathname+location.search+returnHash)}catch{}
 draw()
 if(back)$('play').focus({preventScroll:true})
}
const panelTitle=t=>`<div class="head"><h2>${t}</h2><button class="close" data-action="close" aria-label="Close dialog">${ic('x')}</button></div>`
const topics={
 harvest:['ulu','ʻUlu harvest'],layout:['circles','Crown cover'],site:['pin','Map layers'],
 pasture:['fence','Pasture'],storms:['wind','Storms'],build:['layers','How it’s built']
}
function showGuide(){
 stop()
 const box=$('guideBox')
 const sections=guideSections({state,data,year,plan,profile,trial:trial||example})
 const buttons={
  harvest:button('scenario','Adjust assumptions','tune')+button('report','Compare annual results','report'),
  layout:button('goal','Try the challenge','goal')+button('farm','Farm plan','map'),
  build:button('methods','Farm plan methods','book'),
  site:button('guidepin','Drop a pin','pin'),
  storms:button('planstorm','Compare your layouts','wind')+button('severe','Severe storm test','wind')+button('recovery','One-planting trial','trees')+button('research','Research notes','book')+(trial?'':link('?trial=edges#storms','Try the windbreak comparison')),
  pasture:button('research','Research notes','book')
 }
 box.innerHTML=`<div class="guideHead">
  <h2 id="guideTitle">Field guide</h2>
  <select id="jump" aria-label="Jump to a guide topic"><option value="">Find a topic</option>
  <option value="controls">Time &amp; controls</option>${sections.map(s=>`<option value="${s.id}">${topics[s.id][1]}</option>`).join('')}</select>
  <button class="close" autofocus aria-label="Close field guide" data-action="guideclose">${ic('x')}</button>
 </div>
 <div class="guideBody">
  <p>Watch the ʻulu crowns spread, then check how much room remains for loʻi kalo and ʻuala. <strong>Compare</strong> runs both layouts on the same clock.</p>
  <div class="guideStart">${button('watch','Play from year 1','play','lime')}
   <button data-action="controls" aria-expanded="false" aria-controls="controls">Time &amp; controls ${ic('next')}</button></div>
  <div id="controls" hidden>
   <p>At <strong>1×</strong>, a year takes ${yearMs/1000} seconds. Choose 0.25× to see details or 4× for a quick pass. Change speed while playing, pause anywhere or drag the chart. Arrow keys on the chart step by year. Home and End take you to either end.</p>
   <p>The clock shows months elapsed between two annual snapshots. Trees and crown outlines grow smoothly. New plantings and fruit appear gradually. The fruit shows when a tree bears. Its count and the timing between years are illustrative. During the storm, harvest updates with the wind. Open area and grazing figures update on whole years.</p>
   <p>Read the bars for annual ʻulu harvest. The blue line shows open bed area, or open grazing area in <strong>Pasture</strong>. In <strong>Compare</strong>, the green and blue bars show harvest for A and B. Drag the divider to compare. A scheduled storm gives each layout a full view with a shared clock.</p>
   <p>Drag to orbit, shift-drag to pan and scroll or pinch to zoom. In <strong>Edit layout</strong>, choose a crop and tap an empty square. For keyboard planting, focus the field and use arrows and Enter. Undo with Ctrl or ⌘ + Z.</p>
  </div>
  ${sections.map(({id,title,summary,html})=>`<details id="guide-${id}" ${id==='harvest'?'open':''}>
   <summary>${ic(topics[id][0])}<span><strong>${title}</strong><small>${summary}</small></span>${ic('next')}</summary>
   <div class="article">${html}${buttons[id]?`<div class="guideLinks">${buttons[id]}</div>`:''}</div></details>`).join('')}
  ${controlHelp()}
  <h3>Plan a mixed planting</h3><p>Use Farm plan to schedule a crop change, prune a tree, compare goals, check costs and prepare supply estimates. Sun shows direct light at each cell.</p>
  <div class="guideLinks">${button('methods','Methods and sources','book')}${button('farm','Open farm plan','map')}</div>
  ${location.protocol!=='file:'?'<div class="guideLinks"><a class="btn" href="./#watch" target="_blank" rel="noopener">Watch the lessons</a><a class="btn" href="./#classroom" target="_blank" rel="noopener">Classroom challenges</a><a class="btn" href="./#habitat" target="_blank" rel="noopener">Forest birds</a></div>':''}
  <h3>Grower resources</h3>
  <p>${link('https://coop.ululab.link/browse?topic=agroforestry','ʻUlu Farmer Help')} · ${link('https://www.nohoanafarm.com/kaloinformation','Loʻi kalo at Nohoʻana Farm')} · ${link('https://coop.ululab.link/r/wp-post-7709','ʻUala')} · ${link('https://cropsuit.ctahr.hawaii.edu/map','UH crop suitability map')}</p>
  <small>Farmer Help posts questions publicly. Keep private farm details out of questions and screenshots.</small>
 </div>`
 if(!box.open)box.showModal()
 box.scrollTop=0
 $('jump').onchange=e=>{
  const id=e.target.value
  if(!id)return
  e.target.value=''
  const controls=id==='controls',node=controls?$('controls'):$('guide-'+id)
  if(controls)showControls(true)
  else node.open=true
  const target=controls?box.querySelector('[data-action="controls"]'):node.querySelector('summary')
  target.focus({preventScroll:true})
  target.scrollIntoView({block:'start'})
 }
}
function showControls(open){
 $('controls').hidden=!open
 $('guideBox').querySelector('[data-action="controls"]').setAttribute('aria-expanded',String(open))
}
$('guideBox').addEventListener('click',e=>{if(e.target===$('guideBox'))$('guideBox').close()})
$('guideBox').addEventListener('close',()=>{
 if(location.hash==='#guide')try{window.history.replaceState(null,'',location.pathname+location.search)}catch{}
})
function show(k){
 stop()
 if(modal!==k)$('modal').scrollTop=0
 modal=k
 let h='',s=state.settings
 const A=data[0][9],B=data[1][9]
 if(k==='siteinfo'&&profile)h=panelTitle('About the pinned site')+sources(profile)
 if(k==='pinplan'&&profile)h=panelTitle('Try a new planting layout')+preview(profile)
 if(k==='island'){
  const w=state.field.weather
  h=panelTitle('Hawaiʻi Island')+locationMap(w)+'<p>'+region(w)+(w.event>=4?' · 6 km model reference at the saved pin.</p>':' · Tap a point to switch the reference wind. The plot stays the same.</p>')
 }
 if(k==='research')h=research(panelTitle)
 if(k==='impact')h=impactDialog(state,data,year,panelTitle)
 if(k==='planstorm')h=planDialog(state,panelTitle,button)
 if(k==='report'){
  const difference=(a,b,unit)=>Math.abs(a-b)<.001?'Both equal':L(a>b?0:1)+' +'+f(Math.abs(a-b),1)+' '+unit
  const first=r=>r.find(a=>a.overlap)?.year||'None'
  const line=(t,a,b)=>`<tr><td>${t}</td><td class="a">${a}</td><td class="b">${b}</td></tr>`
  h=panelTitle('Ten years of harvest and space')+`<p>ʻUlu over ten years · <b>${difference(A.total,B.total,'lb')}</b><br>Bed area outside crowns in year 10 · <b>${difference(A.open,B.open,'m²')}</b></p>
  <table><thead><tr><th>Layout comparison</th><th class="a">A</th><th class="b">B</th></tr></thead><tbody>
  ${line('Ten-year ʻulu (lb)',f(A.total,1),f(B.total,1))}${line('Trees in year 10',A.trees,B.trees)}
  ${line('First year a crown reaches a bed',first(data[0]),first(data[1]))}
  ${line('Year 10 crown cover',f(A.cover,1)+'%',f(B.cover,1)+'%')}
  ${line('Overlapping tree pairs in year 10',A.close,B.close)}
  ${line('Year 10 bed area (m²)',A.area,B.area)}
  ${line('Loʻi kalo in year 10',loiCount(A),loiCount(B))}
  ${line('Year 10 open area (m²)',f(A.open,1),f(B.open,1))}
  ${line('Year 10 beds touched by crowns',A.overlap,B.overlap)}</tbody></table>
  ${loiCount(A)||loiCount(B)?'<p class="mini">Each loʻi reserves 16 m² of the bed area. Verify a reliable flow of cool water and a return route before planting.</p>':''}
  ${stormReport(scheduled)}${profile?locationReport(profile):''}${compareText(state,data,year)}<h3>Annual ʻulu and open bed area</h3>
  <table><thead><tr><th>Year</th><th class="a">A · lb</th><th class="b">B · lb</th><th class="a">A · m²</th><th class="b">B · m²</th></tr></thead><tbody>
  ${data[0].map((a,i)=>{const b=data[1][i];return `<tr class="${year===i+1?'current':''}"><td>${i+1}</td><td>${f(a.lb,1)}</td><td>${f(b.lb,1)}</td><td>${f(a.open,1)}</td><td>${f(b.open,1)}</td></tr>`}).join('')}</tbody></table>
  <p class="mini">Both layouts use the ${guideLink}, a ${s.width} m year-10 crown and ${s.delay} years of added bearing delay. ${s.loss?s.loss+'% scenario loss in year '+s.event+'.':'No manual setback.'} Open area is a geometric measure. These are illustrative planning scenarios.</p>
  <div class="dialogbar">${button('csv','Export both as CSV','down','lime')}${button('planstorm',scheduled?'Storm settings':'Add storm','wind')}${button('scenario','Assumptions','tune')}${button('guide','Field guide','book')}</div>`
 }
 if(k==='report')h+=button('farm','Open farm plan','map','full')
 if(k==='scenario'){
  h=panelTitle('Shared assumptions')+`<p>Apply the same conditions to both layouts. Set the reference size before pruning. Use Farm plan to set individual cuts, loss and regrowth.</p>
  ${select('Reference width at age 10','width',[6,7,8,9,10,11,12].map(v=>v+' m'),s.width,6)}
  ${select('Extra years before bearing','delay',['None','1 year','2 years'],s.delay)}
  ${select('Year of setback','event',yearOptions,s.event,1)}
  <label class="row">ʻUlu lost that year<select data-prop="loss">${[0,10,20,25,30,40,50,60,75,100].concat(s.loss).filter((v,i,a)=>a.indexOf(v)===i).map(v=>`<option value="${v}"${selected(v,s.loss)}>${v}%</option>`).join('')}</select></label>
  <hr>${row('10-year ʻulu · A / B',f(A.total,1)+' / '+f(B.total,1)+' lb')}${row('Year 10 open · A / B',f(A.open,1)+' / '+f(B.open,1)+' m²')}
  <h3>ʻUlu benchmark</h3><p>The ${guideLink} assumes optimal management, suitable habitat and active harvest. Ages 1–4 have zero yield in this table. Ages 5–10 use 5, 40, 75, 125, 175 and 200 lb per tree. A delay shifts this sequence.</p>
  <p>Setbacks are your own what-if percentages. Map layers prompt field checks. The harvest table stays the same at every site. Wider crowns also raise the modeled treetops, which can change losses if you apply a wind test.</p>
  <div class="dialogbar">${button('close','Back to field','check','lime')}${button('defaults','Reset assumptions','reset')}${button('guide','Field guide','book')}</div>`
 }
 if(k==='goal'){
  const d=data[plan][9],q=[d.trees>=10,d.area>=192,d.open>=175,d.close===0],met=q.every(Boolean)
  h=panelTitle(met?'The alleys are open':'Keep the alleys open')+`<p>By year ten, fit at least ten ʻulu and twelve beds into this block while keeping 175 m² of beds outside the crowns. Avoid crown overlap between trees. These targets are a design exercise.</p>
  ${switcher()}<hr>${[d.trees+' of 10 trees',d.beds+' of 12 co-crop beds',f(d.open,1)+' of 175 m² open',d.close+' overlapping tree pairs'].map((t,i)=>`<div class="row" style="padding:6px 0"><b>${t}</b><span class="${q[i]?'a':'gold'}">${q[i]?'Met':'Adjust'}</span></div>`).join('')}
  <p>${met?'Try a wider crown to see whether this plan still works.':'Try planting the outer edges first. Then use Crowns to see which beds to move.'}</p>
  <div class="dialogbar">${button('challenge','Edit year 10','shovel','lime')}${button('report','See both layouts','report')}</div>`
 }
 if(k==='files')h=panelTitle('Save your field')+`${trial||example?'<p class="a">This example saves separately from your main layouts. '+link('?#map','Open your own field')+'</p>':''}<p>Both layouts, site marks and assumptions save in this browser when storage is available. Take a plan file to another device, or export all twenty layout-years for analysis.</p>${state.field.weather.pin?'<p class="gold">Your JSON plan includes the exact pin. The CSV omits coordinates but includes mapped site values.</p>':''}
 <div class="dialogbar">${button('json','Save plan','down','lime')}${button('upload','Open plan','open')}${button('csv','Export results CSV','down')}</div>
 <hr><p class="mini">Opening a plan replaces both layouts. You can undo the change in the editor.</p>
 <div class="dialogbar">${button('resetall','Restore starting layouts','reset')}${button('undo','Undo last edit','undo')}</div>`
 if(k==='copy'||k==='empty'||k==='resetall'){
  h=panelTitle(k==='copy'?'Replace layout '+L(1-plan)+'?':k==='empty'?'Clear layout '+L(plan)+'?':'Restore the demo?')+`<p>${k==='copy'?'Copy plantings, pasture and windbreaks from '+L(plan)+' into '+L(1-plan)+' and start editing the copy.':k==='empty'?'Remove all plantings in this layout. The other layout stays as it is.':'Replace both layouts, assumptions and site marks with the original example.'} You can undo this change.</p><div class="dialogbar">${button('confirm','Continue','check','lime')}${button('close','Cancel')}</div>`
 }
 const focus=document.activeElement?.dataset.prop
 $('dialogbody').innerHTML=h
 if(k==='planstorm')bindPlan(state,schedulePlan)
 if(!$('modal').open)$('modal').showModal()
 else if(focus)$('modal').querySelector('[data-prop="'+focus+'"]')?.focus()
}
function close(){modal='';$('modal').close()}
function inspectTree(side,id){
 if(classroom)return classroom.inspect(side,id)
 if(recovery){recovery.inspect(side,id);return}
 if(!scheduled||year<scheduled.year)return
 stop()
 if(progress!=null)position(scheduled.year)
 function setChoice(d,choice){
  const l=d.field.layouts[side]
  if(choice){l.care??={};l.care[id]=choice}
  else if(l.care){
   delete l.care[id]
   if(!Object.keys(l.care).length)delete l.care
  }
  return d
 }
 treeDialog({sim:scheduled,year,side,id,preview:choice=>project(setChoice(structuredClone(state),choice))[side],save:choice=>{
  change(()=>setChoice(state,choice))
  signal('Layout '+L(side)+' · '+cells[id].label+' updated. The other layout is unchanged.')
 }})
}
function dropCare(side,id){
 const layout=state.field.layouts[side]
 if(!layout.care)return
 if(id!=null)delete layout.care[id]
 if(id==null||!Object.keys(layout.care).length)delete layout.care
}
function doAction(k){
 if(k==='recovery'||k==='severe'){startRecovery(true,k==='severe');return}
 if(k==='inspectcare'){inspectTree(plan,active);return}
 if(k==='guide'){showGuide();return}
 if(k==='controls'){showControls($('controls').hidden);return}
 if(k==='guideclose'){$('guideBox').close();return}
 if($('guideBox').open)$('guideBox').close()
 if(k==='farm'||k==='methods'||k==='manage'){farm(k==='manage'?'cell':k==='methods'?'methods':'design',active);return}
 if(k==='planstorm'){show(k);return}
 if(k==='unstorm'){
  close();change(()=>{state.field.weather.apply=0})
  if(mode==='split')setMode('split')
  signal('Storm removed. Your plantings and windbreaks are unchanged.')
  return
 }
 if(k==='nextrun'&&scheduled?.weather.auto?.seed){
  change(()=>{const a=state.field.weather.auto;a.seed=a.seed%999999+1})
  k='replayplanned'
 }
 if(k==='replayplanned'&&scheduled){
  stop()
  position(null,trialFrame(Math.max(0,(scheduled.year-1)*yearMs-750),scheduled.year))
  play();return
 }
 if(k==='guidepin'){close();chooseLocation();return}
 if(k==='watch'){
  close();rewind();play();$('play').focus({preventScroll:true});return
 }
 if(k==='mapsite'){chooseLocation();return}
 if(k==='shade-gust'||k==='shade-wet'){
  const key=k.slice(6)
  layer=layer===key?null:key
  active=-1
  if(layer)scene.control('above')
  else scene.control('home')
  draw()
  document.querySelector('[data-action="'+k+'"]')?.focus({preventScroll:true})
  return
 }
 if(k==='siteinfo'||k==='pinplan'){show(k);return}
 if(k==='unpin'){
  const w=state.field.weather
  change(()=>{clearPin(w);if(w.event>=4){w.event-=4;w.apply=0}})
  setMode('grove')
  signal('Pin removed. Pinned weather tests cleared.')
  return
 }
 if(k==='addedge'&&profile){
  const layout=state.field.layouts[plan]
  change(()=>layout.edges=layout.edges.map((v,i)=>v||profile.weatherEdge[i]))
  signal('Upwind edges added to layout '+L(plan)+'. Try Replay storms.')
  return
 }
 if(k==='useplan'&&profile){
  const {plan:trialRows}=proposal(profile)
  close()
  change(()=>{state.plans[1]=trialRows;dropCare(1);state.field.layouts[1].edges=profile.weatherEdge.slice();plan=1})
  signal('Layout B updated. Undo restores the previous design.')
  return
 }
 if(k==='editplants'){setMode('grove');doAction('edit');return}
 if(k==='editnotes'){editing=true;draw();return}
 if(k==='pinstorm'&&profile){
  const w=state.field.weather
  if(w.apply&&w.event<4){setMode('storms');signal('Storm loss active. Select a pin replay in Event to update the test.');return}
  if(w.event<4||(!w.apply&&w.event===4))change(()=>{w.event=5})
  setMode('storms');return
 }
 if(labMode()&&['edit','done'].includes(k)){setMode('grove');return}
 if(['island','research','impact','report','files','goal','scenario','copy','empty','resetall'].includes(k)){show(k);return}
 if(k==='close'){close();return}
 if(k==='play'){play();return}
 if(k==='start'){if(recovery)recovery.seek(1);else rewind();return}
 if(k==='defaults'){change(()=>state.settings=defaults());show('scenario');return}
 if(k==='confirm'){
  if(!['copy','empty','resetall'].includes(modal))return
  let action=modal;close();active=move=-1;tool='inspect'
  change(()=>{if(action==='resetall'){state=initialField();plan=0;year=8;mode='grove';editing=false}
   else if(action==='copy'){state.plans[1-plan]=structuredClone(state.plans[plan]);state.field.layouts[1-plan]=structuredClone(state.field.layouts[plan]);plan=1-plan}
   else {state.plans[plan].fill(null);dropCare(plan)}})
  if(action==='resetall'){setMode(trial?'storms':example?'split':'grove');if(example)rewind()}
  return
 }
 if(k==='json')save('ulu-grove.json',JSON.stringify(state,null,2),'application/json')
 if(k==='csv'){
  if(state.field.weather.pin&&!profile){signal('Wait for site data or reopen the island map.');return}
  save('ulu-grove.csv',results(state,profile),'text/csv')
 }
 if(k==='upload')$('open').click()
 if(k==='undo'){if(modal)close();if(!history.length)signal('No edits to undo.');else undo()}
 if(k==='move'){move=active;drawer()}
 if(k==='remove'){change(()=>{state.plans[plan][active]=null;dropCare(plan,active)})}
 if(k==='cancelmove'){move=-1;drawer()}
 if(k==='restoresite'){change(()=>state.site=profile?Array(48).fill(0):siteDemo())}
 if(['edit','done','challenge'].includes(k)){
  stop()
  if(k==='challenge'){close();setMode('crowns');year=10;phase=0;progress=null;editing=true;scene.control('above')}
  else {if(mode==='sun')setMode('grove');editing=!editing;if(mode==='split')mode='grove'}
  active=move=-1;tool='inspect';draw()
 }
}
document.addEventListener('click',e=>{
 const place=e.target.closest('[data-place]')
 if(place){
  stop();if(modal==='island')close();const w=state.field.weather
  change(()=>{if(w.event===2)w.grid=+place.dataset.place+1;else w.station=+place.dataset.place})
  return
 }
 const b=e.target.closest('button')
 if(!b)return
 if(b.dataset.fieldAction)return fieldAction(b.dataset.fieldAction)
 let d=b.dataset
 if(d.treeId!=null){inspectTree(+d.treeSide,+d.treeId);return}
 if(d.action)doAction(d.action)
 if(d.cam)scene.control(d.cam)
 if(d.mode)setMode(d.mode)
 if(d.layout!=null){
  stop();plan=Number(d.layout);active=move=-1;tool='inspect';draw()
  if(modal==='goal')show('goal')
 }
 if(d.tool){
  if(d.tool==='undo'){undo();return}
  move=-1;tool=d.tool;active=-1;draw()
 }
})
document.addEventListener('change',e=>{
 if(e.target.id==='plantTool'){stop();move=active=-1;tool=e.target.value||'inspect';draw();return}
 if(e.target.id==='solarMonth'){stop();solarMonth=+e.target.value;draw();$('solarMonth').focus();return}
 if(e.target.dataset.field){fieldInput(e.target);return}
 const k=e.target.dataset.prop
 if(!k)return
 let v=Number(e.target.value)
 if(k==='newyear'){stop();baseYear=v;year=Math.max(year,v);phase=0;progress=null;draw();return}
 if(k==='newv'){baseV=v;return}
 if(Object.hasOwn(state.settings,k)){change(()=>state.settings[k]=v);show('scenario')}
 else change(()=>{const root=state.plans[plan][active],target=plantAt(root,year)??root;target[k]=v;if(k==='start')dropCare(plan,active)})
})
$('open').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 e.target.value=''
 try{
  if(file.size>100000)throw Error()
  const loaded=restore(JSON.parse(await file.text()))
  if(loaded.field.weather.pin){
   await loadSiteData()
   if(!getSite(loaded.field.weather.pin))throw Error('Outside mapped land')
  }
  close();active=move=-1;tool='inspect';change(()=>state=loaded)
  if(scheduled){setMode('split');rewind()}
  signal('Both layouts loaded.')
 }catch{close();signal('Cannot open that file. Choose an exported ʻUlu Grove JSON plan.')}
}
$('modal').addEventListener('close',()=>{if(!$('modal').open)modal=''})
$('modal').addEventListener('click',e=>{if(e.target===$('modal'))close()})
function seek(v){if(recovery)return recovery.seek(v);stop();position(v)}
$('scrub').oninput=e=>seek(+e.target.value)
$('scrub').onchange=e=>{
 const t=+e.target.value
 if(recovery){if(Math.abs(t-Math.round(t))<.1)recovery.seek(Math.round(t));return}
 if(Math.abs(t-Math.round(t))<.1)seek(Math.round(t))
 playButton()
}
$('scrub').onkeydown=e=>{
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)play();return}
 const t=stepYear(recovery?recovery.position():year+phase,e.key)
 if(t!==null){e.preventDefault();seek(t)}
}
function divide(v){
 split=Math.min(.95,Math.max(.05,v));$('divider').value=split*100;$('rail').style.left=split*100+'%';scene.divide(split)
}
$('divider').oninput=e=>divide(e.target.value/100)
$('rail').onpointerdown=e=>{$('rail').setPointerCapture(e.pointerId);divide(e.clientX/innerWidth)}
$('rail').onpointermove=e=>{if($('rail').hasPointerCapture(e.pointerId))divide(e.clientX/innerWidth)}
document.addEventListener('keydown',e=>{
 if($('assignment')?.open||$('birdBox')?.open||$('actionClip')?.open)return
 if(lesson&&e.key==='Escape'){e.preventDefault();classroom?.review();return}
 if($('careBox').open)return
 if(recovery){
  if($('rcPanel').open)return
  if(e.key==='Escape'){e.preventDefault();endRecovery(true)}
  if(e.code==='Space'&&!e.target.closest('button,input,select')){e.preventDefault();if(!e.repeat)play()}
  return
 }
 if($('atlas').open||$('sources').open||$('modal').open||$('guideBox').open||['SELECT','INPUT'].includes(e.target.tagName))return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return}
 if(e.key==='Escape'){if(running){stop();return}if(editing)doAction('done');else setMode('grove')}
 if(e.target===$('field')&&mode!=='split'){
  let delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[e.key]
  if(delta){e.preventDefault();aim=Math.max(0,Math.min(47,aim+delta));active=aim;draw();signal(cells[aim].label+' · '+(names[data[plan][year-1].details[aim]?.kind]||'Open ground'))}
  if(e.key==='Enter'){e.preventDefault();pick(aim)}
 }
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();play()}
})
window.addEventListener('resize',()=>{if(recovery)recovery.redraw(profile?.t);else if(data){chart();if(scheduled)animateField()}})
$('atlas').addEventListener('close',()=>{
 if(location.hash==='#map')try{window.history.replaceState(null,'',location.pathname+location.search)}catch{}
})
try{
 recalc();scene=makeScene($('field'),pick,tip);scene.setLabels(drawLabels)
 if(!lesson)scene.watch(birding({study:query.has('birds'),stop,signal}))
 if(scheduled&&!copyMode){year=1;progress=scheduled.year===1?0:null}
 if(!lesson)playModes({copy:copyMode,intro,stop,remember:()=>{intro=false;store()}})
 const route=()=>{const hash=location.hash.slice(1)
 if(lesson){setMode('split');return}
 if(hash==='recovery'||hash==='severe'){
  if(recovery)endRecovery(false)
  startRecovery(false,hash==='severe');return
 }
 if(recovery)endRecovery(false)
 if(hash==='map'){draw();chooseLocation()}
 else if(hash==='timelapse'){stop();year=1;phase=0;progress=scheduled?.year===1?0:null;draw()}
 else if(hash==='compare')setMode('split')
 else if(hash==='planstorm'){draw();show('planstorm')}
 else if(hash==='guide'){draw();showGuide()}
 else if(hash==='farm'){if(forestDemo){year=8;plan=1;progress=null}draw();farm()}
 else if(hash==='sun')setMode('sun')
 else if(hash==='site'){setMode('site')}
 else if(hash==='hone'){
  if(!scheduled){state.field.weather.event=2;if(state.field.weather.mapped)useScreen(state.field.weather);recalc()}
  setMode('storms')
  if(scheduled&&state.field.weather.event!==2)signal('Your storm is still scheduled. Choose WeatherNext in Event to replace it.')
 }
 else if(['pasture','storms'].includes(hash))setMode(hash)
 else if(hash===''&&forestDemo){year=8;progress=null;plan=1;setMode('grove')}
 else if(hash==='')setMode(trial?'storms':example?'split':'grove')
 else draw()}
 if(lesson){
  speed.value='2';readSpeed()
  classroom=startLesson({stop,save,seek,play,begin:field=>{
   state=field;year=1;phase=0;recalc();setMode('split');rewind();return data
  }})
 }
 window.addEventListener('hashchange',route);route();$('loading').hidden=true
}catch(err){
 $('loading').innerHTML='<b>3D view unavailable</b><span>Open this page in a browser with WebGL 2 enabled.</span>';console.error(err)
}

function fieldAction(name){
 const l=state.field.layouts[plan],w=state.field.weather
 const was=running
 stop()
 if(name==='research'||name==='impact')return show(name)
 if(name==='back')return close()
 if(name==='undo'){if(history.length)undo();else signal('No edits to undo.');return}
 if(name==='apply'){
  if(modal)close()
  change(()=>{w.apply=w.apply===year?0:year;w.recovery??=3})
  signal(w.apply?'Storm scheduled for year '+year+' on both layouts.':'Storm losses removed from both layouts.')
  return
 }
 if(name==='peak'){progress=null;frame=peakIndex(frames);draw();return}
 if(name==='replay'){
  progress=null
  if(was)return
  if(frame===peakIndex(frames)||frame===frames.length-1)frame=0
  running=true;draw()
  loop=setInterval(()=>{
   if(++frame>=frames.length-1)pauseFrames()
   draw()
  },w.event===2?1250:450)
  return
 }
 if(['north','south','clear'].includes(name))return change(()=>l.mask=paddock(name))
 if(/^edge[0-3]$/.test(name)){
  const i=Number(name.slice(-1))
  change(()=>l.edges[i]=1-l.edges[i])
 }
}
function fieldInput(el){
 const k=el.dataset.field,l=state.field.layouts[plan],h=state.field.herd,w=state.field.weather
 const v=el.type==='checkbox'?el.checked:el.value===''?null:Number(el.value)
 stop()
 if(!el.validity.valid||v==null&&k!=='forage'){
  el.value=String((Object.hasOwn(l,k)?l:Object.hasOwn(h,k)?h:w)[k]??'')
  signal('Use a whole number from '+el.min+' to '+el.max+'.')
  return
 }
 const focus=el===document.activeElement
 change(()=>{
  if(k==='species')Object.assign(h,v?{species:'cattle',size:2,kg:500}:{species:'sheep',size:5,kg:50})
  else if(k==='guard'||k==='height')l[k]=v
  else if(Object.hasOwn(h,k))h[k]=v
  else if(Object.hasOwn(w,k))w[k]=v
 })
 if(k==='event')try{window.history.replaceState(null,'',location.pathname+location.search+(w.event===2?'#hone':'#storms'))}catch{}
 if(modal==='impact')show('impact')
 if(focus)document.querySelector('[data-field="'+k+'"]')?.focus({preventScroll:true})
}
document.addEventListener('keydown',e=>{
 if(e.target.dataset.field&&e.target.type==='number'&&e.key==='Enter'){e.preventDefault();e.target.blur()}
})
document.addEventListener('focusin',e=>{
 if((running||playing)&&(e.target.dataset.field||e.target.id==='windseek'))stop()
})
// Keep the native slider in place while the pointer moves. Rebuild the panel on release.
document.addEventListener('input',e=>{
 if(e.target.id!=='windseek')return
 progress=null
 frame=+e.target.value
 const out=fieldPanels(state,data,mode,plan,year,frame,false,ic,switcher)
 const next=document.createElement('template')
 next.innerHTML=out.right
 for(const id of ['windreading','windground','windnote'])$(id).innerHTML=next.content.querySelector('#'+id).innerHTML
 all('.windplot i').forEach((el,i)=>el.style.background=i===frame?'var(--lime)':'#6bc8c0')
 $('summary').innerHTML=out.left
 scene.update(data[0][year-1],data[1][year-1],state.site,state.field,out.effects,out.obs,profile?.t)
 animateField()
})
document.addEventListener('change',e=>{
 if(e.target.id==='windseek'){
  stop();frame=+e.target.value;draw()
  $('windseek')?.focus({preventScroll:true})
 }
})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)stop()
 else if(mode==='storms')draw()
})

function farm(tab='design',id=-1){
 stop()
 modal='farm'
 const ctx={state,data,plan,year,profile,tab,id,save,ic,canUndo:!!history.length,
  open:farm,refresh:()=>farm(tab,id),sun:()=>{close();setMode('sun')},
  switch:(side,y)=>{plan=side;year=y;phase=0;progress=null;active=move=-1;tool='inspect';draw();farm(tab==='cell'?'design':tab)},
  undo:()=>{undo();farm(tab)},
  commit:fn=>{change(()=>fn(state));farm(tab,id)},
  updateCell:(plant,bulk)=>{
   change(()=>{
    const items=state.plans[plan],old=items[id],storm=state.field.weather.apply
    const was=plantAt(old,storm),now=plantAt(plant,storm)
    if(was?.kind!=='ulu'||now?.kind!=='ulu'||was.start!==now.start)dropCare(plan,id)
    items[id]=plant
    for(const source of bulk)for(const root of items)for(const item of [root,root?.next]){
     if(item?.kind===source.kind)item.prune={...source.prune}
    }
   })
   farm('design')
  }}
 $('dialogbody').innerHTML=plannerHTML(ctx)
 bindPlanner($('planner'),ctx)
 if(!$('modal').open)$('modal').showModal()
 $('modal').scrollTop=0
}
window.addEventListener('beforeprint',()=>{
 if(!$('modal').open||!$('sheet'))return
 const page=$('sheet').cloneNode(true)
 page.id='printCopy'
 document.body.append(page)
})
window.addEventListener('afterprint',()=>$('printCopy')?.remove())
