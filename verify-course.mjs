import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {restore,project} from './src/fieldwork.js'
import {practice,practiceResults,stormPractice} from './src/practice.js'
import {progressKey,copyKey,number,dollars,ledger} from './src/training.js'
import {readings} from './src/courseReadings.js'

const out=process.env.SHOTS||'checks'
await mkdir(out,{recursive:true})
const url=new URL(process.env.DEMO_URL||pathToFileURL(resolve('docs/play.html')).href)
url.searchParams.set('learn','1')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader','--enable-gpu']})
const action=(name,value)=>'[data-do="'+name+'"]'+(value===undefined?'':'[data-value="'+value+'"]')

async function play(mobile){
 const device=mobile?'phone':'laptop'
 const viewport=mobile?{width:390,height:844}:{width:1366,height:768}
 const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,acceptDownloads:true,
  reducedMotion:mobile?'reduce':'no-preference'})
 page.setDefaultTimeout(15000)
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('response',r=>{if(r.status()>=400&&r.url().includes('/hints/'))errors.push(r.url())})
 const el=s=>page.locator(s)
 const panel=el('#learnPanel')
 const ready=async()=>{
  await page.waitForSelector('#learnPanel h2')
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))})
 }
 const shot=async name=>{
  await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))))
  await page.screenshot({path:resolve(out,'course-'+device+'-'+name+'.png')})
 }
 const click=q=>mobile?el(q).first().tap():el(q).first().click()
 const doIt=(name,v)=>click(action(name,v))
 const close=async()=>{
  await click('#lessonDialog '+action('close'))
  await el('#lessonDialog').waitFor({state:'hidden'})
 }
 const stored=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),progressKey)
 async function fit(selector){
  const {width,content}=await el(selector).evaluate(e=>({width:e.clientWidth,content:e.scrollWidth}))
  assert.ok(content<=width+1,device+' '+selector+' too wide '+content+' > '+width)
 }
 const open=async i=>{
  await ready()
  const c=await stored()
  assert.equal(c.selected,i)
  assert.equal(await panel.locator('h2').innerText(),readings[i-1].title)
  await fit('#learnPanel')
  await fit('#learnBar')
  if(c.done)await fit('#learnDock')
  assert.ok(await el('#learnBar '+action('free')).isVisible())
 }
 const proceed=async i=>{
  await open(i)
  const c=await stored()
  assert.equal(c.done,i)
  assert.equal(c.records.length,i)
  assert.equal(c.log.length,i)
  assert.equal(c.phase,0)
  await doIt('next')
  await open(i+1)
 }
 const mistake=async (name,value)=>{
  const before=(await stored()).done
  await doIt(name,value)
  assert.ok((await el('#learnFeedback').innerText()).length>10)
  assert.equal((await stored()).done,before)
 }
 const hint=async label=>{
  await doIt('help')
  const video=el('#lessonDialog video')
  await video.waitFor()
  await page.waitForFunction(()=>document.querySelector('#lessonDialog video')?.readyState>=2)
  const [duration,muted,description]=await video.evaluate(v=>[v.duration,v.muted,v.getAttribute('aria-label')])
  assert.ok(duration>=.95&&duration<=2.1,label+' clip '+duration+' s')
  assert.ok(muted&&description,label+' should have a muted demonstration and a text equivalent')
  if(!mobile)await page.waitForFunction(()=>document.querySelector('#lessonDialog video')?.currentTime>0)
  if(label==='plant')await shot('hint')
  await close()
 }
 const downloaded=async q=>{
  const [d]=await Promise.all([page.waitForEvent('download'),click(q)])
  return readFile(await d.path(),'utf8')
 }
 const fieldNote='Check irrigation <and> cart width & labor.'
 const review='I would walk the lane with a loaded cart and measure the tightest turn.'
 const choices={planted:true,goal:mobile?'Food':'Income',site:mobile?'wet':'dry',layout:mobile?'tree':'lane',
  bed:mobile?'kalo':'uala',cut:true,scout:'C3',crop:mobile?'maia':'cacao',sold:mobile?90:80,
  buyer:mobile?'Market':'Processor',price:mobile?3:2.45,wage:mobile?25:22}
 try{
  await page.goto(url.href)
  await open(1)
  assert.equal((await stored()).done,0)
  assert.ok(await el('#learnDock').isHidden())
  assert.equal(await el('header button:visible, #actions button:visible, #tools button:visible').count(),0)
  await shot('start')
  await hint('plant')
  await doIt('list')
  assert.equal(await el('.courseIndex button').count(),12)
  assert.equal(await el('.courseIndex button:disabled').count(),11)
  await shot('index')
  await close()
  await doIt('detail')
  await el('#noteText').fill(fieldNote)
  await close()
  // A novice can plant by pressing the label or directly tapping the projected square.
  if(mobile)await doIt('spot')
  else{
   const point=await el('#learnMark polygon').evaluate(e=>{
    const r=e.getBoundingClientRect()
    return [r.left+r.width/2,r.top+r.height/2]
   })
   await page.mouse.click(...point)
  }
  await el('#growCrop').waitFor()
  assert.equal((await stored()).choices.planted,true)
  await page.reload()
  await open(1)
  await hint('grow')
  await doIt('grow')
  await el(action('goal',choices.goal)).waitFor()
  assert.match(await panel.innerText(),/5 lb/)
  assert.match(await el('#learnYear').innerText(),/25 lb/)
  await shot('harvest')
  await doIt('goal',choices.goal)
  await doIt('time')
  await doIt('year',10)
  assert.match(await el('#learnYear').innerText(),/Year 10/)
  await doIt('back')
  await proceed(1)
  await hint('site')
  await doIt('site',choices.site)
  await mistake('rain','wet')
  await shot('site')
  await doIt('rain','dry')
  await doIt('siteInfo')
  await fit('#lessonDialog')
  await close()
  await proceed(2)
  await hint('lane')
  await doIt('layout',choices.layout)
  await doIt('swap')
  assert.match(await el('#learnYear').innerText(),/Layout A/)
  await shot('layout-a')
  await doIt('swap')
  assert.match(await el('#learnYear').innerText(),/Layout B/)
  await doIt('back')
  await proceed(3)
  await mistake('water','rain')
  await doIt('water','flow')
  await doIt('bed',choices.bed)
  await proceed(4)
  await shot('prune')
  await doIt('spot')
  assert.match(await panel.innerText(),/106\.25/)
  await mistake('cutcheck','same')
  await doIt('cutcheck','less')
  await doIt('sun')
  await shot('sun')
  await doIt('back')
  await proceed(5)
  await doIt('spot')
  await mistake('scout','diagnose')
  await doIt('scout','record')
  await proceed(6)
  await shot('crops')
  await doIt('crop',choices.crop)
  await proceed(7)
  await mistake('grade','total')
  await doIt('grade','clean')
  await doIt('sold',choices.sold)
  await proceed(8)
  await doIt('buyer',choices.buyer)
  // Look up an earlier decision, then resume the in-progress buyer exercise.
  await doIt('list')
  await doIt('jump',1)
  await doIt('detail')
  assert.equal(await el('#noteText').inputValue(),fieldNote)
  await close()
  await doIt('list')
  await click('#lessonDialog '+action('jump',9))
  const input=el('#rateValue')
  await input.fill('-1')
  assert.ok(await input.evaluate(e=>!e.checkValidity()))
  await input.fill(String(choices.price))
  await doIt('swap')
  await doIt('back')
  assert.equal(await input.inputValue(),String(choices.price))
  await click('#learnPanel form button')
  await proceed(9)
  await input.fill(String(choices.wage))
  await click('#learnPanel form button')
  await mistake('finance','sales')
  await shot('budget')
  await doIt('cash')
  const cash=practiceResults(choices).cash[1]
  const cells=await el('.scrollCash tbody tr').evaluateAll(tr=>tr.map(r=>Array.from(r.cells,c=>c.innerText)))
  assert.deepEqual(cells,cash.map(r=>[String(r.year),...[r.sales,r.costs,r.net,r.cumulative].map(dollars)]))
  await shot('ledger')
  await close()
  await doIt('finance','gap')
  assert.ok((await panel.innerText()).includes(dollars(ledger(cash).net)))
  await shot('core-complete')
  await proceed(10)
  await doIt('edge',1)
  await el(action('recordStorm')).waitFor()
  const rows=project(stormPractice(choices,1,1))
  assert.ok((await panel.innerText()).includes(rows.map(r=>number(r[9].total)).join(' / ')))
  await shot('storm')
  await doIt('edgeReset')
  await doIt('edge',3)
  if(!mobile)await doIt('skip')
  await doIt('newseed')
  if(!mobile)await doIt('skip')
  await doIt('recordStorm')
  const test=(await stored()).choices
  assert.equal(test.seed,2)
  assert.equal(test.edge,3)
  await proceed(11)
  await el('#revision').fill(review)
  await page.reload()
  await open(12)
  assert.equal(await el('#revision').inputValue(),review)
  await click('#learnPanel form button')
  await shot('review')
  assert.equal((await stored()).done,12)
  const journal=await downloaded('#learnPanel '+action('notes'))
  for(const item of [fieldNote,review,...readings.map(r=>r.title),number(cash[9].cumulative,2)])assert.ok(journal.includes(item),'missing journal content '+item)
  await doIt('list')
  const plan=JSON.parse(await downloaded('#lessonDialog '+action('export')))
  assert.deepEqual(restore(plan),practice(choices))
  assert.equal(await el('.courseIndex button:disabled').count(),0)
  await doIt('jump',3)
  await click('#learnPanel '+action('redo'))
  await close()
  assert.equal((await stored()).done,12)
  await click('#learnPanel '+action('redo'))
  await doIt('reset',3)
  const retried=await stored()
  assert.equal(retried.done,2)
  assert.equal(retried.notes[1],fieldNote)
  assert.equal(retried.choices.layout,undefined)
  assert.deepEqual(await page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[copyKey,'ulu-grove:plans:v1']),[null,null])
  assert.deepEqual(errors,[])
  console.log(device,'passed 10 core + 2 optional lessons, hints, persistence, journal, export and retry')
 }catch(error){
  await shot('failure').catch(()=>{})
  console.error(device,errors,await panel.innerText().catch(()=>''),await stored().catch(()=>null))
  throw error
 }finally{await page.close()}
}
try{await play(false);await play(true)}finally{await browser.close()}
