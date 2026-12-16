import {eventOptions,pointFor,sites} from './fieldwork.js'

export const sequence=(n,first=1)=>Array.from({length:n},(_,i)=>first+i)
export const select=(label,key,values,now,first=0)=>`<label>${label}<select name="${key}">${values.map((v,i)=>`<option value="${i+first}"${now===i+first?' selected':''}>${v}</option>`).join('')}</select></label>`
export const num=(label,key,value,max,min=0)=>`<label>${label}<input name="${key}" type="number" value="${value}" min="${min}" max="${max}" step="1" required></label>`

export function windFields(w,extra=''){
 return ` <div class="rcFields">
  ${select('Event','event',eventOptions(w),w.event)}
  <div data-source="3">${num('Speed (kt)','speed',w.speed,120)+num('From (degrees)','bearing',w.bearing,360)}</div>
  <div data-source="0,1">${select('Station','station',sites.map(s=>s.name),w.station)}</div>
  <div data-source="2">${select('Regional grid','grid',['Near station',...sequence(4).map(grid=>{const p=pointFor({grid});return p.lat+'°N '+Math.abs(p.lon)+'°W'})],w.grid)+select('Simulation','member',sequence(4).map(i=>'Run '+i),w.member)}</div>
 </div>
 <p class="mini" id="rcSourceNote"></p>
 <details id="rcAssumptions"><summary>Loss and shelter assumptions</summary>
 <div class="rcFields">${num('Loss at 30 kt (%)','loss',w.loss,100)+num('Maximum wind reduction (%)','reduction',w.reduction,75)}</div>
 ${extra}
 <p class="mini">Survivors’ crop loss scales with wind speed squared. Each year removes an equal share of the original penalty. These rates are illustrative.</p>
 </details>
`
}
export function syncWind(form){
 const num=name=>Number(form.elements.namedItem(name).value)
  for(const group of form.querySelectorAll('[data-source]')){
   group.hidden=!group.dataset.source.split(',').includes(String(num('event')))
   for(const el of group.querySelectorAll('input,select'))el.disabled=group.hidden
  }
  const k=num('event')
  form.querySelector('#rcSourceNote').textContent=k===3?'A hypothetical wind from one direction. 90° is east.':k<2?'Archived airport observations. Playback uses reported winds and excludes gusts.':k===2?'A regional WeatherNext 2 Mini replay of Hone. Each cell spans about 100 km.':'Hourly UH / PacIOOS WRF forecasts at the pin, from a grid about 6 km across.'
}
export function readWind(form,previous){
 const fields=form.elements,num=name=>Number(fields.namedItem(name).value)
  const weather={...previous}
  for(const k of ['event','speed','bearing','station','grid','member','loss','reduction']){
   if(!fields.namedItem(k).disabled)weather[k]=num(k)
  }
 return weather
}
