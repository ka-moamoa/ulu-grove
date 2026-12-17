import {cells} from './model.js'
import {patchDefaults,patchField,localGust,localWet,sampleTree} from './stormRisk.js'
import {num,readWind} from './windControls.js'
import {card,useScreen} from './fieldwork.js'

const label=id=>cells[id].label
const fmt=v=>Number(v.toFixed(1))
const pct=v=>fmt(v*100)+'%'

// All positions are local grid indices. No farm-coordinate requests.
export function patchFields(w){
 const saved=w.auto?.patches,p=saved??patchDefaults
 return `<section id="patchBox">
 <label class="patchToggle"><input type="checkbox" name="patches" ${saved?'checked':''}>Local gust &amp; saturated soil</label>
 <div id="patchEditor" hidden>
  ${w.ground?`<div id="patternSource"><button class="btn" type="button" id="byPin" aria-pressed="${!!w.mapped}">From pin</button><button class="btn" type="button" id="byHand" aria-pressed="${!w.mapped}">Place by hand</button></div>
  <small id="pinMethod"></small>`:''}
  <small id="manualNote">Place each center on the same 40 × 30 m field for A and B. North is up. Each square is 5 m across. These are simulated conditions.</small>
  <div class="patchTools">
   <div>
    <div class="patchPick"><button type="button" class="btn" id="pickGust" aria-pressed="true"></button>
    <button type="button" class="btn" id="pickWet" aria-pressed="false"></button></div>
    <input type="hidden" name="gustCell" value="${p.gustCell}"><input type="hidden" name="wetCell" value="${p.wetCell}">
    <div id="patchGrid" aria-label="Gust and wet soil, north at top">${cells.map(c=>`<button type="button" data-square="${c.id}">${c.label}</button>`).join('')}</div>
    <small id="placeHint"></small>
   </div>
   <div class="rcFields patchNumbers">
    ${num('Max gust increase (%)','gust',p.gust,80)}
    ${num('Max anchorage loss (%)','wet',p.wet,60)}
    ${num('Radius of each patch (m)','radius',p.radius,40,5)}
    <small id="manualFall">Each effect fades to zero at its edge. Set either maximum to zero to isolate the other.</small>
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
export function bindPatches(form,update,weather){
 form.planWeather=weather
 const pin=form.querySelector('#byPin'),hand=form.querySelector('#byHand')
 if(pin){
  const choose=on=>{
   pin.setAttribute('aria-pressed',String(on))
   hand.setAttribute('aria-pressed',String(!on))
   update()
   if(!on)pick(true)
  }
  pin.onclick=()=>choose(true)
  hand.onclick=()=>choose(false)
 }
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
  if(form.mappedDraft){
   form.selectedSquare=+cell.dataset.square
   inspectGround(form)
   return
  }
  const key=g.getAttribute('aria-pressed')==='true'?'gustCell':'wetCell'
  form.elements.namedItem(key).value=cell.dataset.square
  update()
 }
 pick(true)
}
function inspectGround(form){
 const w=form.mappedDraft,id=form.selectedSquare??w.auto.patches.gustCell
 const height=w.ground.rise[id]/100
 const el=form.querySelector('#placeHint')
 el.textContent=label(id)+' · '+(height>0?'+':'')+fmt(height)+' m vs. field mean · Gust +'+pct(localGust(w,id))+' · Anchorage −'+pct(localWet(w,id))
 for(const b of form.querySelectorAll('[data-square]'))b.classList.toggle('examined',Number(b.dataset.square)===id)
}
export function syncPatches(form,chance){
 const enabled=chance&&form.elements.namedItem('patches').checked
 form.querySelector('#patchBox').hidden=!chance
 form.querySelector('#patchEditor').hidden=!enabled
 for(const k of Object.keys(patchDefaults))form.elements.namedItem(k).disabled=!enabled
 const mapped=enabled&&form.querySelector('#byPin')?.getAttribute('aria-pressed')==='true'
 form.mappedDraft=null
 for(const selector of ['#manualNote','#manualFall','.patchPick'])form.querySelector(selector).hidden=!!mapped
 for(const key of ['gust','wet','radius']){
  const input=form.elements.namedItem(key)
  input.readOnly=!!mapped
  input.closest('label').hidden=key==='radius'&&!!mapped
 }
 const hint=form.querySelector('#pinMethod')
 if(hint)hint.hidden=!mapped
 if(!enabled||!form.matches(':valid'))return
 const seed=Number(form.elements.namedItem('seed').value)
 const w={...readWind(form,form.planWeather),auto:{seed,patches:readPatches(form)}}
 if(mapped){
  useScreen(w)
  form.mappedDraft=w
  for(const [k,v] of Object.entries(w.auto.patches))form.elements.namedItem(k).value=v
  hint.textContent=screenNote(w)+' North is up. Tap a square to inspect this run.'
  inspectGround(form)
 }else{
  delete w.mapped
  for(const b of form.querySelectorAll('.examined'))b.classList.remove('examined')
 }
 const p=w.auto.patches
 const field=patchField(w)
 form.querySelector('#pickGust').textContent='Gust · '+label(p.gustCell)
 form.querySelector('#pickWet').textContent='Wet soil · '+label(p.wetCell)
 for(const button of form.querySelectorAll('#patchGrid button')){
  const id=Number(button.dataset.square),gust=localGust(w,id),wet=localWet(w,id)
  button.style.setProperty('--warm',String(Math.min(.75,1.5*gust)))
  button.style.setProperty('--cool',String(Math.min(.8,2*wet)))
  button.classList.toggle('gustCenter',!field.gust.uniform&&p.gustCell===id)
  button.classList.toggle('wetCenter',!field.wet.uniform&&p.wetCell===id)
  button.title=label(id)+' · Gust +'+pct(gust)+' · Anchorage −'+pct(wet)
  button.setAttribute('aria-label',button.title)
 }
 form.querySelector('#patchPreview').innerHTML=patchKey(field)
}

export function patchKey({gust,wet}){
 return `<span>Gust ${gust.uniform?'field':gust.label} +${pct(gust.strength)}</span><span>Anchorage ${wet.uniform?'field':wet.label} −${pct(wet.strength)}</span>`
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
 <p class="mini">Run ${w.auto.seed} · ${w.mapped?screenNote(w):sim.patches.gust.radius+' m radius.'} Same wind, same tree draws and individual choices. Each row shows the trees lost.</p>
 <table><thead><tr><th>Local effects</th><th class="a">A</th><th class="b">B</th></tr></thead><tbody>
 ${['Neither','Gust only','Wet soil only','Both'].map((name,k)=>`<tr><td>${name}</td>${rows.map(r=>{
  const ids=patchLosses(r[year-1],w,k&1,k&2)
  return `<td>${ids.length?ids.join(' '):'None'}</td>`
 }).join('')}</tr>`).join('')}</tbody></table>
 <p class="mini">Amber shows the gust. Blue shows weaker root anchorage. Stripes mark their overlap. ${w.mapped?'The pin suggests relative exposure. Confirm wet areas and shelter on site.':'These patches are assumed for this storm.'} Storm moisture and local gusts are simulated.</p>
 </section>`
}

function rainNote(w){
 const rain=w.mapped.rainMm
 return rain==null?'Rainfall normal only.':`WRF · ${fmt(rain)} mm in the 24 h before peak wind.`
}
function screenNote(w){
 const {resolution,partial}=w.ground,from=w.mapped.from
 return `USGS ~${resolution} m${resolution===30?' fallback':''} · ${from==null?'No peak direction':'Peak from '+card(from)}. ${rainNote(w)} Higher ground and slopes facing the wind raise gust exposure. Wet ground depends on runoff, drainage and rainfall.${partial?' Some inputs are missing. Check the field.':''}`
}
export function cellNote(w,id){
 return `Gust +${pct(localGust(w,id))} · Anchorage −${pct(localWet(w,id))}`
}
export function sitePreview(w,layer){
 if(!w?.ground)return ''
 if(!w.mapped)return '<div class="fieldgroup"><strong>Site effects available</strong><small>Under Probability by exposure, turn on local effects and select From pin.</small></div>'
 const {surface,wet,gust}=patchField(w)
 const map=(key,peak,name)=>{
  const weights=surface[key]
  const title=peak.uniform?'Across field · '+pct(peak.strength):peak.label+' · '+(key==='gust'?'+':'−')+pct(peak.strength)
  return `<button data-action="shade-${key}" type="button" aria-pressed="${layer===key}" aria-label="Show ${name.toLowerCase()} on the field"><b>${name}</b><div class="fieldMap ${key}" role="img" aria-label="${name} · ${title}">${weights.map((v,i)=>`<i title="${label(i)} · ${pct(v*peak.strength)}" style="opacity:${!peak.strength ? .08 : peak.uniform ? .45 : .08+.92*v*v}">${!peak.uniform&&i===peak.id?'●':''}</i>`).join('')}</div><small>${title}</small></button>`
 }
 return `<div class="fieldgroup" id="siteRisks"><strong>Storm exposure</strong><small>↑ N · Run ${w.auto.seed} · USGS ~${w.ground.resolution} m${w.ground.resolution===30?' fallback':''}</small>
 <div class="fieldMaps">${map('gust',gust,'Gust')+map('wet',wet,'Wet ground')}</div>
 <small id="siteReadout" aria-live="polite">${layer?'Tap the field to check a square. Tap the map again to hide.':'Tap a map to show it on the field.'}</small>
 <small>${w.mapped.from!=null?'Peak wind from '+card(w.mapped.from)+'. ':''}${rainNote(w)} Bright blue shows greater loss of root support. Amber shows gust exposure. ${w.ground.partial?'Some inputs are missing. ':''}Check wet ground and shelter on foot.</small></div>`
}
