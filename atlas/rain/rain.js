// Mean 1978–2007 precipitation and standard error from the UH Rainfall Atlas.
// Reproduction and distribution for noncommercial use with attribution. See README.md.
import encoded from './grid.js'

export const rainCredit = 'Giambelluca, T.W., Q. Chen, A.G. Frazier, J.P. Price, Y.-L. Chen, P.-S. Chu, J.K. Eischeid, and D.M. Delparte, 2013: Online Rainfall Atlas of Hawai‘i. Bull. Amer. Meteor. Soc. 94, 313–316, doi: 10.1175/BAMS-D-11-00228.1.'
const cols=700, rows=660, west=-156.243, south=18.849, step=.00225
let atlas

function unpack(){
 const bytes=atob(encoded)
 const index=new Uint32Array(cols*rows)
 const tags=new Uint8Array(cols*rows)
 let offset=0,count=0,p=0
 // Every run spans consecutive cells with the same driest and wettest months.
 // Zero tags are outside the mask. Index zero is reserved for a missing neighbor.
 while(p<index.length){
  const n=bytes.charCodeAt(offset++)+256*bytes.charCodeAt(offset++)
  const tag=bytes.charCodeAt(offset++)
  if(!n||p+n>index.length)throw Error('Invalid rainfall mask')
  if(tag)for(let i=p;i<p+n;i++){index[i]=++count;tags[i]=tag}
  p+=n
 }
 const layers=[]
 let pos=8*offset
 function bit(){const i=pos++;return bytes.charCodeAt(i>>3)>>(7-(i&7))&1}
 function delta(){
  if(!bit())return 0
  if(!bit())return -1
  if(!bit())return 1
  let size=0,n=1
  while(!bit())if(++size>16)throw Error('Invalid rainfall data')
  while(size-->0)n=n*2+bit()
  n+=2
  return (n&1)?-(n+1)/2:n/2
 }
 for(let k=0;k<14;k++){
  const field=new Uint16Array(count+1)
  for(let i=0;i<index.length;i++){
   const id=index[i]
   if(!id)continue
   const left=i%cols?field[index[i-1]]:0
   const up=i>=cols?field[index[i-cols]]:0
   const diagonal=left&&up?field[index[i-cols-1]]:0
   field[id]=(diagonal?left+up-diagonal:Math.max(left,up))+delta()
  }
  layers.push(field)
  pos=Math.ceil(pos/8)*8
 }
 if(pos!==8*bytes.length)throw Error('Incomplete rainfall data')
 return {index,tags,layers}
}

function cell(lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon))return -1
 const col=Math.floor((lon-west)/step+1e-10)
 const row=rows-1-Math.floor((lat-south)/step+1e-10)
 if(col<0||col>=cols||row<0||row>=rows)return -1
 atlas??=unpack()
 return row*cols+col
}

// Fast scalar lookup for a map or legend. Null means the cell lies outside Atlas coverage.
export function annualRain(lat,lon){
 const i=cell(lat,lon)
 return i<0?null:atlas.layers[0][atlas.index[i]]||null
}

// Monthly values run January to December. dryMonth and wetMonth use 1–12.
// All quantities are in mm. Error is the mapped standard error of the annual mean.
export function rain(lat,lon){
 const i=cell(lat,lon)
 if(i<0||!atlas.index[i])return null
 const {layers,index,tags}=atlas,id=index[i]
 const dryMonth=tags[i]>>4,wetMonth=tags[i]&15
 return {
  annual:layers[0][id],error:layers[1][id],
  dryMonth,driest:layers[1+dryMonth][id],wetMonth,wettest:layers[1+wetMonth][id],
  monthly:layers.slice(2).map(layer=>layer[id])
 }
}
