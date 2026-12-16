import {wind} from '../atlas/wind/wind.js'
import {entry,cells} from './model.js'
import {compass,card} from './fieldwork.js'

// General area shortcuts, not the coordinates of participating farms.
export const places=[
 ['Hilo',19.7013,-155.1054],['Kailua-Kona',19.643,-155.98],['Waimea',20.022,-155.666],
 ['Hāwī',20.236,-155.834],['Honokaʻa',20.078,-155.465],['Pāhoa',19.498,-154.95],
 ['Nāʻālehu',19.064,-155.583],['Volcano',19.433,-155.235],['Captain Cook',19.494,-155.917],
 ['Pepeʻekeo',19.835,-155.106],['Kealakekua',19.521,-155.922],['Kapaʻau',20.23,-155.8],
 ['Waikoloa',19.941,-155.793],['Keaʻau',19.622,-155.04],['Pāhala',19.205,-155.479],
 ['Laupāhoehoe',19.983,-155.24],['Mountain View',19.555,-155.109],['Hōnaunau',19.448,-155.887],
 ['Kawaihae',20.04,-155.825],['Holualoa',19.622,-155.949],['Kurtistown',19.59,-155.069],
 ['Ocean View',19.06,-155.756],['Honomū',19.872,-155.119],['Puakō',19.966,-155.841]
]
export const initialPin={lat:19.69,lon:-155.13}
export const coord=({lat,lon})=>lat.toFixed(5)+', '+lon.toFixed(5)
export const distance=(a,b)=>Math.hypot((a.lat-b.lat)*110.7,(a.lon-b.lon)*104.9)
export function near(pin){
 const refs=places.map(([name,lat,lon])=>({name,d:distance(pin,{lat,lon})})).sort((a,b)=>a.d-b.d)
 return refs[0].d<15?refs[0].name+' area':'Hawaiʻi Island'
}
export function parseCoords(s){
 const m=s.trim().toUpperCase().match(/^([+\-]?\d+(?:\.\d+)?)\s*°?\s*N?\s*[, ]\s*([+\-]?\d+(?:\.\d+)?)\s*°?\s*W?$/)
 if(!m)return null
 return {lat:+m[1],lon:-Math.abs(Number(m[2]))}
}
// Bearings run clockwise from true north. This proposal can only follow one
// of the editor's four 5 m lattice axes, not a surveyed contour.
export function rowAxis(aspect){
 if(aspect==null)return null
 return Math.round(((aspect+90)%180)/45)%4
}
export const axisNames=['N–S','NE–SW','E–W','NW–SE']
export function edgesFor(from){
 if(from==null)return [0,0,0,0]
 const i=Math.round(from/45)%8
 return compass.map((_,j)=>Number(Math.min(Math.abs(i-2*j),8-Math.abs(i-2*j))<=1))
}
export const edgeNames=edges=>edges.map((e,i)=>e?compass[i]:'').filter(Boolean).join(' + ')||'No clear sector'
export function lookup(atlas,pin){
 if(!pin)return null
 const {lat,lon}=pin,t=atlas.terrain(lat,lon)
 if(!t)return null
 const s=atlas.soil(lat,lon),r=atlas.rain(lat,lon),w=wind(lat,lon)
 const boundary=!!s&&[-1,0,1].some(y=>[-1,0,1].some(x=>atlas.soil(lat+y/3600,lon+x/3600)?.mukey!==s.mukey))
 const axis=rowAxis(t.aspect)
 const high=t.z>1500*.3048,dry=r&&r.annual<60*25.4,wet=r&&r.annual>157*25.4
 const poor=s?.drainage?.toLowerCase().includes('poorly')||false
 const rock=s?.bedrockCm!=null&&s.bedrockCm<30
 const water=/^water\b/i.test(s?.name||'')
 const flags=[
  high?'Above the Co-op’s preferred 1,500 ft elevation. Check temperatures and nearby fruiting trees before using the harvest benchmark.':'',
  dry?'Below 60 in/yr. Plan establishment water before committing to the number of trees.':'',
  wet?'Above 157 in/yr. Walk the block after rain and check ponding.':'',
  water?'Mapped water. Check the pin before laying out rows.':'',
  poor?'Survey suggests slow drainage. Check rooting zones after rain.':'',
  rock?'Some mapped components have shallow rock. Probe soil depth at tree positions.':''
 ].filter(Boolean)
 if(!s||!r||!w)flags.push('Some layers are missing at this pin. Verify locally.')
 const weatherEdge=edgesFor(w?.strongFrom)
 return {pin,t,s,r,w,high,wet,dry,poor,rock,water,boundary,axis,weatherEdge,flags,name:near(pin)}
}
export const windLabel=bearing=>bearing==null?'mixed':card(bearing)
// Trial layout for comparison. 10 m on straight rows and 10.6 m between
// diagonal rows, 14.1 m along them. Offset open strips for co-crop beds remain inspectable.
export function proposal(p){
 const axis=p.axis??2
 const trees=[],beds=[]
 for(const {r,c,id} of cells){
  const x=axis===0?r:c,y=axis===0?c:r
  if(axis%2===0){
   if(x%2===Math.floor(y/2)%2&&!(y%2))trees.push(id)
   if(y%2&&x%2===Math.floor(y/2)%2)beds.push(id)
  }else{
   const u=axis===1?r:5-r
   const row=Math.floor((u+c)/3)
   if((u+c)%3===0&&c%2===row%2)trees.push(id)
   if((u+c)%3===1&&c%2!==(row%2))beds.push(id)
  }
 }
 const plan=Array(48).fill(null)
 for(const i of trees)plan[i]=entry('ulu')
 for(const i of beds)plan[i]=entry('uala')
 return {plan,trees:trees.length,beds:beds.length}
}
