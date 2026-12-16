import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const out=process.env.SHOTS||'checks'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader','--enable-gpu']})
const url=process.env.DEMO_URL||pathToFileURL(resolve('docs/index.html')).href
const errors=[]
async function check(mobile){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,deviceScaleFactor:1,acceptDownloads:true})
 const page=await context.newPage()
 page.setDefaultTimeout(12500)
 page.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 page.on('console',msg=>{if(msg.type()==='error'){console.log(msg.text());errors.push(msg.text())}})
 const click=s=>page.locator(s).first().click()
 const action=k=>click('[data-action="'+k+'"]:visible')
 const shot=async n=>{await page.evaluate(async()=>{await document.fonts.ready;await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))});await page.screenshot({path:out+'/'+n+'.png'})}
 await page.goto(url,{waitUntil:'load'})
 await page.waitForSelector('#loading',{state:'hidden'})
 await shot(mobile?'mobile':'desktop')
 console.log('layout',mobile,await page.locator('#summary').innerText())
 if(mobile){
  await action('edit');await click('[data-tool="ulu"]');await shot('mobile-editor');await action('edit')
  await action('report');await shot('mobile-report')
  await context.close();return
 }
 await click('[data-mode="split"]')
 await page.locator('#scrub').focus();await page.keyboard.press('End')
 await page.mouse.move(720,540);await page.mouse.down();await page.mouse.move(860,538,{steps:3});await page.mouse.up()
 assert.equal(await page.locator('#year').innerText(),'Year 10')
 assert.match(await page.locator('#comparison').innerText(),/2,400/)
 await shot('compare')
 await action('report');await shot('report')
 const [file]=await Promise.all([page.waitForEvent('download'),action('csv')])
 assert.match(file.suggestedFilename(),/csv$/)
 await action('close')
 await click('[data-mode="crowns"]');await click('[data-cam="above"]');await shot('crowns')
 await click('[data-mode="grove"]');await click('[data-cam="low"]');await shot('low')
 await click('[data-cam="home"]')
 await action('edit');await click('[data-tool="ulu"]')
 await page.locator('#field').focus()
 await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter')
 const obj=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ulu-grove:plans:v1')))
 assert.equal((await obj()).plans[0][1].kind,'ulu')
 await shot('edit')
 await click('[data-tool="undo"]');assert.equal((await obj()).plans[0][1],null)
 await action('copy');await action('confirm')
 assert.deepEqual((await obj()).plans[0],(await obj()).plans[1])
 await click('[data-tool="undo"]')
 await click('[data-mode="site"]');await action('edit');await click('[data-tool="2"]')
 await page.locator('#field').focus();await page.keyboard.press('Enter')
 assert.equal((await obj()).site[1],2);await shot('site')
 await action('edit')
 await action('scenario')
 await page.selectOption('[data-prop="delay"]','1')
 assert.equal((await obj()).settings.delay,1)
 await action('close')
 await action('goal');await action('challenge');await action('edit')
 await action('files');const [save]=await Promise.all([page.waitForEvent('download'),action('json')])
 await action('close')
 await page.setInputFiles('#open',await save.path())
 await page.reload();await page.waitForSelector('#loading',{state:'hidden'})
 assert.equal((await obj()).settings.delay,1)
 await action('play');await page.waitForFunction(()=>document.querySelector('#year').innerText==='Year 9')
 await action('play')
 await context.close()
}
try{await Promise.all([check(false),check(true)]);assert.deepEqual(errors,[]);console.log('Passed desktop and mobile smoke checks')}
finally{await browser.close()}
