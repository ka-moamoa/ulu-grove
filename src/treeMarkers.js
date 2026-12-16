import {Vector3} from 'three'

// Keep pointer capture on the canvas everywhere except each button's
// touch target. These layers sit behind the HUD and clip to their camera.
const css=`
.treeMarks{position:absolute;overflow:hidden;pointer-events:none;isolation:isolate}
.treeMarks button{
 --tone:#ffce7c;--ink:#3a2505;
 position:absolute;top:0;left:0;padding:0;pointer-events:auto;
 width:var(--w);height:var(--h);margin:calc(var(--h) * -.5) 0 0 calc(var(--w) * -.5);
 color:var(--ink);font-size:12px;letter-spacing:-.03em;line-height:1;
 border-radius:12px;touch-action:manipulation;font-weight:800;
}
.treeMarks [data-tree-kind=lost]{--tone:#ff998d;--ink:#521c13}
.treeMarks [data-tree-kind=new]{--tone:#83f1dd;--ink:#113a36}
.treeMarks button::before{
 content:"";position:absolute;left:calc(50% - 1px);top:50%;height:var(--stem);
 width:2px;border-radius:3px;background:var(--tone);box-shadow:0 0 2px #16352d;
 transform-origin:50% 0;transform:rotate(var(--turn));pointer-events:none
}
.treeMarks button span{
 position:relative;pointer-events:none;background:var(--tone);color:var(--ink);
 height:23px;min-width:23px;display:grid;place-items:center;padding:0 5px;
 border:1.5px solid #162f29;border-radius:9px;box-shadow:0 1px 4px #09241770;
}
.treeMarks [data-tree-kind=lost] span{font-size:18px;border-radius:50%;padding:0}
.treeMarks button:is(:hover,:focus-visible){background:transparent;z-index:1}
.treeMarks button:is(:hover,:focus-visible) span{outline:2px solid white;filter:brightness(1.07)}
.treeMarks button:focus-visible{outline:none}
.treeMarks.small button{font-size:11px}
.treeMarks.small button span{height:21px;min-width:21px;padding-inline:4px}
.treeMarks.small [data-tree-kind=lost] span{font-size:17px;padding:0}
`

const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi))
const px=n=>n+'px'
const offsets=[[0,-1],[0,1],[0,-2],[0,2],[-1,-1],[1,-1],[-1,1],[1,1]]

// Prefer a short upright stem. Near a viewport edge, or when an orbit
// brings two crowns together, look for free space around the same anchor.
function place(x,y,w,h,box,occupied){
 const hw=w/2,hh=h/2
 let best
 for(const [u,v] of offsets){
  const cx=clamp(x+u*hw,hw+1,box.width-hw-1)
  const cy=clamp(y+v*(hh+3),hh+1,box.height-hh-1)
  if(Math.abs(cy-y)<hh-3&&Math.abs(cx-x)<hw-3)continue
  const cost=occupied.reduce((sum,b)=>sum+Math.max(0,hw+b.hw-Math.abs(b.cx-cx))*
   Math.max(0,hh+b.hh-Math.abs(b.cy-cy)),0)
  if(!best||cost<best.cost)best={cx,cy,hw,hh,cost}
  if(!cost)break
 }
 return best
}

export function treeMarkers(canvas){
 const panels=[],point=new Vector3()
 let styled=false
 function panel(side){
  if(!styled){
   const style=document.createElement('style')
   style.textContent=css
   document.head.append(style)
   styled=true
  }
  const layer=document.createElement('div')
  layer.className='treeMarks'
  const host=canvas.parentElement
  host.insertBefore(layer,host.querySelector('header'))
  return panels[side]={layer,buttons:new Map()}
 }
 function begin(){
  for(const p of panels)if(p)p.used=false
 }
 function draw(side,box,items,camera,models){
  if(!items?.length||box.width<50||box.height<40)return
  const p=panels[side]||panel(side),{layer,buttons}=p
  p.used=true
  const small=box.width<480||box.height<320
  layer.classList.toggle('small',small)
  Object.assign(layer.style,{left:px(box.x),top:px(box.y),width:px(box.width),height:px(box.height)})
  const occupied=[],shown=new Set()
  for(const {id,kind,label,title} of items){
   const m=models[id]
   if(!m)continue
   // The cell group survives removal of its tree. Use that permanent
   // anchor for a stump, even before the replacement has been planted.
   if(kind==='lost')point.set(0,.28,0).applyMatrix4(m.g.matrixWorld)
   else{
    if(!m.g.visible||m.kind!=='ulu')continue
    if(m.body.visible)point.set(0,6.32,0).applyMatrix4(m.body.matrixWorld)
    else point.set(0,.26,0).applyMatrix4(m.g.matrixWorld)
   }
   point.project(camera)
   if(!(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<=1))continue
   const x=Math.round((1+point.x)*box.width/2),y=Math.round((1-point.y)*box.height/2)
   const w=Math.max(small?32:36,label.length*(small?7:8)+14),h=small?32:36
   const pos=place(x,y,w,h,box,occupied)
   if(!pos)continue
   occupied.push(pos);shown.add(id)
   let b=buttons.get(id)
   if(!b){
    b=document.createElement('button')
    b.type='button';b.dataset.treeId=id;b.dataset.treeSide=side
    b.setAttribute('aria-haspopup','dialog')
    b.append(document.createElement('span'))
    buttons.set(id,b);layer.append(b)
   }
   if(b.dataset.treeKind!==kind)b.dataset.treeKind=kind
   if(b.firstChild.textContent!==label)b.firstChild.textContent=label
   if(b.title!==title){b.title=title;b.setAttribute('aria-label',title)}
   const {cx,cy}=pos
   b.style.setProperty('--w',px(w));b.style.setProperty('--h',px(h))
   b.style.setProperty('--stem',px(Math.hypot(cx-x,cy-y)))
   b.style.setProperty('--turn',Math.atan2(cx-x,y-cy)+'rad')
   b.style.transform='translate('+px(cx)+','+px(cy)+')'
  }
  for(const [id,b] of buttons)if(!shown.has(id)){b.remove();buttons.delete(id)}
  layer.hidden=!buttons.size
 }
 function end(){
  for(const p of panels)if(p&&!p.used&&!p.layer.hidden){
   p.layer.hidden=true;p.layer.replaceChildren();p.buttons.clear()
  }
 }
 return {begin,draw,end}
}
