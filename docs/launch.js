const $=id=>document.getElementById(id)
const all=q=>Array.from(document.querySelectorAll(q))
const menu=$('menu')
try{
 const course=JSON.parse(localStorage.getItem('ulu-grove:lessons:v1'))
 if(course?.v===1&&(course.done||course.phase)){
  for(const link of all('a[href="./play.html?learn=1"]'))link.firstChild.textContent=course.done===12?'Review lessons ':'Resume lessons '
 }
}catch{}
const closeMenu=()=>menu.setAttribute('aria-expanded','false')
menu.onclick=()=>menu.setAttribute('aria-expanded',String(menu.getAttribute('aria-expanded')!=='true'))
document.addEventListener('click',e=>{if(!menu.contains(e.target))closeMenu()})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){closeMenu();menu.focus()}
})

const scenes=[
 ['firstA','firstB','Year 5 · Before landfall','Each tree at G6 is on track for its first 5 lb of fruit. Drag the divider to look along the fence, then choose “After the storm” to test your prediction.'],
 ['open','shelter','Year 5 · The wind drops','In A, G6 falls. In B, it stands with major damage. Neither tree yields fruit this year. How soon would you expect the surviving tree to catch up?'],
 ['lateA','lateB','Year 7 · Two harvests later','A’s replacement went in last year and has yet to bear. B’s survivor gave 13 lb last year and now gives 50 lb. Its crown is filling in.']
]
function stage(index){
 const [a,b,title,story]=scenes[index]
 $('aSide').src='media/'+a+'.webp'
 $('bSide').src='media/'+b+'.webp'
 $('result').innerHTML=`<h3>${title}</h3><p>${story}</p>`+(index===2?'<p>Across all twelve trees, B produces 6,889 lb over ten years versus A’s 6,311 lb. That 578 lb gain is unusually large. Averaged across possible draws, the modeled gain is about 89 lb.</p>':'')
 all('[data-stage]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.stage===index)))
}
all('[data-stage]').forEach(el=>el.onclick=()=>stage(+el.dataset.stage))
function split(){
 const n=$('split').valueAsNumber
 $('split').parentElement.style.setProperty('--cut',n+'%')
 $('split').setAttribute('aria-valuetext',n+'% open layout A, '+(100-n)+'% sheltered layout B')
}
$('split').oninput=split
split()

const forest='./play.html?example=forest',risk='./play.html?example=risk#compare'
const films={
 teaser:{title:'ʻUlu Grove · Teaser',url:risk,chapters:[]},
 tour:{title:'Which layout would you plant?',url:forest,chapters:[[0,'Food forest'],[8,'Choose a site'],[25,'Switch layouts'],[36,'Play the storm'],[70,'Compare harvests'],[80,'Sales and costs'],[93,'Save a plan'],[101,'Test a windbreak']]},
 plant:{title:'Plan a mixed planting',url:forest,chapters:[[4,'Farm plan'],[12,'Schedule cacao'],[25,'Prune an ʻulu'],[41,'December sunlight']],question:'Can you fit cacao where ʻuala grew? Schedule the switch and check the light under a pruned ʻulu.'},
 storm:{title:'Test a windbreak',url:risk,chapters:[[4,'Set a storm'],[13,'Change one edge'],[25,'Play both layouts'],[36,'Read the damage'],[41,'Replant G6'],[58,'Try a new run']],question:'Turn the east windbreak off, then back on. Watch tree G6 and try replanting it a year later.'},
 harvest:{title:'Check costs and labor',url:forest,chapters:[[0,'Open Budget'],[10,'Set wages and prices'],[24,'Sales and costs'],[32,'Labor hours'],[42,'Nursery orders']],question:'Which layout needs more hands at harvest? Count your own time and check what’s left after expenses.'}
}
const artwork=id=>'media/'+id+(id==='teaser'?'.webp':'.jpg')
all('[data-lesson]').forEach(btn=>btn.onclick=()=>{
 const id=btn.dataset.lesson,film=films[id]
 all('[data-lesson]').forEach(el=>el.setAttribute('aria-pressed',String(el===btn)))
 $('featuredLesson').dataset.film=id
 $('featuredLesson').setAttribute('aria-label','Play '+film.title)
 $('takeaway').textContent=film.question
 $('filmArt').src=artwork(id)
 $('tryLesson').href=film.url
})
const player=$('player'),screenEl=$('screen')
let captionURL
const stamp=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
function watch(id){
 const film=films[id]
 $('filmName').textContent=film.title
 $('tryFilm').href=film.url
 $('unavailable').hidden=true
 $('chapters').innerHTML=film.chapters.map(([t,chapter])=>`<button data-cue="${t}"><time>${stamp(t)}</time>${chapter}</button>`).join('')
 $('chapters').hidden=!film.chapters.length
 all('[data-cue]').forEach(el=>el.onclick=()=>{
  screenEl.currentTime=+el.dataset.cue
  screenEl.play().catch(()=>{})
 })
 const vtt=window.groveCaptions[id]
 const words=vtt.trim().split(/\r?\n\s*\r?\n/).slice(1).map(cue=>cue.split(/\r?\n/).slice(1).join(' ')).filter(Boolean)
 $('transcript').replaceChildren()
 for(let i=0;i<words.length;i+=4){
  const p=document.createElement('p')
  p.textContent=words.slice(i,i+4).join(' ')
  $('transcript').append(p)
 }
 $('transcript').parentElement.open=false
 $('downloadFilm').href='media/'+id+'.mp4'
 $('downloadSubs').href='media/'+id+'.vtt'
 screenEl.poster=artwork(id)
 captionURL=URL.createObjectURL(new Blob([vtt],{type:'text/vtt'}))
 const track=document.createElement('track')
 Object.assign(track,{kind:'captions',srclang:'en',label:'English',src:captionURL,default:true})
 screenEl.append(track)
 screenEl.src=$('downloadFilm').href
 player.showModal()
 player.scrollTop=0
 screenEl.play().catch(()=>{if(screenEl.error)$('unavailable').hidden=false})
}
screenEl.addEventListener('error',()=>{if(player.open)$('unavailable').hidden=false})
all('button[data-film]').forEach(el=>el.onclick=()=>watch(el.dataset.film))
$('closeFilm').onclick=()=>player.close()
player.onclick=e=>{
 const r=player.getBoundingClientRect()
 if(e.target===player&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))player.close()
}
player.onclose=()=>{
 screenEl.pause()
 screenEl.removeAttribute('src')
 screenEl.replaceChildren()
 screenEl.load()
 URL.revokeObjectURL(captionURL)
}

// Direct links let a teacher open a single lesson on the classroom display.
// A browser may require a tap on the native controls before playing sound.
function linkedFilm(){
 const id=location.hash.match(/^#film-(teaser|tour|plant|storm|harvest)$/)?.[1]
 if(id&&!player.open)watch(id)
}
player.addEventListener('close',()=>{
 if(location.hash.startsWith('#film-'))history.replaceState(null,'',location.pathname+location.search)
})
addEventListener('hashchange',linkedFilm)
linkedFilm()
