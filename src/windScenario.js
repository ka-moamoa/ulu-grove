import ground from '../data/laupahoehoe.json' with {type:'json'}
import {useScreen,autoDefaults,naalehuExample,card,compass} from './fieldwork.js'
import {cells} from './model.js'
import {num,select,sequence} from './windControls.js'
import {riskDefaults} from './stormRisk.js'
import {patchFields,readPatches,syncPatches,treePatch} from './patchUI.js'
import {riskGraphic,riskNote,riskMethods,showChance} from './riskUI.js'

// Storm planning uses the normal A/B project, storage and timeline. Keep this
// public teaching example separate from growers' saved designs.
export function windExample(){
 const d=naalehuExample()
 Object.assign(d.field.weather,{event:3,speed:75,bearing:90,loss:15,auto:{...autoDefaults}})
 d.field.layouts[1].edges=[0,1,0,0]
 return d
}
export function riskExample(){
 const d=windExample()
 d.plans[1]=structuredClone(d.plans[0])
 Object.assign(d.field.weather,{speed:110,auto:{...riskDefaults}})
 return d
}
// Public town shortcut. Save the derived ground just like a JSON plan so
// a first replay can start before the island atlas finishes loading.
export function placeExample(){
 const d=riskExample(),w=d.field.weather
 Object.assign(w,{ground:structuredClone(ground),pin:{lat:19.983,lon:-155.24},event:4,station:0,loss:25})
 w.auto.seed=19
 d.field.layouts[1].edges=[0,1,1,0]
 useScreen(w)
 return d
}
export function clusterExample(){
 const d=riskExample(),w=d.field.weather
 // Selected to show both single effects and their overlap. These are
 // deliberately strong stress assumptions, not estimated field values.
 w.speed=85
 Object.assign(w.auto,{seed:656,replace:55,patches:{gust:55,wet:40,radius:17,gustCell:21,wetCell:18}})
 return d
}

const fmt=(v,n=1)=>v.toLocaleString('en-US',{maximumFractionDigits:n})
export function autoFields(w){
 const auto=w.auto??autoDefaults
 const mode=w.auto?w.auto.seed?2:1:w.apply?0:2
 return `<div class="autoGroup">
 <div class="rcFields">
 ${select('Tree damage','automatic',['Manual only','Fixed threshold','Probability by exposure'],mode)}
 ${num('Loss threshold (kt)','limit',auto.limit??autoDefaults.limit,160,1)}
 ${select('Replant lost trees','replant',['Leave gaps',...sequence(5).map(n=>n===1?'Next year':'After '+n+' years')],auto.replant)}
 </div>
 <div id="runControls">${num('Run number','seed',auto.seed??1,999999,1)}<button id="advanceSeed" type="button" class="btn">Next run</button></div>
 <small id="autoHelp"></small>
 ${patchFields(w)}
 </div>`
}
export function autoOptions(w){
 const auto=w.auto??autoDefaults
 return `<div id="windDetail">
 <div id="riskSettings">
 <div class="rcFields">${num('50% severe damage (kt)','midpoint',auto.midpoint??riskDefaults.midpoint,200,20)}
 ${num('Lost if severe (%)','replace',auto.replace??riskDefaults.replace,100)}</div>
 <small>Higher wind raises the chance of severe damage. A share of those trees is lost. Try a higher share to stress-test orchard failure.</small>
 <div id="windOdds"></div>
 </div>
 <div class="rcFields">${num('Max shelter from nearby crowns (%)','canopy',auto.canopy,40)}
 ${num('Windbreak failure (kt)','fail',auto.fail,160)}</div>
 <small>0 kt keeps the row standing. Above zero, reaching this incoming wind drops all selected rows for the rest of the event. Nearby crowns use their size at impact.</small></div>`
}
export function readAuto(form,w){
 const val=k=>Number(form.elements.namedItem(k).value)
 const rule=val('automatic')===2?{seed:val('seed'),midpoint:val('midpoint'),replace:val('replace')}:{limit:val('limit')}
 if(val('automatic'))w.auto={...rule,replant:val('replant'),canopy:val('canopy'),fail:val('fail')}
 else delete w.auto
 const patches=w.auto?.seed&&readPatches(form)
 delete w.mapped
 if(patches){
  w.auto.patches=patches
  if(form.mappedDraft&&w.ground)w.mapped=form.mappedDraft.mapped
 }
 return w
}
export function syncAuto(form){
 const fields=form.elements,mode=Number(fields.namedItem('automatic').value),on=mode!==0,chance=mode===2
 for(const k of ['replant','canopy','fail'])fields.namedItem(k).disabled=!on
 for(const k of ['seed','midpoint','replace'])fields.namedItem(k).disabled=!chance
 fields.namedItem('limit').disabled=!on||chance
 fields.namedItem('limit').closest('label').hidden=chance
 form.querySelector('#runControls').hidden=!chance
 form.querySelector('#riskSettings').hidden=!chance
 form.querySelector('#windDetail').hidden=!on
 syncPatches(form,chance)
 form.querySelector('#autoHelp').textContent=chance?'Same wind and run number for A and B. Next run changes which trees are vulnerable. These are scenarios, not measured odds.':on?'A tree is lost at the chosen local wind speed. Choose Probability by exposure to vary outcomes.':'Only trees you mark lost will fall. Choose Probability by exposure to simulate tree damage.'
 if(chance&&fields.namedItem('patches').checked)form.querySelector('#autoHelp').textContent='Replay repeats the event. Next run changes both patch strengths and tree responses together for A and B.'
 if(chance&&form.matches(':valid')){
  const w=readAuto(form,{loss:Number(fields.namedItem('loss').value)})
  form.querySelector('#windOdds').innerHTML=riskGraphic(w)
 }
}

export function windExplanation(sim,side,id){
 const a=sim.rows[side][sim.year-1],o=a.outcomes?.[id],w=sim.weather
 const obs=a.storm.worst?.[id]
 if(!obs||!w.auto||!o)return ''
 const edge=compass[obs.edge],present=sim.field.layouts[side].edges[obs.edge]
 const loss=o.autoLost?'reached':'stayed below'
 const reason=o.manual?'Your choice overrides the automatic result.':o.lost?'Automatic tree loss.':'The model keeps this tree.'
 const tree=obs.blocker!=null&&obs.canopyPct>0?'Crown '+cells[obs.blocker].label:'Neighbor shelter'
 if(!obs.open)return `<div class="treeExposure"><strong>Calm at this crown</strong>${o.risk?riskNote(o,w):`<small>The wind stayed below the assumed ${w.auto.limit} kt threshold. ${reason}</small>`}</div>`
 const row=!present?'no row':obs.failed?'row failed':'row'
 const sample=sim.frames.length>1?' · Sample '+(obs.index+1)+' of '+sim.frames.length:''
 return `<div class="treeExposure">
 <strong>Peak at this crown · ${fmt(obs.kt,2)} kt</strong>
 <small>${fmt(obs.open,2)} kt from ${card(obs.from)}${sample} · ${fmt(obs.height)} m treetop</small>
 <div>${edge} edge · ${fmt(obs.distance)} m to ${row==='no row'?'boundary':'row'}${row==='row'?'':' · '+row} <b>${obs.rowPct?'−':''}${fmt(obs.rowPct)}%</b></div>
 <div>${tree} <b>${obs.canopyPct?'−':''}${fmt(obs.canopyPct)}%</b></div>
 ${treePatch(w,id,obs,a.storm)}
 ${o.risk?riskNote(o,w):`<small>Reductions apply in sequence. The wind ${loss} the assumed ${w.auto.limit} kt threshold. ${reason}</small>`}</div>`
}

export function treeSummary(sim){
 if(!sim.weather.auto)return ''
 const w=sim.weather.auto
 return `<p class="mini">${w.seed?'Run '+w.seed+' uses a separate draw at each square.':'The assumed loss threshold is '+w.limit+' kt at each crown.'} Nearby trees can reduce wind by up to ${w.canopy}%. ${w.fail?'Rows fail at '+w.fail+' kt of incoming wind.':'Rows remain standing.'} These assumptions are exploratory. Individual choices override the result.</p>
 <details id="treeLedger"><summary>Inspect every tree at impact</summary>
 <p class="mini">Each local peak can occur at a different time. An asterisk marks an individual choice. Wind speeds use knots. Tree locations refer to the field grid.</p>
 ${sim.rows.map((r,i)=>{
  const a=r[sim.year-1]
  return `<h3>Layout ${'AB'[i]}</h3><table><thead><tr><th>Tree</th><th>From</th><th>Open</th><th>Crown</th>${w.seed?'<th>Loss odds</th>':''}<th>Outcome</th></tr></thead><tbody>
  ${a.outcomes.map((o,id)=>{
   if(!o)return ''
   const x=a.storm.worst[id]
   const label=o.lost?(o.replant?'Lost · Y'+(sim.year+o.replant)+' replant':'Lost · gap'):a.damage[id]>0?(o.risk&&o.shock===1?'Severe · ':'')+'−'+fmt(100*a.damage[id])+'%':'No loss'
   return `<tr><td>${cells[id].label}</td><td>${x?.open?card(x.from):'Calm'}</td><td>${fmt(x?.open??0,2)}</td><td>${fmt(x?.kt??0,2)}</td>${w.seed?'<td>'+showChance(o.risk.lost)+'</td>':''}<td class="${o.lost?'gold':'a'}">${label}${o.manual?'*':''}</td></tr>`
  }).join('')}</tbody></table>`
 }).join('')}</details>`
}

export function windRules(w){
 const a=w.auto??autoDefaults
 return `${riskMethods(w)}
 <h4>How the planner decides which trees fall</h4>
 <p>In the <strong>10-year report</strong>, open <strong>Inspect every tree at impact</strong> to compare local peak winds. Each planted ʻulu experiences every wind sample. The first edge upwind sets row shelter. The strongest qualifying upwind crown then reduces the remaining wind. An exposed edge, a gap in the planting and a sheltered interior can have different outcomes in the same storm. The pin sets the regional sequence in a WRF replay. A custom wind replaces it.</p>
 <p>The nearby tree allowance starts at ${a.canopy}%. Downwind reach declines linearly to zero over six times the upwind tree’s height. Shelter also fades sideways to zero at one crown radius plus 10% of the downwind distance. The planner multiplies by the upwind tree’s height divided by target height and radius divided by 4 m, each capped at one. The pre-storm crown positions stay fixed throughout this short event. Field exposure notes remain annotations.</p>
 <p>If you set a positive row failure speed, reaching it in the open eliminates that layout’s rows for the rest of the storm and in subsequent years. Zero assumes standing rows.</p>
 <p>Older plans keep their original setting. <strong>Fixed threshold</strong> assumes loss at ${a.limit??autoDefaults.limit} kt. <strong>Manual only</strong> disables nearby tree shelter, automatic loss and row failure. Selecting a recovery period for one tree keeps it alive. Choose <strong>Use the shared storm model</strong> to clear that choice. The isolated severe test uses counts you supply.</p>`
}
