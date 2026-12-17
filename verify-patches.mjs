import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {clusterExample} from './src/windScenario.js'
import {project} from './src/fieldwork.js'

const out=process.env.SHOTS||'checks'
mkdirSync(out,{recursive:true})
const url=new URL(process.env.DEMO_URL||pathToFileURL(resolve('docs/index.html')).href)
url.searchParams.set('example','patches')
url.hash='compare'
const errors=[]
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader','--enable-gpu']})

async function check(mobile){
 const prefix=mobile?'mobile':'desktop'
 const viewport=mobile?{width:375,height:812}:{width:1440,height:900}
 const page=await browser.newPage({viewport,hasTouch:mobile,deviceScaleFactor:1,acceptDownloads:true})
 page.setDefaultTimeout(16000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|GL_INVALID|WebGLProgram:/.test(m.text()))errors.push(m.text())})
 const el=s=>page.locator(s),click=s=>el(s).click()
 const field=k=>el('#planStorm [name="'+k+'"]')
 const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ulu-grove:patches:v1')))
 const shot=async name=>{
  await page.evaluate(async()=>{
   await document.fonts.ready
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  })
  await page.screenshot({path:resolve(out,'patches-'+prefix+'-'+name+'.png')})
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
  const plan=clusterExample(),rows=project(plan)
  const board=()=>el('#patchGrid').evaluate(b=>b.scrollIntoView({block:'center'}))
  await seek(5)
  await counts('lost',4,3)
  await okWidth('#planPair')
  await shot('after')
  await click('#stormButton')
  assert.equal(await field('automatic').inputValue(),'2')
  assert.ok(await field('patches').isChecked())
  await board()
  await okWidth('#modal')
  await shot('board')
  await click('#pickWet')
  await click('[data-square="0"]')
  assert.equal(await field('wetCell').inputValue(),'0')
  await click('[data-square="18"]')
  await click('#pickGust')
  await click('[data-square="47"]')
  assert.equal(await field('gustCell').inputValue(),'47')
  await click('[data-square="21"]')
  await field('wet').fill('0')
  assert.match(await el('#outcome0').innerText(),/2 lost/)
  await field('wet').fill('40')
  await field('patches').uncheck()
  assert.match(await el('#outcome0').innerText(),/1 lost/)
  await field('patches').check()
  assert.match(await el('#outcome0').innerText(),/4 lost/)
  await click('#planStorm [name=saveOnly]')
  assert.deepEqual(await stored(),plan)
  await seek(5)
  await marker(0,20).click()
  assert.match(await el('.treeExposure').innerText(),/Gust at this square/)
  assert.match(await el('.treeExposure').innerText(),/Root anchorage/)
  await okWidth('#careBox')
  await shot('tree')
  await click('#cancelCare')
  await click('#actions [data-action=report]')
  await el('#patchReport').evaluate(e=>e.scrollIntoView({block:'start'}))
  assert.match(await el('#patchReport').innerText(),/G1 C3 E3 G3/)
  assert.match(await el('#riskReport').innerText(),/19\.85%/)
  assert.match(await el('#riskReport').innerText(),/Highest-risk pair/)
  await okWidth('#modal')
  await shot('report')
  const [dl]=await Promise.all([page.waitForEvent('download'),click('#modal [data-action=csv]')])
  const csv=readFileSync(await dl.path(),'utf8')
  assert.match(csv,/shared_chance_3plus_lost_pct/)
  assert.match(csv,/F3,C3,17,55,40,55\.00,40\.00/)
  if(process.env.PATCH_CSV&&!mobile)writeFileSync(process.env.PATCH_CSV,csv)
  await page.keyboard.press('Escape')
  await el('#speed').evaluate(e=>{e.value='2';e.dispatchEvent(new Event('change'))})
  await click('.planReplays [data-action=replayplanned]')
  await page.waitForFunction(()=>{
   const t=parseFloat(document.querySelector('#planProgress').style.transform.slice(7))
   if(t<.605||t>.785||!document.querySelector('#planNote').innerText.includes('Local gust'))return false
   document.querySelector('#play').click()
   return true
  })
  await shot('wind')
  await counts('lost',4,3)
  for(let y=5;y<=10;y++){
   await seek(y)
   for(const side of [0,1]){
    const val=parseFloat((await el('#sideYield'+side).innerText()).replaceAll(',',''))
    assert.ok(Math.abs(val-rows[side][y-1].lb)<.051)
   }
   if(y===6){await counts('new',4,3);await shot('replant')}
  }
  await click('#nextRun')
  await finish()
  plan.field.weather.auto.seed++
  assert.deepEqual(await stored(),plan)
  await page.reload()
  await seek(5)
  assert.match(await el('#planSource').innerText(),/Run 657/)
  assert.deepEqual(await stored(),plan)
  assert.equal(await page.evaluate(()=>localStorage.getItem('ulu-grove:plans:v1')),null)
  console.log('Passed',prefix,'shared gust and wet soil, per-tree inspection, reports, replay, recovery, rerun, exports')
 }finally{await page.close()}
}
try{
 await check(false)
 await check(true)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
