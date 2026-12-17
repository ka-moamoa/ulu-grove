import {lookup,parseCoords,coord,axisNames,places,proposal,edgeNames,initialPin,windLabel,distance} from './siteData.js'
import {loadRelief} from '../atlas/terrain/fine.js'
import {sampleGround} from './siteEffects.js'
import {sitePreview} from './patchUI.js'
import {mapView} from './atlasMap.js'
import {card} from './fieldwork.js'
import {months,cells} from './model.js'
const $=id=>document.getElementById(id)
const f=(v,d=0)=>v==null?'—':v.toLocaleString('en-US',{maximumFractionDigits:d})
const link=(url,label)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
const atlasLink='https://rainfall.geography.hawaii.edu/'
const nrcsLink='https://www.nrcs.usda.gov/resources/data-and-reports/soil-survey-geographic-database-ssurgo'
const pacLink='https://www.pacioos.hawaii.edu/metadata/wrf_hi.html'
const repo='https://github.com/ka-moamoa/ulu-grove/tree/main/atlas'
const rainName='UH Rainfall Atlas of Hawaiʻi'
let loaded,atlas,view
export async function loadSiteData(){
 if(atlas)return atlas
 if(!loaded)loaded=(async()=>{
  if(!window.openGroveAtlas){
   await new Promise((resolve,reject)=>{
    const el=document.createElement('script')
    el.src=document.querySelector('meta[name="grove-data"]').content
    el.onload=resolve;el.onerror=reject;document.head.appendChild(el)
   })
  }
  atlas=await window.openGroveAtlas()
  return atlas
 })().catch(e=>{loaded=null;throw e})
 return loaded
}
export async function groundAt(p){
 const local=location.protocol==='file:'&&!globalThis.groveRelief
 const fine=local?null:await loadRelief(p.pin)
 return sampleGround(atlas,p,fine)
}
export const getSite=pin=>atlas&&pin?lookup(atlas,pin):null
const grade=t=>t.grade==null?'Slope unavailable near coast':f(t.grade,1)+'% grade'+(t.aspect==null?' · Almost level':' · Downhill '+card(t.aspect))
const mm=n=>f(n)+' mm'
const direction=w=>w.strongFrom==null?'No single leading sector':`${windLabel(w.strongFrom)} accounts for ${f(w.strongShare,1)}% of the strongest 10%`
const soilName=s=>s?.name||'No survey unit at this point'
const soilMore=s=>s?[s.drainage,s.waterMm!=null?mm(s.waterMm)+' storage to 1 m':null].filter(Boolean).join(' · ')||'Drainage and storage unavailable':'Check the field'
const rowLine=p=>p.axis==null?'Choose rows for access and light':axisNames[p.axis]+' rows run closest to level'
const rainLine=r=>r?mm(r.annual)+' / yr · '+f(r.annual/25.4,1)+' in':'No rainfall cell'
const icons=['view','wet','layers','wind'],layers=['Terrain','Rainfall','Soil','Wind']
const legends=[
 '<span>0</span><i class="scalegrad topo"></i><span>4,200 m</span>',
 '<span>0</span><i class="scalegrad precip"></i><span>6,000+ mm/yr</span>',
 '<span class="soilkey slow">Poor</span><span class="soilkey good">Well</span><span class="soilkey fast">Excessive</span><span class="soilkey none">Other</span>',
 '<span>0</span><i class="scalegrad breeze"></i><span>10+ m/s</span>'
]
const notes=['USGS 3DEP · ~30 m','UH Rainfall Atlas of Hawaiʻi · 1978–2007','USDA SSURGO · Dominant drainage','UH / PacIOOS WRF · Mean speed and flow · ~6 km']
function rainBars(r){
 if(!r)return ''
 const peak=Math.max(...r.monthly)
 return '<div class="months" aria-label="Normal rainfall by month">'+r.monthly.map((v,i)=>`<div title="${months[i]} · ${v} mm"><span>${v}</span><i style="height:${Math.max(1,31*v/peak)}px;background:${i+1===r.dryMonth?'var(--gold)':'#74d4c8'}"></i>${months[i][0]}</div>`).join('')+'</div>'
}
function rose(w){
 const bars=w.strongRose,peak=Math.max(...bars)||1
 const petals=bars.map((p,i)=>{
  const a=i*Math.PI/4,r=22*Math.sqrt(p/peak),at=t=>[34+r*Math.sin(a+t),34-r*Math.cos(a+t)].map(x=>x.toFixed(1)).join(' ')
  return `<path d="M34 34 L${at(-.34)} A${r} ${r} 0 0 1 ${at(.34)} Z" fill="${w.strongFrom===i*45?'#d1f685':'#64c6c4'}"><title>${card(i*45)} · ${p}%</title></path>`
 }).join('')
 return `<svg class="chart rose" viewBox="0 0 68 68" role="img" aria-label="Origin of stronger winds, by frequency"><circle cx="34" cy="34" r="23" stroke="#75b6a680" fill="#172b26"/><path d="M11 34H57M34 11V57" stroke="#496a63"/>${petals}<g fill="#dbf4e5" font-size="9" text-anchor="middle"><text x="34" y="9">N</text><text x="34" y="66">S</text><text x="5" y="37">W</text><text x="63" y="37">E</text></g></svg>`
}
function summary(p,ic){
 const {pin,t,s,r,w}=p
 const section=(n,title,body)=>`<div class="pinrow" data-section="${n}"><div class="pinlabel">${ic(icons[n])}${title}</div>${body}</div>`
 return `<div class="pinname"><h2>${p.name}</h2><small>${coord(pin)}</small></div>`+
 section(0,'Terrain',`<strong>${f(t.z)} m · ${f(t.z/.3048)} ft</strong><div>${grade(t)}</div><small>USGS 3DEP · ~30 m</small>`)+
 section(1,'Rainfall',`<strong>${rainLine(r)}</strong>${r?`<div>Driest month · ${months[r.dryMonth-1]} · ${mm(r.driest)}</div>${rainBars(r)}`:''}<small>${rainName} · 1978–2007 · ~250 m</small>`)+
 section(2,'Soil',`<strong>${soilName(s)}</strong><div>${soilMore(s)}</div><small>USDA SSURGO${s?' · '+s.survey+' '+s.code:''}${p.boundary?' · Near a unit boundary':''}</small>`)+
 section(3,'Wind',w?`<div class="windfact"><div><strong>${f(w.speed,1)} m/s mean · ${w.from==null?'Mixed':windLabel(w.from)+' leads ('+f(w.share)+'%)'}</strong><div>${direction(w)}</div></div>${rose(w)}</div><small>UH / PacIOOS WRF · 2023–25 · ~6 km</small>`:'No wind cell')+
 `<div class="pinrow testrow"><small>Use this site to check gust exposure and wet ground across both layouts. ${globalThis.groveRelief?'Terrain is bundled offline.':'The site requests terrain tiles about 10 km across. Exact coordinates stay here.'}</small><strong>${rowLine(p)}</strong><div>${p.weatherEdge.some(Boolean)?'Test the '+edgeNames(p.weatherEdge).toLowerCase()+' edge'+(p.weatherEdge.filter(Boolean).length>1?'s':'')+' against stronger winds.':'Check wind direction locally.'}</div>${p.flags.map(v=>'<small class="gold">'+v+'</small>').join('')}</div>`
}
export async function openMap(current,ic,apply){
 const d=$('atlas'),lastPin=current||initialPin
 if(d.open)return
 d.innerHTML='<div class="atlasload"><b>Opening Hawaiʻi Island…</b><small>Loading the island layers together. Your exact pin stays on this device.</small><button class="btn" id="atlasCancel">Cancel</button></div>'
 d.showModal()
 $('atlasCancel').onclick=()=>d.close()
 try{await loadSiteData()}catch{
  if(d.open)d.querySelector('b').textContent='Unable to open the atlas. Reconnect or use the offline edition.'
  return
 }
 if(!d.open)return
 let p=getSite(lastPin)||getSite(initialPin)
 d.innerHTML=`<div class="atlasshell"><div class="atlashead">
 <div class="atlasname">${ic('pin')} Hawaiʻi Island</div>
 <select aria-label="Go to area" id="areas"><option value="">Go to town</option>${places.map(([name],i)=>`<option value="${i}">${name}</option>`).sort().join('')}</select>
 <form id="geosearch"><input aria-label="Latitude and longitude" id="latlon" type="text" autocomplete="off" spellcheck="false" maxlength="46" placeholder="Latitude, longitude"><button title="Find coordinates" aria-label="Find coordinates">${ic('arrow')}</button></form>
 <button class="close" aria-label="Close map" id="atlasClose">${ic('x')}</button>
 </div>
 <div id="atlasleft">
 <div class="atlaslayers">${layers.map((n,i)=>`<button aria-pressed="${i===0}" data-layer="${i}">${ic(icons[i])}${n}</button>`).join('')}</div>
 <div id="mapstage">
 <canvas tabindex="0" id="islandmap" aria-label="Hawaiʻi Island. Tap land to place the pin. Drag to pan. Arrow keys move one grid cell, shift moves ten."></canvas>
 <div class="atnorth">↑<br>N</div><div class="maptools">${[['plus','Zoom in at pin'],['minus','Zoom out'],['home','Whole island']].map(([k,n])=>`<button title="${n}" data-zoom="${k}" aria-label="${n}">${ic(k)}</button>`).join('')}</div>
 <div id="maperror" role="alert" hidden></div><div class="mapscale" id="mapscale"></div>
 </div>
 <div class="mapcaption"><span id="mapcredit"></span><span>Tap to pin · Drag to pan · Scroll or pinch to zoom</span></div>
 </div>
 <div class="atlasright"><div id="sitefacts" aria-live="polite"></div>
 <div class="atlasbottom"><button id="pinSources">Sources</button><button class="lime btn" id="pinApply">Use this site ${ic('arrow')}</button></div></div></div>`
 let bad=false
 function choose(raw,focus=false){
  const test=raw&&getSite({lat:+raw.lat.toFixed(6),lon:+raw.lon.toFixed(6)})
  bad=!test;$('maperror').hidden=!bad;$('pinApply').disabled=bad
  if(bad){
   $('maperror').textContent=raw?'Choose land on Hawaiʻi Island. The last valid pin is still shown.':'Enter latitude, longitude such as 19.69, -155.13.'
   return
  }
  p=test
  $('sitefacts').innerHTML=summary(p,ic)
  $('sitefacts').scrollTop=0
  $('latlon').value=coord(p.pin)
  view.locate(p.pin,focus)
 }
 view=mapView($('islandmap'),atlas,p.pin,choose)
 d.onclose=()=>{view?.close();view=null;d.innerHTML=''}
 $('atlasClose').onclick=()=>d.close()
 $('latlon').oninput=()=>{$('pinApply').disabled=false;$('maperror').hidden=true}
 $('pinApply').onclick=async()=>{
  if($('latlon').value!==coord(p.pin)){choose(parseCoords($('latlon').value),true);return}
  if(bad)return
  const chosen=p,button=$('pinApply'),old=button.innerHTML
  button.disabled=true
  button.textContent='Reading terrain…'
  const ground=await groundAt(chosen)
  if(!d.open||button!==$('pinApply'))return
  button.innerHTML=old;button.disabled=bad
  if(chosen!==p||$('latlon').value!==coord(p.pin))return
  d.close();apply(chosen,ground)
 }
 $('pinSources').onclick=()=>{
  const box=$('sources')
  box.innerHTML=`<div class="sourcepad"><div class="head"><h2>Where the data comes from</h2><button class="close" aria-label="Close sources">${ic('x')}</button></div>${sources(p)}</div>`
  box.querySelector('button').onclick=()=>box.close()
  box.showModal()
 }
 $('geosearch').onsubmit=e=>{e.preventDefault();choose(parseCoords($('latlon').value),true)}
 $('areas').onchange=e=>{
  if(e.target.value==='')return
  const [,lat,lon]=places[+e.target.value];choose({lat,lon},true);e.target.value=''
 }
 for(const b of d.querySelectorAll('[data-zoom]'))b.onclick=()=>view.zoom({plus:2,minus:.5,home:0}[b.dataset.zoom])
 function layer(i){
  for(const b of d.querySelectorAll('[data-layer]'))b.setAttribute('aria-pressed',+b.dataset.layer===i)
  $('mapcredit').textContent=notes[i];$('mapscale').innerHTML=legends[i];view.layer(i)
 }
 for(const b of d.querySelectorAll('[data-layer]'))b.onclick=()=>layer(+b.dataset.layer)
 choose(p.pin);layer(0)
 $('islandmap').setAttribute('title','Tap to set the pin. Arrow keys move one cell.')
}
export function sources(p){
 const {s,t,r,w}=p
 return `<p>USGS elevation, soil and weather are independent layers. The pin reads each layer at its own resolution. The 40 × 30 m rectangle is a planning example. Roads and town shortcuts help with orientation. They cannot establish ownership, access or a farm boundary.</p>
 <h3>Ground slope</h3><p>${link('https://data.usgs.gov/datacatalog/data/USGS%3A35f9c4d4-b113-4c8d-8691-47c428c29a5b','USGS 3DEP')} elevations come from 1 arc-second cells, about 30 m. A weighted 3 × 3 neighborhood estimates downhill direction and grade. The 3D field uses a plane, capped at 22% for viewing. The dashed lines mark one vertical meter on that plane. The scenery is illustrative. Roads are from ${link('https://www2.census.gov/geo/tiger/TIGER2025/ROADS/','Census TIGER/Line 2025')}.</p>
 <h3>Terrain in the storm</h3><p>Choosing a site also reads ${link('https://www.usgs.gov/faqs/what-types-elevation-datasets-are-available-what-formats-do-they-come-and-where-can-i-download','USGS 3DEP at about 10 m')}. When unavailable, the site uses the 30 m grid above. A 240 m neighborhood helps trace downslope flow. Ground height and the direction a slope faces help locate exposed areas. The online map requests tiles about 10 km across. Exact coordinates stay on this device.</p>
 <h3>Rain and soil</h3><p>${link(atlasLink,rainName)} uses 1978–2007 normals. ${r?'Annual mean '+mm(r.annual)+' with standard error '+mm(r.error)+'. This describes the uncertainty in the mean. Individual years can vary considerably.':'No data for this pin.'} Confirm irrigation, rooting depth and drainage. ${link(nrcsLink,'USDA NRCS SSURGO')} units combine several soils. Storage is the mapped available water capacity through 100 cm. ${s?.bedrockCm!=null?'Shallowest mapped bedrock among major components is '+f(s.bedrockCm)+' cm.':''}</p>
 <p class="mini">${atlas.rainCredit} ${link('https://rainfall.geography.hawaii.edu/how-to-cite','Noncommercial use and attribution')}</p>
 <h3>Wind</h3><p>${link(pacLink,'UH Mānoa / PacIOOS WRF')} supplies archived 10 m model winds. ${w?`The grid center is ${f(distance(p.pin,w),1)} km away and may be offshore. We sampled ${f(w.count)} forecasts in 2023–25, every third available hour. Missing times include a 16-day gap in 2024. The leading direction excludes winds below 0.5 m/s. The rose shows directions of origin for the fastest tenth, starting at ${f(w.p90,1)} m/s. Arrows on the map point downwind for the most common non-calm sector.`:''} Historical replays use their own hourly vectors. Local gusts require on-site observations.</p>
 <p>For pinned Iselle and Hone replays we sum 24 hourly WRF precipitation rates before the strongest wind. Some archived hours are zero across the grid. The estimated total may be low. The weather grid cannot show individual runoff channels or tell how wet each root zone was.</p>
 <h3>Planting choices</h3><p>${link('https://ulu.coop/site-selection','Co-op site guidance')} favors sites below 1,500 ft with 60–157 inches of annual rain. These are prompts for field checks. The placement example uses the nearest of four row axes and suggests upwind edges for the leading strong-wind sector. It does not estimate suitability, canopy competition or local yields. Verify row grades and drainage on foot.</p>
 <p>${link(repo,'Full sources and reproduction scripts')}</p>`
}
export function locationReport(p){
 return `<h3>Site · ${p.name}</h3><p class="mini">${f(p.t.z)} m · ${grade(p.t)} · ${soilName(p.s)}<br>${rainLine(p.r)} · ${rainName} 1978–2007<br>${p.w?direction(p.w)+' · PacIOOS WRF 2023–25':''}</p>
 <p class="mini gold">${p.flags.join(' ')} The site layers do not adjust the harvest benchmark.</p>`
}
export function sitePanels(p,plan,ic,switcher,weather,layer){
 const {t,r,w,s}=p
 const btn=(action,label,css='')=>`<button class="btn ${css}" data-action="${action}">${label}</button>`
 const left=`<h2>${p.name}</h2><div class="mini">${coord(p.pin)}</div><div class="big">${f(t.z)}<span class="unit">m elevation</span></div><small>${grade(t)}</small><hr>
 <b>${soilName(s)}</b><small>${soilMore(s)}</small><hr>
 <b>${rainLine(r)}</b><small>${rainName} · 1978–2007</small>${rainBars(r)}<hr>
 <small>Dashed contours · 1 m intervals on the model slope. ${t.grade>22?'View capped at 22%.':''} The surrounding landscape is illustrative.</small>`
 const right=`<div class="fieldhead"><h2>Site plan</h2><button data-action="siteinfo" aria-label="About this site">${ic('book')}</button></div>${switcher()}
 <div class="fieldbtns">${btn('editplants','Edit layout '+('AB'[plan]))}${btn('planstorm','Compare A and B in a storm')}</div>
 ${sitePreview(weather,layer)}
 <div class="fieldgroup">
 <strong>${rowLine(p)}</strong>
 <div class="mini">${grade(t)}. ${p.axis==null?'Check the grade on foot.':'Follow the dashed contours and confirm drainage on foot.'}</div>
 ${p.flags.map(v=>`<p class="mini gold">${v}</p>`).join('')}
 ${p.boundary?'<small>Nearby cells cross a soil unit boundary.</small>':''}
 ${btn('pinplan','Preview rows for B','full')}
 </div>
 <div class="fieldgroup">
 <strong>${edgeNames(p.weatherEdge)} · Windbreak test</strong>
 ${w?`<div class="windfact"><div class="mini">${direction(w)}. Check exposure on site.</div>${rose(w)}</div>`:''}
 <small>UH / PacIOOS WRF · 2023–25 · ~6 km</small>
 <div class="fieldbtns">${p.weatherEdge.some(Boolean)?btn('addedge','Add to '+('AB'[plan])):''}${w?btn('pinstorm','Replay storms'):''}</div>
 </div>
 <div class="fieldgroup"><div class="fieldbtns">${btn('mapsite',ic('pin')+' Move pin')+btn('editnotes','Field notes')}</div>
 <div class="compactOnly"><small>${p.name} · ${f(t.z)} m · ${rainLine(r)}<br>${rainName} · 1978–2007<br>${soilName(s)} · ${soilMore(s)}</small></div></div>
 <div class="bottomlinks">${btn('undo',ic('undo')+' Undo')+btn('unpin','Remove pin')}</div>`
 return {left,right}
}
export function preview(p){
 const r=proposal(p)
 return `<p>Keep A and replace B with a trial of <b>${r.trees} ʻulu and ${r.beds} ʻuala beds</b>. All start in year one. Check spacing, slope and water availability before field use.</p>
 <div class="rowpreview">${previewMap(r,p.weatherEdge)}
 <table><tr><td>Tree rows</td><td>${axisNames[p.axis??2]} · ${p.axis==null?'example':'near contour'}</td></tr><tr><td>Between rows</td><td>${p.axis%2?'10.6':'10'} m</td></tr><tr><td>Along each row</td><td>${p.axis%2?'14.1':'10'} m</td></tr><tr><td>Windbreak edges</td><td>${edgeNames(p.weatherEdge)}</td></tr></table></div>
 <p>B keeps its current row height and grazing boundaries. Beds stay fenced out. The windbreak edges follow the leading strong-wind sector. Review air flow, gaps, planting access and shade before choosing a row.</p>
 <p class="gold">${p.flags.join(' ')}</p>
 <div class="dialogbar"><button class="btn lime" data-action="useplan">Replace layout B</button><button class="btn" data-action="close">Cancel</button></div>`
}

function previewMap(r,edges){
 const dots=cells.map(({id,r:y,c:x})=>{
  const item=r.plan[id]
  if(!item)return ''
  const a=x*26+23,b=y*26+23
  return item.kind==='ulu'?`<circle cx="${a}" cy="${b}" r="8.5" fill="#c8f582"/><circle cx="${a}" cy="${b}" r="2" fill="#517244"/>`:`<rect x="${a-8}" y="${b-8}" width="16" height="16" rx="2" fill="#deaa65"/>`
 }).join('')
 const lines=['M10 8H218','M220 10V166','M10 168H218','M8 10V166']
 return `<div><svg class="chart" viewBox="0 0 228 176" role="img" aria-label="Proposed field with north at top">
 <rect x="10" y="10" width="208" height="156" fill="#284837"/>
 <path d="${Array.from({length:9},(_,i)=>'M'+(i*26+10)+' 10v156'+(i<7?'M10 '+(i*26+10)+'h208':'')).join('')}" stroke="#ffffff25" stroke-width=".8"/>
 ${dots}<path d="${lines.filter((_,i)=>edges[i]).join('')}" fill="none" stroke="#75e6dd" stroke-width="5" stroke-linecap="round"/></svg>
 <small>↑ N &nbsp; <b class="a">● ʻUlu</b> &nbsp; <b class="gold">■ ʻUala</b> &nbsp; <b class="b">━ Row</b></small></div>`
}
