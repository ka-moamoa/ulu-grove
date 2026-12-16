// One position controls the 3D field and playhead. Annual results stay on
// the last reached snapshot. The animation never writes to either model.
export const yearMs=3000
export const rates=[0.25,0.5,1,2,4]
// Insert a six-second close-up at the chosen annual snapshot. Wall time
// moves forward here while tree ages and the year marker stay fixed.
export const stormMs=6000
export const durationMs=9*yearMs+stormMs
export function trialFrame(ms,stormYear){
 const hit=(stormYear-1)*yearMs
 // Match snapshot's boundary rounding without skipping the storm on a fractional frame.
 const t=Math.abs(ms-hit)<1e-6?hit:Math.abs(ms-hit-stormMs)<1e-6?hit+stormMs:Math.max(0,Math.min(ms,durationMs))
 if(t>=hit&&t<hit+stormMs)return {year:stormYear,phase:0,progress:(t-hit)/stormMs}
 return {...snapshot(1+(t-(t>=hit?stormMs:0))/yearMs),progress:null}
}
export function trialTime(position,stormYear){
 return (position-1)*yearMs+(position>=stormYear?stormMs:0)
}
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
