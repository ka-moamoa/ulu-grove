import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const out=process.env.SHOTS||'checks'
mkdirSync(out,{recursive:true})
const url=new URL(process.env.DEMO_URL||pathToFileURL(resolve('docs/index.html')).href)
url.hash='map'
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader','--enable-gpu']})
const errors=[]

async function check(mobile){
 const prefix=mobile?'mobile':'desktop'
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,deviceScaleFactor:1})
 const page=await context.newPage()
 const requests=[]
 page.on('request',r=>requests.push(r.url()))
 page.setDefaultTimeout(60000)
 const fail=message=>{console.error(prefix,message);errors.push(message)}
 page.on('pageerror',e=>fail(e.message))
 page.on('console',msg=>{if(msg.type()==='error')fail(msg.text())})
 const atlas=page.locator('#atlas'),map=atlas.locator('#islandmap'),facts=atlas.locator('#sitefacts')
 const coord=atlas.locator('#latlon'),apply=atlas.locator('#pinApply'),alert=atlas.locator('#maperror')
 const lab=page.locator('#lab'),modal=page.locator('#modal')
 const action=(k,root=lab)=>root.locator('[data-action="'+k+'"]').click()
 const zoom=k=>atlas.locator('[data-zoom="'+k+'"]').click()
 const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ulu-grove:plans:v1')))
 const paint=()=>page.evaluate(async()=>{await document.fonts.ready;await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))})
 const shot=async suffix=>{
  await paint()
  await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{}))))
  await page.screenshot({path:out+'/atlas-'+prefix+(suffix?'-'+suffix:'')+'.png'})
 }
 const enter=async text=>{await coord.fill(text);await coord.press('Enter');await paint()}
 const center=async()=>{
  const rect=await map.boundingBox()
  assert.ok(rect&&rect.width>100&&rect.height>100,'Island canvas must be visible')
  const position={x:Math.floor(rect.width/2),y:Math.floor(rect.height/2)}
  if(mobile)await map.tap({position})
  else await map.click({position})
  await paint()
 }
 // Sampling the rendered pixels catches a layer switch that only updates its legend.
 const fingerprint=()=>map.evaluate(canvas=>{
  const thumb=document.createElement('canvas')
  thumb.width=32;thumb.height=32
  const c=thumb.getContext('2d')
  c.drawImage(canvas,0,0,32,32)
  return thumb.toDataURL()
 })
 const layer=async(i,credit)=>{
  const control=atlas.locator('[data-layer="'+i+'"]')
  await control.click()
  await paint()
  assert.equal(await control.getAttribute('aria-pressed'),'true')
  assert.equal(await atlas.locator('[data-layer][aria-pressed="true"]').count(),1)
  assert.match(await atlas.locator('#mapcredit').textContent(),credit)
 }
 try{
  await page.goto(url.href,{waitUntil:'load',timeout:90000})
  await atlas.waitFor({state:'visible'})
  await map.waitFor({state:'visible'})
  await facts.locator('[data-section="3"]').waitFor({state:'attached'})
  await paint()
  assert.equal(await facts.locator('[data-section]').count(),4)
  const content=await facts.textContent()
  for(const re of [/3DEP/,/Rainfall Atlas/,/SSURGO/,/PacIOOS/])assert.match(content,re)
  assert.equal(await facts.locator('.months>div').count(),12)
  assert.ok(await apply.isEnabled())
  await shot('')
  const terrain=await fingerprint()
  await layer(1,/Rainfall Atlas/)
  const rain=await fingerprint()
  assert.notEqual(terrain,rain)
  await shot('rain')
  await layer(2,/SSURGO/)
  const soil=await fingerprint()
  assert.notEqual(soil,rain)
  await shot('soil')
  await layer(3,/WRF/)
  assert.notEqual(soil,await fingerprint())
  await shot('wind')
  await layer(0,/3DEP/)
  await zoom('home');await paint()
  await center()
  assert.ok(await apply.isEnabled())
  const pin=(await coord.inputValue()).split(',').map(Number)
  assert.ok(Math.abs(pin[0]-19.6)<.03 && Math.abs(pin[1]+155.44)<.03,'A tap at island center places an inland pin')
  await map.press('ArrowRight')
  const moved=(await coord.inputValue()).split(',').map(Number)
  assert.ok(Math.abs(moved[1]-pin[1]-1/3600)<.00002,'Arrow key moves one terrain pixel')
  const beforeZoom=await fingerprint()
  await zoom('plus');await paint()
  assert.notEqual(await fingerprint(),beforeZoom)
  await zoom('minus');await zoom('home');await paint()

  await enter('20.23, -155.80')
  assert.ok(await apply.isEnabled())
  assert.match(await facts.textContent(),/Kapaʻau/)
  assert.match(await facts.locator('[data-section="1"]').textContent(),/1,703 mm/)
  await shot('kohala')
  await enter('19.2, -154.8')
  assert.ok(await alert.isVisible())
  assert.ok(await apply.isDisabled())
  assert.match(await alert.textContent(),/land/i)
  assert.match(await facts.textContent(),/Kapaʻau/)
  await enter('19.69, -155.13')
  assert.ok(await alert.isHidden())
  assert.ok(await apply.isEnabled())
  assert.match(await facts.textContent(),/Hilo/)
  assert.match(await facts.locator('[data-section="1"]').textContent(),/4,707 mm/)
  await atlas.locator('#pinSources').click()
  const sources=page.locator('#sources')
  assert.match(await sources.textContent(),/Giambelluca/)
  await sources.locator('button.close').click()
  await apply.click()
  await atlas.waitFor({state:'hidden'})
  await lab.locator('[data-action="pinplan"]').waitFor({state:'visible'})
  assert.match(await lab.innerText(),/Site plan/)
  const previous=await stored()
  assert.deepEqual(previous.field.weather.pin,{lat:19.69,lon:-155.13})
  await shot('site')

  // This pin has a northeast sector for stronger winds. Site adds north and east.
  await lab.locator('[data-layout="0"]').click()
  await action('addedge')
  const withRow=await stored()
  assert.deepEqual(withRow.field.layouts[0].edges,[1,1,0,0])
  assert.deepEqual(withRow.plans,previous.plans)
  await action('pinplan')
  await modal.waitFor({state:'visible'})
  assert.match(await modal.innerText(),/Tree rows/)
  assert.deepEqual((await stored()).plans,previous.plans)
  await shot('preview')
  await action('useplan',modal)
  await modal.waitFor({state:'hidden'})
  const trial=await stored()
  assert.deepEqual(trial.plans[0],previous.plans[0])
  assert.notDeepEqual(trial.plans[1],previous.plans[1])
  assert.ok(trial.plans[1].some(p=>p?.kind==='ulu')&&trial.plans[1].some(p=>p?.kind==='uala'))
  assert.deepEqual(trial.field.layouts[1].edges,[1,1,0,0])
  await action('pinstorm')
  const event=lab.locator('[data-field="event"]')
  await event.waitFor({state:'visible'})
  assert.equal(await event.locator('option[value="4"],option[value="5"]').count(),2)
  await event.selectOption('5')
  assert.equal(await event.inputValue(),'5')
  assert.equal(await lab.locator('#windseek').getAttribute('max'),'23')
  assert.match(await lab.innerText(),/WRF/)
  assert.match(await lab.innerText(),/No gusts/i)
  assert.equal(await lab.locator('[data-field="station"]').count(),0)
  assert.equal((await stored()).field.weather.event,5)
  assert.deepEqual((await stored()).field.weather.pin,previous.field.weather.pin)
  await shot('storm')
  assert.ok(requests.every(r=>!r.includes('-155.13')&&!r.includes('19.69')&&!r.includes('155.80')))
  await page.locator('nav [data-mode="site"]').click()
  await page.reload()
  await lab.locator('[data-action="mapsite"]').waitFor({state:'visible'})
  assert.match(await lab.innerText(),/N–S/)
  await action('mapsite')
  await map.waitFor({state:'visible'})
  await atlas.locator('#areas').selectOption('1')
  assert.match(await facts.textContent(),/Kailua-Kona/)
  assert.match(await facts.textContent(),/864 mm/)
  await apply.click()
  await lab.locator('[data-action="unpin"]').waitFor({state:'visible'})
  assert.match(await lab.innerText(),/South \+ West/)
  await action('unpin')
  assert.equal((await stored()).field.weather.pin,undefined)
  await page.keyboard.press('Control+z')
  assert.equal((await stored()).field.weather.pin.lat,19.643)
  assert.ok(requests.every(r=>!r.includes('-155.98')&&!r.includes('19.643')))

  console.log('Passed map layers, pinning, row proposal and local WRF checks on '+prefix)
 }catch(error){
  await page.screenshot({path:out+'/atlas-'+prefix+'-failure.png'}).catch(()=>{})
  throw error
 }finally{await context.close()}
}

try{
 for(const mobile of [false,true])await check(mobile)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
