import {clipSrc,selfPage} from './training.js'
const $=id=>document.getElementById(id)
const actions={
 bridge:['Try the Free Play timeline','Drag the highlighted chart along the bottom to visit a year. You can always choose Show all tools.'],
 time:['Move through the years','Drag the green marker along the bottom chart. The bars show estimated ʻulu harvest.'],
 edit:['Plant another tree','Open Edit layout, choose ʻUlu and tap an empty square. Use Undo if you change your mind.'],
 compare:['Compare the layouts','Choose Compare, then drag the divider. A scheduled storm shows both fields at once.'],
 map:['Choose a site','Tap the pin by the leaf at the top, or the pin at the bottom of the orchard.'],
 budget:['Check your budget','Open Farm plan and choose Budget. Enter your own prices and labor rate.'],
 save:['Save a backup','Use the save icon by Guide. Choose Save plan (JSON) to keep both layouts and your settings.']
}
export const controlHelp=()=>`<h3>Two-second demonstrations</h3><p>Choose a control to see it in the full game.</p><div class="controlDemos">${Object.entries(actions).map(([key,[t]])=>`<button class="btn" data-demo="${key}">${t}</button>`).join('')}</div>`
export function playModes({copy,intro,stop,remember}){
 const brand=document.querySelector('.brand strong')
 const link=document.createElement('a')
 link.className='modeLink'
 link.href=selfPage(location.pathname)+'?learn=1'
 link.innerHTML=`<strong>${copy?'Practice<span> copy</span>':'ʻUlu Grove'}</strong><small>Start Here</small>`
 link.setAttribute('aria-label','Start Here · guided farming lessons')
 brand.replaceWith(link)
 const tip=document.createElement('dialog')
 tip.id='actionClip';tip.setAttribute('aria-labelledby','clipHeading')
 document.body.append(tip)
 function showDemo(key){
  stop()
  const [title,text]=actions[key]
  tip.innerHTML=`<div class="head"><h2 id="clipHeading">${title}</h2><button aria-label="Close demonstration">×</button></div><video muted controls loop playsinline ${matchMedia('(prefers-reduced-motion: reduce)').matches?'':'autoplay'} src="${clipSrc(key)}" aria-label="${text}"></video><p>${text}</p><button class="btn lime">Got it</button>`
  tip.querySelectorAll('button').forEach(b=>b.onclick=()=>tip.close())
  tip.showModal()
 }
 tip.onclose=()=>tip.replaceChildren()
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-demo]')
  if(b)showDemo(b.dataset.demo)
 })
 if(!intro)return
 const coach=document.createElement('section')
 coach.id='bridge';coach.className='pane';coach.setAttribute('aria-label','Free Play orientation')
 document.querySelector('main').append(coach)
 const watch=new MutationObserver(()=>{
  if(document.body.dataset.bridge==='3'&&!document.body.classList.contains('editing'))finish()
 })
 const finish=()=>{
  if(!coach.isConnected)return
  watch.disconnect()
  document.body.removeAttribute('data-bridge')
  coach.remove()
  remember()
 }
 function guide(i){
  document.body.dataset.bridge=i
  const label=i===1?'Same orchard, new controls':'Ready to edit?'
  coach.innerHTML=`<strong>${label}</strong>
   <p>${i===1?'This Free Play copy is yours to change. Move the highlighted timeline to visit another year.':'Tap Edit layout to add a crop, or show every tool. Start Here takes you back to your lesson.'}</p>
   <div><button class="btn" data-demo="${i===1?'bridge':'edit'}">Show me</button><button class="btn lime" id="allControls">Show all tools</button></div>`
  $('allControls').onclick=finish
 }
 function advance(){
  if(document.body.dataset.bridge==='1')guide(2)
 }
 guide(1)
 $('scrub').addEventListener('input',advance)
 $('scrub').addEventListener('keydown',e=>{if(/^Arrow|Home|End/.test(e.key))advance()})
 $('play').addEventListener('click',advance)
 $('edit').addEventListener('click',()=>{
  if(!coach.isConnected)return
  document.body.dataset.bridge='3'
  watch.observe(document.body,{attributes:true,attributeFilter:['class']})
 },{once:true})
 const onEntry=e=>{
  if(!coach.isConnected||document.body.dataset.bridge==='3'||e.target.closest('#edit'))return
  if(e.target.closest('[data-mode],[data-layout],[data-action]:not([data-action=play])'))finish()
 }
 document.addEventListener('click',onEntry,true)
}
