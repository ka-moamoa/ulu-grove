import grid from './soil.json' with {type:'json'}

// One arcsecond per cell. Keep run data compressed until a row is read.
const decoded = []
export function soil(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  const x = Math.floor((lon - grid.west) * grid.scale)
  const y = Math.floor((grid.north - lat) * grid.scale)
  if (x < 0 || x >= grid.width || y < 0 || y >= grid.rows.length) return null
  const row = decoded[y] ??= atob(grid.rows[y])
  let lo = 0, hi = row.length / 3 - 1
  // (exclusive end column << 10) | map unit index, little endian
  while (lo < hi) {
    const m = (lo + hi) >> 1
    const end = (row.charCodeAt(3*m+2) << 6) | (row.charCodeAt(3*m+1) >> 2)
    if (x < end) hi = m
    else lo = m + 1
  }
  return grid.units[row.charCodeAt(3*lo) | ((row.charCodeAt(3*lo+1) & 3) << 8)]
}
