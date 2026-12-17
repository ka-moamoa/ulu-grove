import {run} from './model.js'
import {useScreen,card,compass,singleEdges,eventName,eventOptions,frameImpact,hst,lengths,peakIndex,pointFor,sampleSeries,sites,eventImpact} from './fieldwork.js'
import outline from '../data/island.json' with {type:'json'}
import mini from '../weather/hone.json' with {type:'json'}

const f=(n,d=0)=>n.toLocaleString('en-US',{maximumFractionDigits:d})
const stat=(name,val)=>`<div class="stat"><span>${name}</span><b>${val}</b></div>`
const choice=(title,key,options,now)=>`<label class="row">${title}<select data-field="${key}">${options.map((o,i)=>`<option value="${i}" ${i===now?'selected':''}>${o}</option>`).join('')}</select></label>`
const numeric=(title,key,val,min,max,placeholder='')=>`<label class="row">${title}<input type="number" min="${min}" max="${max}" value="${val??''}" step="1" data-field="${key}" placeholder="${placeholder}"></label>`
const act=(name,label,active,extra='')=>`<button data-field-action="${name}" class="btn ${active?'on':''}" ${extra}>${label}</button>`
const link=(url,t)=>`<a target="_blank" rel="noreferrer noopener" href="${url}">${t}</a>`
const group=(text)=>`<div class="fieldgroup">${text}</div>`
const row=(text)=>`<div class="fieldbtns">${text}</div>`
const dim=(text)=>`<div class="mini">${text}</div>`
const cellName=p=>p.lat+'° N · '+(-p.lon)+'° W'
const fixedPlaces=['Hilo','Kona','Bradshaw']
export function region(w){
 if(w.event>=4)return 'Pinned site · Archived ~6 km model · '+(w.mapped?'No gusts in WRF · Local effects simulated':'No gusts')
 if(w.event===3)return 'Custom wind'
 if(w.event===2)return cellName(pointFor(w))
 return sites[w.station].name
}
export function locationMap(w){
 const wn=w.event===2,site=sites[w.station],pinned=w.event>=4
 const px=lon=>113+109*(lon+155.48),py=lat=>8+115*(20.29-lat)
 const path=outline.map(([lon,lat])=>px(lon).toFixed(1)+','+py(lat).toFixed(1)).join(' ')
 const points=pinned?[w.pin]:wn?mini.points:sites
 return `<div class="isle"><svg class="chart" viewBox="0 0 226 175" role="img" aria-label="Hawaiʻi Island, north up. ${pinned?'Pinned site for the WRF model':wn?'Regional model grid':'Wind stations'}">
 <polygon points="${path}" stroke="#85baa0" stroke-width="1.35" fill="#315947" stroke-linejoin="round"/>
 <path d="M207 25V9m-4 7 4-7 4 7" stroke="#b9ded1" fill="none"/><text x="207" y="38" fill="#c7e1da" font-size="10" text-anchor="middle">N</text>
 ${points.map((p,i)=>{
 const x=px(p.lon),y=py(p.lat),on=wn?p===pointFor(w):i===w.station
 if(pinned)return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})"><circle r="11" fill="#d2ff85" fill-opacity=".2"/><circle r="5" fill="#d2ff85" stroke="#122921" stroke-width="2"/><text x="${x>113?-12:12}" y="4" text-anchor="${x>113?'end':'start'}" fill="#d2ff85" font-weight="800" stroke="#122921" stroke-width="2.3" paint-order="stroke" font-size="12">Your pin</text></g>`
 const label=wn?['NE','NW','SE','SW'][i]:fixedPlaces[i],c=on?'#d2ff85':'#edfdf1'
 return `<g data-place="${i}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="13" fill="${c}" fill-opacity="${on?.24:0}"/><circle cx="${x}" cy="${y}" r="${on?5.4:3.8}" stroke="#142e24" stroke-width="2" fill="${c}"/><text x="${x+(wn?0:[12,-12,-4][i])}" y="${y+(wn?-12:[-13,-13,19][i])}" text-anchor="middle" fill="${c}" font-weight="800" stroke="#122921" stroke-width="2.3" paint-order="stroke" font-size="12">${label}</text></g>`
 }).join('')}</svg></div><small>${pinned?'Nearest ~6 km WRF grid cell':wn?'1° grid · Some points offshore':site.id+' · '+f(site.m)+' m elevation'}</small>`
}
export function frameLabel(w,obs,frames,index){
 const skip=index>0&&w.event<2?(obs.utc-frames[index-1].utc)/60000:0
 return `<div class="heads"><strong>${obs.from==null?'Calm':card(obs.from)+' · '+f(obs.from)+'°'}</strong><b>${f(obs.kt,1)} kt</b></div>
 <div class="stat"><span>${hst(obs.utc)}</span><b>${w.event>=4?w.mapped?'No gusts in WRF':'No gusts':w.event===2?f(obs.mm,1)+' mm / 6 h':w.event===3?'':obs.gust?'Gust '+obs.gust+' kt':'Gust unknown'}</b></div>
 ${skip>60?`<small class="gold">Gap of ${f(skip/60,1)} h since last report</small>`:''}`
}
function scrub(frames,index,ticking,ic){
 if(frames.length===1)return ''
 const peak=frames[peakIndex(frames)].kt
 return `<div class="windscroll"><button data-field-action="replay" title="${ticking?'Pause replay':'Replay wind'}" aria-label="${ticking?'Pause replay':'Replay wind'}">${ic(ticking?'pause':'play')}</button><div class="windplot">${frames.map((s,i)=>`<i style="height:${Math.max(5,100*s.kt/peak)}%;background:${i===index?'var(--lime)':'#6bc8c0'}"></i>`).join('')}<input aria-label="Wind report" id="windseek" type="range" min="0" max="${frames.length-1}" value="${index}"></div><button data-field-action="peak" title="Peak wind speed">Peak</button></div>`
}
export function fieldPanels(state,data,mode,plan,year,index,ticking,ic,switcher){
 const {layouts,weather:w,herd:h}=state.field,l=layouts[plan],a=data[plan][year-1],g=a.grazing
 const top=`<div class="fieldhead"><h2>${mode==='pasture'?'Silvopasture':'Windbreaks'}</h2><div><button data-action="research" aria-label="Research and assumptions">${ic('book')}</button></div></div>`
 const side=switcher()
 const bottom=`<div class="bottomlinks">${act('undo',ic('undo')+' Undo')}${act('research','Research '+ic('next'))}</div>`
 if(mode==='pasture'){
  const limit=!g.area?'No pasture available':g.supply===null?'Supply unknown':g.supply>=g.demand?'Available above demand':'Below visit demand'
  const left=`<h2>Grazing visit</h2><div class="sub">Year ${year} · Layout ${'AB'[plan]}</div><div class="big">${f(g.area,1)}<span class="unit">m² available</span></div>
  ${stat('Under crowns',f(g.under,1)+' m²')}${stat('Fence perimeter',g.length+' m')}${stat('Tree guards',g.guards)}${stat('Beds excluded',g.beds)}<hr>
  ${stat('Visit demand',f(g.demand,2)+' kg DM')}${stat('Usable forage',g.supply===null?'Unknown':f(g.supply,2)+' kg DM')}
  <small class="${g.supply!==null&&g.supply<g.demand?'gold':'b'}">${limit}</small>
  <p class="mini">${g.closed?g.closed+' paddock(s) deferred.':g.groups>1?'Separate fenced areas. Verify access and water for each.':'DM means dry matter. Confirm forage and access on site.'}</p>`
  const right=top+side+group(
   row(act('north','North')+act('south','South')+act('clear','Clear'))+
   dim('Tap 5 m squares to add or remove pasture. Crop beds stay fenced out.')+
   `<label class="row">Guard tree trunks<input type="checkbox" data-field="guard" ${l.guard?'checked':''}></label>
   <div class="fieldresult">${f(g.area)} m² · ${f(g.under)} m² under crowns · ${g.length} m fence</div>`+
   (g.deferred?`<small class="gold">${g.deferred} unguarded young trees. Their paddocks are deferred through age 4.</small>`:g.trunks?'<small class="gold">Review bark protection and browsing, even on mature trees.</small>':'')
  )+group(
   choice('Livestock','species',['Hair sheep','Cattle'],h.species==='sheep'?0:1)+
   `<div class="twocol">${numeric('Head','size',h.size,1,100)}${numeric('kg each','kg',h.kg,1,1500)}</div>`+
   `<div class="twocol">${numeric('Days','days',h.days,1,30)}<label class="row">Lactating<input data-field="milk" type="checkbox" ${h.milk?'checked':''}></label></div>`+
   numeric('Usable kg DM/ha','forage',h.forage,0,20000,'Unknown')+
   `<div class="fieldresult">Visit needs ${f(g.demand,2)} kg dry matter</div><small>${g.area?(g.supply==null?'Check for at least '+f(Math.ceil(g.needed))+' usable kg DM/ha.':f(g.supply,2)+' kg available · '+f(Math.abs(g.supply-g.demand),2)+' kg '+(g.supply>=g.demand?'surplus':'shortfall')):'No paddock available for this visit.'}</small>`
  )+bottom
  return {left,right}
 }
 const frames=sampleSeries(w),obs=frames[index],wn=w.event===2,custom=w.event===3,pinned=w.event>=4
 const effects=data.map((r,i)=>frameImpact(r[year-1],layouts[i],w,obs,r[year-1].grazing,r[year-1].storm.failureIndex>=0&&index>=r[year-1].storm.failureIndex)),e=effects[plan]
 const focus=pinned?'<small>Pinned site · UH / PacIOOS · ~6 km grid</small>':custom?numeric('Wind from °','bearing',w.bearing,0,360)+numeric('Speed (kt)','speed',w.speed,0,120):wn?
 choice('Grid point','grid',['Nearest to '+sites[w.station].name,...mini.points.map(cellName)],w.grid)+choice('Simulation','member',['Run 1','Run 2','Run 3','Run 4'],w.member):
 choice('Station','station',fixedPlaces,w.station)
 const left=`<h2>Hawaiʻi Island</h2>${custom?dim('Use a local wind measurement to test a different exposure.'):locationMap(w)}
 <hr>${stat('Pasture in lee',f(e.grazing)+' / '+f(g.area)+' m²')}${stat('Beds in lee',f(e.bed)+' / '+a.area+' m²')}${stat('Tree tops in lee',e.hit+' / '+a.trees)}
 <div class="bandkey"><span>In lee</span><span>Exposed</span></div>
 <small>Rings mark tree tops. Ground colors show reach by square.</small>
 ${wn?dim('Regional simulation · '+f(frames.reduce((s,v)=>s+v.mm,0),1)+' mm in 36 h'):''
 }`
 const cropHeight=a.trees?Math.max(...e.tree.map(t=>t.height)):0
 const short=l.edges.some((v,i)=>v&&lengths[i]<11*l.height)
 const areas=singleEdges(frames[peakIndex(frames)],l.height)
 const most=Math.max(...areas),winners=compass.filter((n,i)=>areas[i]===most)
 const hint=most?`<div class="edgehint">Most ground in lee at peak · <b>${winners.join(' or ')} alone, ${f(most)} m²</b></div>`:''
 const right=top+side+group(
  choice('Event','event',eventOptions(w),w.event)+focus+'<div id="windreading">'+frameLabel(w,obs,frames,index)+'</div>'+scrub(frames,index,ticking,ic)+
  `<small id="windnote">${pinned?'Hour '+(index+1)+' of '+frames.length+' · Archived WRF model':wn?'Retrospective 1° simulation · No gusts':custom?'User-entered wind · Hypothetical':'Report '+(index+1)+' of '+frames.length+' · Irregular station observations'}</small>`
 )+group(
  row(compass.map((n,i)=>act('edge'+i,n,l.edges[i],`aria-pressed="${!!l.edges[i]}"`)).join(''))+
  numeric('Row height (m)','height',l.height,1,10)+
  `<div id="windground"><div class="fieldresult">${f(e.grazing)} m² pasture · ${f(e.bed)} m² beds in lee</div><small>${e.hit}/${a.trees} tree tops in lee. ${!l.edges.some(Boolean)?'Select a field edge.':l.height<=cropHeight?'Tallest crown reaches '+f(cropHeight,1)+' m.':short?'Short row. Allow for flow around ends.':'Check windward alignment.'}</small>
  </div>${hint}<div class="bandkey compactOnly"><span>In lee</span><span>Exposed</span></div>`
 )+group(`<div class="stat"><b>Year ${year} · Loss test</b><span>Full event</span></div>`+
 stat('No row / layout '+('AB'[plan]),f(a.storm.bare,1)+' / '+f(a.storm.lost,1)+' lb')+
 `<small>${w.loss}% at 30 kt is a hypothetical loss. ${w.auto?(w.auto.seed?'Tree damage varies by exposure · Run '+w.auto.seed+'. ':'Tree loss at '+w.auto.limit+' kt at the crown. ')+(a.storm.failureIndex>=0&&index>=a.storm.failureIndex?'Windbreak failed.':''):'Choose a damage model in the time-lapse.'}</small>`+
 row(act('impact','Test settings')+act('apply',w.apply===year?'Remove loss':'Apply to Y'+year,w.apply===year))+
 (w.apply?`<small class="gold">Active on both layouts in year ${w.apply}</small>`:'')
 )+'<button class="btn full rcLink" data-action="planstorm">Storm time-lapse · Layouts A and B</button><button class="btn full rcLink" data-action="severe">Separate trial · Set loss counts</button>'+bottom
 return {left,right,obs,effects}
}
export function impactDialog(state,data,year,title){
 const w=state.field.weather
 const rows=[0,1].map(i=>data[i][year-1])
 const labels=(name,cb)=>`<tr><td>${name}</td>${rows.map(a=>`<td>${f(cb(a),1)}</td>`).join('')}</tr>`
 const active=w.apply?'Applied in year '+w.apply+' to both layouts. Recovery takes '+(w.recovery??1)+' year(s). Changing the weather or windbreaks updates the results.':'Preview only. Applying the event starts recovery in the regular time-lapse.'
 const clean=w.event===2?state.plans.map(p=>run(p,state.settings,state.site,w.pin?.lat)[year-1]):null
 const ensemble=w.event===2?`<h3>Four WeatherNext 2 Mini runs</h3>
 <table><tr><th>Run</th><th>Peak kt</th><th>Rain mm</th><th>A loss lb</th><th>B loss lb</th></tr>${[0,1,2,3].map(i=>{
  const scenario={...w,member:i,auto:w.auto&&{...w.auto}}
  if(w.mapped)useScreen(scenario)
  const frames=sampleSeries(scenario)
  return `<tr class="${w.member===i?'current':''}"><td>${i+1}</td><td>${f(frames[peakIndex(frames)].kt,1)}</td><td>${f(frames.reduce((s,v)=>s+v.mm,0),1)}</td>${rows.map((_,j)=>{
   const a=clean[j]
   return `<td>${f(eventImpact(a,state.field.layouts[j],scenario,frames,rows[j].grazing).lost,1)}</td>`
  }).join('')}</tr>`
 }).join('')}</table>
 <p class="mini">Regional 36-hour rainfall totals and six sampled 10 m winds per run. The spread illustrates sensitivity. Four runs cannot establish probabilities.</p>`:''
 return title('Storm loss sensitivity')+`<p>${eventName(w)} · ${region(w)} · Year ${year}. ${active}</p>`+
 numeric('Assumed harvest loss at 30 kt (%)','loss',w.loss,0,100)+numeric('Maximum shelter reduction (%)','reduction',w.reduction,0,75)+
 `<p class="mini">These are editable hypotheses. ${w.auto?.seed?'Run '+w.auto.seed+' tests a crop hit, severe injury or loss using each tree’s local peak wind. Both sides share a draw for each square.':'Surviving trees lose a share of harvest proportional to the square of their highest local wind speed, capped at 100%.'} Reported gusts are displayed separately. A zero reduction tests a failed windbreak.</p>
 <table><tr><th>Year ${year} in lb</th><th>Layout A</th><th>Layout B</th></tr>${labels('Before event',a=>a.potential)}${labels('Loss without barriers',a=>a.storm.bare)}${labels('Loss with layout',a=>a.storm.lost)}${labels('Remaining harvest',a=>a.storm.remaining)}</table>${peakTable(state,data,year)}${ensemble}
 <p class="mini">${w.auto?(w.auto.seed?'The A/B storm settings control damage probabilities. ':'The preview includes tree loss from local wind at '+w.auto.limit+' kt. ')+'Manual tree choices only affect scheduled results. ':''}These loss assumptions are unvalidated. Wind damage, survival, regrowth and flooding require field evidence. If an annual setback is already active, the storm test applies to the remaining harvest.</p>
 <div class="dialogbar">${act('apply',w.apply===year?'Remove from year '+year:'Apply to year '+year,1)}${act('research','Read the research')}${act('back','Back to field')}</div>`
}
function peakTable(state,data,year){
 const {weather:w,layouts}=state.field
 const frames=sampleSeries(w),peak=frames[peakIndex(frames)]
 const refs=data.map((r,i)=>frameImpact(r[year-1],layouts[i],w,peak,r[year-1].grazing,r[year-1].storm.failureIndex>=0))
 const line=(name,fn)=>`<tr><td>${name}</td>${refs.map((e,i)=>'<td>'+fn(e,layouts[i],data[i][year-1])+'</td>').join('')}</tr>`
 return `<h3>Peak wind · Year ${year} · ${card(peak.from)} ${f(peak.from)}° · ${f(peak.kt,1)} kt</h3>
 <table><tr><th>Potential shelter</th><th>Layout A</th><th>Layout B</th></tr>
 ${line('Field edge and height',(_,l)=>l.edges.some(Boolean)?l.edges.map((v,j)=>v?compass[j][0]:'').join('')+' · '+l.height+' m':'None')}
 ${line('Total row length (m)',(_,l)=>l.edges.reduce((s,n,i)=>s+n*lengths[i],0))}
 ${line('Pasture in lee (m²)',e=>f(e.grazing))}
 ${line('Beds in lee (m²)',e=>f(e.bed))}
 ${line('Tree tops in lee',(e,l,a)=>e.hit+' / '+a.trees)}</table>`
}
export function compareText(state,data,year){
 const {weather:w,herd:h}=state.field
 const cells=data.map(r=>r[year-1])
 const line=(name,func)=>`<tr><td>${name}</td>${cells.map(a=>`<td>${func(a)}</td>`).join('')}</tr>`
 return `<h3>Pasture and storm test · Year ${year}</h3>
 <table><tr><th>Same visit and weather</th><th>Layout A</th><th>Layout B</th></tr>
 ${line('Available pasture (m²)',a=>f(a.grazing.area,1))}
 ${line('Of which under crowns (m²)',a=>f(a.grazing.under,1))}
 ${line('Fence length (m)',a=>a.grazing.length)}
 ${line('Visit demand (kg DM)',a=>f(a.grazing.demand,2))}
 ${line('Usable supply (kg DM)',a=>a.grazing.supply===null?'Unknown':f(a.grazing.supply,2))}
 ${w.apply?line('Storm and recovery loss (lb)',a=>f(a.lost,1)):line('Loss test without row (lb)',a=>f(a.storm.bare,1))+line('Loss test with layout (lb)',a=>f(a.storm.lost,1))}</table>
 <p class="mini">${h.size} ${h.species} for ${h.days} day(s). ${eventName(w)} · ${region(w)}${w.event===2?' · Run '+(w.member+1):''}. ${w.apply?'Storm loss applied in year '+w.apply+'.':'Storm losses are previews, excluded from harvest totals.'} Loss assumes ${w.loss}% at 30 kt with up to ${w.reduction}% wind reduction. The CSV includes all ten years.</p>${peakTable(state,data,w.apply||year)}`
}
export function research(title){
 return title('How the field model works')+`<h3>Sheep, cattle and young trees</h3>
 <p>The ${link('https://ulu.coop/files/Ulu_Agroforestry_Guide.pdf#page=13','Co-op guide, pp. 12–14')} describes hair sheep and protected trunks at Island Harvest in Kapaʻau. The ${link('https://ulu.coop/silvopasture-at-hana-ranch','Hāna Ranch case on Maui')} describes cattle exclusion and cages. The four-year hold here is an example. Open pasture in the timeline is the available area outside the projected crowns. Review trees, forage, rest, water access and harvest hygiene locally.</p>
 <p>Each fenced square covers 25 m². The model excludes co-crop squares and reserves 4 m² per guard or 1 m² per unguarded trunk. An unguarded tree aged 1–4 closes its connected paddock. Overhead crown area uses a 25 cm grid. A trough and up to 12 animals illustrate a visit. They do not establish stocking capacity.</p>
 <p>${link('https://www.ctahr.hawaii.edu/oc/freepubs/pdf/PRM-4.pdf#page=2','UH CTAHR PRM-4, table 1')} gives daily dry matter as a share of body weight. Sheep use 1.7% or 4.0% when lactating. Cattle use 2.0% or 2.6%. Demand equals head × weight × days × rate. Enter locally estimated usable kg per hectare after leaving residual forage. No automatic grass yield is assumed.</p>
 <h3>Windbreaks on Hawaiʻi Island</h3>
 <p>Wind comes from the stated bearing, clockwise from true north. On the overhead map north is up. A line reaches a square only if its upwind ray crosses the chosen field edge. The ${link('https://www.fs.usda.gov/nac/assets/documents/agroforestrynotes/an25w01.pdf#page=4','USDA guidance')} identifies strongest shelter at 2–5 row heights and practical reach to 10. The model weakens shelter for oblique winds, short rows and tall crowns. ${link('https://training.oahurcd.org/wp-content/uploads/2024/02/Multi-Purpose_Windbreaks_for_Hawaii__Wilkinson_Elevitch.pdf#page=7','Pacific windbreak guidance')} explains why height matters.</p>
 <p>The colors show possible reach at cell centers. The single-edge comparison counts 25 m² per square reached at peak speed. It compares each row alone at the chosen height. Winds can turn during the storm. The loss test uses the highest modeled wind per tree, a hypothetical reduction and a user-defined loss at 30 knots. Exact weights, crown heights and responses are illustrative. The recovery scenario reduces each tree’s initial penalty in equal yearly steps. You can test tree damage probabilities and windbreak failure in the A/B time-lapse. These are uncalibrated scenario assumptions. The separate severe test accepts counts directly. From pin uses terrain, mapped drainage, rainfall normals and wind to estimate relative exposure. The A/B time-lapse can use that pattern or your own circles.</p>
 <h3>Measured and simulated weather</h3>
 <p>For a pinned site, the ${link('https://www.pacioos.hawaii.edu/metadata/wrf_hi.html','UH Mānoa / PacIOOS WRF model')} from Yi-Leng Chen provides archived forecasts of wind 10 m above the surface. Each Iselle or Hone replay follows 24 hourly forecasts on the same UTC dates as the airport reports. The marker shows your pin. Winds come from the nearest grid center, roughly 6 km spacing, which can be offshore. The model cannot resolve individual trees, field barriers or gusts. Compare with local readings before siting a row.</p>
 <p>${link('https://mesonet.agron.iastate.edu/request/download.phtml','Iowa Environmental Mesonet')} provides 327 directional reports for the UTC days of Aug 8, 2014 and Aug 25, 2024. Wind speed and gusts are separate. Replay steps through reports with no interpolation. Bradshaw has a 12-hour gap in Hone. The airport is a regional reference. Local exposure can differ. NOAA reports cover ${link('https://www.nhc.noaa.gov/data/tcr/EP092014_Iselle.pdf','Iselle')} and ${link('https://www.nhc.noaa.gov/data/tcr/CP012024_Hone.pdf','Hone')}.</p>
 <p>Hone’s four retrospective runs use ${link('https://huggingface.co/weathernext-community/weathernext2-mini','WeatherNext 2 Mini')}, a community conversion of Google DeepMind’s WeatherNext Cyclones Mini, with modified Copernicus Climate Change Service ERA5 information 2024. ${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}. Initialized Aug 24, 2024 at 08:00 HST. A 1° cell spans about 100 km and cannot resolve this farm. Use this historical experiment for planning exercises only.</p>
 <p>${link('https://github.com/ka-moamoa/ulu-grove/tree/main/weather','Run details and attribution')} · ${link('https://github.com/ka-moamoa/ulu-grove/tree/main/data','Observations and station gaps')} · ${link('https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-land/','Natural Earth coastline')}</p>
 <div class="dialogbar">${act('back','Back to field',1)}</div>`
}
