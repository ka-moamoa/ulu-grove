import {sequence,select,num} from './windControls.js'
import {compass,card} from './fieldwork.js'
import {damageCase,severeTrial} from './severe.js'
import {run,cells} from './model.js'

const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:1})
const lb=n=>fmt(n)+' lb'
const link=(url,text)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`
export const brief='https://github.com/ka-moamoa/ulu-grove/blob/main/STORM-EVIDENCE.md'
export function evidence(){
 return `<h3>Fruit loss, broken trees and survival</h3>
 <p>The ${link('https://ulu.coop/managing-ulu-fruit-drop-and-storm-damage-workshop','Hawaiʻi ʻUlu Cooperative')} describes fruit drop three to five days after high winds, sometimes up to a week later. The animation compresses this into the storm. Wet soil can compound damage.</p>
 <p>After Cyclone Olaf on Taʻū, ${link('https://doi.org/10.1111/btp.12067','Webb et al., Table 3')} reported three-year survival of 91.7% for snapped ʻulu stems and 31% for uprooted individuals. The forest plots included former agroforest. A living sprout counted as survival. The study did not measure return to full harvest.</p>
 <p>After Evan, the ${link('https://www.gfdrr.org/sites/default/files/publication/pda-2012-samoa.pdf#page=39','Samoa assessment, p. 19')} estimated 40% of breadfruit trees destroyed in the severely affected parts of Upolu. A separate ${link('https://documents.worldbank.org/curated/en/916131468300844687/pdf/701690ESW0P1160C00agriculture0samoa.pdf#page=31','planning assessment')} estimated three to five years to first fruit on replacements.</p>
 <p>${link('https://ask.ifas.ufl.edu/publication/HS287','Florida orchard reports')} describe both fewer toppled trees near windbreaks and damage from falling rows. No Hawaiʻi storm threshold or share saved by a row has been established here. ${link(brief,'Evidence, numbers and a field study plan')}</p>`
}

export function severeGuide(){
 return `<p><strong>What would it cost to lose an orchard?</strong> The same planting faces one hypothetical storm with and without a row. Both lose the full crop on trees present when the storm arrives. Weather at the pin does not set the outcome.</p>
 <h3>Tap a marker above a tree</h3><p>Amber shows this year’s yield penalty, including damage carried by trees too young to bear. A red × marks a tree assumed beyond recovery. Teal Y1, Y2 and later ages track a replacement. Test a different survivor recovery period, leave a gap or replant. Changes are local to the trial.</p>
 <h3>How the test chooses trees</h3>
 <p>Set the percentage lost in the open. The planner rounds to whole trees and spreads them in a fixed order across the grid. This illustration matters when ages differ. A standing row can spare only the number you request, starting among those lost trees with the most modeled shelter at the crown. A failed row spares none. Falling rows could cause additional damage outside this test.</p>
 <p>The direction and row geometry determine eligibility. Even a small amount of shelter can qualify. The number spared is a question you pose, never an inferred survival rate. We have no calibrated speed for snapping or uprooting ʻulu.</p>
 <p>Survivors regain a fixed share of their age-based potential each year. The missing crop stays missing from the total. Replacements start over at age one. The Co-op table first gives a crop at age five before any bearing delay. A new planting escapes the earlier storm. The trial keeps any manual setback but temporarily replaces your scheduled storm.</p>
 ${evidence()}`
}

const delayNames=['Leave gaps',...sequence(5).map(y=>y===1?'Next year':'After '+y+' years')]
export function severeSettings(sim){
 const s=sim.severe
 return `<form id="rcForm">
 <p>Both sides lose the full crop at impact. How much would surviving trees be worth? The tree losses below are your assumptions.</p>
 <div class="rcFields">
  ${select('Planting','plan',['Layout A','Layout B'],sim.plan)}
  ${select('Storm year','year',sequence(10).map(n=>'Year '+n),sim.year,1)}
  ${select('Survivor recovery','years',sequence(5).map(n=>n===1?'1 year':n+' years'),sim.years,1)}
 </div>
 <h3>Orchard damage</h3>
 <div class="rcFields">
  ${num('Trees lost in open (%)','lossPct',s.lossPct,100)}
  ${num('Trees a row might spare','spared',s.spared,48)}
  ${select('Replant lost trees','replant',delayNames,s.replant)}
 </div>
 <h3>Windbreak</h3>
 <div class="rcFields">
  ${select('Row condition','failed',['Stays standing','Fails during storm'],Number(s.failed))}
  ${num('Wind from (°)','bearing',s.bearing,360)}
  ${num('Height (m)','height',s.height,10,1)}
 </div>
 <div class="rcEdges">${compass.map((name,i)=>`<label><input type="checkbox" name="edge" value="${i}" ${s.edges[i]?'checked':''}>${name}</label>`).join('')}</div>
 <div class="severePreview" aria-live="polite" id="casePreview"></div>
 <small>40% was a local estimate after Evan in severely affected parts of Upolu. 100% tests the loss of every tree in the open. Neither gives odds for this farm. Applying these settings resets individual trial choices.</small>
 <div class="dialogbar"><button type="submit" class="btn lime">Apply and watch</button><button type="button" data-rc="guide" class="btn">Evidence</button></div>
 </form>`
}
export function bindSevere(box,state,apply){
 const form=box.querySelector('form'),num=k=>Number(form.elements.namedItem(k).value)
 const read=()=>({year:num('year'),years:num('years'),replant:num('replant'),lossPct:num('lossPct'),spared:num('spared'),
  height:num('height'),edges:Array.from(form.querySelectorAll('[name=edge]'),e=>+e.checked),bearing:num('bearing'),failed:!!num('failed')})
 const base=state.plans.map(p=>run(p,state.settings,state.site))
 function sync(){
  const out=box.querySelector('#casePreview')
  if(!form.matches(':valid')){out.textContent='Use whole numbers within the field limits.';return}
  const s=damageCase(base[num('plan')][num('year')-1],read())
  out.textContent=s.atRisk?`${s.atRisk} ʻulu · ${s.losses[1]} lost in the open · ${s.losses[0]} lost with the row. `+
   (s.failed?'A failed row spares no trees.':`With wind from ${card(s.bearing)}, ${s.eligible} of the trees at risk lie behind a row. This test spares ${s.saved}.`):'No ʻulu planted yet. Try a later storm.'
 }
 form.onchange=form.oninput=sync;sync()
 form.onsubmit=e=>{e.preventDefault();apply(severeTrial(state,num('plan'),read()))}
}
export function severeReport(sim,year,btn){
 const {severe:s,rows:[a,b]}=sim,delta=a[9].total-b[9].total
 const total=a[9].baseTotal
 const ids=xs=>xs.map(i=>cells[i].label).join(', ')||'None'
 const row=(label,v1,v2)=>`<tr><td>${label}</td><td>${v1}</td><td>${v2}</td></tr>`
 return `<p>Layout ${'AB'[sim.plan]} · Year ${s.year} · Wind from ${card(s.bearing)} · ${s.failed?'Failed row':'Standing row'}<br>Full crop loss on both sides. Tree losses and protection are assumed.</p>
 <h3>${s.saved} trees spared · ${lb(delta)} more over ten years</h3>
 <table><thead><tr><th>Outcome</th><th>With row</th><th>Open</th></tr></thead><tbody>
 ${row('Lost at impact',...s.losses)}
 ${row('Surviving originals',...s.losses.map(n=>s.atRisk-n))}
 ${row('Replanted by year 10',a[9].replacements,b[9].replacements)}
 ${row('Ten-year yield',lb(a[9].total),lb(b[9].total))}
 ${row('Ten-year loss',lb(total-a[9].total),lb(total-b[9].total))}
 </tbody></table>
 <p class="mini">The same planting without the storm yields ${lb(total)}. ${s.eligible} trees qualify for shelter under the chosen geometry. The scenario asks what happens if the row spares up to ${s.spared}. A failed row spares none.</p>
 <h3>Annual harvest in pounds</h3>
 <table class="rcReport"><thead><tr><th>Year</th><th>No storm</th><th>With row</th><th>Open</th><th>Gain</th></tr></thead><tbody>
 ${a.map((r,i)=>`<tr class="${r.year===year?'current':''} ${r.year===s.year?'hit':''}"><td>${r.year}</td><td>${fmt(r.base)}</td><td>${fmt(r.lb)}</td><td>${fmt(b[i].lb)}</td><td>${fmt(r.lb-b[i].lb)}</td></tr>`).join('')}
 </tbody></table>
 <p class="mini">Default survivor recovery · ${s.years} yr. Replanting · ${delayNames[s.replant]}. Individual changes · ${Object.keys(s.care).length}. A replacement starts at age one, with first potential crop at age ${5+sim.settings.delay}.</p>
 <details><summary>Trees lost in the illustration</summary><p>With row · ${ids(s.lostIds[0])}<br>Open · ${ids(s.lostIds[1])}</p></details>
 <div class="dialogbar">${btn('csv','Export CSV','down','lime')+btn('settings','Settings','tune')+btn('guide','Evidence','book')}</div>`
}
