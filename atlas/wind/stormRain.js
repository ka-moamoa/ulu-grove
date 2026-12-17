import data from './stormRain.json' with {type:'json'}

const grids=data.tenths.map(s=>new DataView(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer))

// Same nearest cell and UTC event index as windEvent. The estimate uses
// only the preceding 24 hourly WRF rates. See RAIN.md for data limitations.
export function stormRain(lat,lon,event,hour){
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||(event!==0&&event!==1)||
     !Number.isInteger(hour)||hour<0||hour>=24)return null
  const i=Math.round((lat-18.79)/.055),j=Math.round((lon+156.13)/.06)
  if(i<0||i>=30||j<0||j>=25)return null
  const value=grids[event].getUint16(2*((i*25+j)*24+hour),true)
  return value===data.missing?null:value/10
}
