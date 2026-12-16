import {autoDefaults,naalehuExample,card,compass} from './fieldwork.js'
import {cells} from './model.js'
import {num,select,sequence} from './windControls.js'

// Storm planning uses the normal A/B project, storage and timeline. Keep this
// public teaching example separate from growers' saved designs.
export function windExample(){
 const d=naalehuExample()
 Object.assign(d.field.weather,{event:3,speed:75,bearing:90,loss:15,auto:{...autoDefaults}})
 d.field.layouts[1].edges=[0,1,0,0]
 return d
}

const fmt=(v,n=1)=>v.toLocaleString('en-US',{maximumFractionDigits:n})
export function autoFields(w){
 const auto=w.auto??autoDefaults
 return `<div class="autoGroup">
 <div class="rcFields">
 ${select('Tree loss','automatic',['Manual only','By wind exposure'],w.auto||!w.apply?1:0)}
 ${num('Loss threshold (kt)','limit',auto.limit,160,1)}
 ${select('Replant lost trees','replant',['Leave gaps',...sequence(5).map(n=>n===1?'Next year':'After '+n+' years')],auto.replant)}
 </div>
 <small id="autoHelp"></small>
 </div>`
}
export function autoOptions(w){
 const auto=w.auto??autoDefaults
 return `<div id="windDetail">
 <div class="rcFields">${num('Max shelter from nearby ʻulu (%)','canopy',auto.canopy,40)}
 ${num('Windbreak failure (kt)','fail',auto.fail,160)}</div>
 <small>0 kt keeps the row standing. Above zero, reaching this incoming wind drops all selected rows for the rest of the event. Nearby crowns use their size at impact.</small></div>`
}
export function readAuto(form,w){
 const val=k=>Number(form.elements.namedItem(k).value)
 if(val('automatic'))w.auto={limit:val('limit'),replant:val('replant'),canopy:val('canopy'),fail:val('fail')}
 else delete w.auto
 return w
}
export function syncAuto(form){
 const on=form.elements.namedItem('automatic').value==='1'
 for(const k of ['limit','replant','canopy','fail'])form.elements.namedItem(k).disabled=!on
 form.querySelector('#windDetail').hidden=!on
 form.querySelector('#autoHelp').textContent=on?'A tree is lost if its local wind reaches the threshold. This is an adjustable scenario with no measured ʻulu failure speed.':'Wind reduces harvest. Only trees you mark lost will fall. Earlier plans keep this setting.'
}

export function windExplanation(sim,side,id){
 const a=sim.rows[side][sim.year-1],o=a.outcomes?.[id],w=sim.weather
 const obs=a.storm.worst?.[id]
 if(!obs||!w.auto||!o)return ''
 const edge=compass[obs.edge],present=sim.field.layouts[side].edges[obs.edge]
 const loss=o.autoLost?'reached':'stayed below'
 const reason=o.manual?'Your choice overrides the automatic result.':o.lost?'Automatic tree loss.':'The model keeps this tree.'
 const tree=obs.blocker!=null&&obs.canopyPct>0?'ʻUlu '+cells[obs.blocker].label:'Neighbor shelter'
 if(!obs.open)return `<div class="treeExposure"><strong>Calm at this crown</strong><small>The wind stayed below the assumed ${w.auto.limit} kt threshold. ${reason}</small></div>`
 const row=!present?'no row':obs.failed?'row failed':'row'
 const sample=sim.frames.length>1?' · Sample '+(obs.index+1)+' of '+sim.frames.length:''
 return `<div class="treeExposure">
 <strong>Peak at this crown · ${fmt(obs.kt,2)} kt</strong>
 <small>${fmt(obs.open,2)} kt from ${card(obs.from)}${sample} · ${fmt(obs.height)} m treetop</small>
 <div>${edge} edge · ${fmt(obs.distance)} m to ${row==='no row'?'boundary':'row'}${row==='row'?'':' · '+row} <b>−${fmt(obs.rowPct)}%</b></div>
 <div>${tree} <b>−${fmt(obs.canopyPct)}%</b></div>
 <small>Reductions apply in sequence. The wind ${loss} the assumed ${w.auto.limit} kt threshold. ${reason}</small></div>`
}

export function treeSummary(sim){
 if(!sim.weather.auto)return ''
 const w=sim.weather.auto
 return `<p class="mini">The assumed loss threshold is ${w.limit} kt at each crown. Nearby trees can reduce wind by up to ${w.canopy}%. ${w.fail?'Rows fail at '+w.fail+' kt of incoming wind.':'Rows remain standing.'} The threshold and shelter factors are exploratory. Individual choices override this rule.</p>
 <details id="treeLedger"><summary>Inspect every tree at impact</summary>
 <p class="mini">Each local peak can occur at a different time. An asterisk marks an individual choice. Wind speeds use knots. Tree locations refer to the field grid.</p>
 ${sim.rows.map((r,i)=>{
  const a=r[sim.year-1]
  return `<h3>Layout ${'AB'[i]}</h3><table><thead><tr><th>Tree</th><th>Wind from</th><th>Open</th><th>Crown</th><th>Outcome</th></tr></thead><tbody>
  ${a.outcomes.map((o,id)=>{
   if(!o)return ''
   const x=a.storm.worst[id]
   const label=o.lost?(o.replant?'Lost · Y'+(sim.year+o.replant)+' replant':'Lost · gap'):a.damage[id]>0?'−'+fmt(100*a.damage[id])+'%':'No loss'
   return `<tr><td>${cells[id].label}</td><td>${x?.open?card(x.from):'Calm'}</td><td>${fmt(x?.open??0,2)}</td><td>${fmt(x?.kt??0,2)}</td><td class="${o.lost?'gold':'a'}">${label}${o.manual?'*':''}</td></tr>`
  }).join('')}</tbody></table>`
 }).join('')}</details>`
}

export function windRules(w){
 const a=w.auto??autoDefaults
 return `<h4>How the planner decides which trees fall</h4>
 <p><a href="?example=wind#compare" target="_blank" rel="noopener">Try a 75 kt east wind in year five</a> and press <strong>Play</strong>. This example saves separately from your field. In the <strong>10-year report</strong>, open <strong>Inspect every tree at impact</strong> to compare local peak winds.</p>
 <p>For a new storm, <strong>By wind exposure</strong> checks each planted ʻulu in each layout against every wind sample. The first edge upwind sets row shelter. The strongest qualifying upwind ʻulu then reduces the remaining wind. An exposed edge, a gap in the planting and a sheltered interior can have different outcomes in the same storm. The pin sets the regional sequence in a WRF replay. A custom wind replaces it.</p>
 <p>The nearby tree allowance starts at ${a.canopy}%. Downwind reach declines linearly to zero over six times the upwind tree’s height. Shelter also fades sideways to zero at one crown radius plus 10% of the downwind distance. The planner multiplies by the upwind tree’s height divided by target height and radius divided by 4 m, each capped at one. The pre-storm crown positions stay fixed throughout this short event. Field exposure notes remain annotations.</p>
 <p>At or above ${a.limit} kt at the crown the example assumes a lost tree. Otherwise a tree can lose even its whole crop and survive. This sharp threshold is a sensitivity test. A small change near the cutoff can change many outcomes. Try a different threshold. If you set a positive row failure speed, reaching it in the open eliminates that layout’s rows for the rest of the storm and in subsequent years. Zero assumes standing rows.</p>
 <p>With <strong>Manual only</strong>, nearby tree shelter, automatic tree loss and row failure are off. Previously saved storms start in this mode. Selecting a recovery period for one tree keeps it alive, even above the threshold. Choose <strong>Use the shared storm model</strong> to clear that choice. The isolated severe test uses counts you supply instead.</p>`
}
