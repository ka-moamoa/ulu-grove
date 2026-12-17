import {riskExample} from './windScenario.js'
import {cells,run} from './model.js'
import {compass} from './fieldwork.js'

export function lessonField(edge=0,seed=1){
 const d=riskExample()
 const w=d.field.weather
 delete w.pin
 w.bearing=45
 w.auto.seed=seed
 const b=d.field.layouts[1]
 b.edges=compass.map((_,i)=>Number(i===edge))
 return d
}
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:1})
export const evidence=rows=>({
 lost:rows[4].outcomes.filter(o=>o?.lost).length,
 hurt:rows[4].outcomes.filter((o,i)=>o&&!o.lost&&rows[4].damage[i]>0).length,
 six:rows[5].lb,ten:rows[9].lb,total:rows[9].total
})
const measures={lost:'Trees lost in year 5',hurt:'Injured survivors',six:'Year 6 harvest (lb)',ten:'Year 10 harvest (lb)',total:'Ten-year harvest (lb)'}
const prediction=['B will harvest more','A will harvest more','About the same']
const escapeHTML=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function ground(edge){
 const borders=['M12 12H332','M332 12V252','M332 252H12','M12 252V12']
 const plan=lessonField().plans[0]
 return `<svg class="chart" viewBox="0 0 344 264" role="img" aria-label="Layout B with twelve trees. North is up. Wind travels from the northeast toward the southwest.">
 <path d="M12 12H332V252H12Z" fill="#214839"/>
 ${cells.map(({r,c,id})=>{
  const x=32+c*40,y=32+r*40,p=plan[id]
  return `<rect x="${x-20}" y="${y-20}" width="40" height="40" fill="none" stroke="#63846d" stroke-width=".65"/>${!p?'':p.kind==='ulu'?`<circle cx="${x}" cy="${y}" r="12" fill="#c9ee7b"/><circle cx="${x+2}" cy="${y-3}" r="5" fill="#88bf5a"/>`:`<rect x="${x-14}" y="${y-14}" width="28" height="28" rx="4" fill="${p.kind==='kalo'?'#55b6c8':'#83ad70'}"/>`}`
 }).join('')}
 ${edge<0?'':`<path d="${borders[edge]}" fill="none" stroke="#75e6dd" stroke-width="10" stroke-linecap="round"/>`}
 <path d="M318 26L252 92M254 64L252 92L280 90" fill="none" stroke="#ffda88" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
 </svg>`
}
export function lessonText(rounds){
 const block=r=>[
  `Wind draw ${r.seed} · B protects the ${compass[r.edge].toLowerCase()} edge`,
  'Prediction — '+prediction[r.pick],
  'Reason — '+(r.why||'Discussed aloud'),
  ...Object.keys(measures).map(k=>`${measures[k]}    A ${fmt(r.stats[0][k])}    B ${fmt(r.stats[1][k])}`),
  'Evidence, redesign and field check — '+(r.note||'Discussed aloud')
 ].join('\n')
 return ['ʻUlu Grove · Windbreak challenge','Twelve ʻulu trees per layout. A is open. B has an 8 m windbreak. Simulated 110-knot wind from the northeast in year 5. Lost trees replanted the following year.','Compare within a draw. These are illustrative scenarios.',...rounds.map(block)].join('\n\n')
}

export function startLesson({begin,stop,save,seek,play}){
 const el=id=>document.getElementById(id)
 const box=document.createElement('dialog')
 box.id='assignment'
 box.setAttribute('aria-labelledby','assignmentTitle')
 document.body.append(box)
 const bar=document.createElement('section')
 bar.id='lessonBar'
 bar.innerHTML=`<a href="./index.html#classroom">ʻUlu Grove</a><strong id="testTitle">Windbreak challenge</strong><button class="btn lime" id="reviewTrial">Your trial</button>`
 document.querySelector('main').append(bar)
 document.body.classList.add('lesson')
 const attempts=[]
 let current=null,screen='predict',returnToReview=false
 const head=title=>`<div class="head"><h2 id="assignmentTitle">${title}</h2>${current?'<button class="btn" id="hideTrial">View field</button>':''}</div>`
 const open=html=>{
  stop()
  box.innerHTML=html
  if(!box.open)box.showModal()
  box.scrollTop=0
  if(el('hideTrial'))el('hideTrial').onclick=()=>{box.close();screen='result'}
 }
 function predict(seed,edge=-1,revision=false){
  screen='predict'
  open(`${head(current?'Test your next idea':'Can you protect the harvest?')}
  <p>Two groves have the same twelve ʻulu trees. In year 5, a simulated 110-knot wind blows <b>from the northeast</b>. A stays open. Choose one edge for an 8 m windbreak in B.</p>
  <form id="guess"><div class="guessGrid"><div><div id="windSketch">${ground(edge)}</div><small>North up · Gold arrow shows wind direction. Circles mark ʻulu. Squares mark beds.</small></div>
  <div><fieldset><legend>Protect one edge</legend><div class="edges">${compass.map((d,i)=>`<label><input type="radio" name="edge" value="${i}" required ${i===edge?'checked':''} ${revision&&i===current.edge?'disabled':''}>${d}</label>`).join('')}</div></fieldset>
  <fieldset><legend>Predict ten-year ʻulu harvest</legend>${prediction.map((p,i)=>`<label><input type="radio" name="pick" value="${i}" required>${p}</label>`).join('')}</fieldset></div></div>
  <label class="explain">Why? Type a reason or tell your group.<textarea id="reason" maxlength="500" rows="2" placeholder="I think the wind will reach…"></textarea></label>
  <div class="lessonActions"><button class="btn lime" type="submit">Run the decade</button><small>Draw ${seed} · ${revision?'Same storm and random draw as before.':current?'New tree responses. The wind is unchanged.':'Use the same draw for every team.'}</small></div>
  <small>Notes stay in this tab until you leave. Skip names and private details. <a href="./index.html#classroom">Classroom guide</a></small></form>`)
  const form=el('guess')
  form.onchange=()=>{el('windSketch').innerHTML=ground(+form.elements.edge.value)}
  form.onsubmit=e=>{
   e.preventDefault()
   const edge=+form.elements.edge.value
   if(revision&&edge===current.edge)return
   const why=el('reason').value.trim(),pick=+form.elements.pick.value
   box.close()
   const game=lessonField(edge,seed),rows=begin(game)
   const benchmark=run(game.plans[0],game.settings,game.site)
   current={edge,seed,why,pick,benchmark,stats:rows.map(evidence),note:'',rows}
   attempts.push(current)
   screen='playing'
   el('testTitle').textContent='B · '+compass[edge]+' edge · Draw '+seed
   el('reviewTrial').textContent='Review trial'
   play()
  }
 }
 function review(){
  if(!current)return predict(1)
  screen='result'
  const r=current,[a,b]=r.stats
  const diff=b.total-a.total
  const margin=diff===0?'Both layouts produced the same ten-year harvest.':`Layout ${diff>0?'B':'A'} produced ${fmt(Math.abs(diff))} lb more ʻulu over ten years.`
  open(`${head('Defend your design')}
  <p>Draw ${r.seed} · B protects the ${compass[r.edge].toLowerCase()} edge. You predicted “${prediction[r.pick]}”. ${escapeHTML(r.why)}</p>
  <strong class="a">${margin}</strong>
  <table><thead><tr><th>Evidence</th><th class="a">A · Open</th><th class="b">B · ${compass[r.edge]}</th></tr></thead><tbody>
  ${Object.entries(measures).map(([k,title])=>`<tr><td>${title}</td><td>${fmt(a[k])}</td><td>${fmt(b[k])}</td></tr>`).join('')}</tbody></table>
  <p class="mini">An injured tree can stand and still lose fruit in later years. A lost tree starts over the following year. Tap a tree marker in the field to inspect it.</p>
  <div class="lessonActions">${[5,6,10].map(y=>`<button class="btn" data-review="${y}">See year ${y}</button>`).join('')}</div>
  ${attempts.length>1?`<h3>Your trials</h3><table><thead><tr><th>Draw</th><th>Edge</th><th>Lost in B</th><th>B − A · 10 yr lb</th></tr></thead><tbody>${attempts.map(t=>`<tr><td>${t.seed}</td><td>${compass[t.edge]}</td><td>${t.stats[1].lost}</td><td>${fmt(t.stats[1].total-t.stats[0].total)}</td></tr>`).join('')}</tbody></table>`:''}
  <label class="explain">What changed after year 5? Cite a number, describe a revision and name one thing you’d check on the land.<textarea id="defense" maxlength="1200" rows="3" placeholder="In year six we saw…">${escapeHTML(r.note)}</textarea></label>
  <div class="lessonActions"><button class="btn lime" id="revise">Change edge</button><button class="btn" id="newDraw">New draw</button><button class="btn" id="notes">Save evidence</button></div>
  <small>Change edge keeps the storm and draw fixed. New draw varies the tree responses. A single result can reflect chance. Save before leaving.</small>`)
  el('defense').oninput=e=>{r.note=e.target.value}
  el('notes').onclick=()=>save('ulu-grove-trials.txt',lessonText(attempts),'text/plain;charset=utf-8')
  el('revise').onclick=()=>predict(r.seed,-1,true)
  el('newDraw').onclick=()=>predict(r.seed%999999+1,r.edge)
  box.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>{box.close();seek(+b.dataset.review)})
 }
 function inspect(side,id){
  if(!current)return
  const rows=current.rows[side],impact=rows[4],o=impact.outcomes[id]
  if(!o)return
  returnToReview=screen==='playing'
  open(`${head('Layout '+'AB'[side]+' · '+cells[id].label)}
  <p>Peak modeled wind at this tree reached ${fmt(impact.storm.peaks[id])} knots. ${o.lost?'The tree was lost. A replacement starts in year 6.':'The tree survived. Compare its annual harvest to the same tree without a storm.'}</p>
  <table><thead><tr><th>Year</th><th>Age</th><th>After wind (lb)</th><th>No storm (lb)</th></tr></thead><tbody>
  ${rows.slice(4).map(a=>`<tr><td>${a.year}</td><td>${a.details[id]?.age??'Gap'}</td><td>${fmt(a.details[id]?.lb??0)}</td><td>${fmt(current.benchmark[a.year-1].details[id].lb)}</td></tr>`).join('')}</tbody></table>
  <div class="lessonActions"><button class="btn lime" id="backField">Return to playback</button><button class="btn" id="findings">Review trial</button></div>`)
  el('backField').onclick=()=>{box.close();if(returnToReview){screen='playing';play()}}
  el('findings').onclick=review
 }
 box.oncancel=e=>{if(!current)e.preventDefault();else screen='result'}
 el('reviewTrial').onclick=review
 predict(1)
 return {inspect,review,finish:()=>{if(screen==='playing')review()}}
}
