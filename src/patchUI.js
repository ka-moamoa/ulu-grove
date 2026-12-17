import {cells} from './model.js'
import {patchDefaults,patchField,localGust,localWet,sampleTree} from './stormRisk.js'
import {num} from './windControls.js'

const label=id=>cells[id].label
const fmt=v=>Number(v.toFixed(1))
const pct=v=>fmt(v*100)+'%'

// All positions are local grid indices. No farm-coordinate requests.
export function patchFields(w){
 const saved=w.auto?.patches,p=saved??patchDefaults
 return `<section id="patchBox">
 <label class="patchToggle"><input type="checkbox" name="patches" ${saved?'checked':''}>Local gust &amp; saturated soil</label>
 <div id="patchEditor" hidden>
  <small>Place each center on the same 40 × 30 m field for A and B. North is up. Each square is 5 m across. These are simulated conditions.</small>
  <div class="patchTools">
   <div>
    <div class="patchPick"><button type="button" class="btn" id="pickGust" aria-pressed="true"></button>
    <button type="button" class="btn" id="pickWet" aria-pressed="false"></button></div>
    <input type="hidden" name="gustCell" value="${p.gustCell}"><input type="hidden" name="wetCell" value="${p.wetCell}">
    <div id="patchGrid" aria-label="Select a square for the active center">${cells.map(c=>`<button type="button" data-square="${c.id}">${c.label}</button>`).join('')}</div>
    <small id="placeHint"></small>
   </div>
   <div class="rcFields patchNumbers">
    ${num('Max gust increase (%)','gust',p.gust,80)}
    ${num('Max anchorage loss (%)','wet',p.wet,60)}
    ${num('Radius of each patch (m)','radius',p.radius,40,5)}
    <small>Each effect fades to zero at its edge. Set either maximum to zero to isolate the other.</small>
   </div>
  </div>
  <div class="patchKey" id="patchPreview" aria-live="polite"></div>
  <small>Each run uses ⅓, ⅔ or all of each maximum. The gust raises wind during the peak sample. Saturated ground reduces root support through the storm.</small>
 </div></section>`
}
export function readPatches(form){
 const f=form.elements
 if(!f.namedItem('patches').checked)return null
 return Object.fromEntries(Object.keys(patchDefaults).map(k=>[k,Number(f.namedItem(k).value)]))
}
export function bindPatches(form,update){
 const g=form.querySelector('#pickGust'),s=form.querySelector('#pickWet')
 const pick=gust=>{
  g.setAttribute('aria-pressed',String(gust))
  s.setAttribute('aria-pressed',String(!gust))
  form.querySelector('#placeHint').textContent='Tap a square to place '+(gust?'the gust.':'saturated soil.')
 }
 g.onclick=()=>pick(true)
 s.onclick=()=>pick(false)
 form.querySelector('#patchGrid').onclick=e=>{
  const cell=e.target.closest('[data-square]')
  if(!cell)return
  const key=g.getAttribute('aria-pressed')==='true'?'gustCell':'wetCell'
  form.elements.namedItem(key).value=cell.dataset.square
  update()
 }
 pick(true)
}
export function syncPatches(form,chance){
 const enabled=chance&&form.elements.namedItem('patches').checked
 form.querySelector('#patchBox').hidden=!chance
 form.querySelector('#patchEditor').hidden=!enabled
 for(const k of Object.keys(patchDefaults))form.elements.namedItem(k).disabled=!enabled
 if(!enabled||!form.matches(':valid'))return
 const p=readPatches(form)
 const w={auto:{seed:Number(form.elements.namedItem('seed').value),patches:p}}
 const field=patchField(w)
 form.querySelector('#pickGust').textContent='Gust · '+label(p.gustCell)
 form.querySelector('#pickWet').textContent='Wet soil · '+label(p.wetCell)
 for(const button of form.querySelectorAll('#patchGrid button')){
  const id=Number(button.dataset.square),gust=localGust(w,id),wet=localWet(w,id)
  button.style.setProperty('--warm',String(Math.min(.75,1.5*gust)))
  button.style.setProperty('--cool',String(Math.min(.8,2*wet)))
  button.classList.toggle('gustCenter',p.gustCell===id)
  button.classList.toggle('wetCenter',p.wetCell===id)
  button.title=label(id)+' · Gust +'+pct(gust)+' · Anchorage −'+pct(wet)
  button.setAttribute('aria-label',button.title)
 }
 form.querySelector('#patchPreview').innerHTML=patchKey(field)
}

export function patchKey({gust,wet}){
 return `<span>Gust ${gust.label} +${pct(gust.strength)}</span><span>Anchorage ${wet.label} −${pct(wet.strength)}</span>`
}

export function treePatch(w,id,obs,storm){
 if(!w.auto?.patches)return ''
 const boost=localGust(w,id),wet=localWet(w,id),atPeak=storm.atPeak[id]
 return `<div>Gust at this square <b>+${pct(boost)}</b></div>
 <div>Root anchorage <b>${wet?'−'+pct(wet):'Unchanged'}</b></div>
 <small>At regional peak, shelter leaves ${fmt(atPeak)} kt and the local burst brings it to ${fmt(atPeak*(1+boost))} kt.${obs.kt>atPeak*(1+boost)+1e-6?' A different wind sample sets this tree’s highest wind.':''} Wet soil affects structural damage only.</small>`
}

// Compare the same trees and run with each effect switched off in turn.
export function patchLosses(a,w,gust,wet){
 const p=w.auto.patches
 const alt={...w,auto:{...w.auto,patches:{...p,wet:wet?p.wet:0}}}
 const ids=[]
 for(const [id,o] of a.outcomes.entries()){
  if(!o)continue
  const v=gust?a.storm.peaks[id]:a.storm.basePeaks[id]
  if(o.manual?o.lost:sampleTree(v,alt,id).kind==='lost')ids.push(label(id))
 }
 return ids
}
export function patchReport(sim){
 if(!sim.patches)return ''
 const {weather:w,rows,year}=sim
 return `<section id="patchReport"><h3>Which trees did the patches affect?</h3>
 <div class="patchKey">${patchKey(sim.patches)}</div>
 <p class="mini">Run ${w.auto.seed} · ${sim.patches.gust.radius} m radius. Same wind, same tree draws and individual choices. Each row shows the trees lost.</p>
 <table><thead><tr><th>Local effects</th><th class="a">A</th><th class="b">B</th></tr></thead><tbody>
 ${['Neither','Gust only','Wet soil only','Both'].map((name,k)=>`<tr><td>${name}</td>${rows.map(r=>{
  const ids=patchLosses(r[year-1],w,k&1,k&2)
  return `<td>${ids.length?ids.join(' '):'None'}</td>`
 }).join('')}</tr>`).join('')}</tbody></table>
 <p class="mini">Amber shows the gust. Blue shows weaker root anchorage. Stripes mark their overlap. These patches are assumed for this storm. They do not indicate measured soil moisture or a forecast for the pin.</p>
 </section>`
}
