import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const out=process.env.SHOTS||'checks'
mkdirSync(out,{recursive:true})
const url=(process.env.DEMO_URL||pathToFileURL(resolve('docs/index.html')).href).split('#')[0]
const browser=await chromium.launch({
 headless:true,executablePath:process.env.CHROME||undefined,
 args:['--enable-unsafe-swiftshader','--enable-gpu']
})
const errors=[]
const sections=['harvest','layout','site','pasture','storms','build']
const rates=['0.25','0.5','1','2','4']

async function check(mobile){
 const viewport=mobile?{width:375,height:812}:{width:1440,height:900}
 const context=await browser.newContext({viewport,hasTouch:mobile,deviceScaleFactor:1})
 const page=await context.newPage()
 page.setDefaultTimeout(18000)
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
 const guide=page.locator('dialog#guideBox')
 const play=page.locator('#play'),scrub=page.locator('#scrub'),speed=page.locator('select#speed')
 const value=async()=>Number(await scrub.inputValue())
 const playing=async expected=>assert.equal(await play.getAttribute('aria-label'),expected?'Pause years':'Play years')
 const year=async expected=>assert.equal((await page.locator('#year').innerText()).trim(),'Year '+expected)
 const settle=()=>page.evaluate(async()=>{
  await document.fonts.ready
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
 })
 const shot=async name=>{await settle();await page.screenshot({path:resolve(out,name+'.png')})}
 const mode=name=>page.locator('nav [data-mode="'+name+'"]').click()
 const ensureFits=async locator=>{
  const box=await locator.evaluate(el=>{
   const r=el.getBoundingClientRect()
   return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,overflow:el.scrollWidth-el.clientWidth}
  })
  assert.ok(box.left>=-1 && box.right<=viewport.width+1 && box.top>=-1 && box.bottom<=viewport.height+1,
    'Offscreen '+locator+' '+JSON.stringify(box))
  assert.ok(box.overflow<=1,'Horizontal overflow '+locator+' '+JSON.stringify(box))
 }
 const closeGuide=async()=>{
  await page.keyboard.press('Escape')
  await guide.waitFor({state:'hidden'})
 }
 const step=async(key,n)=>{
  await scrub.press(key)
  assert.equal(await value(),n,key+' should select a whole year')
  await year(n)
 }
 await page.goto(url+'#guide',{waitUntil:'load'})
 await page.locator('#loading').waitFor({state:'hidden'})
 await guide.waitFor({state:'visible'})
 assert.match(await guide.innerText(),/Field guide/i)
 assert.equal(await guide.locator('details[id^="guide-"]').count(),sections.length)
 assert.equal(await guide.locator('details#guide-harvest').evaluate(el=>el.open),true)
 const harvest=await guide.locator('#guide-harvest').innerText()
 assert.match(harvest,/12\s*×\s*125\s*=\s*1,500 lb/)
 assert.match(harvest,/7,440 lb/)
 await shot(mobile?'guide-mobile':'guide')
 await ensureFits(guide)
 for(const name of sections){
  const details=guide.locator('details#guide-'+name),summary=details.locator(':scope > summary')
  assert.equal(await summary.count(),1)
  if(!await details.evaluate(el=>el.open))await summary.click()
  assert.ok(await details.evaluate(el=>el.open),name+' did not expand')
  assert.ok((await details.innerText()).length>(await summary.innerText()).length,name+' has no visible body')
  await summary.scrollIntoViewIfNeeded()
  await ensureFits(guide)
  const width=await details.evaluate(el=>el.scrollWidth-el.clientWidth)
  assert.ok(width<=1,name+' content overflows by '+width+' px')
  // Exercise scrolling to the end of each article, including the final section.
  assert.ok(await details.locator('a[href^="https://"]:visible').count()>0,name+' is missing source links')
  const last=details.locator('p:visible,li:visible').last()
  await last.scrollIntoViewIfNeeded()
  assert.ok(await last.evaluate(el=>{
   const rect=el.getBoundingClientRect()
   const x=rect.left+rect.width/2,y=Math.min(rect.bottom-3,rect.top+rect.height/2)
   return el.contains(document.elementFromPoint(x,y))
  }),name+' content cannot be reached by scrolling')
 }
 await guide.locator('#guide-build > summary').click()
 assert.equal(await guide.locator('#guide-build').evaluate(el=>el.open),false)
 await guide.locator('#jump').selectOption('build')
 assert.equal(await guide.locator('#guide-build').evaluate(el=>el.open),true)
 await guide.locator('#jump').selectOption('controls')
 assert.match(await guide.locator('#controls').innerText(),/3 seconds/)
 await closeGuide()
 await page.locator('header [data-action="guide"]:visible').first().click()
 await guide.waitFor({state:'visible'})
 await closeGuide()
 await speed.waitFor({state:'visible'})
 await ensureFits(speed)
 assert.deepEqual(await speed.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value)),rates)
 await playing(false)
 await step('Home',1)
 await step('ArrowRight',2)
 await step('End',10)
 await step('ArrowLeft',9)
 await step('ArrowLeft',8)
 if(mobile){
  await speed.selectOption('0.25')
  assert.equal(await speed.inputValue(),'0.25')
  await play.click()
  await playing(true)
  await page.waitForFunction(()=>document.querySelector('#scrub').valueAsNumber>8)
  const initial=await value()
  await speed.selectOption('2')
  await playing(true)
  await page.waitForFunction(t=>document.querySelector('#scrub').valueAsNumber>t+.05,initial)
  await play.click()
  await playing(false)
  await year(8)
  await mode('crowns')
  await ensureFits(speed)
  await context.close()
  console.log('Passed narrow mobile guide, speed and playback checks')
  return
 }

 // Compare only the middle of the grove. The footer and changing time labels
 // are outside this clip, so a moving range thumb cannot make the test pass.
 const crop=async()=>{
  await settle()
  return page.screenshot({clip:{x:430,y:295,width:580,height:310}})
 }
 const before=await crop()
 assert.match(await page.locator('#keys').innerText(),/1,500\s*lb/)
 await speed.selectOption('1')
 const start=await page.evaluate(()=>performance.now())
 await play.click()
 await playing(true)
 // Pause at the first frame past halfway. Avoid adding a Playwright click
 // delay to the sample on slow software-rendered WebGL machines.
 await page.waitForFunction(()=>{
  if(document.querySelector('#scrub').valueAsNumber<8.5)return false
  document.querySelector('#play').click()
  return true
 })
 await playing(false)
 const paused=await value()
 const elapsed=await page.evaluate(()=>performance.now())-start
 assert.ok(paused>=8.5 && paused<9,'Expected a fractional year, got '+paused)
 assert.ok(elapsed>=1350,'At 1×, half a 3000 ms year passed too quickly')
 await year(8)
 assert.match(await page.locator('#keys').innerText(),/1,500\s*lb/)
 const after=await crop()
 assert.ok(!before.equals(after),'The visible grove did not change between whole years')
 await page.waitForTimeout(280)
 assert.equal(await value(),paused,'Pause should freeze the exact fraction')
 await play.click()
 await playing(true)
 assert.ok(await value()>=paused,'Resume should not rewind to the whole year')
 await page.waitForFunction(v=>document.querySelector('#scrub').valueAsNumber>v,paused)
 await shot('playback')
 assert.ok(await value()>paused,'Resume should continue from the paused fraction')
 await page.waitForFunction(()=>document.querySelector('#year').innerText.trim()==='Year 9')
 assert.match(await page.locator('#keys').innerText(),/2,100\s*lb/)
 await page.waitForFunction(()=>document.querySelector('#scrub').valueAsNumber===10 &&
  document.querySelector('#play').getAttribute('aria-label')==='Play years')
 await year(10)
 await playing(false)
 await speed.selectOption('0.5')
 await play.click()
 await playing(true)
 await year(1)
 await play.click()
 await playing(false)
 await speed.selectOption('4')
 await step('End',10)
 await step('ArrowLeft',9)
 await play.click()
 await page.waitForFunction(()=>document.querySelector('#scrub').valueAsNumber===10 &&
  document.querySelector('#play').getAttribute('aria-label')==='Play years')
 await year(10)
 await speed.selectOption('2')
 await step('Home',1)
 await mode('crowns')
 await step('ArrowRight',2)
 await mode('grove')
 await year(2)
 await playing(false)
 await page.locator('header [data-action="guide"]:visible').first().click()
 await guide.waitFor({state:'visible'})
 assert.match(await guide.locator('#guide-harvest').textContent(),/Year 2\s*·\s*0 lb/)
 await guide.locator('[data-action="watch"]').click()
 await playing(true)
 await year(1)
 await play.click()
 await mode('split')
 await scrub.evaluate(el=>{el.value='6.5';el.dispatchEvent(new Event('input',{bubbles:true}))})
 await year(6)
 assert.equal(await value(),6.5)
 assert.match(await page.locator('#comparison').innerText(),/480 lb/)
 await page.locator('#comparison [data-action=report]').click()
 await page.locator('#modal [data-action=guide]').click()
 assert.match(await guide.locator('#guide-harvest').textContent(),/Year 6\s*·\s*480 lb/)
 await closeGuide()
 assert.equal(await page.locator('#modal').isVisible(),true)
 await page.keyboard.press('Escape')
 assert.equal(await value(),6.5)
 await page.goto(url+'#timelapse')
 await year(1)
 await playing(false)
 await context.close()
 console.log('Passed desktop guide, fractional growth, annual harvest, pause, resume and restart checks')
}

try{
 await check(false)
 await check(true)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
