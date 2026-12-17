import assert from 'node:assert/strict'
import {readFile, mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {lessonField} from './src/lesson.js'
import {compass, project} from './src/fieldwork.js'
import {run} from './src/model.js'

const out=process.env.SHOTS||'checks'
await mkdir(out,{recursive:true})
const url=new URL(process.env.DEMO_URL||pathToFileURL(resolve('docs/play.html')).href)
url.searchParams.set('lesson','storm')
const fmt=value=>value.toLocaleString('en-US',{maximumFractionDigits:1})
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader','--enable-gpu']})
const stored={'ulu-grove:plans:v1':JSON.stringify(lessonField(2,37)),'ulu-grove:forest:v1':'existing plan'}
const labels=['Trees lost in year 5','Injured survivors','Year 6 harvest (lb)','Year 10 harvest (lb)','Ten-year harvest (lb)']
function expected(edge,draw){
 const game=lessonField(edge,draw)
 assert.deepEqual(game.plans[0],game.plans[1])
 assert.equal(game.plans[0].filter(p=>p?.kind==='ulu').length,12)
 const {weather,layouts}=game.field
 assert.equal(weather.speed,110)
 assert.equal(weather.bearing,45)
 assert.equal(weather.auto.seed,draw)
 assert.equal(weather.auto.replant,1)
 assert.deepEqual(layouts[0].edges,[0,0,0,0])
 assert.deepEqual(layouts[1].edges,compass.map((_,i)=>Number(i===edge)))
 assert.equal(layouts[1].height,8)
 const rows=project(game)
 const stats=rows.map(years=>{
  const storm=years[4]
  const lost=storm.outcomes.filter(tree=>tree?.lost).length
  const hurt=storm.outcomes.filter((tree,i)=>tree&&!tree.lost&&storm.damage[i]>0).length
  return [lost,hurt,years[5].lb,years[9].lb,years.reduce((sum,y)=>sum+y.lb,0)]
 })
 return {stats,rows,game,table:labels.map((label,i)=>[label,...stats.map(row=>fmt(row[i]))])}
}

async function verify(mobile){
 const size=mobile?'mobile':'desktop'
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile,acceptDownloads:true})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.setDefaultTimeout(15000)
 await page.addInitScript(entries=>{
  for(const [k,v] of Object.entries(entries))if(!(k in localStorage))localStorage.setItem(k,v)
 },stored)
 const loc=s=>page.locator(s)
 const click=s=>mobile?loc(s).first().tap():loc(s).first().click()
 const shot=async name=>{
  await page.evaluate(()=>document.fonts.ready)
  await page.screenshot({path:resolve(out,'lesson-'+size+'-'+name+'.png')})
 }
 const checkWidth=async s=>{
  const [w,limit]=await loc(s).evaluate(el=>[el.scrollWidth,el.clientWidth])
  assert(w<=limit+1,size+' '+s+' has horizontal overflow '+w+' / '+limit)
 }
 const checkStorage=async()=>{
  assert.deepEqual(await page.evaluate(()=>({...localStorage})),stored)
  assert.deepEqual(await page.evaluate(()=>({...sessionStorage})),{})
 }
 const rows=selector=>loc(selector).evaluateAll(trs=>trs.map(tr=>[...tr.cells].map(c=>c.textContent.trim())))
 const results=[]
 async function trial(edge,draw,first=false){
  const test=expected(edge,draw)
  await click('#guess input[name=edge][value="'+edge+'"]')
  await click('#guess input[name=pick][value="0"]')
  const reason='Wind & shelter <test> '+compass[edge]+' '+draw
  await loc('#reason').fill(reason)
  if(first)await shot('prediction')
  await click('#guess button[type=submit]')
  assert((await loc('#testTitle').innerText()).includes(compass[edge]))
  await checkWidth('#lessonBar')
  if(first){
   await loc('#speed').selectOption('4')
   await page.waitForFunction(()=>document.querySelector('#yearsub').textContent==='Storm')
   await shot('storm')
   await loc('#defense').waitFor({state:'visible',timeout:35000})
   assert.equal(await loc('#year').textContent(),'Year 10')
  }else await click('#reviewTrial')
  await loc('#defense').waitFor({state:'visible'})
  assert((await loc('#assignment').textContent()).includes(reason))
  await checkWidth('#assignment')
  assert.deepEqual(await rows('#assignment table:first-of-type tbody tr'),test.table)
  const note='Evidence '+compass[edge]+' draw '+draw+' · B had '+test.table[0][2]+' losses.'
  await loc('#defense').fill(note)
  results.push({edge,draw,test,note,reason})
  if(results.length>1)assert.deepEqual(await rows('#assignment table:last-of-type tbody tr'),results.map(({edge,draw,test})=>[String(draw),compass[edge],test.table[0][2],fmt(test.stats[1][4]-test.stats[0][4])]))
  console.log(size,compass[edge],draw,test.table.map(row=>row.slice(1)))
  await checkStorage()
 }
 try{
  await page.goto(url.href)
  await loc('#assignment[open] #guess').waitFor()
  await shot('start')
  await checkWidth('#assignment')
  await checkStorage()
  assert.equal(await loc('#guess input:checked').count(),0)
  assert.equal(await loc('#guess').evaluate(form=>form.checkValidity()),false)
  await trial(0,1,true)
  await shot('review')
  await click('#assignment [data-review="5"]')
  assert.equal(await loc('#year').textContent(),'Year 5')
  await loc('.treeMarks button[data-tree-kind=lost]').first().waitFor()
  await shot('year5')
  for(const kind of ['lost','survivor']){
   const sel='.treeMarks button'+(kind==='lost'?'[data-tree-kind=lost]':':not([data-tree-kind=lost])')
   const {treeId:id,treeSide:side}=await loc(sel).first().evaluate(el=>({...el.dataset}))
   await click(sel)
   await loc('#findings').waitFor()
   await checkWidth('#assignment')
   const {rows:both,game}=results[0].test
   const base=run(game.plans[0],game.settings,game.site)
   assert.deepEqual(await rows('#assignment tbody tr'),both[side].slice(4).map(y=>[String(y.year),String(y.details[id]?.age??'Gap'),fmt(y.details[id]?.lb??0),fmt(base[y.year-1].details[id].lb)]))
   await shot(kind)
   await click(kind==='lost'?'#backField':'#findings')
  }
  for(const year of [6,10]){
   await click('#assignment [data-review="'+year+'"]')
   assert.equal(await loc('#year').textContent(),'Year '+year)
   await click('#reviewTrial')
   assert.equal(await loc('#defense').inputValue(),results[0].note)
  }
  await click('#revise')
  assert(await loc('#guess input[name=edge][value="0"]').isDisabled())
  await trial(1,1)
  assert.deepEqual(results[0].test.stats[0],results[1].test.stats[0])
  assert.notDeepEqual(results[0].test.stats[1],results[1].test.stats[1])
  for(const draw of [2,3]){
   await click('#newDraw')
   assert(await loc('#guess input[name=edge][value="1"]').isChecked())
   await trial(1,draw)
  }
  await shot('trials')
  const [file]=await Promise.all([page.waitForEvent('download'),click('#notes')])
  assert.equal(file.suggestedFilename(),'ulu-grove-trials.txt')
  const txt=await readFile(await file.path(),'utf8')
  assert.equal(txt.split('Wind draw ').length,5)
  for(const {reason,note,test} of results){
   assert(txt.includes(reason)&&txt.includes(note))
   for(const [title,a,b] of test.table)assert(txt.includes(title+'    A '+a+'    B '+b))
  }
  await checkStorage()
  await page.reload()
  await loc('#assignment[open] #guess').waitFor()
  assert.equal(await loc('#reason').inputValue(),'')
  assert.equal(await loc('#guess input:checked').count(),0)
  await checkStorage()
  assert.deepEqual(errors,[])
 }catch(err){
  console.error(size,errors)
  await shot('error')
  throw err
 }finally{await page.close()}
}
try{
 await verify(false)
 await verify(true)
 console.log('Classroom lesson verified on desktop and mobile')
}finally{await browser.close()}
