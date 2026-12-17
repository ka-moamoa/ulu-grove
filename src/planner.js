import {cells,months,names,entry,plantAt} from './model.js'
import {designs,applyDesign,colors,template,siteAdvice,tasks,access} from './orchard.js'
import {isBed,layers,specs,short,canPrune,isCrown} from './species.js'
import {pruneDefaults,cleanPrune,growth} from './growth.js'
import {ecologyHTML,bindEcology,ecologyGuide} from './ecology.js'
import {budgetHTML,bindBudget,budgetGuide,budgetYears,nursery} from './budget.js'

const tabs={design:'Design',work:'Calendar',ecology:'Ecology',budget:'Budget',nursery:'Nursery',coop:'Co-op',print:'Print',methods:'Methods'}
const fmt=(v,d=0)=>v.toLocaleString('en-US',{maximumFractionDigits:d})
const option=(k,name,value)=>`<option value="${k}"${value===k?' selected':''}>${name}</option>`
export function palette(value,none='Choose a plant'){
 return (none?option('',none,value):'')+layers.map((l,i)=>`<optgroup label="${l}">${Object.keys(specs).filter(k=>specs[k].layer===i&&k!=='path').map(k=>option(k,names[k],value)).join('')}</optgroup>`).reverse().join('')+option('path','Access lane',value)
}
const yearOptions=value=>Array.from({length:10},(_,i)=>option(i+1,'Year '+(i+1),value)).join('')
const monthOptions=value=>months.map((m,i)=>option(i,m,value)).join('')
const sel=(label,key,options)=>`<label>${label}<select name="${key}">${options}</select></label>`
const num=(label,key,value,min,max)=>`<label>${label}<input name="${key}" type="number" min="${min}" max="${max}" value="${value}" required></label>`
const tagged=d=>`<button class="plotLink" data-cell="${d.id}">${d.label} · ${names[d.kind]}</button>`
const laneColor='#d6c5a6'
const tint=k=>k==='path'?laneColor:k==='kalo'?'#88deef':colors[specs[k].layer]
function fieldMap(details,layout,interactive=true){
 const active=details.filter(Boolean)
 const edge=['16 9 336 9','336 9 336 249','16 249 336 249','16 9 16 249']
 const address=(x,z)=>[176+x*8,129+z*8]
 const map=`<svg class="chart plotMap" viewBox="0 0 352 268" role="img" aria-label="North-up 40 by 30 metre layout">
 <rect x="16" y="9" width="320" height="240" fill="#1d4033" rx="3"/>
 ${cells.map(({x,z,r,c})=>{
 const [u,v]=address(x,z)
 return `<path d="M${u-20} ${v-20}h40v40h-40Z" stroke="#577a68" stroke-width=".45" fill="none"/>${!c?`<text x="6" y="${v+3}">${r+1}</text>`:''}${r===5?`<text x="${u}" y="263">${'ABCDEFGH'[c]}</text>`:''}`
 }).join('')}
 ${active.slice().sort((a,b)=>a.layer-b.layer).map(d=>{
 const [u,v]=address(d.x,d.z),k=d.kind,r=k==='path'?20:16
 return `<g fill="${tint(k)}" fill-opacity=".32" stroke="${tint(k)}" stroke-width="1">${isCrown(k)?`<circle cx="${u}" cy="${v}" r="${Math.max(3,8*d.radius)}"/>`:`<rect x="${u-r}" y="${v-r}" width="${2*r}" height="${2*r}" rx="${k==='path'?0:3}"/>`}</g>`
 }).join('')}
 ${active.map(d=>{
 const [u,v]=address(d.x,d.z)
 return `<text class="plotName" x="${u}" y="${v+4}">${short[d.kind]}</text>`
 }).join('')}
 ${layout.edges.map((e,i)=>e?`<polyline points="${edge[i]}" stroke="#d6ff92" stroke-width="4"/>`:'').join('')}
 </svg>`
 return `<div class="mapFit">${map}${interactive?`<div class="plotHit">${cells.map(c=>`<button data-cell="${c.id}" aria-label="${c.label} · ${names[details[c.id]?.kind]||'Open'}" title="${c.label} · ${names[details[c.id]?.kind]||'Open'}"></button>`).join('')}</div>`:''}</div>`
}
const legend=details=>`<div class="plotLegend">${[...new Set(details.filter(Boolean).map(d=>d.kind))].map(k=>`<span><b style="color:${tint(k)}">${short[k]}</b> ${names[k]} × ${details.filter(d=>d?.kind===k).length}</span>`).join('')}</div>`
let selected=1,laneWidth=3
function laneReadout(a){
 const lanes=access(a,laneWidth),isolated=lanes.filter(t=>!t.connected),pinch=lanes.filter(t=>t.conflict.length)
 return `<h3>Equipment access</h3><div class="row"><span>${lanes.length*25} m² reserved</span><label>Width <select id="laneWidth">${[1,2,3,4,5].map(i=>option(i,i+' m',laneWidth)).join('')}</select></label></div>
 <p class="mini">${lanes.length?`${isolated.length?`No route to the field edge at ${isolated.map(d=>d.label).join(', ')}. `:'All lanes reach an edge. '}${pinch.length?'Crowns reach into the route at '+pinch.map(d=>d.label+' ('+d.conflict.map(t=>t.label).join(', ')+')').join(', ')+'.':'No crown overlap along the route.'} Check height, fences, turning room and surface on site.`:'Select an empty square to reserve a 5 m lane. Join squares side to side to reach a field edge.'}</p>`
}
export function siteChecks(a,profile){
 const groups=new Map()
 for(const d of a.details)if(d&&d.kind!=='path'){
  for(const text of siteAdvice(d.kind,profile,d)){
   if(text.startsWith('Drop a pin'))continue
   if(!groups.has(text))groups.set(text,[])
   groups.get(text).push(d)
  }
 }
 const checks=Array.from(groups,([reason,ds])=>`<details><summary>${reason} · ${ds.length} square${ds.length===1?'':'s'}</summary>${ds.map(tagged).join(' ')}</details>`)
 return checks.join('')+(!profile?'<small>Pin a site to compare annual rainfall, elevation and soil drainage with example crop ranges.</small>':'')
}
function design(ctx){
 const {state,data,plan,year}=ctx,a=data[plan][year-1],layout=state.field.layouts[plan]
 const n=a.details.filter(d=>d&&d.kind!=='path')
 return `<div class="planGrid"><section><div class="row"><h3>Planting map</h3><small>North up · 5 m grid</small></div>
 ${fieldMap(a.details,layout)}
 <small>Select a square to plant, schedule a transition or manage a crown. A bright edge marks a windbreak.</small>
 ${legend(a.details)}</section>
 <section><h3>Year ${year} in layout ${'AB'[plan]}</h3>
 <div class="stat"><span>Plants and beds</span><b>${n.length} · ${new Set(n.map(d=>d.layer)).size} layers</b></div>
 <div class="stat"><span>ʻUlu harvest</span><b>${fmt(a.lb,1)} lb</b></div>
 <div class="stat"><span>Bed area outside crowns</span><b>${fmt(a.open,1)} / ${a.area} m²</b></div>
 <div class="stat"><span>Overlapping pairs in the same layer</span><b>${a.close}</b></div>
 <div class="planActions"><button class="btn" data-sunmap>Explore sunlight</button><button class="btn" data-view="work">See field work</button></div>
 <div id="planChecks">${siteChecks(a,ctx.profile)}</div>
 <div id="laneReadout">${laneReadout(a)}</div>
 <details class="fillSpace"><summary>Plant a repeating pattern</summary>
 <form id="fillSpace"><div class="planInputs">
 ${sel('Plant','kind',palette('ulu',''))}${num('Count','count',3,1,48)}
 ${num('First row','r',1,1,6)}${sel('First column','c',Array.from('ABCDEFGH',(v,i)=>option(i,v,0)).join(''))}
 ${num('Row step (cells)','rows',2,1,6)}${num('Column step (cells)','cols',2,1,8)}${sel('Start year','start',yearOptions(1))}
 </div><p class="mini">Fill empty squares east, then south. Each step is 5 m. Scheduled sites stay reserved.</p><button class="btn lime">Plant pattern</button><p role="status"></p></form></details>
 </section></div>
 <hr><div class="planGrid"><section><h3>Try a starting layout</h3><select aria-label="Starting layout" id="template">${designs.map(([name],i)=>option(i,name,selected)).join('')}</select><div id="templateText"></div>
 <p class="mini">Replace plantings, grazing area and tree care in layout ${'AB'[plan]}. The site, storm and windbreaks stay in place.</p>
 <div class="planActions"><button class="btn lime" id="useTemplate">Replace ${'AB'[plan]}</button><button class="btn" data-planundo ${ctx.canUndo?'':'disabled'}>Undo last edit</button></div></section><div id="templateMap"></div></div>`
}
function templatePreview(root,ctx){
 const a=template(selected).map((p,i)=>{
  const t=plantAt(p,10)
  return t?{...cells[i],...t,...growth(t,10,ctx.state.settings)}:null
 })
 root.querySelector('#templateText').innerHTML=`<p>${designs[selected][1]}</p>`
 root.querySelector('#templateMap').innerHTML='<small>Preview · Year 10</small>'+fieldMap(a,ctx.state.field.layouts[ctx.plan],false)
}
function calendar({data,plan,year}){
 const rows=data[plan],work=tasks(rows),titles={plant:'Plant or establish',finish:'Retire after this season',cut:'Prune',regrow:'Check regrowth',storm:'Storm damage',shade:'Below light target'}
 return `<h3>Work in year ${year}</h3>
 ${Object.keys(titles).map(k=>{
 const group=work[year-1][k]
 return group.length?`<div class="workLine"><strong>${titles[k]}</strong><div>${group.map(d=>tagged(d)+(k==='cut'?` <small>${fmt(d.beforeH,1)} to ${fmt(d.height,1)} m tall · ${fmt(d.beforeW,1)} to ${fmt(d.radius*2,1)} m wide · −${fmt(100*(1-d.yieldFactor))}% harvest</small>`:k==='plant'?` <span>${months[d.month]}</span> `:'')).join(' ')}</div></div>`:''
 }).join('')||'<p>No new plantings or interventions due. Check routine labor in Budget.</p>'}
 <h3>Ten-year work calendar</h3><p class="mini">Select a year for locations. Counts refer to cells. Nursery includes recurring starts for annual beds. The pruning rule takes effect before the annual storm test.</p>
 <div class="budScroll"><table><thead><tr><th>Year</th><th>Establish</th><th>Retire</th><th>Prune</th><th>Regrow</th><th>Damage</th><th>Low light</th></tr></thead><tbody>
 ${work.map((w,i)=>`<tr class="${i+1===year?'current':''}"><td><button class="plotLink" data-go-year="${i+1}">Year ${i+1}</button></td>${Object.values(w).map(v=>`<td>${v.length}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <div class="planActions"><button class="btn" data-view="nursery">Stock by month</button><button class="btn" data-view="budget">Labor and costs</button></div>`
}

function ruleFields(kind,q,prefix){
 if(!canPrune(kind))return ''
 const v=q??pruneDefaults(kind)
 return `<div class="rule"><label><input type="checkbox" name="${prefix}enabled" ${q?'checked':''}> Manage the ${names[kind]} crown</label>
 <fieldset ${q?'':'disabled hidden'}><div class="planInputs">${num('First inspection year',prefix+'first',v.first,1,10)}${num('Repeat every (yr)',prefix+'every',v.every,1,5)}
 ${num('Height trigger (m)',prefix+'atHeight',v.atHeight,1,20)}${num('Width trigger (m)',prefix+'atWidth',v.atWidth,1,16)}
 ${num('Cut to height (m)',prefix+'height',v.height,1,20)}${num('Cut to width (m)',prefix+'width',v.width,1,16)}
 ${num('Harvest loss (%)',prefix+'loss',v.loss,0,100)}</div>
 <p class="mini">Either trigger starts a cut. Harvest loss halves next year. Crowns return to the reference curve over three years. The Budget tab includes pruning work.</p>
 <label><input type="checkbox" name="${prefix}all"> Apply this rule to all ${names[kind]} in this layout</label></fieldset></div>`
}
function cellInfo(k,profile,d){
 if(!k)return ''
 const s=specs[k]
 return `<p class="mini">${k==='path'?s.role:`${layers[s.layer]} · ${s.role} · ${s.sun} h sun target<br>${k==='ulu'?'Standard':s.height+' × '+s.width+' m'} reference size at age ${s.mature}.`} ${siteAdvice(k,profile,d).join(' ')}</p>`
}
function choices(ctx){
 const {data,profile,year,id,plan}=ctx
 const a=data[plan][year-1],level=a.light.ground[id]
 // The comparison is for an open position. Replacing a tree removes its own shadow.
 if(a.details[id]&&isCrown(a.details[id].kind))return ''
 const match=Object.entries(specs).filter(([k,s])=>k!=='path'&&k!=='kalo'&&level>=s.sun&&(!profile||!siteAdvice(k,profile).length))
 return `<details><summary>Explore plants for this square</summary><small>Using ${fmt(level,1)} h of ground sun in year ${year}${profile?' and the pin’s rain, elevation and drainage':' only'}. These pass the sample checks. Check conditions locally. Loʻi requires separate water planning.</small>
 <div class="plantChoices">${match.map(([k,s])=>`<button class="btn" type="button" data-pick-plant="${k}">${s.name}<small>${layers[s.layer]} · ${s.sun} h</small></button>`).join('')||'<p>No matches for the available inputs. Explore the full library above.</p>'}</div></details>`
}
function editor(ctx){
 const {state,plan,id,profile,data,year}=ctx,p=state.plans[plan][id],d=data[plan][year-1].details[id],t=p??entry('ulu',year)
 return `<div class="row"><h3>${cells[id].label} · ${d?names[d.kind]:p?'Scheduled square':'New planting'}</h3><button class="btn" data-view="design">Map</button></div>
 <p class="mini">${d?`Year ${year} · ${names[d.kind]}${d.kind==='path'?'':` · ${fmt(d.height,1)} m tall · ${fmt(d.radius*2,1)} m wide · ${fmt(d.sun,1)} h sun · ${fmt(d.yieldFactor*100)}% after pruning`}`:'No active planting this year.'} Ground receives ${fmt(data[plan][year-1].light.ground[id],1)} h of direct sun on average.</p>
 <form id="cellEditor"><h3>First planting</h3><div class="planInputs">
 ${sel('Plant or reserve','kind',palette(t.kind,''))}${sel('Start','start',yearOptions(t.start))}${sel('Month','month',monthOptions(t.month))}
 </div>${choices(ctx)}<div id="mainRule"></div>
 <div id="transition"><h3>Succession</h3>
 <div class="planInputs">${sel('Last season','end',yearOptions(t.end??10))}${sel('Follow with','next',palette(t.next?.kind??'','Leave open'))}
 ${sel('Next start','nextStart',yearOptions(t.next?.start??Math.min(10,(t.end??3)+1)))}${sel('Next month','nextMonth',monthOptions(t.next?.month??10))}</div>
 <p class="mini">The first crop occupies its square through the last season. To clear the square later, choose Leave open.</p>
 <div id="nextRule"></div></div>
 <p role="alert" class="gold"></p><div class="planActions"><button class="btn lime">Save square</button><button type="button" class="btn" data-view="design">Cancel</button>${p?'<button class="btn" type="button" id="clearCell">Clear square</button>':''}</div></form>`
}
function bindEditor(root,ctx){
 const {state,plan,id,profile,data,year}=ctx,p=state.plans[plan][id],form=root.querySelector('#cellEditor'),f=form.elements
 const refresh=(second=false)=>{
  const suffix=second?'next':'main',k=second?f.next.value:f.kind.value
  const old=second?p?.next:p,target=root.querySelector('#'+suffix+'Rule')
  target.innerHTML=cellInfo(k,profile,data[plan][year-1].details[id])+ruleFields(k,k===old?.kind?old.prune:null,suffix)
  const box=target.querySelector('input[type="checkbox"]')
  if(box)box.onchange=()=>{
   const fields=target.querySelector('fieldset')
   fields.disabled=fields.hidden=!box.checked
  }
  if(!second){
   const section=root.querySelector('#transition')
   section.hidden=['ulu','path'].includes(k)
   for(const el of section.querySelectorAll('input,select'))el.disabled=section.hidden
  }
 }
 f.kind.onchange=()=>refresh()
 for(const b of form.querySelectorAll('[data-pick-plant]'))b.onclick=()=>{
  f.kind.value=b.dataset.pickPlant
  refresh()
  f.kind.focus()
 }
 f.next.onchange=()=>{
  if(f.next.value&&Number(f.end.value)===10){
   const v=Math.min(9,Math.max(+f.start.value,3))
   f.end.value=v;f.nextStart.value=v+1
  }
  refresh(true)
 }
 f.end.onchange=()=>f.nextStart.value=Math.min(10,+f.end.value+1)
 refresh();refresh(true)
 const clear=root.querySelector('#clearCell')
 if(clear)clear.onclick=()=>ctx.updateCell(null,[])
 form.onsubmit=e=>{
  e.preventDefault()
  const all=[]
  function build(second){
   const k=second?f.next.value:f.kind.value,old=second?p?.next:p,prefix=second?'next':'main'
   const item=entry(k,+(second?f.nextStart:f.start).value,k===old?.kind?old.v:0)
   item.month=+(second?f.nextMonth:f.month).value
   if(f[prefix+'enabled']?.checked){
    const q=Object.fromEntries(Object.keys(pruneDefaults(k)).map(key=>[key,+f[prefix+key].value]))
    item.prune=cleanPrune(k,q)
    if(f[prefix+'all'].checked)all.push(item)
   }
   return item
  }
  try{
   const q=build(false)
   if(!['ulu','path'].includes(q.kind)){
    if(+f.end.value<q.start)throw Error('The last season must be at or after the start.')
    if(+f.end.value<10)q.end=+f.end.value
    if(f.next.value){
     if(+f.nextStart.value<=+f.end.value)throw Error('Choose a next start after the last season.')
     q.next=build(true)
    }
   }
   ctx.updateCell(q,all)
  }catch(err){form.querySelector('[role=alert]').textContent=err.message}
 }
}
function methods(ctx){
 const ref=(url,label)=>`<a target="_blank" rel="noopener noreferrer" href="${url}">${label}</a>`
 return `<section class="methods"><h3>Reading a mixed planting</h3>
 <p>Each square holds one planting at a time. The calendar can switch a planting once after the final season. Established ʻulu stays in place unless a storm removes it or you edit it. A successor has its own age, light, costs and pruning rule.</p>
 <p>These are example inputs for comparing designs. The pin checks long-term rainfall, elevation and drainage. ʻUlu uses the Site view’s 60–157 inches of rain and 1,500 ft elevation screen. Other species use illustrative ranges. Field checks carry no automatic yield penalty. Check water access independently for every loʻi. The design approach draws on ${ref('https://www.agroforestryx.com/','AgroforestryX')} and the ${ref('https://ulu.coop/ulu-primer-cocrops','Co-op interplanting primer')}. The maps, curves and parameters here are original scenarios.</p>
 <div class="budScroll"><table><thead><tr><th>Species</th><th>Layer</th><th>Height × width (m)</th><th>Age</th><th>Exponent</th><th>Sun h</th><th>Rain mm/yr</th><th>Max m ASL</th><th>Drainage</th></tr></thead><tbody>
 ${Object.entries(specs).filter(([k])=>k!=='path').map(([k,s])=>`<tr><td>${names[k]}</td><td>${layers[s.layer]}</td><td>${k==='ulu'?fmt(6.5*(.1+.9*ctx.state.settings.width/8),1)+' × '+ctx.state.settings.width:s.height+' × '+s.width}</td><td>${s.mature}</td><td>${k==='ulu'?'Linear':s.curve}</td><td>${s.sun}</td><td>${k==='kalo'?'Flowing water':s.rain.map(Math.round).join('–')}</td><td>${Math.round(s.elev)}</td><td>${s.drain?'Check poor':'Verify'}</td></tr>`).join('')}</tbody></table></div>
 <h3>Growth and cutting</h3>
 <p>Reference size is multiplied by the age fraction raised to the listed exponent, up to mature size. ʻUlu diameter uses 9.5% plus 9.05 percentage points per year. Its height in metres is 6.5 × (0.1 + 0.9 × diameter / 8). Beds occupy a 4 m square. The model counts overlapping crowns in the same layer and samples the union of all crowns on a 25 cm grid.</p>
 <p>Inspect a tree on schedule. If either trigger is reached, cap both dimensions at the targets. The difference from the reference shrinks by a third each year. The selected yield penalty halves the next year and then expires. A new cut restarts it. Cutting changes each crown’s height and width before shade and wind calculations. See the ${ref('https://ulu.coop/pruning','Co-op pruning guidance')}. These responses and labor rates are assumptions.</p>
 <h3>Sun and exposure</h3>
 <p>At ${ctx.data[ctx.plan][0].light.lat.toFixed(2)}° N ${ctx.state.field.weather.pin?'from the pin':'by default'}, rays follow solar time at 30-minute steps on the 15th of each month, using approximate declination and ${ref('https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF','NOAA solar geometry')}. Sun shows ground-level direct hours at the centre of each square. Plant checks use the top of the crop. The annual view weights months equally.</p>
 <p>Crowns are opaque ellipsoids spanning the upper 70% of a plant, or 32% for niu. The light model assumes flat ground and clear skies and excludes edge barriers and off-plot shadows. Co-crop harvest uses the fraction of target hours reached, up to 100%. The ʻulu benchmark stays independent of light. Only ʻulu receives simulated wind injury. All standing crowns can shelter it. Storm-year light uses pre-impact crowns. From the next year, other crops can gain light after a loss. A surviving injured tree keeps its modeled shade while its yield recovers.</p>
 <p>Equipment checks use a centred strip of the selected width through each 5 m lane. Touching sides form routes to a field edge. A crown above the strip prompts inspection. Verify gates, headroom, slope and turning space separately. Paddocks exclude lanes, beds and companion plants.</p>
 ${ecologyGuide()}${budgetGuide()}</section>`
}

function printed(ctx){
 const {state,data,plan,year}=ctx,rows=data[plan],a=rows[year-1],l=state.field.layouts[plan]
 const b=budgetYears(ctx,plan),yr=b[year-1],work=tasks(rows)
 const addresses=state.plans[plan].flatMap((p,i)=>p?[{...p,...cells[i]}]:[])
 const stock=nursery(ctx,plan).filter(d=>d.year===year)
 const cuts=work[year-1].cut
 return `<article class="printPage"><h2>ʻUlu Grove · Layout ${'AB'[plan]} · Year ${year}</h2>
 <p>${yr.calendar} · 40 × 30 m · North up · 5 m grid · Bright edges show ${l.height} m windbreaks.</p>
 <div class="sheetGrid"><div>${fieldMap(a.details,l,false)}${legend(a.details)}</div>
 <div><h3>Field work</h3>
 <p>${a.trees} ʻulu · ${a.beds} beds · ${fmt(a.open)} m² open beds · ${a.paths*25} m² lanes</p>
 <p>Prune ${cuts.map(d=>d.label).join(', ')||'none'}.<br>Storm losses at ${a.outcomes?.map((o,i)=>o?.lost?cells[i].label:'').filter(Boolean).join(', ')||'no positions this year'}.</p>
 <h3>Planting stock</h3><p>${stock.map(d=>`${names[d.kind]||'Windbreak'} × ${d.count} ${d.unit}`).join(' · ')||'No new stock.'}</p>
 <p>Check slope, equipment access and loʻi water before planting. Verify stock and labor locally.</p></div></div>
 <h3>Annual field plan</h3>
 <table><thead><tr><th>Year</th><th>ʻUlu lb</th><th>Prune</th><th>Labor h</th><th>Sales $</th><th>Cost $</th><th>Net $</th><th>Balance $</th></tr></thead>
 <tbody>${b.map((v,j)=>`<tr><td>${v.calendar}</td>${[rows[j].lb,work[j].cut.length,v.hours,v.revenue,v.cost,v.net,v.cumulative].map(n=>`<td>${fmt(n)}</td>`).join('')}</tr>`).join('')}</tbody></table>
 <p>Planning scenario · ${state.field.weather.apply?'Storm in year '+state.field.weather.apply:'No storm'} · ${state.budget?'Plan':'Example'} rates. Verify costs and yields. The map uses planting positions before any storm that year. Crown sizes are approximate.</p></article>
 <article class="printPage"><h2>Field positions · Layout ${'AB'[plan]}</h2>
 <p>Measure east and south from the northwest corner to the centre of each square. All distances are in metres. The schedule is the original planting plan. The active column reflects storm replacements and gaps in year ${year}.</p>
 <table><thead><tr><th>Cell</th><th>East</th><th>South</th><th>Planned sequence</th><th>Active Y${year}</th><th>Height × width</th><th>Sun h</th></tr></thead><tbody>
 ${addresses.map(t=>{
  const d=a.details[t.id]
  return `<tr><td>${t.label}</td><td>${t.x+20}</td><td>${t.z+15}</td><td>${names[t.kind]} Y${t.start}${t.end?'–'+t.end:''}${t.next?' / '+names[t.next.kind]+' Y'+t.next.start:''}</td><td>${names[d?.kind]||'Open'}</td><td>${d?.kind==='path'?'5 m lane':d?fmt(d.height,1)+' × '+fmt(2*d.radius,1):'–'}</td><td>${d?fmt(d.sun,1):'–'}</td></tr>`
 }).join('')}</tbody></table></article>`
}
export function plannerHTML(ctx){
 const {tab,year,plan}=ctx
 const inner=tab==='cell'?editor(ctx):tab==='design'?design(ctx):tab==='ecology'?ecologyHTML(ctx):tab==='work'?calendar(ctx):tab==='methods'?methods(ctx):tab==='print'?`<div class="planActions"><button class="btn lime" id="printPlan">Print or save PDF</button><button class="btn" id="positions">Positions CSV</button></div><div id="sheet">${printed(ctx)}</div>`:budgetHTML(ctx)
 return `<div id="planner">
 <div class="planHeader"><h2>Farm plan</h2>
 <select id="planLayout" aria-label="Farm layout">${[0,1].map(i=>option(i,'Layout '+'AB'[i],plan)).join('')}</select><select id="planYear" aria-label="Farm year">${yearOptions(year)}</select>
 <button class="close" data-action="close" aria-label="Close farm plan">${ctx.ic('x')}</button></div>
 <div class="planTabs">${Object.entries(tabs).map(([k,v])=>`<button data-view="${k}" aria-pressed="${tab===k}" class="${tab===k?'on':''}">${v}</button>`).join('')}</div>
 <div id="planContent">${inner}</div></div>`
}
export function bindPlanner(root,ctx){
 const {tab,plan,year,state}=ctx
 const find=k=>root.querySelector('#'+k)
 for(const b of root.querySelectorAll('[data-view]'))b.onclick=()=>ctx.open(b.dataset.view)
 for(const b of root.querySelectorAll('[data-cell]'))b.onclick=()=>ctx.open('cell',+b.dataset.cell)
 for(const b of root.querySelectorAll('[data-go-year]'))b.onclick=()=>ctx.switch(plan,+b.dataset.goYear)
 find('planLayout').onchange=e=>ctx.switch(+e.target.value,year)
 find('planYear').onchange=e=>ctx.switch(plan,+e.target.value)
 if(tab==='design'){
  const a=ctx.data[plan][year-1]
  find('laneReadout').onchange=e=>{
   laneWidth=+e.target.value
   find('laneReadout').innerHTML=laneReadout(a)
  }
  root.querySelector('[data-sunmap]').onclick=ctx.sun
  root.querySelector('[data-planundo]').onclick=ctx.undo
  templatePreview(root,ctx)
  find('template').onchange=e=>{selected=+e.target.value;templatePreview(root,ctx)}
  find('useTemplate').onclick=()=>ctx.commit(s=>applyDesign(s,plan,selected))
  find('fillSpace').onsubmit=e=>{
   e.preventDefault()
   const form=e.target,f=form.elements,ids=[]
   for(let r=+f.r.value-1;r<6;r+=+f.rows.value)for(let c=+f.c.value;c<8;c+=+f.cols.value)if(!state.plans[plan][r*8+c])ids.push(r*8+c)
   if(ids.length<+f.count.value){
    form.querySelector('[role=status]').textContent='Only '+ids.length+' empty squares fit. Reduce the count or spacing.'
    return
   }
   ctx.commit(s=>{
    for(const id of ids.slice(0,+f.count.value))s.plans[plan][id]=entry(f.kind.value,+f.start.value)
   })
  }
 }
 if(tab==='cell')bindEditor(root,ctx)
 if(tab==='ecology')bindEcology(root,ctx)
 if(['budget','nursery','coop'].includes(tab))bindBudget(root,ctx)
 if(tab==='print'){
  find('printPlan').onclick=()=>window.print()
  find('positions').onclick=()=>{
   const csv=[['layout','year','cell','east_m','south_m','active','age_yr','height_m','diameter_m','sun_h','pruned','ulu_lb','storm_lost']]
   for(const a of ctx.data[plan])for(const c of cells){
    const d=a.details[c.id]
    csv.push(['AB'[plan],a.year,c.label,c.x+20,c.z+15,d?.kind||'',d?.age??'',d&&d.kind!=='path'?d.height.toFixed(2):'',d&&d.kind!=='path'?(d.radius*2).toFixed(2):'',d?.sun.toFixed(2)??'',d?.pruned??'',d?.lb?.toFixed(2)??'',a.outcomes?.[c.id]?.lost??''])
   }
   ctx.save('grove-positions-'+('AB'[plan])+'.csv',csv.map(r=>r.join(',')).join('\r\n'),'text/csv')
  }
 }
}
export function sunLegend(a,month,id){
 const m=month<0?a.light:a.light.seasons[month],t=a.details[id]
 const description=id<0?'Select a square for hours.':`${cells[id].label} · ${fmt(m.ground[id],1)} h ground${t&&t.kind!=='path'?`<br>${names[t.kind]} · ${fmt(month<0?t.sun:m.top[id],1)} h at top · ${specs[t.kind].sun} h target`:''}`
 return `<label class="row">Direct sun<select id="solarMonth">${option(-1,'Annual mean',month)}${monthOptions(month)}</select></label>
 <div class="sunScale"></div><div class="row"><span>0 h</span><span>${fmt(m.hours,1)} h daylight</span></div>
 <div aria-live="polite" id="sunReading">${description}</div>
 <button data-action="methods">How light is calculated</button>`
}
