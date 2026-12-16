import * as T from 'three'

// A roadside packing shed. Coordinates are in metres, with the porch facing +Z.
// Bake the fixed details into one flat-shaded mesh per finish.
export function farm() {
  const group = new T.Group()
  group.name = 'Packing shed and catchment'
  const pi = Math.PI, v = (x,y,z)=>new T.Vector3(x,y,z)
  const batches = [{name:'Timber',roughness:.92}, {name:'Painted metal',roughness:.58,metalness:.12},
    {name:'Glass',roughness:.22,metalness:.12}, {name:'Reflectors',roughness:.38,emissive:0x40280f}]
  for (const b of batches) { b.points=[]; b.colors=[] }
  let base = new T.Matrix4(), seed = 149
  const rand = ()=>((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const tint=(hex,t)=>new T.Color(hex).multiplyScalar(t)
  function local(x,y,z,angle,fn){
    const prev=base
    base=prev.clone().multiply(new T.Matrix4().makeRotationY(angle).setPosition(x,y,z))
    fn()
    base=prev
  }
  const cube=new T.BoxGeometry(), sphere=new T.IcosahedronGeometry(1)
  function shape(geo,c,x,y,z,w=1,h=1,d=1,m=0,q=null){
    const tx = new T.Matrix4().compose(v(x,y,z), q || new T.Quaternion(), v(w,h,d)).premultiply(base)
    const pts=geo.attributes.position, indices=geo.index, col=new T.Color(c), p=v(0,0,0), b=batches[m]
    for (let i=0,n=indices?indices.count:pts.count;i<n;i++){
      p.fromBufferAttribute(pts,indices?indices.getX(i):i).applyMatrix4(tx)
      b.points.push(p.x,p.y,p.z)
      b.colors.push(col.r,col.g,col.b)
    }
  }
  function box(c,x,y,z,w,h,d,m=0,rx=0,ry=0,rz=0) {
    shape(cube,c,x,y,z,w,h,d,m,new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)))
  }
  function cyl(c,x,y,z,r,h,m=1,n=12,rx=0,rz=0,top=1){
    shape(new T.CylinderGeometry(top,1,1,n),c,x,y,z,r,h,r,m,
      new T.Quaternion().setFromEuler(new T.Euler(rx,0,rz)))
  }
  function rod(c,a,b,r,m=1,square=false){
    const A=v(...a),B=v(...b),center=A.clone().lerp(B,.5),dir=B.sub(A)
    shape(square?cube:new T.CylinderGeometry(1,1,1,8),c,center.x,center.y,center.z,r,dir.length(),r,m,
      new T.Quaternion().setFromUnitVectors(v(0,1,0),dir.normalize()))
  }
  function strap(c,a,b,w){rod(c,a,b,w,0,true)}
  function fruit(x,y,z,s){
    shape(sphere,rand()<.4?0xb3b34e:0x91a240,x,y,z,s,s*1.12,s,0,
      new T.Quaternion().setFromEuler(new T.Euler(rand(),rand(),0)))
  }
  const oak=0xa06638, honey=0xbb8050, dark=0x68412d, cream=0xf5dba2, trim=0xe9c38b
  const pine=0x356351,leaf=0x4d8061,iron=0x637574,light=0xc3c8af,glass=0x29474a,shade=0x231e18
  function crate(x,y,z,a=0,full=true){
    local(x,y,z,a,()=>{
      const gold=rand()<.6?0xffb321:0xe8951c
      box(gold,0,.035,0,.72,.07,.53,1)
      for(const k of [-1,1]){
        box(gold,k*.34,.19,0,.04,.3,.52,1)
        box(gold,0,.19,k*.244,.68,.3,.04,1)
        box(0xffca3c,0,.33,k*.252,.75,.055,.06,1)
        box(0xffca3c,k*.35,.33,0,.05,.055,.55,1)
        for(let i=-2;i<=2;i++) box(0xa25b1a,i*.124,.22,k*.266,.073,.067,.008)
      }
      if (full){
        box(0x828431,0,.262,0,.635,.075,.44)
        for(let i=-1;i<=1;i++)for(const k of [-1,1])fruit(i*.201,.35+.025*rand(),.102*k,.092+.012*rand())
      }
    })
  }
  // The wall centre is set back to leave a shaded loading deck and steps.
  local(-1.58,0,-.76,0,()=>{
    for(const i of [-3.42,-1.14,1.14,3.42])for(const z of [-1.92,1.9,3.62]){
      box(0x736a5a,i,.145,z,.3,.29,.3)
      box(dark,i,.28,z,.17,.4,.17)
    }
    box(dark,0,.37,.85,7.14,.18,5.84)
    for(let i=0;i<10;i++) box(tint(honey,.80+rand()*.33),0,.49,2.075+i*.18,7.18,.09,.17)
    for(let i=0;i<2;i++)box(honey,.14,.15+i*.16,4.22-i*.31,1.97,.16,.35)
    box(dark,0,1.836,0,7,2.67,4)
    for(let i=0;i<35;i++) {
      const x=-3.4+i*.2
      box(tint(honey,.7+.38*rand()),x,1.846,2.01,.191,2.66,.075)
    }
    for(const k of [-1,1]) {
      for(let i=-10;i<=10;i++){
        const z=i*.19,h=2.68+1.26*(1-Math.abs(z)/2)
        box(tint(oak,.82+.43*rand()),k*3.512,.54+h/2,z,.08,h,.182)
      }
      for(const end of [-1,1])box(cream,3.498*k,1.87,1.99*end,.16,2.72,.16)
      box(trim,k*3.54,3.14,0,.16,.14,4.15)
      box(pine,k*3.575,3.62,0,.07,.54,.88)
      for(let i=0;i<5;i++)box(leaf,k*3.627,3.406+i*.102,0,.09,.065,.86,0,0,0,k*.28)
      for(const j of [-1,1])box(cream,k*3.64,3.61,j*.464,.11,.65,.075)
    }
    // Mullioned windows, propped shutters, and a pair of barn doors.
    function windowFrame(w,shutters) {
      box(glass,0,1.966,.03,w,1.03,.055,2)
      for(const k of [-1,0,1]){
        box(trim,k*w/2,1.96,.08,k===0?.04:.095,1.17,.065)
        box(cream,0,1.96+k*.56,.084,w+.15,k===0?.035:.094,.08)
      }
      box(cream,0,1.37,.118,w+.25,.086,.22)
      if(shutters)for(const k of [-1,1]){
        const x=k*(w/2+.29)
        box(pine,x,1.966,.045,.413,1.14,.083)
        for(const j of [-1,0,1])box(leaf,x+j*.135,1.966,.091,.124,1.1,.04)
        for(const j of [-1,1])box(pine,x,1.966+.388*j,.127,.41,.081,.053)
      }
    }
    for(const k of [-1,1]){
      local(k*2.22,0,2.055,0,()=>windowFrame(1.12,true))
      local(3.56,0,k*.96,pi/2,()=>windowFrame(1.26,false))
    }
    box(shade,.14,1.625,2.075,1.72,2.18,.06)
    for(const k of [-1,1]){
      const x=.14+k*.51
      for(let i=-2;i<=2;i++)box(tint(pine,.83+.38*rand()),x+i*.156,1.61,2.142,.15,2.12,.092)
      for(const j of [-1,1])box(leaf,x,1.605+j*.916,2.21,.795,.143,.066)
      strap(leaf,[x-.338*k,.73,2.21],[x+.338*k,2.465,2.21],.093)
      box(cream,.14+k*.969,1.64,2.124,.096,2.21,.144)
      box(iron,.14+k*.189,1.51,2.255,.052,.19,.058,1)
    }
    box(cream,.14,2.786,2.135,2.044,.146,.169)
    // Metal sheets with seams, narrow standing ribs and overhanging rakes.
    const width=7.97
    function roof(z0,y0,z1,y1,extra){
      const len=Math.hypot(z1-z0,y1-y0), a=Math.atan2(y0-y1,z1-z0)
      const z=(z0+z1)/2,y=(y0+y1)/2
      box(dark,0,y-.065,z,width,.105,len,0,a)
      for(let i=0;i<10;i++){
        const x=width*((i+.5)/10-.5)
        const tile=tint(extra?0xa9422b:0xb44a34,.82+rand()*.3)
        box(tile,x,y,z,width/10,.057,len,1,a)
        for(let j=-2;j<=2;j++){
          box(tint(tile,1.07),x+j*(width/50),y+.036*Math.cos(a),z+.036*Math.sin(a),
            .037,.037,len,1,a)
        }
      }
      for(const k of [-1,1])box(trim,k*width/2,y-.068,z,.12,.16,len+.04,0,a)
    }
    roof(-2.48,3.014,0,4.594,false)
    roof(0,4.594,2.43,3.046,false)
    roof(2.27,3.05,4.059,2.637,true)
    cyl(0x933826,0,4.593,0,.1,width+.19,1,10,0,pi/2)
    box(cream,0,2.56,4.04,width+.06,.147,.1)
    box(oak,0,2.515,3.671,7.7,.21,.17)
    for(const x of [-3.43,-1.12,1.38,3.43]){
      box(cream,x,1.556,3.67,.145,2.08,.145)
      box(pine,x,.689,3.67,.177,.35,.18)
      for(const k of [-1,1])if(Math.abs(x+k*.412)<3.7)
        strap(trim,[x,1.952,3.67],[x+k*.48,2.465,3.67],.099)
      strap(oak,[x,1.93,3.67],[x,2.706,2.94],.108)
    }
    // Packing bench and harvested fruit.
    box(0xbd8653,-2.175,1.289,2.858,1.948,.095,.736)
    for(const i of [-1,1])for(const j of [-1,1])box(dark,-2.175+i*.824,.899,2.858+j*.28,.093,.733,.093)
    crate(-2.642,1.34,2.87,.046)
    for(let i=0;i<5;i++)fruit(-2.13+.182*i,1.456,2.815+.193*rand(),.109)
    crate(2.18,.54,3.18,.12,false)
    crate(2.18,.895,3.18,.12)
    crate(2.987,.54,3.14,-.05)
    crate(2.676,.014,4.2,.18)
    crate(1.87,.014,4.254,.05,false)
    // A covered, ribbed water tank and the inlet from the front gutter.
    const x=-5.48,z=1.183
    cyl(0x847b6b,x,.09,z,1.482,.17,0,24)
    cyl(0x507c72,x,1.31,z,1.322,2.29,1,24)
    for(let i=0;i<10;i++)cyl(0x698e80,x,.256+i*.235,z,1.365,.068,1,24)
    cyl(0x365d58,x,2.5,z,1.39,.194,1,24,0,0,.79)
    cyl(0x284b48,x,2.61,z,.378,.115,1,16)
    cyl(0x719486,x,2.674,z,.408,.057,1,16)
    box(iron,0,3.021,2.47,8.117,.106,.138,1)
    rod(light,[-4.06,3.04,2.46],[-5.14,2.91,2.46],.082)
    rod(light,[-5.14,2.91,2.46],[-5.14,2.837,1.845],.082)
    rod(light,[-5.14,2.837,1.845],[-5.14,2.463,1.845],.083)
    rod(light,[x,.504,z+1.25],[x,.504,z+1.61],.049)
    box(0xa64428,x,.598,z+1.54,.235,.044,.058,1)
  })
  // 1960s short-bed pickup. The coloured bands on the cab are tapered
  // towards the roof, with separate glass, pillars and drip rails.
  local(5.08,0,1.31,.33,()=>{
    const sky=0x70bac8,shadow=0x3f8296,foam=0xf7eacf,chrome=0xb2beb8, rubber=0x232427
    box(rubber,0,.476,0,1.36,.195,4.462)
    box(shadow,0,.668,0,1.775,.276,4.739,1)
    box(sky,0,.835,-.003,1.792,.241,4.749,1)
    box(sky,0,1.03,.909,1.831,.321,2.907,1)
    box(sky,0,1.212,1.738,1.664,.126,1.247,1)
    box(sky,0,1.121,-.622,1.812,.495,.116,1)
    box(foam,0,1.877,.297,1.867,.102,1.626,1)
    box(foam,0,1.944,.298,1.729,.046,1.518,1)
    box(glass,0,1.515,.319,1.63,.664,1.388,2)
    box(0x345b64,0,1.516,1.066,1.63,.724,.087,2,-.444)
    box(0x365a5e,0,1.514,-.437,1.64,.664,.072,2,.119)
    box(sky,0,1.509,1.119,.039,.724,.045,1,-.444)
    // Timber bed and tailgate.
    for(let i=-4;i<=4;i++)box(tint(oak,.69+rand()*.4),i*.178,.971,-1.482,.167,.058,1.697)
    box(sky,0,1.063,-2.311,1.826,.387,.126,1)
    for(const k of [-1,1]){
      const x=k*.853
      box(sky,x,1.06,-1.441,.153,.389,1.822,1)
      box(sky,x,1.271,-1.448,.199,.067,1.84,1)
      box(foam,.918*k,.99,.88,.03,.046,2.913,1)
      box(sky,.897*k,.94,.317,.086,.574,1.584,1)
      box(chrome,.945*k,1.102,-.229,.037,.041,.213,1)
      box(sky,x,1.498,1.075,.091,.76,.091,1,-.444)
      box(sky,x,1.53,-.411,.116,.675,.2,1,.122)
      box(sky,x,1.537,.672,.041,.597,.044,1)
      rod(chrome,[x,1.297,.816],[k*1.086,1.442,.845],.023)
      box(chrome,1.101*k,1.453,.845,.157,.119,.061,1)
      for (const z of [-1.451,1.514]) {
        box(sky,.883*k,.818,z,.218,.279,1.088,1)
        cyl(rubber,.92*k,.39,z,.39,.255,0,16,0,pi/2)
        cyl(foam,1.052*k,.39,z,.275,.022,1,16,0,pi/2)
        cyl(shadow,1.068*k,.39,z,.203,.023,1,14,0,pi/2)
        cyl(chrome,1.087*k,.39,z,.126,.046,1,12,0,pi/2)
      }
      cyl(chrome,k*.703,1.021,2.369,.157,.09,1,12,pi/2)
      cyl(0xffedb1,k*.703,1.021,2.426,.118,.037,3,12,pi/2)
      box(0xff9a30,k*.704,.81,2.401,.164,.061,.046,3)
      box(0xad3326,k*.786,1.047,-2.398,.124,.191,.056,3)
      box(chrome,0,.625,2.404*k,1.958,.125,.153,1)
    }
    box(rubber,0,.974,2.381,1.042,.336,.038)
    for(let i=-2;i<=2;i++)box(chrome,0,.972+i*.072,2.414,1.057,.031,.042,1)
    box(foam,0,.668,2.492,.354,.141,.03,1)
    crate(.366,1.004,-1.002,0)
    crate(-.376,1.004,-1.002,0)
    crate(-.376,1.004,-1.611,0)
    crate(-.376,1.36,-1.611,.066)
  })
  for(const batch of batches){
    const {points,colors,name,...props}=batch
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({...props,vertexColors:true,flatShading:true}))
    mesh.name=name
    mesh.receiveShadow=mesh.castShadow=true
    group.add(mesh)
  }
  return group
}
