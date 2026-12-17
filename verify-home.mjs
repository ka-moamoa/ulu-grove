import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdirSync,existsSync } from 'node:fs'
const url=new URL(process.env.HOME_URL||pathToFileURL(resolve('docs/index.html')).href)
const out=process.env.SHOTS||'checks'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||undefined,args:['--enable-unsafe-swiftshader','--enable-gpu']})
async function suite(mobile){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile})
 const errors=[]
 const id=mobile?'mobile':'desktop'
 const shot=async key=>page.screenshot({path:out+'/home-'+id+'-'+key+'.png'})
 const click=q=>page.locator(q).first().click()
 const scroll=async q=>page.locator(q).evaluate(el=>el.scrollIntoView({block:'start'}))
 const width=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
 page.setDefaultTimeout(15000)
 const media=[]
 page.on('request',req=>{if(req.url().includes('.mp4'))media.push(req.url())})
 await page.goto(url.href)
 await page.waitForFunction(()=>document.fonts.status==='loaded'&&document.querySelector('.featured img')?.naturalWidth)
 await page.waitForTimeout(1750)
 assert.equal(media.length,0)
 await width()
 await shot('hero')
 if(mobile){await click('#menu');await click('#links a[href="#watch"]');assert.equal(await page.locator('#menu').getAttribute('aria-expanded'),'false')}
 await scroll('#watch')
 await page.waitForFunction(()=>document.querySelector('#filmArt').naturalWidth>0)
 await shot('lessons')
 const supports=await page.evaluate(()=>document.querySelector('video').canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'))
 console.log(id,'MP4 codec',supports||'not present in test browser')
 for(const film of ['teaser','tour','plant','storm','harvest']){
  if(['plant','storm','harvest'].includes(film))await click('[data-lesson="'+film+'"]')
  await click('[data-film="'+film+'"]')
  await page.locator('#player[open]').waitFor()
  assert.match(await page.locator('#downloadFilm').getAttribute('href'),new RegExp(film+'\\.mp4$'))
  await page.waitForFunction(()=>screenEl.currentTime>.12||screenEl.error!==null)
  const state=await page.evaluate(()=>[screenEl.error?.message,screenEl.duration,screenEl.textTracks[0]?.cues?.length])
  console.log(film,state)
  if(supports){
   assert.equal(state[0],undefined)
   assert.ok(state[1]>=29)
   await page.waitForFunction(()=>screenEl.textTracks[0]?.cues?.length>5)
   if(film==='storm'){
    await click('[data-cue="41"]')
    await page.waitForFunction(()=>screenEl.currentTime>=41&&!screenEl.seeking)
    await shot('film')
   }
  }else assert.ok(await page.locator('#unavailable').isVisible())
  await click('#player summary')
  assert.ok((await page.locator('#transcript').innerText()).length>120)
  if(film==='tour')await page.keyboard.press('Escape')
  else await click('#closeFilm')
  await page.waitForFunction(()=>!screenEl.hasAttribute('src')&&screenEl.paused)
 }
 await scroll('#experiment')
 await click('[data-stage="1"]')
 await page.waitForFunction(()=>document.querySelector('#aSide').complete&&document.querySelector('#aSide').naturalWidth>0)
 await page.locator('#split').press('ArrowRight')
 assert.equal(await page.locator('#split').inputValue(),'51')
 await shot('experiment')
 await click('[data-stage="2"]')
 assert.match(await page.locator('#result').innerText(),/89 lb/)
 await scroll('#classroom')
 await shot('class')
 await click('.extend summary')
 await scroll('#habitat')
 await page.waitForFunction(()=>document.querySelector('#habitat img').naturalWidth>0)
 await shot('habitat')
 await scroll('#research')
 await click('.topics details:nth-child(3) summary')
 await shot('research')
 await width()
 if(!mobile){
  for(const w of [320,375,768,820,900,950,1024,1280]){
   await page.setViewportSize({width:w,height:800})
   await width()
   if(w===1024){await scroll('main');await shot('tablet')}
  }
  if(url.protocol==='file:'){
   const links=await page.locator('a[href]').evaluateAll(list=>list.map(a=>a.href))
   for(const l of links)if(l.startsWith('file:'))assert.ok(existsSync(decodeURI(new URL(l).pathname)),l)
  }
  for(const suffix of ['#recovery','?example=risk#compare','?lesson=storm','?birds=1']){
   const old=new URL(url)
   if(suffix.startsWith('#'))old.hash=suffix
   else {old.search=suffix.split('#')[0];old.hash=suffix.split('#')[1]||''}
   await page.goto(old.href,{waitUntil:'commit'})
   await page.waitForURL(/play\.html/, {waitUntil:'domcontentloaded'})
   assert.ok((suffix.includes('#')?page.url():page.url().split('#')[0]).endsWith(suffix),page.url())
   await page.locator('#loading').waitFor({state:'hidden'})
   await page.locator('canvas#field').waitFor()
  }
 }
 assert.deepEqual(errors,[])
 await page.close()
}
try{await suite(false);await suite(true);console.log('Landing page, links, films, transcript controls and storm story passed')}finally{await browser.close()}
