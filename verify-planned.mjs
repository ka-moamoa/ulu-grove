import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const out=process.env.SHOTS||'checks'
mkdirSync(out,{recursive:true})
const url=new URL(process.env.DEMO_URL||pathToFileURL(resolve('docs/index.html')).href)
url.hash='map'
const browser=await chromium.launch({
 headless:true,executablePath:process.env.CHROME||undefined,
 args:['--enable-unsafe-swiftshader','--enable-gpu']
})
const errors=[]
const pin={lat:19.69,lon:-155.13}

// Independent check for these starter layouts. At the storm, A has three
// equal rows of four trees, 37.5, 27.5, 17.5 and 7.5 m from the east edge.
// Only the last column is nearer than 2 H. B's eight trees are unsheltered.
const perTree=[0,0,0,0,0,5,40,75,125,175,200]
const target=6.5*(.1+.9*(.095+.0905*5))
const reduction=.30*(30/(11*8))*(1-target/8)
const shock=reach=>.25*(45*(1-reduction*reach)/30)**2
const losses=[(3*shock(1)+shock(.5+7.5/(4*8)))/4,shock(0)]
function expected(year,years=3){
 const carry=year<5||!years?0:Math.max(0,1-(year-5)/years)
 return [12,8].map((trees,i)=>trees*perTree[year]*(1-carry*losses[i]))
}
function amount(text){
 const match=text.replaceAll(',','').match(/-?\d+(?:\.\d+)?/)
 assert.ok(match,'Missing harvest in '+text)
 return Number(match[0])
}
function compare(pair,year,years=3,tolerance=.51){
 const target=expected(year,years)
 pair.forEach((lb,i)=>assert.ok(Math.abs(lb-target[i])<=tolerance,
  'Year '+year+', layout '+'AB'[i]+', '+years+' recovery years. Expected '+target[i]+' lb, got '+lb))
}

async function check(mobile){
 const viewport=mobile?{width:375,height:812}:{width:1440,height:900}
 const context=await browser.newContext({viewport,hasTouch:mobile,deviceScaleFactor:1,acceptDownloads:true})
 const page=await context.newPage()
 page.setDefaultTimeout(45000)
 const prefix=mobile?'mobile':'desktop'
 const fail=msg=>{console.error(prefix,msg);errors.push(msg)}
 page.on('pageerror',e=>fail(e.message))
 page.on('console',msg=>{if(msg.type()==='error')fail(msg.text())})
 const modal=page.locator('#modal'),form=modal.locator('form#planStorm')
 const pair=page.locator('#planPair'),split=page.locator('nav [data-mode="split"]')
 const play=page.locator('#play'),speed=page.locator('#speed'),scrub=page.locator('#scrub')
 const action=(name,root='#actions')=>page.locator(root+' [data-action="'+name+'"]').click()
 const field=name=>form.locator('[name="'+name+'"]')
 const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ulu-grove:plans:v1')))
 const playing=async on=>assert.equal(await play.getAttribute('aria-label'),on?'Pause years':'Play years')
 const year=async n=>assert.equal((await page.locator('#year').innerText()).trim(),'Year '+n)
 const subtitle=async()=>(await page.locator('#yearsub').innerText()).trim()
 const amounts=async()=>Promise.all([0,1].map(async i=>amount(await page.locator('#sideYield'+i).innerText())))
 const shot=async name=>{
  await page.evaluate(async()=>{
   await document.fonts.ready
   await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
  })
  await page.screenshot({path:resolve(out,'planned-'+prefix+'-'+name+'.png')})
 }
 const fits=async locator=>{
  await locator.waitFor({state:'visible'})
  const r=await locator.evaluate(el=>{
   const {left,top,right,bottom}=el.getBoundingClientRect()
   return {left,top,right,bottom,overflow:el.scrollWidth-el.clientWidth}
  })
  assert.ok(r.left>=-1&&r.top>=-1&&r.right<=viewport.width+1&&r.bottom<=viewport.height+1&&r.overflow<=1,
   'Offscreen or clipped '+locator+' '+JSON.stringify(r))
 }
 const step=async(key,n)=>{
  await scrub.press(key)
  await playing(false)
  await year(n)
  assert.equal(Number(await scrub.inputValue()),n)
  assert.notEqual(await subtitle(),'Storm','A direct seek should show the full annual result')
  compare(await amounts(),n)
 }
 const close=async()=>{
  await page.keyboard.press('Escape')
  await modal.waitFor({state:'hidden'})
 }
 const download=async name=>{
  const [file]=await Promise.all([page.waitForEvent('download'),action(name,'#modal')])
  assert.ok(file.suggestedFilename().endsWith('.'+name))
  return readFileSync(await file.path(),'utf8')
 }
 const report=async years=>{
  await action('report')
  await fits(modal)
  const table=modal.locator('table').filter({has:page.locator('thead').filter({hasText:/A\s*·\s*lb/i})}).last()
  const rows=await table.locator('tbody tr').evaluateAll(rows=>rows.map(r=>Array.from(r.cells,c=>c.innerText)))
  assert.equal(rows.length,10,'Annual comparison should include both layouts for ten years')
  rows.forEach((cells,i)=>{
   assert.equal(Number(cells[0]),i+1)
   compare(cells.slice(1,3).map(amount),i+1,years,.051)
  })
  if(years===3){
   await table.locator('tbody tr').nth(4).scrollIntoViewIfNeeded()
   await shot('report')
   const csv=await download('csv')
   assert.doesNotMatch(csv,/19\.69|-155\.13/,'The CSV should omit exact pin coordinates')
   const [head,...lines]=csv.trim().split(/\r?\n/).map(line=>line.split(','))
   assert.equal(lines.length,20)
   for(const side of [0,1]){
    const values=lines.filter(row=>row[head.indexOf('layout')]==='AB'[side])
    assert.equal(values.length,10)
    let total=0
    values.forEach((row,i)=>{
     const n=i+1,lb=expected(n)[side]
     total+=lb
     const num=key=>Number(row[head.indexOf(key)])
     assert.equal(num('year'),n)
     assert.equal(num('recovery_years'),3)
     assert.ok(Math.abs(num('ulu_scenario_lb')-lb)<.0051,'Incorrect CSV harvest in year '+n)
     assert.ok(Math.abs(num('cumulative_lb')-total)<.0051,'Incorrect CSV total in year '+n)
     assert.ok(Math.abs(num('actual_storm_loss_lb')-(expected(n,0)[side]-lb))<.0051)
    })
   }
  }
  await close()
 }
 try{
  await page.goto(url.href,{waitUntil:'load',timeout:90000})
  await page.locator('#atlas #sitefacts [data-section="3"]').waitFor({state:'attached'})
  const coord=page.locator('#atlas #latlon')
  await coord.fill('19.69, -155.13')
  await coord.press('Enter')
  await page.locator('#atlas #sitefacts').getByText(/Hilo/).first().waitFor({state:'attached'})
  await page.locator('#pinApply').click()
  await page.locator('#atlas').waitFor({state:'hidden'})
  await page.locator('#lab [data-action="planstorm"]').waitFor({state:'visible'})
  const original=await stored()
  assert.deepEqual(original.field.weather.pin,pin)
  assert.deepEqual(original.plans.map(p=>p.filter(t=>t?.kind==='ulu').length),[12,8])
  const intact=state=>{
   assert.deepEqual(state.plans,original.plans)
   assert.deepEqual(state.site,original.site)
   assert.deepEqual(state.field.weather.pin,pin)
  }
  await action('planstorm','#lab')
  await fits(modal)
  assert.match(await field('event').inputValue(),/^[45]$/)
  assert.equal(await field('year').inputValue(),'5')
  assert.equal(await field('years').inputValue(),'3')
  await shot('pin')
  // This existing check isolates the row-only curve, without neighboring
  // crown shelter. verify-automatic exercises the new exposure mode.
  assert.equal(await field('automatic').inputValue(),'1')
  await field('automatic').selectOption('0')
  await field('event').selectOption('3')
  await form.locator('#rcAssumptions summary').click()
  for(const [name,value] of Object.entries({speed:45,bearing:90,loss:25,reduction:30,height0:8})){
   const el=field(name)
   if(await el.evaluate(e=>e.tagName==='SELECT'))await el.selectOption(String(value))
   else await el.fill(String(value))
  }
  for(const i of [0,1]){
   assert.equal(await field('edge'+i).count(),4)
   for(let j=0;j<4;j++)await form.locator('[name="edge'+i+'"][value="'+j+'"]').setChecked(i===0&&j===1)
  }
  assert.deepEqual(await stored(),original,'Editing the form should not commit either plan')
  await shot('settings')
  await form.locator('[type="submit"]').first().click()
  await modal.waitFor({state:'hidden'})
  await pair.waitFor({state:'visible'})
  await playing(true)
  await year(1)
  assert.equal(await split.getAttribute('aria-pressed'),'true')
  assert.equal(await page.locator('#trialView').isVisible(),false)
  const saved=await stored()
  intact(saved)
  const {weather,layouts}=saved.field
  for(const [k,v] of Object.entries({apply:5,recovery:3,event:3,speed:45,bearing:90,loss:25,reduction:30})){
   assert.equal(weather[k],v,'Saved weather.'+k)
  }
  assert.deepEqual(layouts.map(l=>l.edges),[[0,1,0,0],[0,0,0,0]])
  assert.equal(layouts[0].height,8)
  for(const el of [play,speed,scrub,page.locator('#sideYield0'),page.locator('#sideYield1')])await fits(el)
  await speed.selectOption('2')
  // Sample the last pre-storm year and the first post-storm frame without
  // adding Playwright input latency on slow software-rendered browsers.
  const pauseAfter=n=>page.waitForFunction(n=>{
   if(document.querySelector('#scrub').valueAsNumber<=n)return false
   document.querySelector('#play').click()
   return true
  },n)
  await pauseAfter(4)
  await playing(false)
  await year(4)
  compare(await amounts(),4)
  await shot('before')
  await speed.selectOption('1')
  await play.click()
  await page.waitForFunction(()=>document.querySelector('#yearsub').innerText.trim()==='Storm')
  await page.waitForTimeout(1900)
  await year(5)
  assert.equal(await subtitle(),'Storm')
  assert.equal(Number(await scrub.inputValue()),5)
  compare(await amounts(),5)
  await shot('storm')
  await pauseAfter(5)
  await playing(false)
  await year(5)
  assert.notEqual(await subtitle(),'Storm')
  compare(await amounts(),5)
  await shot('after')
  await step('ArrowRight',6)
  await shot('recovering')
  await step('ArrowRight',7)
  await step('ArrowRight',8)
  await shot('recovered')
  await step('End',10)
  await step('Home',1)
  for(let n=2;n<=5;n++)await step('ArrowRight',n)
  await report(3)
  await action('files','header')
  const json=JSON.parse(await download('json'))
  assert.deepEqual(json,saved,'Playback or export changed the saved plans')
  await close()

  // Reopening a saved pin and weather should reproduce the same projection.
  await page.reload()
  await page.locator('#loading').waitFor({state:'hidden'})
  if(await split.getAttribute('aria-pressed')!=='true')await split.click()
  await pair.waitFor({state:'visible'})
  await step('End',10)
  for(let n=9;n>=5;n--)await step('ArrowLeft',n)
  assert.deepEqual(await stored(),saved)
  await action('planstorm')
  await form.waitFor({state:'visible'})
  assert.equal(await field('event').inputValue(),'3')
  assert.equal(await field('years').inputValue(),'3')
  await action('unstorm','#modal')
  await modal.waitFor({state:'hidden'})
  const removed=await stored()
  intact(removed)
  assert.equal(removed.field.weather.apply,0)
  await report(0)
  await shot('removed')

  // Load through the real plan input. Older storm files had no recovery key
  // and must preserve their loss in year five alone. Restore the newer file
  // to verify both the pin and the three-year recovery survive a round trip.
  for(const years of [1,3]){
   const data=structuredClone(json)
   if(years===1)delete data.field.weather.recovery
   await action('files','header')
   await page.locator('#open').setInputFiles({
    name:'grove.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))
   })
   await modal.waitFor({state:'hidden'})
   const loaded=await stored()
   intact(loaded)
   assert.equal(loaded.field.weather.apply,5)
   assert.equal(loaded.field.weather.recovery??1,years)
   if(years===1)await report(1)
   else assert.deepEqual(loaded,saved)
  }
  const example=new URL(url)
  example.searchParams.set('example','naalehu')
  example.hash='compare'
  await page.goto(example.href,{waitUntil:'load',timeout:90000})
  await pair.waitFor({state:'visible'})
  await year(1)
  assert.match(await page.locator('#planSource').textContent(),/Iselle · WRF · Nāʻālehu area/)
  await scrub.press('Home')
  for(let n=2;n<=5;n++)await scrub.press('ArrowRight')
  assert.deepEqual(await amounts(),[31,22])
  assert.match(await page.locator('#sideTrees0').textContent(),/12 ʻulu · No windbreak/)
  assert.match(await page.locator('#sideTrees1').textContent(),/8 ʻulu · N\+E · 8 m/)
  await scrub.press('ArrowRight')
  assert.match(await page.locator('#sideTrees1').textContent(),/9 ʻulu/)
  await shot('naalehu')
  await action('planstorm')
  await field('year').selectOption('10')
  await form.locator('[name="saveOnly"]').click()
  await modal.waitFor({state:'hidden'})
  assert.deepEqual(await stored(),saved,'Using the example should leave the main planner intact')
  await speed.selectOption('4')
  await action('replayplanned','#planPair')
  await page.waitForFunction(()=>document.querySelector('#yearsub').innerText==='Storm')
  await year(10)
  await page.waitForFunction(()=>document.querySelector('#play').getAttribute('aria-label')==='Play years')
  await year(10)
  assert.equal(await subtitle(),'After storm')
  await action('planstorm')
  await field('year').selectOption('1')
  await form.locator('[name="saveOnly"]').click()
  await modal.waitFor({state:'hidden'})
  await year(1)
  assert.equal(await subtitle(),'Storm')
  await scrub.press('End')
  await action('guide','header')
  await action('watch','#guideBox')
  await year(1)
  assert.equal(await subtitle(),'Storm')
  await play.click()
  assert.deepEqual(await stored(),saved)
  console.log('Passed '+prefix+' planned A/B storm, recovery, exports, legacy plans and Nāʻālehu example checks')
 }finally{await context.close()}
}

try{
 await check(false)
 await check(true)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
