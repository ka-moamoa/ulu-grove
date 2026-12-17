import {Bird,Volume2,VolumeX,X,createElement} from 'lucide'
import {birdFacts as facts} from './birdFacts.js'
import {birdSongs as songs} from './birdSongs.js'

const roster=['apapane','amakihi','iiwi','aki']
const icon=k=>createElement(k,{'aria-hidden':'true'}).outerHTML
const link=(src,text)=>`<a href="${src}" target="_blank" rel="noreferrer">${text}</a>`
const url=file=>globalThis.groveBirds?.[file]||'birds/'+file
const key='ulu-grove:birds:v1'
const $=id=>document.getElementById(id)

export function birding({study,stop,signal}){
 const spotted=new Set()
 try{const ids=JSON.parse(localStorage.getItem(key))
  if(Array.isArray(ids))for(const id of ids)if(roster.includes(id))spotted.add(id)
 }catch{}
 $('field').insertAdjacentHTML('afterend',roster.map(id=>
  `<button class="birdTarget" hidden data-bird="${id}" aria-label="Identify a visiting bird" aria-haspopup="dialog"></button>`).join(''))
 $('tools').insertAdjacentHTML('afterend',`<div id="birdDock" class="pane" hidden>
 <button id="birdBook" aria-haspopup="dialog" title="Bird journal" aria-label="Open bird journal">${icon(Bird)}<span>${study?'Forest birds':'Birds'}</span><b id="birdCount"></b></button>
 <button id="birdAudio" aria-pressed="false" aria-label="Ambient bird calls" title="Turn on ambient bird calls">${icon(VolumeX)}</button>
 </div><dialog id="birdBox" aria-labelledby="birdTitle"></dialog>`)
 const dock=$('birdDock'),box=$('birdBox'),sound=$('birdAudio'),audio=new Audio()
 const targets=Array.from(document.querySelectorAll('.birdTarget'))
 const ids=()=>study?roster:roster.slice(0,2)
 let refresh=()=>{},ambient=false,timer,active=false,playing='',last='',stillIndex=0,motion=true,visible=[]
 function count(){
  $('birdCount').textContent=spotted.size+'/4'
  $('birdBook').querySelector('span').textContent=study?'Forest birds':'Birds'
 }
 function hush(){
  clearTimeout(timer)
  audio.pause();playing=''
 }
 function enabled(){return ambient&&active&&!document.hidden&&!document.querySelector('dialog[open]')}
 function schedule(ms=3500){
  clearTimeout(timer)
  if(enabled())timer=setTimeout(sing,ms)
 }
 function toggle(on){
  ambient=on;hush()
  sound.setAttribute('aria-pressed',String(on))
  sound.innerHTML=icon(on?Volume2:VolumeX)
  sound.title=(on?'Mute':'Turn on')+' ambient bird calls'
  if(on)sing()
 }
 function sing(){
  if(!enabled())return
  const id=visible.find(k=>k!==last)||visible[0]||ids().find(k=>k!==last)
  last=id;play(id,false)
 }
 function play(id,preview){
  hush()
  playing=preview?'preview':'ambient'
  const b=$('songPreview')
  audio.src=url(id+'.mp3')
  audio.volume=preview ? .85 : .38
  if(preview&&id==='aki')audio.currentTime=2.5
  if(preview)b.textContent='Stop recording'
  audio.play().catch(err=>{
   if(err.name==='AbortError')return
   if(preview){b.textContent='Retry recording';$('audioError').textContent='Couldn’t load this recording. Check your connection or use the recording link below.'}
   else{toggle(false);signal('Audio paused. Tap the speaker to try again.')}
  })
 }
 audio.onended=()=>{
  if(playing==='preview'&&$('songPreview'))$('songPreview').textContent='Listen again'
  playing='';schedule(4800)
 }
 sound.onclick=()=>toggle(!ambient)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){hush();if($('songPreview'))$('songPreview').textContent='Play recording'}
  else schedule()
 })
 window.addEventListener('pagehide',hush)
 window.addEventListener('pageshow',()=>schedule())
 // Suspend calls during other dialogs, including instructions and tree inspection.
 const observer=new MutationObserver(()=>{
  if(!box.open&&document.querySelector('dialog[open]'))hush()
  else if(!box.open&&!playing)schedule()
  refresh()
 })
 observer.observe(document.querySelector('main'),{subtree:true,attributes:true,attributeFilter:['open']})
 function render(title,body){
  stop();hush()
  box.innerHTML=`<div class="head"><h2 id="birdTitle">${title}</h2><button id="closeBird" aria-label="Close bird journal">${icon(X)}</button></div>${body}`
  $('closeBird').onclick=()=>box.close()
  if(!box.open)box.showModal()
  box.scrollTop=0
  $('closeBird').focus({preventScroll:true})
 }
 function identify(id){
  if(!Object.hasOwn(facts,id))return
  const f=facts[id],s=songs[id],fresh=!spotted.has(id)
  spotted.add(id);count()
  try{localStorage.setItem(key,JSON.stringify([...spotted]))}catch{}
  const both=!study&&ids().every(k=>spotted.has(k))
  render(f.name,`<img class="birdPhoto" src="${url(id+'.jpg')}" alt="${f.alt}">
  <div class="birdText"><small><em>${f.scientific}</em> · <b>${f.status}</b></small>
  <p>${f.field} ${f.habitat}</p>
  <div class="row"><button class="btn lime" id="songPreview">Play recording</button><button class="btn" id="backBird">Journal · ${spotted.size}/4</button></div>
  <small class="birdHint" role="status" id="audioError">${fresh?(spotted.size===4?'All four spotted! ':both?'Grove pair spotted! Open Journal and turn on Forest study for two more. ':'Added to your journal. '):''}These visits teach identification. They don’t predict which birds live at a pin.</small>
  <details><summary>Field notes, photo and recording credits</summary>
  <p>${link(f.source,'Species profile')} · ${link('https://www.fws.gov/story/2024-05/birds-hakalau-forest-and-kona-forest','Hakalau forest research')}</p>
  <p>Photo by ${link(f.photoSource,f.credit)} · ${link(f.licenseUrl,f.license)}</p>
  <p>Recording by ${link(s.source,s.credit)} · ${link(s.licenseUrl,s.license)}</p></details></div>`)
  $('backBird').onclick=journal
  $('songPreview').onclick=()=>{
   if(playing==='preview'){hush();$('songPreview').textContent='Play recording'}
   else play(id,true)
  }
 }
 function journal(){
  const find=visible.find(id=>!spotted.has(id))||visible[0]
  render('Bird journal · '+spotted.size+'/4',`<div class="birdText">
  <p>Tap a bird as it flies or perches. Look closely at its bill. What might it eat?</p>
  <div class="birdList">${roster.map((id,i)=>`<button data-note="${id}" ${spotted.has(id)?'':'disabled'}>${spotted.has(id)?`<img src="${url(id+'.jpg')}" alt="">${facts[id].name}`:icon(Bird)+(i<2?'Grove visitor ':'Forest visitor ')+(i%2+1)}</button>`).join('')}</div>
  <label class="birdCheck"><input type="checkbox" id="studyBirds" ${study?'checked':''}>Forest study · all four species</label>
  <p>Include two rare birds from upland native forest. Every visit is an illustration, independent of the farm pin or harvest.</p>
  <div class="row"><button class="btn lime" data-find>Identify visitor</button><button class="btn" id="nextBird">Next visitor</button></div>
  <small class="birdHint">Use the speaker in Grove for real recordings. Use headphones outdoors to avoid disturbing wild birds. Your journal stays in this browser.</small>
  <label class="birdCheck"><input id="birdMotion" type="checkbox" ${motion?'checked':''}>Animate flights</label></div>`)
  $('studyBirds').onchange=e=>{study=e.target.checked;stillIndex=0;count();box.close();refresh()}
  $('birdMotion').onchange=e=>{motion=e.target.checked;box.close();refresh()}
  box.querySelector('[data-find]').onclick=()=>identify(find||ids()[stillIndex])
  $('nextBird').onclick=()=>{
   stillIndex=(ids().indexOf(find)+1)%ids().length
   motion=false;box.close();refresh();signal('Flight paused. Turn it back on in Bird journal.')
  }
  box.querySelectorAll('[data-note]').forEach(b=>b.onclick=()=>identify(b.dataset.note))
 }
 $('birdBook').onclick=journal
 targets.forEach(b=>b.onclick=()=>identify(b.dataset.bird))
 box.onclick=e=>{if(e.target===box&&!(e.clientX>=box.getBoundingClientRect().left&&e.clientX<=box.getBoundingClientRect().right&&e.clientY>=box.getBoundingClientRect().top&&e.clientY<=box.getBoundingClientRect().bottom))box.close()}
 box.onclose=()=>{hush();schedule();refresh()}
 count()
 return {
  attach(cb,reduced){refresh=cb;motion=!reduced},
  get flying(){return motion&&!document.querySelector('dialog[open]')},
  get ids(){return motion?ids():[ids()[stillIndex]]},
  display(on,hits=[],camera,w,h){
   if(active!==on){
    active=on;dock.hidden=!on
    if(!on)hush()
    else schedule()
   }
   visible=[]
   for(const b of targets){
    const hit=hits.find(t=>t.id===b.dataset.bird)
    const p=hit?.position.clone().project(camera)
    if(!p||Math.abs(p.z)>1||Math.abs(p.x)>1||Math.abs(p.y)>1){b.hidden=true;continue}
    visible.push(hit.id)
    b.style.transform=`translate3d(${(1+p.x)*w/2-23}px,${(1-p.y)*h/2-23}px,0)`
    b.hidden=false
   }
  }
 }
}
