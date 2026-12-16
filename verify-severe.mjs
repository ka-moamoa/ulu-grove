import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {naalehuExample,start} from './src/fieldwork.js'

const out=process.env.SHOTS||'checks'
mkdirSync(out,{recursive:true})
const url=new URL(process.env.DEMO_URL||pathToFileURL(resolve('docs/index.html')).href)
url.searchParams.delete('example')
const key='ulu-grove:plans:v1'
const errors=[]
const browser=await chromium.launch({
 headless:true,executablePath:process.env.CHROME||undefined,
 args:['--enable-unsafe-swiftshader','--enable-gpu']
})

async function check(mobile){
 const prefix=mobile?'mobile':'desktop'
 const viewport=mobile?{width:375,height:812}:{width:1440,height:900}
 const context=await browser.newContext({viewport,hasTouch:mobile,deviceScaleFactor:1,acceptDownloads:true})
 const tab=async(hash,plan)=>{
  const page=await context.newPage()
  page.setDefaultTimeout(45000)
  const fail=msg=>{console.error(prefix,hash,msg);errors.push(msg)}
  page.on('pageerror',e=>fail(e.message))
  page.on('console',m=>{if(m.type()==='error')fail(m.text())})
  // Seed this tab once so a reload also tests recovery from the edited plan.
  await page.addInitScript(({key,plan,hash})=>{
   if(window!==window.top||location.hash!==hash||sessionStorage.getItem(hash))return
   localStorage.setItem(key,JSON.stringify(plan))
   sessionStorage.setItem(hash,'seeded')
  },{key,plan,hash})
  const target=new URL(url)
  target.hash=hash
  await page.goto(target.href,{waitUntil:'load',timeout:90000})
  await page.locator('#loading').waitFor({state:'hidden'})
  return page
 }
 let page
 const stored=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)
 const shot=async name=>{
  await page.evaluate(async()=>{
   await document.fonts.ready
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  })
  await page.screenshot({path:resolve(out,'severe-'+prefix+'-'+name+'.png')})
 }
 const fits=async loc=>{
  await loc.waitFor({state:'visible'})
  const box=await loc.evaluate(el=>{
   const {left,top,right,bottom}=el.getBoundingClientRect()
   return {left,top,right,bottom,overflow:el.scrollWidth-el.clientWidth}
  })
  assert.ok(box.left>=-1&&box.right<=viewport.width+1&&box.top>=-1&&box.bottom<=viewport.height+1&&box.overflow<=1,
   'Offscreen or clipped '+loc+' '+JSON.stringify(box))
 }
 const playing=async on=>assert.equal(await page.locator('#play').getAttribute('aria-label'),on?'Pause years':'Play years')
 const year=async n=>assert.equal((await page.locator('#year').innerText()).trim(),'Year '+n)
 const seek=async(n,shortcut)=>{
  const scrub=page.locator('#scrub')
  if(shortcut)await scrub.press(shortcut)
  else await scrub.evaluate((el,n)=>{
   el.value=String(n)
   for(const type of ['input','change'])el.dispatchEvent(new Event(type,{bubbles:true}))
  },n)
  await playing(false)
  await year(n)
  assert.equal(Number(await scrub.inputValue()),n)
  assert.notEqual((await page.locator('#yearsub').innerText()).trim(),'Storm')
 }
 const harvest=async(id,expected)=>{
  const result=await Promise.all([0,1].map(async side=>{
   const label=await page.locator('#'+id+'Yield'+side).innerText()
   const number=label.replaceAll(',','').match(/-?\d+(?:\.\d+)?/)
   assert.ok(number,'Missing harvest in '+label)
   return Number(number[0])
  }))
  assert.deepEqual(result,expected)
 }
 const marker=(side,kind,id)=>page.locator('button[data-tree-side="'+side+'"][data-tree-kind="'+kind+'"]'+
  (id===undefined?'[data-tree-id]':'[data-tree-id="'+id+'"]')+':visible')
 const count=async(side,kind,n)=>{
  const list=marker(side,kind)
  // Labels are projected in the following WebGL frame after a model change.
  await page.waitForFunction(({side,kind,n})=>Array.from(document.querySelectorAll('button[data-tree-side]'))
   .filter(b=>+b.dataset.treeSide===side&&b.dataset.treeKind===kind&&b.getClientRects().length).length===n,
   {side,kind,n},{timeout:5000})
  const ids=await list.evaluateAll(ls=>ls.map(b=>b.dataset.treeId))
  assert.equal(ids.length,n,'Side '+side+' '+kind+' tree count')
  assert.equal(new Set(ids).size,n,'Marker IDs must be unique on each side')
 }
 try{
  const main=start()
  page=await tab('#severe',main)
  const trial=page.locator('#trialView'),panel=page.locator('dialog#rcPanel')
  const action=name=>trial.locator('[data-rc="'+name+'"]')
  const speed=page.locator('#speed')
  await trial.waitFor({state:'visible'})
  await playing(false)
  await year(4)
  for(const name of ['back','replay','report','settings'])await fits(action(name))
  assert.deepEqual(await stored(),main)

  // Wait for a full passage, pausing in the same frame as the first result.
  await speed.selectOption('2')
  await action('replay').click()
  await page.waitForFunction(()=>document.querySelector('#yearsub').innerText.trim()==='Storm')
  await year(5)
  await page.waitForFunction(()=>{
   if(document.querySelector('#yearsub').innerText.trim()==='Storm')return false
   document.querySelector('#play').click()
   return true
  })
  await year(5)
  await playing(false)
  await count(0,'lost',6)
  await count(0,'hurt',6)
  await count(1,'lost',12)
  await count(1,'hurt',0)
  await shot('losses')
  await seek(6,'ArrowRight')
  await harvest('rc',[80,0])
  await count(0,'new',6)
  await count(1,'new',12)
  await shot('replant')
  await seek(10,'End')
  await harvest('rc',[1230,60])
  await shot('harvest')

  const report=async failed=>{
   await action('report').click()
   await fits(panel)
   assert.equal(await panel.locator('.rcReport tbody tr').count(),10)
   if(!failed)await shot('report')
   const [file]=await Promise.all([page.waitForEvent('download'),panel.locator('[data-rc="csv"]').click()])
   assert.match(file.suggestedFilename(),/\.csv$/i)
   const [header,...rows]=readFileSync(await file.path(),'utf8').trim().split(/\r?\n/).map(line=>line.split(','))
   assert.equal(rows.length,10)
   assert.deepEqual(rows.map(row=>+row[header.indexOf('year')]),[1,2,3,4,5,6,7,8,9,10])
   for(const [side,column] of ['with_row_lb','open_lb'].entries()){
    const index=header.indexOf(column)
    assert.ok(index>=0,'Missing '+column)
    const values=rows.map(r=>{
     assert.equal(r.length,header.length)
     assert.ok(r[index].trim()&&Number.isFinite(+r[index]))
     return +r[index]
    })
    if(failed)assert.deepEqual(values,Array(10).fill(0))
    else{
     assert.equal(values[5],[80,0][side])
     assert.equal(values[9],[1230,60][side])
    }
   }
   await page.keyboard.press('Escape')
   await panel.waitFor({state:'hidden'})
  }
  await report(false)
  // One trial cell that is a replacement in the open can be left empty.
  await marker(1,'new',0).click()
  await page.locator('#careChoice').selectOption('r0')
  assert.match(await page.locator('#careDelta').innerText(),/−5 lb/)
  await page.locator('#saveCare').click()
  await harvest('rc',[1230,55])
  await count(1,'lost',1)
  await count(1,'new',11)
  await seek(6)
  await marker(0,'hurt').first().click()
  await page.locator('#careChoice').selectOption('y1')
  await page.locator('#saveCare').click()
  await harvest('rc',[106.7,0])
  await count(0,'hurt',5)
  await speed.selectOption('0.25')
  await action('settings').click()
  await fits(panel)
  const form=panel.locator('#rcForm')
  await form.locator('select[name="failed"]').selectOption('1')
  await form.locator('select[name="replant"]').selectOption('0')
  await shot('settings')
  await form.locator('[type="submit"]').click()
  await panel.waitFor({state:'hidden'})
  await playing(true)
  await seek(10,'End')
  await harvest('rc',[0,0])
  for(const side of [0,1]){
   await count(side,'lost',12)
   assert.match(await page.locator('#rcName'+side).innerText(),/\b0\s+replanted\b/i)
  }
  assert.equal(await page.locator('button[data-tree-side][data-tree-kind]:not([data-tree-kind="lost"]):visible').count(),0)
  await shot('failure')
  await report(true)
  await action('back').click()
  await trial.waitFor({state:'hidden'})
  assert.deepEqual(await stored(),main,'Trial changed the main plan')
  await page.close()

  // A separate regular plan must save a tree decision without touching B.
  const example=naalehuExample()
  page=await tab('#compare',example)
  const pair=page.locator('#planPair'),care=page.locator('#careBox')
  await pair.waitFor({state:'visible'})
  assert.deepEqual(await stored(),example)
  const edit=async(kind,value)=>{
   const tree=marker(0,kind,0)
   await fits(tree)
   if(mobile)await tree.tap()
   else if(kind==='lost')await tree.press('Enter')
   else await tree.click()
   await fits(care)
   await page.locator('#careChoice').selectOption('r'+value)
   await shot('care-'+kind)
   await page.locator('#saveCare').click()
   await care.waitFor({state:'hidden'})
   const saved=await stored()
   assert.equal(saved.field.layouts[0].care['0'].replant,value)
   assert.deepEqual(saved.field.layouts[1],example.field.layouts[1])
   assert.deepEqual(saved.plans[1],example.plans[1])
   assert.deepEqual(saved.field.weather,example.field.weather)
  }
  await seek(5)
  await marker(0,'hurt',0).click()
  await page.locator('#careChoice').selectOption('y1')
  assert.match(await page.locator('#careDelta').innerText(),/\+/)
  await page.locator('#saveCare').click()
  await seek(6)
  await count(0,'hurt',11)
  await seek(5)
  await edit('hurt',0)
  await seek(10,'End')
  await harvest('side',[2200,1605])
  await seek(6)
  await edit('lost',1)
  await seek(6)
  await marker(0,'new',0).waitFor({state:'visible'})
  await seek(10,'End')
  await harvest('side',[2205,1605])
  await shot('care-harvest')
  await page.reload({waitUntil:'load',timeout:90000})
  await pair.waitFor({state:'visible'})
  await seek(10,'End')
  await harvest('side',[2205,1605])
  console.log('Passed '+prefix+' severe storm, replacement, failed row, CSV and saved plan care checks')
 }finally{await context.close()}
}

try{
 await check(false)
 await check(true)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
