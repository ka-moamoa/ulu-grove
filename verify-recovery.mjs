import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const out=process.env.SHOTS||'checks'
mkdirSync(out,{recursive:true})
const url=(process.env.DEMO_URL||pathToFileURL(resolve('docs/index.html')).href).split('#')[0]
const browser=await chromium.launch({
 headless:true,executablePath:process.env.CHROME||undefined,
 args:['--enable-unsafe-swiftshader','--enable-gpu']
})
const errors=[]

async function check(mobile){
 const viewport=mobile?{width:375,height:812}:{width:1440,height:900}
 const context=await browser.newContext({viewport,hasTouch:mobile,deviceScaleFactor:1,acceptDownloads:true})
 const page=await context.newPage()
 page.setDefaultTimeout(24000)
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
 const trial=page.locator('#trialView'),panel=page.locator('dialog#rcPanel')
 const action=name=>trial.locator('[data-rc="'+name+'"]')
 const play=page.locator('#play'),scrub=page.locator('#scrub'),speed=page.locator('select#speed')
 const value=async()=>Number(await scrub.inputValue())
 const playing=async expected=>assert.equal(await play.getAttribute('aria-label'),expected?'Pause years':'Play years')
 const year=async expected=>assert.equal((await page.locator('#year').innerText()).trim(),'Year '+expected)
 const sub=async()=>(await page.locator('#yearsub').innerText()).trim()
 const stored=()=>page.evaluate(()=>Object.entries(localStorage).sort())
 const now=()=>page.evaluate(()=>performance.now())
 const shot=async name=>{
  await page.evaluate(async()=>{
   await document.fonts.ready
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  })
  await page.screenshot({path:resolve(out,name+'.png')})
 }
 const ensureFits=async locator=>{
  await locator.waitFor({state:'visible'})
  const box=await locator.evaluate(el=>{
   const {left,top,right,bottom}=el.getBoundingClientRect()
   return {left,top,right,bottom,overflow:el.scrollWidth-el.clientWidth}
  })
  assert.ok(box.left>=-1 && box.right<=viewport.width+1 && box.top>=-1 && box.bottom<=viewport.height+1,
   'Offscreen '+locator+' '+JSON.stringify(box))
  assert.ok(box.overflow<=1,'Horizontal overflow '+locator+' '+JSON.stringify(box))
 }
 const step=async(key,n)=>{
  await scrub.press(key)
  assert.equal(await value(),n,key+' should select a whole year')
  await year(n)
  assert.notEqual(await sub(),'Storm','Seeking should show results immediately')
 }
 const yields=async()=>Promise.all([0,1].map(async i=>{
  const text=await page.locator('#rcYield'+i).innerText()
  const amount=text.replaceAll(',','').match(/-?\d+(?:\.\d+)?/)
  assert.ok(amount,'Missing harvest in '+text)
  return Number(amount[0])
 }))
 const closePanel=async()=>{
  await page.keyboard.press('Escape')
  await panel.waitFor({state:'hidden'})
 }
 const settings=async()=>{
  await action('settings').click()
  await ensureFits(panel)
  return [panel.locator('select[name="year"]'),panel.locator('select[name="years"]')]
 }
 await page.goto(url+'#recovery',{waitUntil:'load'})
 await page.locator('#loading').waitFor({state:'hidden'})
 await trial.waitFor({state:'visible'})
 const initial=await stored()
 await playing(false)
 await year(4)
 assert.equal(await value(),4)
 for(const locator of [play,speed,scrub,action('report'),action('settings'),action('back'),page.locator('#rcYield0'),page.locator('#rcYield1')]){
  await ensureFits(locator)
 }

 // A year and a separate storm passage occupy 3 s and 6 s at normal speed.
 // Lower bounds allow for software-rendered WebGL or slow frame scheduling.
 const rate=mobile?2:1
 await speed.selectOption(String(rate))
 const start=await now()
 await play.click()
 await playing(true)
 await page.waitForFunction(()=>document.querySelector('#yearsub').innerText.trim()==='Storm')
 const arrival=await now()
 assert.ok((arrival-start)*rate>=2700,'Storm arrived before one planning year had passed')
 await page.waitForTimeout(2000/rate)
 await year(5)
 assert.equal(await value(),5)
 assert.equal(await sub(),'Storm')
 await shot(mobile?'recovery-mobile':'recovery-storm')
 // Pause on the first post-storm frame, before waiting for a browser click.
 await page.waitForFunction(()=>{
  if(document.querySelector('#yearsub').innerText.trim()==='Storm'||document.querySelector('#scrub').valueAsNumber<=5)return false
  document.querySelector('#play').click()
  return true
 })
 const elapsed=await now()-start
 assert.ok(elapsed*rate>=8550,'Expected a year plus a storm passage, took '+Math.round(elapsed)+' ms at '+rate+'×')
 await playing(false)
 await year(5)
 const result=await yields()
 assert.ok(result[0]>result[1] && result[1]>0 && result[0]<60,'Unexpected year 5 yields '+result)
 await shot(mobile?'recovery-after-mobile':'recovery-after')
 await step('Home',1)
 await step('End',10)
 await step('ArrowLeft',9)
 await step('ArrowLeft',8)
 assert.deepEqual(await yields(),[1500,1500])
 await step('ArrowLeft',7)
 const seventh=await yields()
 assert.ok(seventh.every(n=>n>0 && n<900),'Unexpected year 7 yields '+seventh)
 await step('ArrowLeft',6)
 const sixth=await yields()
 assert.ok(sixth.every(n=>n>0 && n<480),'Unexpected year 6 yields '+sixth)
 await step('ArrowLeft',5)
 assert.deepEqual(await yields(),result)
 await step('ArrowRight',6)
 assert.deepEqual(await yields(),sixth)
 await playing(false)

 await action('report').click()
 await ensureFits(panel)
 const table=panel.locator('table').first()
 assert.equal(await table.locator('tbody tr').count(),10,'Expected one row per year')
 await shot(mobile?'recovery-report-mobile':'recovery-report')
 const [download]=await Promise.all([page.waitForEvent('download'),panel.locator('[data-rc="csv"]').click()])
 assert.match(download.suggestedFilename(),/\.csv$/i)
 const [header,...rows]=readFileSync(await download.path(),'utf8').trim().split(/\r?\n/).map(line=>line.split(','))
 assert.equal(rows.length,10)
 assert.deepEqual(rows.map(row=>Number(row[header.indexOf('year')])),[1,2,3,4,5,6,7,8,9,10])
 for(const [i,col] of ['with_barrier_yield_lb','without_barrier_yield_lb'].entries()){
  assert.ok(header.includes(col))
  for(const [n,pair] of [[5,result],[6,sixth],[7,seventh],[8,[1500,1500]]]){
   assert.ok(Math.abs(Number(rows[n-1][header.indexOf(col)])-pair[i])<=.51,'CSV disagrees with '+col+' in year '+n)
  }
 }
 await closePanel()
 await speed.selectOption('0.25')
 const [event,duration]=await settings()
 assert.equal(await event.inputValue(),'5')
 assert.equal(await duration.inputValue(),'3')
 await event.selectOption('6')
 await duration.selectOption('2')
 await shot(mobile?'recovery-settings-mobile':'recovery-settings')
 await panel.locator('[type="submit"]').click()
 await panel.waitFor({state:'hidden'})
 await playing(true)
 await year(5)
 await play.click()
 await playing(false)
 await settings()
 assert.equal(await event.inputValue(),'6')
 assert.equal(await duration.inputValue(),'2')
 await closePanel()
 await action('back').click()
 await trial.waitFor({state:'hidden'})
 assert.deepEqual(await stored(),initial,'Trial changed the saved grove')
 const launch=page.locator('#actions [data-action="planstorm"]')
 await ensureFits(launch)
 await launch.click()
 await page.locator('#modal [data-action="recovery"]').click()
 await trial.waitFor({state:'visible'})
 await playing(true)
 await year(4)
 await settings()
 assert.equal(await event.inputValue(),'5')
 assert.equal(await duration.inputValue(),'3')
 await closePanel()
 await action('back').click()
 await trial.waitFor({state:'hidden'})
 assert.deepEqual(await stored(),initial,'Reopening the trial changed the saved grove')
 await context.close()
 console.log('Passed '+(mobile?'mobile':'desktop')+' storm recovery checks. Year 5 yields in lb',result)
}

try{
 await check(false)
 await check(true)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
