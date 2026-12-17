import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {placeExample} from './src/windScenario.js'
import {project,restore} from './src/fieldwork.js'

const out=process.env.SHOTS||'checks'
mkdirSync(out,{recursive:true})
const url=new URL(process.env.DEMO_URL||pathToFileURL(resolve('docs/index.html')).href)
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader','--enable-gpu']})
async function check(mobile){
 const prefix=mobile?'mobile':'desktop',errors=[],requests=[]
 const page=await browser.newPage({viewport:mobile?{width:375,height:812}:{width:1440,height:900},hasTouch:mobile,deviceScaleFactor:1,acceptDownloads:true})
 page.setDefaultTimeout(30000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|GL_INVALID|WebGLProgram:/.test(m.text()))errors.push(m.text())})
 page.on('request',r=>requests.push(r.url()))
 // A file:// source checkout cannot fetch adjacent gzip files. Provide the
 // exact same terrain assets as the offline HTML for that one test path.
 if(url.protocol==='file:'&&url.pathname.endsWith('/docs/index.html')){
  const chunks={}
  for(const id of ['9-6','1-6'])chunks[id+'.gz']=readFileSync('docs/relief/'+id+'.gz').toString('base64')
  await page.addInitScript(data=>{globalThis.groveRelief=data},chunks)
 }
 const el=s=>page.locator(s),click=s=>el(s).click(),field=k=>el('#planStorm [name="'+k+'"]')
 const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ulu-grove:plans:v1')))
 const shot=async name=>{
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))})
  await page.screenshot({path:resolve(out,'place-'+prefix+'-'+name+'.png')})
 }
 const seek=async year=>{
  await el('#scrub').evaluate((e,x)=>{e.value=x;e.dispatchEvent(new Event('input'))},year)
  assert.equal(await el('#year').innerText(),'Year '+year)
 }
 const pin=async text=>{
  await click('header [data-action=mapsite]')
  await el('#latlon').fill(text)
  await el('#latlon').press('Enter')
  await click('#pinApply')
  await el('#siteRisks').waitFor({state:'visible'})
  const saved=await stored()
  assert.equal(saved.field.weather.ground.resolution,10)
  assert.deepEqual(restore(saved),saved)
  return saved
 }
 try{
  await page.goto(url.href,{waitUntil:'load',timeout:90000})
  await el('#loading').waitFor({state:'hidden'})
  await seek(4)
  if(!mobile){
   await page.mouse.move(726,456)
   await page.mouse.wheel(0,-380)
   await page.mouse.move(120,42)
   await page.waitForTimeout(360)
   await shot('loi')
   await click('[data-cam=home]')
  }
  await click('#edit')
  assert.match(await el('[data-tool=kalo]').innerText(),/Loʻi/)
  await click('[data-tool=kalo]')
  await shot('edit')
  await click('#edit')
  const east=await pin('19.69, -155.13')
  await shot('hilo')
  for(const layer of ['wet','gust']){
   const target='[data-action=shade-'+layer+']'
   await click(target)
   assert.equal(await el(target).getAttribute('aria-pressed'),'true')
   await shot(layer)
   const point=mobile?{x:188,y:274}:{x:676,y:418}
   if(mobile)await page.touchscreen.tap(point.x,point.y)
   else await page.mouse.click(point.x,point.y)
   assert.match(await el('#siteReadout').textContent(),/[A-H][1-6] · Gust.*Anchorage/)
  }
  assert.ok(east.field.weather.mapped)
  assert.equal(await el('#siteRisks .fieldMap i').count(),96)
  await click('#lab [data-action=planstorm]')
  assert.equal(await el('#byPin').getAttribute('aria-pressed'),'true')
  await el('#patchGrid').evaluate(e=>e.scrollIntoView({block:'center'}))
  await click('[data-square="7"]')
  assert.match(await el('#placeHint').innerText(),/H1 .*Gust.*Anchorage/)
  await shot('panel')
  assert.ok(await el('#modal').evaluate(e=>e.scrollWidth<=e.clientWidth+1))
  assert.match(await el('#pinMethod').innerText(),/WRF.*24 h/)
  await field('event').selectOption('3')
  const wet=await field('wet').inputValue()
  assert.doesNotMatch(await el('#pinMethod').innerText(),/WRF.*24 h/)
  await field('speed').fill('90')
  await field('bearing').fill('90')
  const eastGust=await field('gust').inputValue()
  await field('bearing').fill('270')
  assert.notEqual(await field('gust').inputValue(),eastGust)
  assert.equal(await field('wet').inputValue(),wet)
  await click('#byHand')
  await click('#pickWet')
  await click('[data-square="28"]')
  assert.equal(await field('wetCell').inputValue(),'28')
  await click('[name=saveOnly]')
  assert.equal((await stored()).field.weather.mapped,undefined)
  await click('#stormButton')
  await click('#byPin')
  await field('event').selectOption('4')
  await click('[name=saveOnly]')
  const scheduled=await stored()
  assert.deepEqual(scheduled.field.weather.auto.patches,east.field.weather.auto.patches)
  await page.reload({timeout:90000})
  await seek(5)
  assert.match(await el('#planSource').innerText(),/WRF/)
  assert.deepEqual(await stored(),scheduled)
  const west=await pin('19.643, -155.98')
  assert.deepEqual(west.plans,east.plans)
  const w=west.field.weather
  assert.equal(w.apply,5)
  assert.ok(w.auto.patches.wet<east.field.weather.auto.patches.wet)
  await shot('kona')
  assert.ok(requests.every(r=>!r.includes('-155.98')&&!r.includes('19.643')))
  if(url.protocol==='file:')assert.ok(!requests.some(r=>r.includes('/relief/')))
  else assert.ok(requests.some(r=>r.includes('/relief/')))
  const example=new URL(url)
  example.searchParams.set('example','place')
  example.hash='compare'
  await page.goto(example.href,{timeout:90000})
  await el('#planPair').waitFor({state:'visible'})
  await seek(5)
  const rows=project(placeExample())
  for(const side of [0,1]){
   const n=parseFloat(await el('#sideYield'+side).innerText())
   assert.ok(Math.abs(rows[side][4].lb-n)<.051)
  }
  await shot('example')
  await click('.planReplays [data-action=replayplanned]')
  await page.waitForFunction(()=>{
   if(!document.querySelector('#planNote').innerText.includes('Local gust'))return false
   document.querySelector('#play').click()
   return true
  })
  await shot('wind')
  await seek(6)
  await shot('recover')
  await click('#actions [data-action=report]')
  await el('#patchReport').evaluate(e=>e.scrollIntoView({block:'start'}))
  assert.match(await el('#patchReport').innerText(),/USGS ~10 m/)
  await shot('report')
  assert.deepEqual(errors,[])
  assert.deepEqual(await stored(),west)
  console.log('Passed',prefix,'pin, gust direction, soil, loʻi, manual, save and reload, second site, paired WRF playback')
 }catch(e){
  console.error(errors)
  await shot('failure').catch(()=>{})
  throw e
 }finally{await page.close()}
}
try{await check(false);await check(true)}finally{await browser.close()}
