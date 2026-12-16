import test from 'node:test'
import assert from 'node:assert/strict'
import {cells, defaults, entry, evaluate, initial, run, siteDemo, starter} from './src/model.js'
import {
  animals, card, design, edgeTrial, singleEdges, eventImpact, eventNames, frameImpact, hst, intake, intercept,
  paddock, peakIndex, pointFor, project, restore, results, sampleSeries, shelter, sites,
  start, storm, visit
} from './src/fieldwork.js'
import mini from './weather/hone.json' with {type:'json'}

const close = (actual, expected, eps = 1e-8) =>
  assert.ok(Math.abs(actual - expected) < eps, 'Expected '+expected+', got '+actual)
const blank = () => Array(48).fill(null)
const at = (year, plan = starter()) => evaluate(plan, year, defaults(), siteDemo())
const custom = (overrides = {}) => ({...storm(), event:eventNames.length-1, ...overrides})
const csv = data => {
  const [columns, ...rows] = results(data).split(/\r?\n/).map(row => row.split(','))
  assert.equal(new Set(columns).size, columns.length)
  assert.equal(rows.length, 20)
  return rows.map(row => {
    assert.equal(row.length, columns.length)
    return Object.fromEntries(columns.map((key,i)=>[key, row[i]]))
  })
}

test('Iselle and Hone preserve the irregular station reports and missing gusts', () => {
  assert.deepEqual(sites.map(s=>s.id), ['PHTO','PHKO','PHSF'])
  const counts = [[68,26,68],[73,34,58]]
  const gusts = [[47,34,39],[32,24,38]]
  let missing = 0
  for (const event of [0,1]) for (const station of [0,1,2]) {
    const frames = sampleSeries({...storm(), station, event})
    const base = Date.parse(event ? '2024-08-25T00:00Z' : '2014-08-08T00:00Z')
    assert.equal(frames.length, counts[event][station])
    assert.equal(Math.max(...frames.map(f=>f.gust)), gusts[event][station])
    frames.forEach(({utc,from,kt,gust},i) => {
      assert.ok(utc>=base && utc<base+86400000)
      if (i) assert.ok(utc>frames[i-1].utc)
      assert.ok(from>0 && from<=360 && kt>0)
      if (gust===null) missing++
      else assert.ok(gust>=kt)
    })
  }
  assert.equal(missing,126)
  const hilo = sampleSeries(storm())
  const peak = hilo[peakIndex(hilo)]
  assert.deepEqual(peak, {utc:Date.parse('2014-08-08T09:00Z'),from:80,kt:28,gust:47})
  assert.match(hst(peak.utc), /Aug 7.*23:00 HST/)
  const upland = sampleSeries({...storm(),event:1,station:2})
  assert.equal(Math.max(...upland.slice(1).map((f,i)=>f.utc-upland[i].utc)), 12*3600000)
})

test('custom winds have no fabricated observation, peak selects speed before gust', () => {
  const frames = sampleSeries(custom({bearing:360,speed:0}))
  assert.deepEqual(frames,[{utc:null,from:360,kt:0,gust:null}])
  assert.equal(hst(null),'Single direction')
  assert.equal(peakIndex([{kt:20,gust:40},{kt:21,gust:null},{kt:21,gust:30}]),2)
  assert.deepEqual([0,45,90,180,270,359,360].map(card),['N','NE','E','S','W','N','N'])
})

test('Mini uses the correct grid, six-hour lead times, m/s conversion and wind-from convention',
  {skip: !mini.points.length && 'Mini trajectories have not been generated'}, () => {
    for (let station=0; station<sites.length; station++) for(let member=0; member<4; member++) {
      const w = {...storm(),event:2,station,member}
      const point = pointFor(w)
      assert.equal(point.lat,Math.round(sites[station].lat))
      assert.equal(point.lon,Math.round(sites[station].lon))
      const samples = sampleSeries(w)
      assert.equal(samples.length,6)
      for (const [i,d] of samples.entries()) {
        const [lead,u,v,mm]=point.members[member][i]
        assert.equal(lead,6*(i+1))
        assert.equal(d.utc,Date.parse(mini.init)+lead*3600000)
        assert.equal(d.mm,mm)
        assert.ok(d.mm>=0 && d.from>=0 && d.from<360)
        assert.equal(d.gust,null)
        const mps=d.kt*1852/3600
        close(-Math.sin(d.from*Math.PI/180)*mps,u)
        close(-Math.cos(d.from*Math.PI/180)*mps,v)
      }
    }
  })

test('pinned regions override nearest station only for model weather',
  {skip: !mini.points.length && 'Mini trajectories have not been generated'}, () => {
    const d=start()
    assert.equal(mini.points.length,4)
    for(const [i,point] of mini.points.entries()) {
      const w={...storm(),event:2,grid:i+1}
      assert.deepEqual(pointFor(w),point)
      const series=sampleSeries(w)
      assert.deepEqual(series,sampleSeries({...w,station:2}))
      assert.deepEqual(series.map(f=>f.mm),point.members[0].map(t=>t[3]))
      assert.deepEqual(sampleSeries({...w,event:0}),sampleSeries(storm()))
    }
    d.field.weather={...storm(),event:2,grid:4,member:3}
    assert.deepEqual(restore(d),d)
    assert.equal(csv(d)[0].location,'19N 156W')
    delete d.field.weather.grid
    assert.equal(restore(d).field.weather.grid,0)
  })

test('a ray reaches the upwind finite edge, including diagonal winds that miss a barrier', () => {
  const p={x:2,z:3}
  for (const [bearing,side,distance] of [[0,0,18],[90,1,18],[180,2,12],[270,3,22],[360,0,18]]) {
    const hit=intercept(p,bearing)
    assert.equal(hit.side,side)
    close(hit.distance,distance)
    close(hit.normal,1)
  }
  const diagonal = intercept({x:16,z:0},45)
  assert.equal(diagonal.side,1)
  close(diagonal.distance,4*Math.SQRT2)
  close(diagonal.normal,Math.SQRT1_2)
  assert.equal(shelter({x:16,z:-14},45,design(0)),0)
  assert.ok(shelter({x:16,z:0},45,design(0))>0)
})

test('shelter depends on height, distance and direction, and stays bounded', () => {
  const east={...design(0),height:2}
  const response=(d,h=0)=>shelter({x:20-d,z:0},90,east,h)
  close(response(4),1)
  close(response(10),1)
  close(response(15),.5)
  close(response(20),0)
  close(response(8,1),.5)
  close(response(8,2),0)
  assert.equal(shelter({x:10,z:0},270,east),0)
  for (let angle=0; angle<360; angle+=5) for(const c of cells) {
    const s=shelter(c,angle,{...east,edges:[1,1,1,1]})
    assert.ok(s>=0 && s<=1)
  }
})

test('the default south paddock excludes guards and reserves only grazable area under crowns', () => {
  assert.equal(paddock('north').filter(Boolean).length,16)
  assert.equal(paddock('south').filter(Boolean).length,16)
  const early=visit(at(1),design(0),animals())
  const late=visit(at(10),design(0),animals())
  assert.equal(early.guards,4)
  assert.equal(early.area,16*25-4*4)
  assert.equal(early.length,2*(40+10))
  assert.equal(early.groups,1)
  assert.equal(early.closed,0)
  assert.equal(early.under,0)
  assert.ok(late.under>0 && late.under<=late.area)
  assert.equal(late.perCell.reduce((s,v)=>s+v,0),late.area)
  assert.equal(late.supply,null)
  close(late.demand,8.5)
  close(late.needed,8.5*10000/384)
})

test('a young unguarded tree closes only its connected area, including when planted late', () => {
  const l={...design(0),guard:false,mask:cells.map(c=>[0,1,7,8,15,16].includes(c.id))}
  const p=blank()
  p[0]=entry('ulu',3)
  p[8]=entry('kalo')
  // The bed at cell 8 isolates cell 16. A diagonal touch never joins paddocks.
  const before=visit(at(2,p),l,animals())
  assert.equal(before.area,125)
  const young=visit(at(6,p),l,animals())
  assert.equal(young.groups,3)
  assert.equal(young.closed,1)
  assert.equal(young.deferred,1)
  assert.equal(young.beds,1)
  assert.equal(young.area,75)
  assert.deepEqual(cells.filter(c=>young.allowed[c.id]).map(c=>c.id),[7,15,16])
  assert.equal(young.length,80)
  const older=visit(at(7,p),l,animals())
  assert.equal(older.closed,0)
  assert.equal(older.trunks,1)
  assert.equal(older.area,124)
  l.guard=true
  const guarded=visit(at(6,p),l,animals())
  assert.equal(guarded.area,121)
  assert.equal(guarded.closed,0)
})

test('dry matter demand scales with species and lactation, zero supply differs from unknown', () => {
  const h=animals()
  const a=at(8)
  for (const [species,milk,fraction] of [['sheep',false,.017],['sheep',true,.04],
    ['cattle',false,.020],['cattle',true,.026]]) {
    const herd={...h,species,milk,size:3,kg:100,days:4,forage:2500}
    const g=visit(a,design(0),herd)
    close(intake(herd),fraction)
    close(g.demand,1200*fraction)
    close(g.supply,g.area/4)
  }
  const empty=visit(a,{...design(0),mask:Array(48).fill(false)},{...h,forage:0})
  assert.equal(empty.supply,0)
  assert.equal(empty.needed,null)
  assert.equal(empty.area+empty.under+empty.length,0)
  assert.equal(visit(a,design(0),{...h,forage:0}).supply,0)
})

test('ground contact with the lee does not imply wind attenuation at a mature tree top', () => {
  const a=at(10),l=design(0),w=custom()
  const g=visit(a,l,animals())
  const impact=frameImpact(a,l,w,sampleSeries(w)[0],g)
  assert.ok(impact.grazing>0 && impact.grazing<g.area)
  assert.ok(impact.bed>0 && impact.bed<a.area)
  assert.equal(impact.hit,0)
  assert.ok(impact.tree.every(t=>t.kt===30 && t.height>l.height))
  const tall=frameImpact(a,{...l,height:10},w,sampleSeries(w)[0],g)
  assert.ok(tall.hit>0 && tall.tree.some(t=>t.kt<30))
})

test('event losses take one peak per tree, cap at harvest and ignore gust-only fluctuations', () => {
  const a=at(10),l={...design(0),height:10},w=custom()
  const e=sampleSeries(w)[0]
  const west={...e,from:270,gust:80}
  const east=eventImpact(a,l,w,[e])
  assert.ok(east.lost<east.bare && east.lost>0)
  close(east.bare,a.lb*.25)
  close(east.lost+east.remaining,a.lb)
  close(eventImpact(a,l,w,[e,e,{...e,gust:80}]).lost,east.lost)
  close(eventImpact(a,l,w,[e,west]).lost,east.bare)
  close(eventImpact(a,l,w,[{...e,kt:0}]).lost,0)
  close(eventImpact(a,l,w,[{...e,kt:120}]).remaining,0)
  close(eventImpact(a,l,{...w,reduction:0},[e]).lost,east.bare)
  close(eventImpact(at(2),l,w,[e]).lost,0)
})

test('one applied year adjusts per-tree and running totals after any existing setback', () => {
  const d=start()
  d.settings.event=8
  d.settings.loss=50
  d.field.weather=custom({apply:8})
  d.field.layouts[0].height=10
  const original=structuredClone(d)
  const both=project(d)
  assert.deepEqual(d,original)
  for(const [i,rows] of both.entries()) {
    const baseline=run(d.plans[i],d.settings,d.site)
    const loss=rows[7].storm.lost
    assert.ok(loss>0)
    rows.forEach((a,j)=>{
      close(a.base,baseline[j].lb)
      close(a.lb,a.base-(j===7?loss:0))
      close(a.total,baseline[j].total-(j>=7?loss:0))
      close(a.details.reduce((sum,t)=>sum+(t.lb||0),0),a.lb)
    })
  }
  close(both[1][7].base,500)
  close(both[1][7].lb,375)
  d.field.weather.apply=0
  close(project(d)[1][9].total,4460)
})

test('old plans gain defaults, new plans roundtrip, untrusted field values are rejected', () => {
  assert.deepEqual(restore(initial()),start())
  const d=start()
  d.field.layouts[1].mask=paddock('north')
  d.field.weather=custom({bearing:360,speed:0,apply:10})
  d.field.herd.forage=0
  const copy=restore(JSON.parse(JSON.stringify(d)))
  assert.deepEqual(copy,d)
  copy.field.layouts[0].edges[0]=1
  assert.equal(d.field.layouts[0].edges[0],0)
  for(const corrupt of [
    f=>f.layouts.pop(), f=>f.layouts[1].edges.pop(),f=>f.layouts[0].mask.push(true),
    f=>f.layouts[0].mask[2]=1,f=>f.layouts[1].guard='false',f=>f.layouts[0].height=11,
    f=>f.layouts[1].edges[1]=2,f=>f.herd.species='goat',f=>f.herd.size=0,f=>f.herd.forage=-1,
    f=>f.herd.kg=2.5,f=>f.herd.milk=0,f=>f.herd.days=31,f=>f.weather.bearing=361,
    f=>f.weather.grid=5,f=>f.weather.station=3,f=>f.weather.member=-1,f=>f.weather.loss=101,f=>f.weather.speed='3',
    f=>f.weather.reduction=76,f=>f.weather.apply=11,f=>f.weather.event=eventNames.length
  ]) {
    const bad=start()
    corrupt(bad.field)
    assert.throws(()=>restore(bad))
  }
})

test('CSV preserves field settings, separates scenario losses from applied pounds and leaves missing values blank', () => {
  const d=start()
  d.field.weather=custom({apply:10})
  let rows=csv(d)
  assert.equal(rows[0].member,'')
  assert.equal(rows[0].location,'custom')
  assert.equal(rows[0].kg_dm_available,'')
  assert.equal(rows[0].windbreak_sides,'East')
  assert.equal(rows[10].windbreak_sides,'None')
  assert.equal(rows[19].year,'10')
  assert.equal(rows[19].layout,'B')
  assert.equal(+rows[19].paddock_m2,384)
  assert.equal(+rows[19].before_storm_lb,1600)
  assert.equal(+rows[19].with_barrier_scenario_loss_lb,400)
  assert.equal(+rows[19].ulu_scenario_lb,1200)
  assert.equal(+rows[19].cumulative_lb,4560)
  assert.equal(+rows[18].ulu_scenario_lb,+rows[18].before_storm_lb)
  d.field.herd.forage=0
  d.field.weather=storm()
  rows=csv(d)
  assert.equal(rows[0].location,'PHTO')
  assert.equal(rows[0].member,'')
  assert.equal(+rows[0].kg_dm_available,0)
  assert.notEqual(rows[0].kg_dm_available,'')
  if (mini.points.length) {
    d.field.weather={...storm(),event:2,member:2}
    assert.equal(csv(d)[0].member,'3')
  }
})

test('the same row can reach different ground when the storm or station changes',()=>{
 const coverage=(event,station,height=3)=>{
  const frames=sampleSeries({...storm(),event,station})
  return singleEdges(frames[peakIndex(frames)],height)
 }
 assert.deepEqual(coverage(0,0),[125,825,0,0])
 assert.deepEqual(coverage(0,1),[0,250,825,0])
 assert.deepEqual(coverage(1,1),[0,0,275,725])
 assert.deepEqual(coverage(0,0,8),[125,1075,0,0])
 assert.deepEqual(singleEdges({kt:0,from:20},8),[0,0,0,0])
})

test('the trial keeps age and pasture fixed while the two edge lengths and wind exposure differ',()=>{
 const d=edgeTrial()
 assert.deepEqual(restore(d),d)
 assert.deepEqual(d.plans[0],d.plans[1])
 assert.notEqual(d.plans[0],d.plans[1])
 assert.deepEqual(d.field.layouts[0].mask,d.field.layouts[1].mask)
 for(const [station,a,b] of [[0,9,0],[1,2,10],[2,5,7]]){
  d.field.weather.station=station
  const rows=csv(d)
  assert.equal(+rows[7].windbreak_length_m,30)
  assert.equal(+rows[17].windbreak_length_m,40)
  assert.equal(+rows[7].peak_tree_tops_in_lee,a)
  assert.equal(+rows[17].peak_tree_tops_in_lee,b)
  assert.equal(+rows[7].ulu_scenario_lb,+rows[17].ulu_scenario_lb)
 }
})
