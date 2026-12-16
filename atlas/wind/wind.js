// UH Mānoa / PacIOOS WRF 10 m winds. See README.md and prepare.py.
import grid from './wind.json' with { type: 'json' }

const unpack = str => new DataView(Uint8Array.from(atob(str), c => c.charCodeAt(0)).buffer)
const summaries = unpack(grid.summaries)
const storms = grid.storms.map(unpack)
const count = Object.values(grid.samples).reduce((s,n) => s+n, 0)
const memo = new Map()

// Return the nearest cell in the clipped WRF grid. The map layer applies its
// own land mask. Coastal pins may have a cell center just offshore.
function index(lat,lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return -1
  const i = Math.round((lat-18.79)/.055), j = Math.round((lon+156.13)/.06)
  return i<0 || i>=30 || j<0 || j>=25 ? -1 : i*25+j
}

export function wind(lat,lon) {
  const k = index(lat,lon)
  if (k<0) return null
  if (memo.has(k)) return memo.get(k)
  const word = i => summaries.getUint16((k*34+i)*2, true)
  function rose(offset) {
    const counts = Array.from({length:8}, (_,i) => word(offset+i))
    const n = counts.reduce((s,v) => s+v,0)
    const frequencies = counts.map(v => n ? Math.round(v*1000/n)/10 : 0)
    const high = Math.max(...counts)
    const i = counts.indexOf(high)
    const tied = !n || counts.lastIndexOf(high)!==i
    return {frequencies:Object.freeze(frequencies), n, from:tied?null:i*45,
      share:frequencies[i], speed:tied?null:word(offset+8+i)/100}
  }
  const all = rose(2), top = rose(18)
  const result = Object.freeze({
    lat:(18790+Math.floor(k/25)*55)/1000, lon:(-156130+(k%25)*60)/1000,
    speed:word(0)/100, p90:word(1)/100, count,
    from:all.from, share:all.share, rose:all.frequencies, sectorSpeed:all.speed,
    strongFrom:top.from, strongShare:top.share, strongRose:top.frequencies,
    strongSpeed:top.speed, strongCount:top.n, calmCount:count-all.n
  })
  memo.set(k,result)
  return result
}

// Returns the same shape as the main planner's meteorological wind series.
// Horizontal vector components are eastward and northward in m/s, rounded
// to 0.01 m/s. Keep gust and rain null because these layers only supply wind.
export function windEvent(lat,lon,event) {
  const k = index(lat,lon)
  if (k<0 || (event!==0 && event!==1)) return null
  const time = Date.parse(grid.days[event]+'T00:00:00Z')
  return Array.from({length:24}, (_,i) => {
    const offset = (k*24+i)*4
    const u = storms[event].getInt16(offset,true)/100
    const v = storms[event].getInt16(offset+2,true)/100
    const kt = Math.hypot(u,v)*3600/1852
    const from = kt ? (Math.atan2(-u,-v)*180/Math.PI+360)%360 : null
    return {utc:time+i*3600000, kt, from, gust:null, mm:null}
  })
}
