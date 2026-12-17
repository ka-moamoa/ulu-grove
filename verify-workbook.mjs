import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {readings} from './src/courseReadings.js'
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME})
const snap=(process.env.SHOTS||'checks')+'/workbook/'
mkdirSync(snap,{recursive:true})
const url='https://ka-moamoa.github.io/ulu-grove/'
const p=await b.newPage({viewport:{width:1440,height:910}})
try{
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 await p.route('**/*',route=>{
  const name=route.request().url().slice(url.length)
  return (name.startsWith('media/')||['course.html','fonts/manrope.woff2','leaf.svg'].includes(name))?route.fulfill({path:resolve('docs',name)}):route.abort()
 })
 await p.goto(url+'course.html')
 await p.evaluate(()=>document.fonts.ready)
 assert.deepEqual(errors,[])
 for(const [i,v] of readings.entries()){
  const section=p.locator('#module-'+(i+1))
  assert((await section.innerText()).includes(v.field))
  assert.deepEqual(await section.locator('a').evaluateAll(links=>links.map(a=>a.href)),v.links.map(l=>l.url))
 }
 await p.emulateMedia({media:'print'})
 async function checkPrint(){
  const layout=await pages()
  assert.equal(layout.length,6)
  for(const [h,sh,w,sw] of layout)assert.ok(sh<=h+1&&sw<=w+1,'Workbook exceeds print margins')
  console.log('Six workbook sheets within margins')
 }
 const pages=()=>p.evaluate(()=>Array.from(document.querySelectorAll('.sheet'),s=>[s.clientHeight,s.scrollHeight,s.clientWidth,s.scrollWidth,Math.round(parseFloat(getComputedStyle(s.querySelector('footer')).marginTop))]))
 await checkPrint()
 const save=name=>p.pdf({path:name,printBackground:true,preferCSSPageSize:true,format:'Letter',tagged:true,outline:true})
 await save(snap+'course.pdf')
 await p.emulateMedia({media:'screen'})
 for(const w of [1440,768,390,320]){
  await p.setViewportSize({width:w,height:900})
  const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
  assert.equal(overflow,0)
  if([1440,390].includes(w)){
   await p.screenshot({path:snap+'screen'+w+'.png'})
   await p.locator('#part').selectOption('acre')
   await p.screenshot({path:snap+'acre'+w+'.png'})
   await p.locator('#part').selectOption('cash')
   await p.screenshot({path:snap+'cash'+w+'.png'})
   await p.evaluate(()=>window.scrollTo(0,0))
  }
 }
 await p.fill('#n1','One ʻulu with yellow leaves.')
 await p.locator('[data-brush="L"]').click()
 await p.locator('.cell').first().click()
 await p.keyboard.press('ArrowDown')
 await p.keyboard.press('Space')
 assert.equal(await p.locator('.cell[data-use="L"]').count(),2)
 await p.locator('#undo').click()
 assert.equal(await p.locator('.cell[data-use="L"]').count(),1)
 for(const [name,value] of Object.entries({initial:'150.00',in0:'0',out0:'220.15',in1:'100',out1:'10'}))await p.fill('#'+name,value)
 assert.equal(await p.locator('.bal').nth(0).innerText(),'-70.15')
 assert.equal(await p.locator('.bal').nth(1).innerText(),'19.85')
 assert.match(await p.locator('#trough').innerText(),/70.15/)
 await p.fill('#in0','x')
 assert.equal(await p.locator('.bal').nth(0).innerText(),'')
 await p.fill('#in0','0')
 await p.emulateMedia({media:'print'})
 await checkPrint()
 await save(snap+'filled.pdf')
 assert.deepEqual(errors,[])
}finally{await b.close()}
