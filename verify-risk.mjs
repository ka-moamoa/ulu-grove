import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {riskExample} from './src/windScenario.js'
import {project} from './src/fieldwork.js'

const out=process.env.SHOTS||'checks'
mkdirSync(out,{recursive:true})
const url=new URL(process.env.DEMO_URL||pathToFileURL(resolve('docs/index.html')).href)
url.searchParams.set('example','risk')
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
 const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ulu-grove:risk:v1')))
 const shot=async name=>{
  await page.evaluate(async()=>{
   await document.fonts.ready
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  })
  await page.screenshot({path:resolve(out,'risk-'+prefix+'-'+name+'.png')})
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
 const finish=async()=>{
  await page.waitForFunction(()=>document.querySelector('#yearsub').innerText==='Storm')
  await page.waitForFunction(()=>document.querySelector('#year').innerText==='Year 6')
  await seek(5)
 }
 try{
  await page.goto(url.href,{waitUntil:'load',timeout:90000})
  await el('#planPair').waitFor({state:'visible'})
  await seek(1)
  await click('#stormButton')
  assert.equal(await field('automatic').inputValue(),'2')
  assert.equal(await field('seed').inputValue(),'1')
  await shot('settings')
  await click('#rcAssumptions summary')
  await el('#riskSettings').evaluate(e=>e.scrollIntoView({block:'center'}))
  await okWidth('#modal')
  await shot('curve')
  await field('replace').fill('0')
  assert.match(await el('#outcome0').innerText(),/0 lost/)
  await field('replace').fill('20')
  await click('#advanceSeed')
  assert.equal(await field('seed').inputValue(),'2')
  await field('seed').fill('1')
  assert.match(await el('#outcome0').innerText(),/1 lost/)
  await el('#speed').evaluate(e=>{e.value='4';e.dispatchEvent(new Event('change'))})
  await click('#planStorm [type=submit]:not([name])')
  await finish()
  await counts('lost',1,0)
  await counts('hurt',10,11)
  await okWidth('#planPair')
  await shot('after')
  const plan=riskExample(),rows=project(plan)
  assert.deepEqual(await stored(),plan)
  for(const i of [0,1]){
   await marker(i,46).click()
   const why=await el('.riskNote').innerText()
   assert.match(why,i?/7\.1%/:/7\.9%/)
   assert.match(why,/7\.23/)
   await okWidth('#careBox')
   if(!i)await shot('tree')
   await click('#cancelCare')
  }
  await click('.planReplays [data-action=replayplanned]')
  await finish()
  await counts('lost',1,0)
  await seek(6)
  await counts('new',1,0)
  for(let y=5;y<=10;y++){
   await seek(y)
   for(const side of [0,1]){
    const val=parseFloat((await el('#sideYield'+side).innerText()).replaceAll(',',''))
    assert.ok(Math.abs(val-rows[side][y-1].lb)<.051)
   }
  }
  await click('#actions [data-action=report]')
  await click('#riskReport summary')
  await el('#riskReport').evaluate(e=>e.scrollIntoView({block:'start'}))
  await okWidth('#modal')
  assert.match(await el('#riskReport').innerText(),/6,374 lb/)
  await shot('report')
  await click('#treeLedger summary')
  assert.equal(await el('#treeLedger tbody tr').count(),24)
  await okWidth('#modal')
  const [dl]=await Promise.all([page.waitForEvent('download'),click('#modal [data-action=csv]')])
  const csv=readFileSync(await dl.path(),'utf8')
  assert.match(csv,/expected_ten_year_lb/)
  assert.match(csv,/6373\.86/)
  if(process.env.RISK_CSV&&!mobile)writeFileSync(process.env.RISK_CSV,csv)
  await page.keyboard.press('Escape')
  await click('#nextRun')
  await finish()
  assert.match(await el('#planSource').innerText(),/Run 2/)
  await counts('lost',0,0)
  plan.field.weather.auto.seed=2
  assert.deepEqual(await stored(),plan)
  await page.reload()
  await seek(5)
  await counts('lost',0,0)
  await click('#stormButton')
  await field('seed').fill('1')
  await click('#planStorm [name=saveOnly]')
  await seek(5)
  await counts('lost',1,0)
  assert.equal(await page.evaluate(()=>localStorage.getItem('ulu-grove:plans:v1')),null)
  console.log('Passed',prefix,'probabilities, per-tree draws, paired replay, harvest, report and CSV')
 }finally{await page.close()}
}
try{
 await check(false)
 await check(true)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
