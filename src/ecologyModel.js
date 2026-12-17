import {specs,layers} from './species.js'

// Names here describe the palette only. Each planted crop type represents one
// taxon, including a single Musa group and a single group for all ʻulu labels.
export const woodyGenera={
 ulu:'Artocarpus',niu:'Cocos',koa:'Acacia',avocado:'Persea',
 cacao:'Theobroma',noni:'Morinda',ki:'Cordyline',aalii:'Dodonaea'
}
const native=['koa','aalii']
const pollinator=['koa','aalii','avocado','niu','ulu','cacao','cover']
const nitrogen=['koa','cover']
const ground=['cover','uala']
const area=40*30
export const acres=area/4046.8564224
export const layerNames=layers
export const objectives={
 food:{title:'Food production',measure:'ʻUlu harvested',unit:'lb',field:'ulu_lb',
  note:'The orchard model supplies annual ʻulu harvest after setbacks, pruning and storm losses. Co-crops have separate harvest units and stay out of this total.'},
 storm:{title:'Storm resilience',measure:'ʻUlu harvest retained',unit:'%',field:'ulu_retained_after_storm_pct',
  note:'Harvest from the storm year onward divided by the same years without the storm. Each plan has its own baseline. Years before the storm or with no baseline crop have no annual ratio.'},
 native:{title:'Native diversity',measure:'Native species',unit:'',field:'native_species',
  note:'Count koa and ʻaʻaliʻi once each, regardless of how many you plant. Track native plant abundance separately under the NRCS review.'},
 pollination:{title:'Pollinator habitat',measure:'Potential flower sources',unit:'',field:'pollinator_taxa',
  note:'Count koa, ʻaʻaliʻi, avocado, niu, ʻulu, cacao and white clover once per species present. This short list tracks planting potential. Check bloom timing, nesting sites and mowing in the field.'},
 nitrogen:{title:'Nitrogen fixation',measure:'Cells with legumes',unit:'',field:'legume_cells',
  note:'Count one cell per koa or white clover planting. Nitrogen inputs depend on establishment, soil conditions and root bacteria.'},
 soil:{title:'Soil regeneration',measure:'Cells with continuous roots',unit:'%',field:'persistent_root_cells_pct',
  note:'Share of all 48 positions that keep the same tree, shrub or white clover from last year. A gap or replant resets continuity. The first comparison is in year 2.'},
 erosion:{title:'Erosion control',measure:'Groundcover beds',unit:'m²',field:'groundcover_bed_m2',
  note:'Each ʻuala or white clover bed reserves 16 m² for low cover. Check seasonal bare soil, actual cover and runoff paths on site. Loʻi kalo uses a separate water system.'},
 carbon:{title:'Carbon storage',measure:'Woody crown cover',unit:'%',field:'woody_crown_cover_pct',
  note:'Crown cover tracks the footprint of growing trees and shrubs. Estimating carbon sequestration requires biomass, wood density and soil measurements. No carbon units or credits are calculated.'}
}
export const maxSpecies=Object.keys(specs).filter(k=>k!=='path').length
export function cleanEcology(raw){
 if(raw===undefined)return {goal:'food',species:0,layers:0}
 const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||
    typeof raw.goal!=='string'||!Object.hasOwn(objectives,raw.goal)||
    !valid(raw.species,maxSpecies)||!valid(raw.layers,layerNames.length))
  throw Error('Invalid ecology goals. Choose an unmodified plan file.')
 return {goal:raw.goal,species:raw.species,layers:raw.layers}
}
const count=(arr,fn)=>arr.filter(fn).length
const sum=(arr,fn)=>arr.reduce((total,item)=>total+fn(item),0)
const groupCount=(arr,fn)=>new Set(arr.map(fn)).size
const layer=d=>specs[d.kind].layer
const upper=d=>layer(d)>=3
const isNative=d=>native.includes(d.kind)
const genus=d=>woodyGenera[d.kind]
const rooted=k=>Object.hasOwn(woodyGenera,k)||k==='cover'
const percentage=(n,d)=>d?100*n/d:null
const block=(id,columns)=>Math.floor(id/(8*2))*(8/columns)+Math.floor(id%8/columns)

// 25 cm samples clipped to the 40 x 30 m plot. Rasterizing one crown at a
// time keeps overlapping trees from counting twice or spilling over fences.
function woodyCover(stems){
 const covered=new Uint8Array(160*120)
 let n=0
 for(const tree of stems){
  const x=4*(tree.x+20),z=4*(tree.z+15),r=4*tree.radius
  for(let i=Math.max(0,Math.floor(x-r));i<Math.min(160,x+r);i++){
   const side=(i+.5-x)**2
   for(let j=Math.max(0,Math.floor(z-r));j<Math.min(120,z+r);j++){
    if(side+(j+.5-z)**2>=r*r||covered[j*160+i])continue
    covered[j*160+i]=1
    n++
   }
  }
 }
 return percentage(n,covered.length)
}

// A field review still needs to consider diagonal rows, actual spacing and
// intended use. This only screens same-kind, edge-connected groups.
function largestGroup(plants){
 const remaining=new Map(plants.map(p=>[p.id,p.kind]))
 let max=0
 for(const [id,kind] of remaining){
  const group=[id]
  remaining.delete(id)
  for(const cell of group){
   const links=[cell-8,cell+8]
   if(cell%8)links.push(cell-1)
   if(cell%8!==7)links.push(cell+1)
   for(const j of links)if(remaining.get(j)===kind){
    remaining.delete(j)
    group.push(j)
   }
  }
  max=Math.max(max,group.length)
 }
 return max
}

function snapshot(a,previous,storm){
 const plants=a.details.filter(d=>d&&d.kind!=='path'&&!a.outcomes?.[d.id]?.lost)
 const species=[...new Set(plants.map(d=>d.kind))]
 const stems=plants.filter(d=>Object.hasOwn(woodyGenera,d.kind))
 const over=stems.filter(upper),under=stems.filter(d=>!upper(d))
 const nativeStems=count(stems,isNative)
 const layers=[...new Set(plants.map(layer))].sort()
 const blocks=Array.from({length:6},()=>new Set())
 const squares=Array.from({length:12},()=>new Set())
 for(const d of stems){
  blocks[block(d.id,4)].add(layer(d))
  squares[block(d.id,2)].add(d.kind)
 }
 return {
  year:a.year,food:a.lb,base:a.base,
  storm:storm&&a.year>=storm?percentage(a.lb,a.base):null,
  native:count(species,k=>native.includes(k)),
  pollination:count(species,k=>pollinator.includes(k)),
  nitrogen:count(plants,d=>nitrogen.includes(d.kind)),
  soil:previous?percentage(count(plants,d=>rooted(d.kind)&&d.age>1&&
    !previous.outcomes?.[d.id]?.lost&&previous.details[d.id]?.kind===d.kind),48):null,
  erosion:16*count(plants,d=>ground.includes(d.kind)),
  carbon:woodyCover(stems),species,layers,
  stems:stems.length,over:over.length,under:under.length,
  genera:groupCount(stems,genus),upperGenera:groupCount(over,genus),lowerGenera:groupCount(under,genus),
  nativeStems,nativePct:percentage(nativeStems,stems.length),
  productPct:percentage(stems.length-nativeStems,stems.length),
  overGroup:largestGroup(over.filter(d=>!isNative(d))),
  underGroup:largestGroup(under.filter(d=>!isNative(d))),
  blocks:count(blocks,b=>b.size>=2),richest:Math.max(...squares.map(b=>b.size))
 }
}

export function ecologyReport(data,storm=0){
 return data.map(rows=>{
  const years=rows.map((row,i)=>snapshot(row,rows[i-1],storm))
  const totals={}
  for(const goal of Object.keys(objectives)){
   const values=years.filter(a=>a[goal]!=null)
   totals[goal]=values.length?sum(values,a=>a[goal])/values.length:null
  }
  totals.food=sum(years,a=>a.food)
  const affected=storm?years.filter(a=>a.year>=storm):[]
  totals.storm=percentage(sum(affected,a=>a.food),sum(affected,a=>a.base))
  return {years,totals}
 })
}

export function goalProgress(years,{species,layers}){
 if(!species&&!layers)return null
 const hits=years.filter(a=>a.species.length>=species&&a.layers.length>=layers)
 return {met:hits.length,first:hits[0]?.year??null}
}

export function ecologyCSV(report,settings){
 const goals=Object.keys(objectives)
 const header=['layout','year','priority','species_goal','strata_goal',...goals.map(k=>objectives[k].field),
  'ulu_no_storm_lb','species_count','plant_types','strata_count','strata','woody_stems','overstory_stems',
  'understory_stems','woody_genera','overstory_genera','understory_genera','native_stems','native_stems_pct',
  'possible_nonnative_product_pct','largest_overstory_product_group','largest_understory_product_group',
  'blocks_with_2_woody_layers_of_6','max_woody_taxa_in_100m2']
 const rows=report.flatMap(({years},i)=>years.map(a=>[
  'AB'[i],a.year,settings.goal,settings.species||'',settings.layers||'',...goals.map(k=>a[k]),
  a.base,a.species.length,a.species.join('|'),a.layers.length,a.layers.map(l=>layerNames[l]).join('|'),
  a.stems,a.over,a.under,a.genera,a.upperGenera,a.lowerGenera,a.nativeStems,a.nativePct,a.productPct,
  a.overGroup,a.underGroup,a.blocks,a.richest
 ]))
 return [header,...rows].map(r=>r.map(n=>typeof n==='number'?+n.toFixed(4):n).join(',')).join('\r\n')
}
