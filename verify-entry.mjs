import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import {progressKey,copyKey} from './src/training.js'
import {start} from './src/fieldwork.js'
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader','--enable-gpu']})
const dir=process.env.SHOTS||'checks'
mkdirSync(dir,{recursive:true})
const url=process.env.DEMO_URL||pathToFileURL(resolve('docs/play.html')).href
const training=new URL(url); training.searchParams.set('learn','1')
const home=new URL('index.html',training)
const key='ulu-grove:plans:v1'
const myPlan=JSON.stringify(start())
async function play(width,height,branch){
 const p=await browser.newPage({viewport:{width,height},hasTouch:width<1100,reducedMotion:branch===1?'reduce':'no-preference'})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 p.setDefaultTimeout(15000)
 const el=s=>p.locator(s).first()
 const click=async s=>width<1100?el(s).tap():el(s).click()
 const act=(k,v)=>click('[data-do="'+k+'"]'+(v==null?'':'[data-value="'+v+'"]'))
 const value=async k=>p.evaluate(k=>localStorage.getItem(k),k)
 const shot=async tag=>{
  await p.waitForTimeout(250)
  await p.screenshot({path:dir+'/entry-'+width+'-'+tag+'.png'})
 }
 const ready=async()=>{await el('#loading').waitFor({state:'hidden'}); await el('#field').waitFor()}
 async function clip(name){
  const video=el('dialog[open] video')
  await video.waitFor()
  await video.evaluate(e=>e.play())
  await p.waitForFunction(()=>document.querySelector('dialog[open] video')?.currentTime>0)
  const [src,duration]=await video.evaluate(v=>[v.currentSrc,v.duration])
  assert.ok(src.startsWith('data:video')||src.endsWith(name+'.mp4'))
  assert.ok(duration>=1&&duration<=2.1)
  await p.keyboard.press('Escape')
 }
 try{
  await p.goto(home.href)
  await shot('home')
  await click('.hero a[href*="learn=1"]')
  await el('#learnSpot').waitFor()
  await p.evaluate(([key,data])=>localStorage.setItem(key,data),[key,myPlan])
  await shot('start')
  await act('list')
  assert.equal(await p.locator('[data-do=jump]:disabled').count(),11)
  await act('close')
  if(!branch){await act('help');await clip('plant')}
  await click('#learnSpot')
  await p.reload()
  await click('#growCrop')
  await el('[data-do=goal]').waitFor()
  await act('goal',branch?'Income':'Food')
  if(branch===2){
   await act('next');await act('site','dry');await act('rain','dry')
   await act('next');await act('layout','tree')
   await act('swap');await shot('alternative');await act('back')
  }
  const before=JSON.parse(await value(progressKey))
  const expectedYear=branch===2?8:5
  await act('free')
  await shot('choice')
  await act('copy')
  await el('#bridge').waitFor()
  await ready()
  await shot('bridge')
  assert.equal(await el('#year').innerText(),'Year '+expectedYear)
  assert.equal((await el('#summary [data-layout="1"]').getAttribute('aria-pressed')),'true')
  assert.equal(JSON.parse(await value(copyKey)).state.plans[1][18].kind,'ulu')
  if(!branch){await click('#bridge [data-demo]');await clip('bridge')}
  if(branch===1)await click('#allControls')
  else{
   await el('#scrub').focus()
   await p.keyboard.press('ArrowRight')
   await el('body[data-bridge="2"]').waitFor({state:'attached'})
   await shot('editing-tip')
   await click('#edit')
   await el('#drawer').waitFor()
   assert.equal(await p.locator('#drawer .tools button').count(),4)
   await shot('simple-editor')
   await click('[data-tool=uala]')
   await click('#edit')
  }
  await el('nav [data-mode=grove]').waitFor()
  await shot('free')
  await click('header [data-action=guide]')
  await click('[data-demo=budget]')
  await clip('budget')
  await p.keyboard.press('Escape')
  await click('a.modeLink')
  await el('#learnPanel').waitFor()
  await ready()
  assert.equal(JSON.parse(await value(progressKey)).done,before.done)
  const check=JSON.parse(await value(progressKey))
  assert.deepEqual(check.choices,before.choices)
  await act('free')
  await el('a[href*="practice=1"]').waitFor()
  await act('confirmCopy')
  await click('#lessonDialog [data-do=free]')
  await click('.freeLink[href="./play.html"]')
  await el('a.modeLink').waitFor()
  await ready()
  assert.equal(await value(key),myPlan)
  assert.equal(await p.locator('#bridge').count(),0)
  assert.deepEqual(errors,[])
  console.log(width,'start, persistence, practice copy, Free Play and return passed')
 }catch(err){console.error(width,p.url());await shot('error');throw err}
 finally{await p.close()}
}
try{
 await play(1440,900,0)
 await play(390,844,1)
 await play(820,1050,2)
}finally{await browser.close()}
