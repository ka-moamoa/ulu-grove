import * as T from 'three';
import {TAU,v,radial,along,tint,palette,forestCrop,lane} from './forest.js';
import {specs,isBed} from './species.js';

const bark = palette(0x855638, 0x785036, 0x976b46, 0x69432a);
const crown = palette(0x398039, 0x368645, 0x438c39, 0x3d8734, 0x518f35, 0x357d41);
const shoots = palette(0x659f35, 0x7eae30, 0x5ea438, 0x4c9435, 0x8dbb3b);
const corm = palette(0x256f4c, 0x298555, 0x348f5d, 0x449e61, 0x528c51);
const vines = palette(0x61a536, 0x8aac37, 0x65912e, 0x76ad34, 0x92b93f);
const petiole = palette(0x95434c, 0x955657, 0x879338, 0x95ac4f);
const loam = palette(0x69412d, 0x724429, 0x70452e, 0x81522e, 0x68402c);
const straw = palette(0xdaab67, 0xaa7942, 0xc4945a, 0x653b28, 0xad713a);
const fruit = palette(0xc4ce44, 0xdcd455, 0xa7c434, 0xe2cc50);
const stone = palette(0x665145, 0x59463b, 0x75523c);
const material = new T.MeshStandardMaterial({
  vertexColors:true, side:T.DoubleSide, roughness:0.89, metalness:0
});

function randomSequence(seed) {
  let n = 2166136261;
  for (const char of String(seed)) n = Math.imul(n ^ char.charCodeAt(0), 16777619);
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// Flat facets in one draw call. The fruit has a second batch to allow seasonal hiding.
const shells = [0, 1].map(level => {
  const geo = new T.IcosahedronGeometry(1, level);
  const idx = new Map(), vertices = [], faces = [];
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const pt = v().fromBufferAttribute(pos, i);
    const key = pt.toArray().join(',');
    if (!idx.has(key)) {
      idx.set(key, vertices.length);
      vertices.push(pt);
    }
    faces.push(idx.get(key));
  }
  geo.dispose();
  return {vertices, faces};
});

function batch(rand) {
  const positions = [], colors = [], attachments = [];
  // Each fruit and its stalk emerge from the branch supporting that fruit.
  // All fruit still share a single mesh and a single morph parameter.
  function attach(branch) {
    attachments.push({start:positions.length, branch});
  }
  function detach() {
    attachments[attachments.length-1].end=positions.length;
  }
  function tri(p, q, r, c, d = c, e = c) {
    positions.push(p.x,p.y,p.z,q.x,q.y,q.z,r.x,r.y,r.z);
    colors.push(c.r,c.g,c.b,d.r,d.g,d.b,e.r,e.g,e.b);
  }

  function form(center, rx, ry, rz, color, fine = false, roughness = 0.14) {
    const {vertices, faces} = shells[+fine];
    const spin = rand() * TAU, cs = Math.cos(spin), sn = Math.sin(spin);
    const pts = vertices.map(p => {
      const k = 1 + roughness * (2 * rand() - 1);
      return v(rx * (cs*p.x - sn*p.z), ry*p.y, rz * (sn*p.x + cs*p.z))
        .multiplyScalar(k).add(center);
    });
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i], b = faces[i+1], c = faces[i+2];
      const y = (vertices[a].y + vertices[b].y + vertices[c].y) / 3;
      tri(pts[a], pts[b], pts[c], tint(color, 0.92 + 0.25*y + 0.16*rand()));
    }
  }

  // Parallel transported cross-sections keep the bark continuous around each bend.
  function stem(points, radii, color, sides = 4) {
    let before, normal;
    for (let i=0; i<points.length; i++) {
      const axis = points[Math.min(i+1, points.length-1)].clone()
        .sub(points[Math.max(i-1,0)]).normalize();
      if (!normal) normal = Math.abs(axis.x) < 0.85 ? v(1,0,0) : v(0,0,1);
      const lateral = v().crossVectors(axis, normal).normalize();
      normal = v().crossVectors(lateral, axis).normalize();
      const ring = [];
      for (let k=0; k<sides; k++) {
        const a = TAU * k / sides;
        ring.push(points[i].clone().addScaledVector(normal, radii[i]*Math.cos(a))
          .addScaledVector(lateral, radii[i]*Math.sin(a)));
      }
      if (before) {
        for (let k=0; k<sides; k++) {
          const next = (k+1) % sides;
          const shade = tint(color, 0.87 + 0.21*rand());
          tri(before[k], before[next], ring[next], shade);
          tri(before[k], ring[next], ring[k], shade);
        }
      }
      before = ring;
    }
  }
  function mesh(name) {
    const geo = new T.BufferGeometry();
    // Let edge leaves curl slightly toward their bed, keeping adjacent beds legible.
    for (let i=0; i<positions.length; i+=3) {
      positions[i+1] = Math.max(0,positions[i+1]);
      if (name==='breadfruit'||name==='fruit') {
        // Match the planner's circular crown envelope without trimming the silhouette flat.
        const r = Math.hypot(positions[i],positions[i+2]);
        if (r>3.5) {
          const f = (3.5 + 0.5*Math.tanh(2*(r-3.5))) / r;
          positions[i] *= f;
          positions[i+2] *= f;
        }
        continue;
      }
      if (name!=='bed'||positions[i+1]===0) continue;
      for (const j of [i,i+2]) {
        const excess = Math.abs(positions[j])-1.6;
        if (excess>0) positions[j] = Math.sign(positions[j])*(1.6+0.4*Math.tanh(excess/0.4));
      }
    }
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    if (attachments.length) {
      // Keep the skeleton, including terminal twigs, at full size as individual
      // leaf clusters thin towards their branch junctions.
      const buds = new Float32Array(positions);
      geo.userData.anchors=[];
      for (let i=0; i<attachments.length; i++) {
        const {start,branch} = attachments[i];
        const end = attachments[i].end ?? attachments[i+1]?.start ?? positions.length;
        const r = Math.hypot(branch.x, branch.z);
        const f = r>3.5 ? (3.5 + 0.5*Math.tanh(2*(r-3.5))) / r : 1;
        const amount=name==='fruit'?1:0.61+0.39*Math.pow(Math.sin(4.56*i+branch.y),2);
        geo.userData.anchors.push([branch.x*f,branch.y,branch.z*f]);
        for (let j=start; j<end; j+=3) {
          buds[j]+=amount*(branch.x*f-buds[j]);
          buds[j+1]+=amount*(branch.y-buds[j+1]);
          buds[j+2]+=amount*(branch.z*f-buds[j+2]);
        }
      }
      geo.morphAttributes.position = [new T.BufferAttribute(buds,3)];
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const obj = new T.Mesh(geo, material);
    obj.name = name;
    obj.castShadow = obj.receiveShadow = true;
    return obj;
  }
  return {tri, form, stem, mesh, attach, detach};
}

function breadfruit(body, fruits, rand, pick) {
  const turn = TAU * rand();
  const fork = radial(turn, 0.15, 1.45);
  body.stem([v(), radial(turn+0.2,0.08,0.32), radial(turn,-0.05,0.94), fork,
    radial(turn+0.3,0.38,2.5), v(0,3.3,0), radial(turn,0.25,5.15)],
    [0.47,0.34,0.25,0.28,0.2,0.15,0.07], bark[0], 9);
  for (let i=0; i<6; i++) {
    const a = turn + i*TAU/6;
    body.stem([v(0,0.56,0),radial(a,0.36,0.17),radial(a,0.62+0.35*rand(),0.028)],
      [0.17,0.15,0.022], pick(bark), 5);
  }

  // The cuts along the margins are silhouettes, visible even with no texture maps.
  const edge = [[0,0],[0.02,0.12],[0.21,0.075],[0.26,0.24],[0.41,0.115],
    [0.49,0.27],[0.56,0.106],[0.72,0.232],[0.73,0.078],[0.9,0.154],[1,0]];
  function leaf(base, a, span, rise, color) {
    const point = (x,z) => along(along(base,a,x*span,
      span*(rise*x+0.18*Math.sin(Math.PI*x)-0.36*Math.abs(z))),a+Math.PI/2,z*span);
    const rib = point(0.49,0);
    for (const side of [-1,1]) {
      const outline = edge.map(([x,z]) => point(x,side*z));
      for (let k=0; k<outline.length-1; k++) {
        const root = point(edge[k][0],0), end = point(edge[k+1][0],0);
        const shade = tint(color, (side > 0 ? 1.0 : 0.8) * (0.91 + 0.16*rand()));
        // Separate half-blades with a light central ridge.
        if (k!==0) body.tri(root,outline[k],outline[k+1],tint(shade,1.15),shade,shade);
        if (k!==outline.length-2) body.tri(root,outline[k+1],end,tint(shade,1.15),shade,tint(shade,1.15));
      }
    }
    body.tri(point(0.04,-0.018),point(0.04,0.018),rib,tint(color,1.6));
  }

  function cluster(center, radius, facing, outer) {
    body.attach(center);
    const base = pick(crown);
    const green = tint(base, (center.y - 3.6)*0.16 + 0.84);
    body.form(center,radius,radius*0.84,radius*0.95,green,true);
    for (let j=0; j<3; j++) {
      const a = facing + (j-1)*1.68 + rand()*0.55;
      const offset = j===1 ? 0.38 : 0.21;
      const tuft = along(center,a,0.62*radius,offset*radius);
      body.form(tuft,0.58*radius,0.55*radius,0.56*radius,
        tint(pick(crown),1+0.35*rand()),false,0.23);
    }
    for (let j=0; j<6; j++) {
      const a = facing + j*TAU/6 + 0.18*rand();
      const high = j%2 || !outer;
      const basePt = along(center,a,radius*(high ? 0.5 : 0.78),radius*(high ? 0.72 : 0.26));
      if (high) body.stem([center.clone().lerp(basePt,0.68),basePt],[0.038,0.017],base,3);
      leaf(basePt, a + (rand()-0.5)*1.6, 0.68 + 0.34*rand(),
        high ? 0.18+0.21*rand() : -0.23+0.19*rand(), high ? pick(shoots) : pick(crown));
    }
    body.detach();
  }

  for (let i=0; i<8; i++) {
    const a = turn + i*TAU/8 + 0.15*(rand()-0.5);
    const p = radial(a,2.22+rand()*0.27,3.42+0.48*rand());
    const elbow = radial(a+0.14,0.84,1.73+0.43*rand());
    const knuckle = radial(a-0.08,1.63,2.29+0.3*rand());
    const wood = pick(bark);
    body.stem([fork,elbow,knuckle,p],[0.2,0.15,0.11,0.047],wood,6);
    const twig = radial(a+0.25,2.65,p.y-0.64);
    body.stem([knuckle,radial(a+0.12,2.21,p.y-0.94),twig],[0.095,0.058,0.04],wood);
    body.stem([elbow,radial(a-0.34,1.4,2.98),radial(a-0.35,1.72,4.28)],
      [0.097,0.077,0.031],wood);
    const radius = 1.22+0.14*rand();
    cluster(p,radius,a,true);
    // A few terminal fruits on the silhouette stay visible from higher viewpoints.
    const lateral = a + (i % 2 ? 0.53 : -0.56);
    const end = along(p,lateral,radius*0.99,0.61);
    const bud = along(end,lateral,0.16,-0.32);
    body.attach(end);
    leaf(end,lateral-0.83,0.74,-0.06,pick(crown));
    body.detach();
    body.stem([p,end],[0.037,0.025],bark[2]);
    fruits.attach(end);
    fruits.stem([end,bud],[0.025,0.018],bark[2]);
    fruits.form(bud,0.16,0.195,0.16,pick(fruit),true,0.04);
    for (let j=0; j<(i%2 ? 1 : 2); j++) {
      const tip = along(twig, a + (j ? 0.68 : -0.22), 0.48 + 0.21*rand(),0.29+rand()*0.21);
      const hang = along(tip,a,0.09,-0.29-0.19*rand());
      fruits.attach(twig);
      fruits.stem([twig,tip,hang],[0.036,0.025,0.021],bark[2]);
      fruits.form(hang,0.157,0.187,0.157,pick(fruit),true,0.05);
    }
  }
  for (let i=0; i<6; i++) {
    const a = turn + (i+0.47)*TAU/6;
    cluster(radial(a,1.31+0.15*rand(),4.65+0.37*rand()),1.33,a,false);
  }
  cluster(radial(turn,0.16,5.39),1.21,turn,false);
}

const level = x => 0.173 - 0.047*Math.cos(TAU*x);
function dryBed(body, rand, pick) {
  // Four shallow ridges, with bevels down to the edge of each 4 m square.
  const rows = [];
  for (let i=0; i<=16; i++) {
    const row = [];
    for (let j=0; j<=16; j++) {
      const edge = i===0 || i===16 || j===0 || j===16;
      const x = i*0.25-2, z = j*0.25-2;
      row.push(edge ? v(x,0,z) : v(x+(rand()-0.5)*0.07,level(x)+0.028*rand(),z+(rand()-0.5)*0.07));
      if(i && j) {
        const left = rows[i-1];
        body.tri(left[j-1],left[j],row[j], pick(loam));
        body.tri(row[j],row[j-1],left[j-1],pick(loam));
      }
    }
    rows.push(row);
  }
  for (let i=0; i<200; i++) {
    const x = rand()*3.4-1.7, z = rand()*3.4-1.7;
    const p = v(x,level(x)+0.032,z), a=rand()*TAU;
    if(i<18) body.form(p,0.052,0.038,0.081,pick(stone));
    else body.tri(along(p,a,0.065+0.10*rand()),along(p,a+1.55,0.017),
      along(p,a-1.55,0.018),pick(straw));
  }
}

function garden(body, rand, pick, taro) {
  // The flooded terrace and its shared ʻauwai are built per layout in loi.js.
  // Keep kalo stems anchored at water level as the planting grows in.
  if (!taro) dryBed(body, rand, pick);
  // Kalo has a broad, peltate blade. The ʻuala has a narrower cordate blade.
  function blade(base, angle, size, slope, green) {
    const rim = taro ? [[-0.18,0],[-0.3,0.21],[-0.24,0.37],[0.01,0.456],
      [0.29,0.41],[0.64,0.22],[0.87,0]] :
      [[0,0],[-0.14,0.17],[-0.08,0.31],[0.1,0.37],[0.38,0.3],[0.62,0.15],[0.82,0]];
    function point(x, z, lift = 0) {
      const y = x*slope - 0.46*x*x + 0.16*Math.abs(z) + lift;
      return along(along(base,angle,x*size,y*size),angle+TAU/4,z*size);
    }
    const rib = point(0.29,0,0.01);
    for (const side of [-1,1]) {
      const contour = rim.map(([x,z]) => point(x,side*z));
      for (let i=0; i<contour.length-1; i++) {
        const sideColor = tint(green,(side===1 ? 0.89 : 1.06)*(0.9+rand()*0.18));
        body.tri(rib, contour[i],contour[i+1],tint(sideColor,0.82),sideColor,tint(sideColor,1.06));
      }
      if (taro) {
        body.tri(point(-0.014,0,0.034),point(0.028,0,0.036),point(0.09,side*0.35,0.02),
          tint(green,1.54));
      }
    }
    const mid = tint(green,1.72);
    body.tri(point(-0.04,-0.019,0.025),point(-0.04,0.019,0.025),point(0.32,0,0.029),mid);
    body.tri(point(0.27,-0.013,0.03),point(0.27,0.013,0.03),point(0.75,0,0.046),mid);
  }

  const columns = taro ? 3 : 4, rows = taro ? 4 : 5;
  for (let i=0; i<columns; i++) for (let j=0; j<rows; j++) {
    const x = (taro ? (i-1)*1.06 : i-1.5)+(rand()-0.5)*0.09;
    const z = (taro ? (j-1.5)*0.82 : -1.55+j*0.774)+(rand()-0.5)*0.09;
    const base = v(x,taro ? 0 : 0.168,z);
    const spin = TAU*rand();
    if(taro) {
      const height = 0.64+rand()*0.24;
      const stalk = pick(petiole);
      for (let k=0; k<5; k++) {
        const a = spin+k*2.40;
        const reach = 0.045+0.053*k;
        const end = along(base,a,reach,height*(1.18-k*0.105+0.11*rand()));
        const mid = along(base,a,reach*0.34,(end.y-base.y)*0.58);
        body.stem([base,mid,end],[0.029,0.019,0.013],stalk,4);
        blade(end,a+0.35*(rand()-0.5),0.49+0.15*rand(),0.87-k*0.12,pick(corm));
      }
    } else {
      for (let k=0; k<3; k++) {
        const a = spin + k*TAU/3;
        let last = base;
        for (let n=0; n<4; n++) {
          const pt = along(base,a+Math.sin(n*1.4)*0.19,0.09+n*0.15);
          pt.x = T.MathUtils.clamp(pt.x,-1.77,1.77);
          pt.z = T.MathUtils.clamp(pt.z,-1.77,1.77);
          pt.y = level(pt.x)+0.06;
          const seq = a + (n%2 ? 1.05 : -1.05) + (rand()-0.5)*0.51;
          const tip = along(pt,seq,0.06,0.115+0.09*rand());
          if (last.distanceToSquared(pt)>1e-8) body.stem([last,pt],[0.014,0.011],petiole[0],3);
          body.stem([pt,tip],[0.01,0.009],petiole[1],3);
          blade(tip,seq,0.35+0.11*rand(),0.32+rand()*0.48,pick(vines));
          last = pt;
        }
      }
    }
  }
}

export function crop(kind,seed=1,mask=0) {
  const rand = randomSequence(seed);
  const pick = a => a[Math.floor(rand()*a.length)];
  const group = new T.Group();
  group.name = kind;
  const body = batch(rand);
  if (kind==='ulu') {
    const fruits = batch(rand);
    breadfruit(body,fruits,rand,pick);
    const canopy = body.mesh('breadfruit');
    canopy.geometry.computeBoundingBox();
    const vertical = 6.5 / canopy.geometry.boundingBox.max.y;
    const bunch = fruits.mesh('fruit');
    group.add(canopy,bunch);
    // BufferGeometry.scale acts on the base positions only.
    for (const {geometry} of group.children) {
      geometry.morphAttributes.position[0].applyMatrix4(new T.Matrix4().makeScale(1,vertical,1));
      for(const anchor of geometry.userData.anchors)anchor[1]*=vertical;
      geometry.scale(1,vertical,1);
    }
  } else if (kind==='path') {
    lane(body,rand,pick,mask);
    const track=body.mesh('lane');
    track.castShadow=false;
    group.add(track);
  } else {
    const bed=isBed(kind);
    if (kind==='uala'||kind==='kalo') garden(body,rand,pick,kind==='kalo');
    else {
      if (bed&&kind!=='cover') dryBed(body,rand,pick);
      forestCrop(kind,body,rand,pick);
    }
    // Normalize once per shared variant. The renderer can now interpolate
    // height and crown diameter independently, including a pruning year.
    const plant=body.mesh(bed?'bed':kind);
    const geo=plant.geometry;
    geo.computeBoundingBox();
    let width=1;
    if (!bed) {
      const p=geo.getAttribute('position');
      let span=0;
      for (let i=0;i<p.count;i++) span=Math.max(span,p.getX(i)**2+p.getZ(i)**2);
      width=specs[kind].width/(2*Math.sqrt(span));
    }
    geo.scale(width,specs[kind].height/geo.boundingBox.max.y,width);
    group.add(plant);
  }
  return group;
}
