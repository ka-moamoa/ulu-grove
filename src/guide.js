import {reference} from './model.js'
import {intake} from './fieldwork.js'
import {evidence} from './severeUI.js'
import {windRules} from './windScenario.js'

const link=(href,title)=>`<a href="${href}" target="_blank" rel="noopener noreferrer">${title}</a>`
const fmt=(n,places=1)=>n.toLocaleString('en-US',{maximumFractionDigits:places})
const pounds=n=>fmt(n)+' lb'
const repo='https://github.com/ka-moamoa/ulu-grove'

function harvest(state,rows,year,label){
 const a=rows[year-1],s=state.settings,w=state.field.weather
 // Match model.annual, grouping all non-bearing ages in the first row.
 const count=Array(reference.length).fill(0)
 for(const t of a.details)if(t?.kind==='ulu')count[Math.max(4,t.age-s.delay)]++
 const ages=reference.slice(4).map((_,i)=>i+4)
 const before=ages.reduce((sum,i)=>sum+count[i]*reference[i],0)
 const terms=ages.filter(i=>count[i]).map(i=>fmt(count[i])+' × '+fmt(reference[i]))
 const setback=s.event===year&&s.loss>0
 const applied=w.apply===year
 const total=reference.reduce((sum,n)=>sum+n,0)
 const calculation=terms.length?`${terms.join(' + ')} = ${pounds(before)}`:'No ʻulu trees in the ground in year '+year+'.'
 return {
  id:'harvest',title:'How much ʻulu could I harvest?',
  summary:`Layout ${label} · Year ${year} · ${pounds(a.lb)}`,
  html:`<p>Count the trees at each age and multiply by the pounds per tree in the ${link('https://ulu.coop/cultivars','Hawaiʻi ʻUlu Cooperative table')}. The benchmark assumes a suitable site, optimal care and active harvesting.</p>
  <h4>${calculation}</h4>
  ${a.details.some(d=>d?.kind==='ulu'&&d.yieldFactor<1)?`<p>After individual pruning rules, this year’s benchmark is ${pounds(a.details.reduce((sum,d)=>sum+(d?.kind==='ulu'?(reference[d.age-s.delay]||0)*d.yieldFactor:0),0))} before any setback.</p>`:''}
  ${setback&&before?`<p>Your ${fmt(s.loss)}% setback leaves ${pounds(a.potential)}.</p>`:''}
  ${applied&&a.base?`<p>The storm test removes ${pounds(a.lost)} from ${pounds(a.base)}.</p>`:''}
  ${w.apply&&year>w.apply&&a.lost>.001?`<p>Without the storm this layout would give ${pounds(a.base)} this year. Gaps or younger replacements account for ${pounds(a.base-a.potential)} of lost crop and recovering survivors for ${pounds(a.potential-a.lb)}.</p>`:''}
  <p><strong>${pounds(a.lb)} this year · ${pounds(rows[9].total)} over ten years</strong></p>
  <p>Planting year counts as age one. ${s.delay?'Your bearing delay shifts each tree back '+s.delay+' '+(s.delay===1?'year':'years')+' in the table.':'Your plan has no extra bearing delay.'}</p>
  <table><thead><tr><th>Table age</th><th>lb per tree</th><th>Trees here</th></tr></thead><tbody>${ages.map(i=>`<tr${count[i]?' class="current"':''}><td>${i===4?'4 or less':i}</td><td>${reference[i]}</td><td>${count[i]}</td></tr>`).join('')}</tbody></table>
  <p>A tree planted in year one contributes ${pounds(total)} over the decade before delays or losses. Each tree counts independently, even where crowns overlap. Check the space and water each tree would need.</p>
  <p>All sites and varieties share this table. Variety labels record your choices. The pin cannot yet suggest a variety or predict its yield.</p>`
 }
}

export function guideSections({state,data,year,plan,profile,trial}){
 const rows=data[plan],a=rows[year-1],label='AB'[plan]
 const {herd:h,weather:w,layouts}=state.field
 const g=a.grazing,layout=layouts[plan]
 const species=h.species==='sheep'?'sheep':'cattle'
 const rowHeight=layout.height
 return [
  harvest(state,rows,year,label),
  {
   id:'layout',title:'How much room stays open?',
   summary:`${fmt(a.open)} of ${fmt(a.area)} m² of beds outside crowns`,
   html:`<p>The 40 × 30 m block has 48 squares, each 5 m across. Each loʻi kalo or ʻuala bed reserves the middle 4 × 4 m during its active seasons.</p>
   <h4>Follow the water</h4>
   <p>Each loʻi is a level, flooded terrace. An ʻauwai carries ${link('https://dar.hawaii.gov/learn-explore/habitat/streams/cultural-importance/','cool, flowing water')} through an opening in the ${link('https://ksdigitalfiles.ksbe.edu/elearn/huakai/loi/comp-loi.html','kuāuna (earthen banks)')}. Water leaves through the opposite bank.</p>
   <p>Channels run downhill along whichever grid axis has the steeper slope. On flat ground the animation assumes a slight drop. Even a wet patch after a storm needs a dependable water source. Check water access, flow, terrace grades and the return route on site. The pin cannot verify them.</p>
   <p>Inspect a loʻi to change its planting month. This shifts the calendar while the terrace stays in place. The first harvest comes 10–12 months later in this example, based on ${link('https://kaiwakiloumoku.ksbe.edu/article/kanaka-insights-kahele-robert-part-4','Waipiʻo farmer Robert Kahele’s account')}. An April planting gives a February–April window the next year. Timing and water management vary by variety and patch. For ʻuala, use the ${link('https://ulu.coop/co-crop-management-calendar','Co-op calendar')}. Schedule crop transitions in Farm plan.</p>
   <h4>Crown cover</h4>
   <p>The model starts each unpruned ʻulu crown at 18.55% of the chosen mature width and adds 9.05 percentage points a year to reach ${fmt(state.settings.width)} m across at age ten. We sample every 25 cm, counting overlaps once.</p>
   <p><strong>Open beds</strong> measures the area outside all circular crowns. Check sunlight, root competition and co-crop yields on site. Copy A to B and move only beds to compare spacing while holding tree ages fixed.</p>`
  },
  {
   id:'site',title:'What does a pin change?',
   summary:profile?'Both layouts share your pin':'One pin reads four island layers',
   html:`<p><strong>Use this site</strong> puts both plans on the same slope. Each layer describes a different area around your pin. A 5 m editing square can be much smaller than a map cell.</p>
   <ul>
   <li>${link('https://data.usgs.gov/datacatalog/data/USGS%3A35f9c4d4-b113-4c8d-8691-47c428c29a5b','USGS elevation')} uses roughly 30 m cells. Nine neighboring heights estimate slope. The 3D view shows a plane capped at 22% grade.</li>
   <li>The ${link('https://rainfall.geography.hawaii.edu/','UH Rainfall Atlas of Hawaiʻi')} shows 1978–2007 averages at about 250 m. Check water availability in the driest month. ${link('https://rainfall.geography.hawaii.edu/how-to-cite','Noncommercial use with attribution')}.</li>
   <li>${link('https://www.nrcs.usda.gov/resources/data-and-reports/soil-survey-geographic-database-ssurgo','USDA soil surveys')} group soils into mapped units. Confirm drainage and rooting depth. Water storage describes capacity through 1 m of soil. Current moisture requires a field reading.</li>
   <li>${link('https://www.pacioos.hawaii.edu/metadata/wrf_hi.html','UH / PacIOOS winds')} use archived 2023–25 forecasts from a roughly 6 km grid. Arrows show prevailing flow. Suggested barriers face the most frequent origin of the strongest tenth of winds.</li>
   </ul>
   <h4>Where might trouble cluster?</h4>
   <p>Tap the <strong>Gust</strong> or <strong>Wet ground</strong> map in Site to color the field. Tap a square to see the simulated wind increase and loss of root support before shelter. Each map highlights its own strongest area. A bright square on a dry site can have a smaller effect than a dim one on a wet site. Compare the percentages.</p>
   <p>The storm model reads a second ${link('https://data.usgs.gov/datacatalog/data/USGS%3A3a81321b-c153-416f-98b7-cc8e5f0e17c3','USGS elevation grid at about 10 m')}. It uses the 30 m overview when local relief is unavailable. Within 120 m in each direction it routes a unit of water from each point to lower neighbors in proportion to slope. Flat spots, hollows and places that receive more flow score higher. Survey drainage and the annual rainfall normal influence how much root support to remove.</p>
   <p>For pinned Iselle and Hone replays, we estimate ${link(repo+'/blob/main/atlas/wind/RAIN.md','WRF rainfall during the 24 hours before the strongest wind')}. This scales the whole field’s loss of anchorage from 0.65× at zero rain up to 1.35× at 100 mm. The limit is 60% weakening. Some archived hours read zero across the grid and may bias totals low. Other wind sources use the rainfall normal alone. The model holds this soil condition throughout the storm.</p>
   <p>For gusts the planner uses the storm’s peak wind direction, the slope facing that wind, height above nearby ground and the local 90th percentile of regional wind speed. We adapt the wind-facing slope calculation from ${link('https://doi.org/10.1111/gcb.17317','Ibanez and colleagues')}. Both layouts start with the same pattern. Their trees and windbreaks can change what reaches a crown.</p>
   <p>These are screening assumptions. A 5 m square can share its source data with several neighbors. ${link('https://doi.org/10.1029/2021WR029871','Field research on soil moisture')} shows that the terrain grid and the way water is routed affect the result. Walk the field after rain, check runoff routes and look for shelter. Blue shows modeled weakening of tree roots. Water in a loʻi comes from its own assumed supply. See the ${link(repo+'/blob/main/STORM-EVIDENCE.md#how-does-a-pin-change-the-storm','equations, missing-data rules and evidence')}.</p>
   <p><strong>Preview rows for B</strong> chooses the nearest of four directions along the slope contour. Straight trials fit 12 trees, diagonal trials eight. Where slope direction is unavailable, the example runs east–west. Accepting replaces B’s plantings and windbreak edges while keeping its fence and row height.</p>
   <p>The ${link('https://ulu.coop/site-selection','Co-op site guide')} favors elevations below 1,500 ft and 60–157 inches of annual rain. Outside those ranges, or where surveys flag shallow rock or poor drainage, check the ground before planting. Missing layers leave gaps. These checks leave the harvest table unchanged.</p>`
  },
  {
   id:'pasture',title:'Could the pasture support a visit?',
   summary:`${fmt(g.area)} m² available · ${fmt(g.demand,2)} kg dry matter needed`,
   html:`<p>For ${fmt(h.size)} ${h.milk?'lactating':'nonlactating'} ${species}, use the daily share of live weight from ${link('https://www.ctahr.hawaii.edu/oc/freepubs/pdf/PRM-4.pdf#page=2','UH’s intake table')}.</p>
   <p><strong>${fmt(h.size)} × ${fmt(h.kg)} kg × ${fmt(h.days)} ${h.days===1?'day':'days'} × ${fmt(intake(h)*100)}% = ${fmt(g.demand,2)} kg dry matter</strong></p>
   <p>${!g.area?'This layout has no available pasture for the visit.':g.supply==null?'Enter usable dry matter per hectare after leaving residual forage. Supply stays unknown until you enter a value.':'Your estimate of '+fmt(h.forage)+' kg/ha gives '+fmt(g.supply,2)+' kg for the visit.'} Supply uses all accessible ground, including land under crowns. The timeline’s open pasture excludes that shaded area.</p>
   <p>Each companion planting, lane or bed excludes its full 25 m² square. A guarded tree reserves 4 m², an unguarded trunk 1 m². In this example an unguarded tree aged one through four closes its whole connected paddock. Review ${link('https://ulu.coop/files/Ulu_Agroforestry_Guide.pdf#page=13','tree protection')}, water and rest periods before grazing. A single visit cannot establish annual stocking capacity.</p>`
  },
  {
   id:'storms',title:'Will a windbreak help?',
   summary:w.apply?'Shared storm in year '+w.apply+' · '+(w.recovery??1)+' yr default recovery':'Storm losses are previews',
   html:`<p>Choose ${link('https://mesonet.agron.iastate.edu/request/download.phtml','airport reports')}, hourly WRF forecasts at a saved pin, or custom wind. ${link('https://huggingface.co/weathernext-community/weathernext2-mini','WeatherNext 2 Mini')} offers four regional Hone simulations on a roughly 100 km grid. These replays cannot predict farm gusts.</p>
   <h4>Read the shelter map</h4>
   <p>Wind direction tells you where the wind comes from. A square can be in the lee if the wind crosses a selected row first. For a ${rowHeight} m row the example gives strongest shelter ${2*rowHeight}–${5*rowHeight} m downwind, fading to zero by ${10*rowHeight} m. Short rows and angled winds weaken it. See ${link('https://www.fs.usda.gov/nac/assets/documents/agroforestrynotes/an25w01.pdf#page=4','USDA guidance')}.</p>
   <p>Colors count any shelter at one moment. Rings mark treetops. In the model, wider crowns also grow taller. A treetop can rise above a windbreak while the grass below stays sheltered.</p>
   <p>At the row, shelter starts at half strength. The model also multiplies by wind alignment, row length divided by 11 row heights (up to 1), and the fraction of the row above the target. The ${link(repo+'#test-a-windbreak-on-hawaiʻi-island','worked wind example')} shows how changing row height affects reach.</p>
   <h4>Test a loss</h4>
   <p>Each tree uses its highest adjusted wind over the whole replay. Your test allows up to ${w.reduction}% row shelter and assumes ${w.loss}% yield loss for a crop hit at 30 knots. In fixed and manual modes loss scales with speed squared, capped at 100%. Only probability mode can add simulated local gusts and soil effects.</p>
   <h4>Run the same storm across two layouts</h4>
   <p>Place a pin, edit A and B and choose <strong>Add storm</strong>. A pinned Iselle or Hone replay uses 24 hourly forecasts from the nearest WRF grid point, about 6 km between points. Choose the event once and set each layout’s windbreaks separately. <strong>Play A and B</strong> starts the regular timeline in year one.</p>
   <p>The gold mark shows when the storm arrives. Pause to compare wind at the crowns or use <strong>Replay storm</strong> to watch it again. Jumping straight to the marked year shows the harvest after the storm. Each percentage compares a layout with its own harvest without wind damage, after any manual setback.</p>
   <h4>What happens in later years?</h4>
   <p>Each ʻulu present at impact carries its own penalty, even if too young to bear. Later plantings escape the event. In the three-year example, year five takes the full penalty, year six takes two thirds, year seven one third and year eight none. Each fraction applies to the current year’s crop. Lost pounds stay lost in the ten-year total.</p>
   <p>Editing trees, rows or weather updates both the report and CSV. <strong>Remove storm</strong> keeps the layouts. The separate <strong>One-planting trial</strong> compares the same planting with and without windbreaks and leaves your plans unchanged.</p>
   ${windRules(w)}
   <h4>Tap the markers on your trees</h4>
   <p><strong>Amber</strong> shows the current annual yield penalty. It clears when the penalty ends. A <strong>red ×</strong> shows an assumed loss until you replace that tree. <strong>Teal Y1, Y2…</strong> tracks a replacement’s age. In Grove or Compare you can tap a marker to adjust a tree’s recovery, mark it lost, keep a gap or change the replant year. The editor also has <strong>Recovery or replacement</strong> on each affected ʻulu.</p>
   <p>Your choices are scenario inputs. They stay with the plan when you change winds or windbreaks. Removing the storm clears them. Moving or changing a tree’s planting year clears its individual choice. A gap or replacement changes canopy and grazing area from the following year. Recovering survivors keep their original crown geometry.</p>
   <h4>Could the orchard be lost?</h4>
   <p>In probability mode, severe survivors lose the entire impact crop. Fixed and manual modes use a different curve. At 25% loss at 30 kt that curve reaches 100% at 60 kt. To compare fixed loss counts instead, use <strong>Severe storm test</strong>. It copies one planting, puts an example row on one side and leaves the other open. Set how many trees are lost in the open, how many a standing row spares and when to replant. Try row failure too. These choices stay separate from the A/B plan.</p>
   ${evidence()}`
  },
  {
   id:'build',title:'How it works on your device',
   summary:'Data sources, saved plans and sharing',
   html:`<h4>From a pin to a 3D field</h4>
   <p>The ${link('https://ulu.coop/ok-farms-1-year-anniversary-blog','O.K. Farms example')} inspired the rows and mixed beds. The opening field, site notes and scenery are fictional. Three.js draws trees, crops and livestock from shapes generated in code. A pin tilts the field to approximate the local slope.</p>
   <p>Python scripts prepare the public ${link(repo+'/tree/main/atlas','island layers')} before publication. GitHub Pages serves a common island map and loads finer terrain for the chosen area. JavaScript reads your pin and calculates both layouts on your device. No farm records go into the model.</p>
   <h4>Annual results and weather</h4>
   <p>Each edit recalculates 20 results, one per year for A and B. The animation scales tree crowns between neighboring years. Select a whole year to match the scene to the annual report.</p>
   <p>Only the optional WeatherNext replay uses an AI weather model. Its four historical simulations were prepared in advance. Your pin uses archived regional forecasts for storm tests. Row choices, grazing checks and crop estimates use explicit rules.</p>
   <h4>Who’s singing?</h4>
   <p>In Grove, tap a bird or use Birds → Identify visitor. The speaker turns on real ${link(repo+'/blob/main/BIRDSONGS.md','Hawaiʻi Island recordings')}. Choose Next visitor for a still view. Forest study adds the threatened ʻiʻiwi and endangered ʻakiapōlāʻau. Open a journal entry to see field marks, a photograph and credits.</p>
   <p>These enlarged 3D models take turns flying to branches or passing over an empty plot. What you plant changes where they can perch. It does not determine which birds appear. The ${link(repo+'/blob/main/BIRDS.md','habitat studies')} describe native forest and restoration sites. A sighting here is a game discovery, independent of the pin and all yield calculations.</p>
   <h4>What stays private</h4>
   <p>The online version requests terrain tiles about 10 km across. Those requests can reveal a general area to the host. Exact coordinates stay on this device unless you share them. The offline edition includes all terrain tiles and all four map layers. External links still need an internet connection.</p>
   <p>${trial?'This example saves separately from your main plans. ':''}The browser keeps a local copy when storage is available. Save a backup before clearing browser data.</p>
   <ul><li><strong>JSON</strong> restores both layouts and assumptions. It includes the exact coordinates of any saved pin.</li>
   <li><strong>CSV</strong> gives 20 rows, one per layout and year. It omits pin coordinates. Site values and screenshots can still reveal a location.</li></ul>
   <p>Inspect the ${link(repo,'source code and methods')}, ${link(repo+'/tree/main/data','station data')} or ${link(repo+'/tree/main/weather','Hone simulation notes')}. This is an independent research prototype.</p>`
  }
 ]
}
