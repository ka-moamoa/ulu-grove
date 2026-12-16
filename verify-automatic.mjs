import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {windExample} from './src/windScenario.js'
import {project} from './src/fieldwork.js'

const out=process.env.SHOTS||'checks'
mkdirSync(out,{recursive:true})
const url=new URL(process.env.DEMO_URL||pathToFileURL(resolve('docs/index.html')).href)
url.searchParams.set('example','wind')
url.hash='compare'
const errors=[]
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader','--enable-gpu']})

async function check(mobile){
 const prefix=mobile?'mobile':'desktop'
 const viewport=mobile?{width:375,height:812}:{width:1440,height:900}
 const page=await browser.newPage({viewport,hasTouch:mobile,deviceScaleFactor:1,acceptDownloads:true})
 page.setDefaultTimeout(16000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 const el=s=>page.locator(s),click=s=>el(s).click()
 const field=k=>el('#planStorm [name="'+k+'"]')
 const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ulu-grove:wind:v1')))
 const shot=async name=>{
  await page.evaluate(async()=>{
   await document.fonts.ready
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  })
  await page.screenshot({path:resolve(out,'auto-'+prefix+'-'+name+'.png')})
 }
 const seek=async year=>{
  await el('#scrub').evaluate((e,x)=>{e.value=x;e.dispatchEvent(new Event('input'))},year)
  assert.equal(await el('#year').innerText(),'Year '+year)
 }
 const marker=(i,id)=>el('button[data-tree-side="'+i+'"][data-tree-id="'+id+'"]')
 const counts=async(kind,n0,n1)=>{
  await page.waitForFunction(([kind,targets])=>targets.every((n,i)=>
   document.querySelectorAll('button[data-tree-kind="'+kind+'"][data-tree-side="'+i+'"]').length===n),[kind,[n0,n1]])
 }
 const okWidth=async s=>assert.ok(await el(s).evaluate(e=>e.scrollWidth<=e.clientWidth+1),'clipped '+s)
 const setting=async()=>{
  await click('#stormButton')
  await el('#planStorm').waitFor({state:'visible'})
  assert.equal(await field('automatic').inputValue(),'1')
  await okWidth('#modal')
 }
 const save=async()=>{
  await click('#planStorm [name=saveOnly]')
  await el('#modal').waitFor({state:'hidden'})
 }
 try{
  await page.goto(url.href,{waitUntil:'load',timeout:90000})
  await el('#planPair').waitFor({state:'visible'})
  await seek(1)
  await setting()
  assert.match(await el('#outcome0').innerText(),/12 lost/)
  assert.match(await el('#outcome1').innerText(),/2 lost · 6 damaged/)
  await shot('settings')
  await el('#speed').evaluate(e=>{e.value='4';e.dispatchEvent(new Event('change'))})
  await click('#planStorm [type=submit]:not([name])')
  await page.waitForFunction(()=>document.querySelector('#yearsub').innerText==='Storm')
  await page.waitForFunction(()=>{
   if(parseFloat(document.querySelector('#planProgress').style.transform.slice(7))<.56)return false
   document.querySelector('#play').click()
   return true
  })
  await counts('lost',12,2)
  await counts('hurt',0,6)
  await shot('wind')
  await seek(5)
  await counts('lost',12,2)
  assert.equal((await marker(1,6).getAttribute('data-tree-kind')),'lost')
  assert.equal((await marker(1,4).getAttribute('data-tree-kind')),'hurt')
  const source=windExample(),rows=project(source)
  assert.deepEqual(await stored(),source)
  for(const year of [5,6,7,8,9,10]){
   await seek(year)
   for(const side of [0,1]){
    const lb=Number((await el('#sideYield'+side).innerText()).replaceAll(',','').split(' ')[0])
    assert.ok(Math.abs(lb-rows[side][year-1].lb)<.051)
   }
   if(year===6){
    await counts('new',12,2)
    await counts('hurt',0,6)
    await shot('replant')
   }
  }
  await counts('hurt',0,0)
  await seek(5)
  await shot('after')
  await click('#actions [data-action=report]')
  await el('#treeLedger summary').click()
  await okWidth('#modal')
  assert.equal(await el('#treeLedger tbody tr').count(),20)
  await el('#treeLedger h3').last().scrollIntoViewIfNeeded()
  await shot('report')
  const [dl]=await Promise.all([page.waitForEvent('download'),click('#modal [data-action=csv]')])
  const [head,...lines]=readFileSync(await dl.path(),'utf8').trim().split(/\r?\n/).map(s=>s.split(','))
  assert.equal(lines.length,20)
  for(const i of [0,1]){
   const r=lines[i*10+4]
   assert.equal(+r[head.indexOf('effective_lost_trees')],[12,2][i])
   assert.equal(+r[head.indexOf('auto_limit_kt')],70)
  }
  await page.keyboard.press('Escape')
  await marker(1,4).click()
  await okWidth('#careBox')
  assert.match(await el('.treeExposure').innerText(),/67\.7|67\.6/)
  assert.match(await el('.treeExposure').innerText(),/G1/)
  await shot('why')
  await click('#cancelCare')
  await marker(1,6).click()
  assert.match(await el('.treeExposure').innerText(),/reached/)
  await el('#careChoice').selectOption('y1')
  await click('#saveCare')
  await counts('lost',12,1)
  assert.deepEqual((await stored()).field.layouts[1].care[6],{years:1})
  await page.reload()
  await el('#planPair').waitFor({state:'visible'})
  await seek(5)
  await counts('lost',12,1)
  await marker(1,6).click()
  await el('#careChoice').selectOption('default')
  await click('#saveCare')
  await counts('lost',12,2)
  await setting()
  await field('bearing').fill('270')
  assert.match(await el('#outcome1').innerText(),/8 lost/)
  await field('bearing').fill('90')
  await field('limit').fill('76')
  assert.match(await el('#outcome0').innerText(),/0 lost/)
  await field('limit').fill('70')
  await click('#rcAssumptions summary')
  await field('canopy').fill('0')
  assert.match(await el('#outcome1').innerText(),/8 lost/)
  await field('canopy').fill('15')
  await field('fail').fill('75')
  await field('replant').selectOption('0')
  assert.match(await el('#outcome1').innerText(),/8 lost.*Row failed/)
  await save()
  await seek(6)
  await counts('lost',12,8)
  await shot('failed')
  await setting()
  await field('event').selectOption('4')
  await field('limit').fill('40')
  await save()
  await seek(5)
  const pinned=await stored()
  assert.equal(pinned.field.weather.event,4)
  assert.deepEqual(pinned.field.weather.pin,source.field.weather.pin)
  const ref=project(pinned).map(r=>r[4].outcomes.filter(t=>t?.lost).length)
  await counts('lost',...ref)
  await shot('pinned')
  assert.equal(await page.evaluate(()=>localStorage.getItem('ulu-grove:plans:v1')),null)
  console.log('Passed '+prefix+' regular automatic storm, tree outcomes, row failure, override, CSV and WRF at pin',ref)
 }finally{await page.close()}
}
try{
 await check(false)
 await check(true)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
