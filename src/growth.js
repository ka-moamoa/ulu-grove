import {specs,canPrune} from './species.js'
export function plantAt(root,year){
 const p=root?.next&&root.next.start<=year?root.next:root
 return p&&p.start<=year&&year<=(p.end??10)?p:null
}
export function radius(age,width){
 return age<=0?0:width/2*Math.min(1,.095+.0905*age)
}
export function pruneDefaults(kind){
 const {height,width}=specs[kind]
 return {first:4,every:1,height:Math.max(1,Math.round(.55*height)),width:Math.max(1,Math.round(.6*width)),atHeight:Math.ceil(.7*height),atWidth:Math.ceil(.8*width),loss:15}
}
export function cleanPrune(kind,q){
 const out={}
 for(const [k,v] of Object.entries({first:10,every:5,height:20,width:16,atHeight:20,atWidth:16,loss:100})){
  if(!canPrune(kind)||!Number.isInteger(q?.[k])||q[k]<(k==='loss'?0:1)||q[k]>v)throw Error('Invalid pruning rule.')
  out[k]=q[k]
 }
 if(q.height>q.atHeight||q.width>q.atWidth)throw Error('Pruning target exceeds trigger.')
 return out
}
export function growth(p,year,s){
 const sp=specs[p.kind],q=p.prune
 let loss=0,cut=0,h=0,w=0,result
 for(let j=q?p.start:year;j<=year;j++){
  const age=j-p.start+1,grow=Math.min(1,age/sp.mature)**sp.curve
  const r=p.kind==='ulu'?radius(age,s.width):sp.width/2*grow
  const top=p.kind==='ulu'?6.5*(.1+.9*r/4):sp.height*grow
  const carry=cut?Math.max(0,1-(j-cut)/3):0
  const beforeH=top-h*carry,beforeW=2*r-w*carry
  let height=beforeH,width=beforeW,pruned=false
  if(q&&j>=q.first&&(j-q.first)%q.every===0&&(height>=q.atHeight||width>=q.atWidth)){
   height=Math.min(height,q.height)
   width=Math.min(width,q.width)
   if(height<beforeH||width<beforeW){
    pruned=true
    h=top-height;w=2*r-width;cut=j;loss=q.loss/100
   }
  }
  result={height,radius:width/2,layer:sp.layer,pruned,beforeH,beforeW,lastCut:cut,
   yieldFactor:1-(cut===j?loss:cut===j-1?loss/2:0)}
 }
 return result
}
