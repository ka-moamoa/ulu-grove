import {probabilities,riskDefaults} from './stormRisk.js'
import {riskSummary} from './riskSummary.js'

const fmt=(n,d=1)=>n.toLocaleString('en-US',{maximumFractionDigits:d})
export const showChance=n=>n>0&&n<.0005?'&lt;0.1%':n<1&&n>.9995?'&gt;99.9%':fmt(100*n)+'%'
export const kindName={none:'No damage',minor:'Crop hit',major:'Severe · survives',lost:'Lost'}
const keys=['lost','major','minor','none']
function band(risk,draw){
 const marker=draw==null?'':`<i class="riskDraw" style="left:${100*draw}%"></i>`
 return `<span class="riskBand" aria-hidden="true">${keys.map(k=>`<i class="risk-${k}" style="width:${100*risk[k]}%"></i>`).join('')}${marker}</span>`
}
export function riskNote(o,w){
 const note=o.manual?'Your individual choice overrides this result.':'Replay keeps this draw. Next run changes it on both sides.'
 return `<section class="riskNote"><strong>Run ${w.auto.seed} · ${kindName[o.kind]}</strong>
 ${band(o.risk,o.draw)}
 <ul>${keys.map(k=>`<li><i class="risk-${k}"></i>${kindName[k]} <b>${showChance(o.risk[k])}</b></li>`).join('')}</ul>
 <small>Before individual choices. A draw of ${fmt(o.draw*100,2)} out of 100 falls in the “${kindName[o.kind]}” range. Lower draws take the worst outcomes first. ${note}</small></section>`
}

export function riskGraphic(w){
 return `<section class="riskChart"><strong>What changes with wind at the crown?</strong>
 <p>${keys.map(k=>`<span><i class="risk-${k}"></i>${kindName[k]}</span>`).join('')}</p>
 ${[35,70,110,140].map(v=>{
  const r=probabilities(v,w)
  return `<div aria-label="${v} knots. ${keys.map(k=>kindName[k]+' '+showChance(r[k])).join(', ')}"><span>${v} kt</span>${band(r)}<b>${showChance(r.lost)} lost</b></div>`
 }).join('')}</section>`
}

export function riskReport(sim){
 const {weather:w,settings,rows}=sim
 if(!w.auto?.seed)return ''
 const summary=rows.map(r=>riskSummary(r,w,settings))
 const line=(title,fn)=>`<tr><td>${title}</td>${summary.map((s,i)=>`<td class="${i?'b':'a'}">${fn(s,i)}</td>`).join('')}</tr>`
 const manual=rows.some(r=>r[w.apply-1].outcomes.some(o=>o?.manual))
 return `<section id="riskReport"><h3>Across possible runs</h3>
 <p class="mini">These odds are for this wind sequence and these assumptions. They say nothing about how often a storm will arrive.</p>
 <table><thead><tr><th>Same storm</th><th class="a">A</th><th class="b">B</th></tr></thead><tbody>
 ${line('Mean trees lost',s=>fmt(s.lost,2))}
 ${line('Losses · 10th–90th percentile',s=>s.low+'–'+s.high)}
 ${line('Chance of losing ≥1 tree',s=>showChance(s.any))}
 ${line('Mean damaged survivors',s=>fmt(s.damaged,2))}
 ${line('Mean 10-year harvest',s=>fmt(s.total,0)+' lb')}
 ${line('Run '+w.auto.seed+' · 10-year harvest',(_,i)=>fmt(rows[i][9].total,0)+' lb')}
 </tbody></table>
 <p class="mini">Calculated from each tree’s probabilities. The range assumes separate trees respond independently once wind is set. Neighboring trees can fail together in real storms. ${manual?'Individual choices fix survival or loss. Retained trees can still suffer damage.':''}</p>
 <details><summary>How wind changes the odds</summary>${riskGraphic(w)}
 <p class="mini">At ${w.auto.midpoint} kt, severe injury has a 50% chance. The model counts ${w.auto.replace}% of severe injuries as losses. Change both in <strong>Loss and shelter assumptions</strong>. See the Guide for field evidence.</p></details></section>`
}

export function riskMethods(w){
 const a=w.auto?.seed?w.auto:riskDefaults
 return `<h4>How likely is damage?</h4>
 <p><a href="?example=risk#compare" target="_blank" rel="noopener">Try the same planting with and without an east row</a>. Press <strong>Play</strong>. <strong>Replay storm</strong> repeats the same result. <strong>Next run</strong> changes tree responses and keeps the weather. The report compares one run with the average across possible runs.</p>
 ${riskGraphic({...w,auto:a})}
 <p><strong>Probability by exposure</strong> assigns one stable draw to each grid square from the run number. Both layouts share it. The same draw is tested as the local peak rises, so repeated samples never compound the odds. At each peak the model fills the lowest part of the draw range with losses, then severe survivors, then crop hits. The rest escape damage.</p>
 <p>For local peak v in knots, set F(v) = exp(v / 24) − 1. Severe injury has probability F(v) / [F(v) + F(${a.midpoint})]. Half the trees would suffer severe damage at ${a.midpoint} kt. ${a.replace}% of severe cases count as losses for planning. The rest survive, miss the entire impact crop and recover. Raising the lost share or lowering the midpoint tests extreme loss.</p>
 <p>Among trees escaping severe injury, a crop hit has chance v² / (v² + 35²). A hit removes the fraction 1 − (1 − ${w.loss}/100)<sup>(v/30)²</sup> of that year’s yield. Zero crop sensitivity turns off lesser hits. Recovery then removes equal shares of the penalty each year.</p>
 <h4>Where the curve comes from</h4>
 <p><a href="https://doi.org/10.1111/gcb.17317" target="_blank" rel="noopener">Ibanez et al. (2024)</a> found increasing breakage and uprooting with wind across 11 cyclones. Their analysis included the Taʻū plots from <a href="https://doi.org/10.1111/btp.12067" target="_blank" rel="noopener">Webb et al. (2014)</a>. At roughly 141 kt reconstructed sustained wind, at least 70% of breadfruit suffered severe damage. Three-year survival differed sharply between snapped stems (91.7%) and uprooted individuals (31%). Survival can include resprouting.</p>
 <p>The default curve puts severe injury near 11% at 70 kt and 71% at 141 kt. We chose its shape to illustrate that contrast. We have no Hawaiʻi orchard calibration. The default 20% loss share and assumptions about lesser damage, shelter and recovery are scenarios. Loss means removal from the productive stand. The studies cannot establish immediate death, replant timing or yield recovery. Our inputs mix hourly model winds, observations or custom speeds with assumed shelter. They cannot reproduce one-minute sustained winds at a field or local gusts. <a href="https://github.com/ka-moamoa/ulu-grove/blob/main/STORM-EVIDENCE.md" target="_blank" rel="noopener">Evidence and limits</a></p>`
}
