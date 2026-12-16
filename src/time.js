// One position controls the 3D field and playhead. Annual results stay on
// the last reached snapshot. The animation never writes to either model.
export const yearMs=3000
export const rates=[0.25,0.5,1,2,4]
export function advance(position,elapsedMs,rate){
 return Math.min(10,position+Math.max(0,elapsedMs)*rate/yearMs)
}
export function snapshot(position){
 // Repeated frame deltas can land a few floating-point units shy of an
 // annual boundary. Keep the number, chart and model on the same year.
 const whole=Math.round(position)
 const t=Math.min(10,Math.max(1,Math.abs(position-whole)<1e-10?whole:position))
 return {year:Math.floor(t),phase:t-Math.floor(t)}
}
export function stepYear(position,key){
 switch(key){
  case 'Home': return 1
  case 'End': return 10
  case 'ArrowLeft': case 'ArrowDown': return Math.max(1,Math.ceil(position)-1)
  case 'ArrowRight': case 'ArrowUp': return Math.min(10,Math.floor(position)+1)
  default: return null
 }
}
