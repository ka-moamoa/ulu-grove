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
 <small>${w.auto.patches?'For this run’s local conditions, before overrides.':'Before individual choices.'} A draw of ${fmt(o.draw*100,2)} out of 100 falls in the “${kindName[o.kind]}” range. Lower draws take the worst outcomes first. ${note}</small></section>`
}

export function riskGraphic(w){
 return `<section class="riskChart"><strong>Wind at the crown · Normal anchorage</strong>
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
 ${sim.patches?line('≥3 lost · Shared patches',s=>fmt(s.three*100,2)+'%')+line('≥3 lost · Independent',s=>fmt(s.independentThree*100,2)+'%'):''}
 ${summary.some(s=>s.pair)?line('Highest-risk pair ≤10 m',s=>s.pair?.name??'—')+
 line('Both lost · Shared patches',s=>s.pair?fmt(s.pair.joint*100,2)+'%':'—')+
 line('Both lost · Independent',s=>s.pair?fmt(s.pair.independent*100,2)+'%':'—'):''}
 ${line('Mean damaged survivors',s=>fmt(s.damaged,2))}
 ${line('Mean 10-year harvest',s=>fmt(s.total,0)+' lb')}
 ${line('Run '+w.auto.seed+' · 10-year harvest',(_,i)=>fmt(rows[i][9].total,0)+' lb')}
 </tbody></table>
 <p class="mini">${sim.patches?'The report averages nine shared combinations of gust and anchorage strength. Independent gives each tree the same average odds but removes shared variation. The ≥3 rows count losses anywhere in the layout. Each pair is the two trees within 10 m most likely to be lost together, excluding individual overrides.':'Calculated from each tree’s probabilities. The range assumes separate trees respond independently once wind is set. Neighboring trees can fail together in real storms.'} ${manual?'Individual choices fix survival or loss. Retained trees can still suffer damage.':''}</p>
 <details><summary>How wind changes the odds</summary>${riskGraphic(w)}
 <p class="mini">With normal anchorage, severe injury has a 50% chance at ${w.auto.midpoint} kt. The model counts ${w.auto.replace}% of severe injuries as losses. Change both in <strong>Loss and shelter assumptions</strong>. See the Guide for field evidence.</p></details></section>`
}

export function riskMethods(w){
 const a=w.auto?.seed?w.auto:riskDefaults
 return `<h4>Why do groups of trees fall together?</h4>
 <p><a href="?example=place#compare" target="_blank" rel="noopener">Try Laupāhoehoe</a>. Run 19 uses a year-five Iselle replay. Two identical plantings share one field. B has an 8 m windbreak on the east and south. Choose <strong>Site</strong> to explore the two terrain maps.</p>
 <p><a href="?example=patches#compare" target="_blank" rel="noopener">Play the gust and saturated soil example</a>. We selected run 656 to show three adjacent losses. The 85 kt east wind, 55% loss share among severe injuries and local effects are a stress test. Compare the four rows in the report, then try <strong>Next run</strong> to see how outcomes vary.</p>
 <p>In <strong>Add storm</strong>, choose <strong>Probability by exposure</strong> and check <strong>Local gust &amp; saturated soil</strong>. A new pin uses <strong>From pin</strong>. Tap a square to inspect its exposure. To test a different pattern, choose <strong>Place by hand</strong>, select a center and tap a square to move it for both layouts. Amber marks the gust, blue marks weaker root anchorage and stripes show overlap. The colors appear in the storm year. Changing a layout never moves the centers.</p>
 <p>These are hypothetical patches. The island layers cannot tell which roots are saturated on storm day. For each patch independently, the run number selects one third, two thirds or the full maximum with equal weight. Every tree shares the two strengths. For circles placed by hand, at distance d inside radius R, multiply each effect by [1 − (d/R)²]². Each circular effect vanishes at its boundary. The pin uses a separate weight at every square. A zero maximum turns that effect off.</p>
 <p>The gust boosts the strongest regional sample before row and canopy shelter. A custom wind gets a brief pulse. The row failure setting still uses incoming regional wind. Saturation reduces modeled anchorage by fraction D throughout the event. Assuming a load proportional to wind squared, only the structural injury curve uses v / √(1 − D). Actual crown wind and fruit-only severity stay unchanged by soil. A tree can still survive severe damage.</p>
 <p>The report calculates losses and harvest separately for all nine strength pairs. It averages their count distributions before finding percentiles. The independent comparison removes shared strength variation while keeping each tree’s mean risk. The true range of uncertainty is larger. We do not simulate collapsing trees striking neighbors or waterlogging over time.</p>
 <p><a href="https://www.mdpi.com/2072-4292/13/12/2262" target="_blank" rel="noopener">Puerto Rico canopy measurements</a> show nearby areas can share damage patterns. <a href="https://www.mdpi.com/1999-4907/13/11/1875" target="_blank" rel="noopener">Taiwan tree-pulling tests</a> found weaker anchorage for camphor in wet ground. <a href="https://repository.library.noaa.gov/view/noaa/36090/noaa_36090_DS1.pdf#page=21" target="_blank" rel="noopener">Hawaiʻi Sea Grant</a> also describes breadfruit blowdown on wet ground. None establishes a gust radius, strength distribution or anchorage loss for ʻulu orchards.</p>
 <h4>How likely is damage?</h4>
 <p><a href="?example=risk#compare" target="_blank" rel="noopener">Try the same planting with and without an east row</a>. Press <strong>Play</strong>. <strong>Replay storm</strong> repeats the same result. <strong>Next run</strong> changes tree responses and keeps the weather. The report compares one run with the average across possible runs.</p>
 ${riskGraphic({...w,auto:a})}
 <p><strong>Probability by exposure</strong> assigns one stable draw to each grid square from the run number. Both layouts share it. The same draw is tested as the local peak rises, so repeated samples never compound the odds. At each peak the model fills the lowest part of the draw range with losses, then severe survivors, then crop hits. The rest escape damage.</p>
 <p>For local peak v in knots, set F(v) = exp(v / 24) − 1. Severe injury has probability F(v) / [F(v) + F(${a.midpoint})]. Half the trees would suffer severe damage at ${a.midpoint} kt. ${a.replace}% of severe cases count as losses for planning. The rest survive, miss the entire impact crop and recover. Raising the lost share or lowering the midpoint tests extreme loss.</p>
 <p>Among trees escaping severe injury, a crop hit has chance v² / (v² + 35²). A hit removes the fraction 1 − (1 − ${w.loss}/100)<sup>(v/30)²</sup> of that year’s yield. Zero crop sensitivity turns off lesser hits. Recovery then removes equal shares of the penalty each year.</p>
 <h4>Where the curve comes from</h4>
 <p><a href="https://doi.org/10.1111/gcb.17317" target="_blank" rel="noopener">Ibanez et al. (2024)</a> found increasing breakage and uprooting with wind across 11 cyclones. Their analysis included the Taʻū plots from <a href="https://doi.org/10.1111/btp.12067" target="_blank" rel="noopener">Webb et al. (2014)</a>. At roughly 141 kt reconstructed sustained wind, at least 70% of breadfruit suffered severe damage. Three-year survival differed sharply between snapped stems (91.7%) and uprooted individuals (31%). Survival can include resprouting.</p>
 <p>The default curve puts severe injury near 11% at 70 kt and 71% at 141 kt. We chose its shape to illustrate that contrast. We have no Hawaiʻi orchard calibration. The default 20% loss share and assumptions about lesser damage, shelter and recovery are scenarios. Loss means removal from the productive stand. The studies cannot establish immediate death, replant timing or yield recovery. Our inputs mix hourly model winds, observations or custom speeds with assumed shelter. They cannot reproduce one-minute sustained winds at a field or local gusts. <a href="https://github.com/ka-moamoa/ulu-grove/blob/main/STORM-EVIDENCE.md" target="_blank" rel="noopener">Evidence and limits</a></p>`
}
