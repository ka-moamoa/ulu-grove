import test from 'node:test'
import assert from 'node:assert/strict'
import {
  cells, defaults, entry, evaluate, initial, parse, radius, run, siteDemo,
  starter, table, windowFor, loiCount, names
} from './src/model.js'

const empty = () => Array(48).fill(null)
const evaluateAt = (plan, year = 10, changes = {}) =>
  evaluate(plan, year, {...defaults(), ...changes}, siteDemo())
const series = (plan, changes = {}) => run(plan, {...defaults(), ...changes}, siteDemo())
const fieldArea = result => result.cover * (40 * 30) / 100

test('starter layouts trade tree count for open bed area in year 10', () => {
  const [a, b] = initial().plans.map(plan => series(plan))
  assert.deepEqual(a.map(x => x.lb), [0, 0, 0, 0, 60, 480, 900, 1500, 2100, 2400])
  assert.deepEqual(b.map(x => x.lb), [0, 0, 0, 0, 40, 320, 600, 1000, 1400, 1600])
  const end = ({trees, beds, total, open, overlap, cover, marks}) =>
    [trees, beds, total, open, overlap, cover.toFixed(2), marks]
  assert.deepEqual(end(a[9]), [12, 12, 7440, 154.875, 8, '44.71', [18, 2, 2, 2]])
  assert.deepEqual(end(b[9]), [8, 12, 4960, 192, 0, '28.34', [14, 2, 2, 2]])
  assert.equal(a.find(x => x.overlap > 0).year, 8)
})

test('field, area, and running total invariants hold from empty to fully planted', () => {
  assert.equal(new Set(cells.map(c => c.label)).size, 48)
  for (const plan of [empty(), starter(), starter(1), cells.map(() => entry('ulu')),
    cells.map(() => entry('kalo'))]) {
    const before = structuredClone(plan)
    let total = 0, cover = 0
    for (const x of series(plan, {width: 12})) {
      total += x.lb
      assert.equal(x.total, total)
      assert.equal(x.marks.reduce((a, b) => a + b, 0), x.trees + x.beds)
      assert.equal(x.area, x.beds * 16)
      assert.ok(x.open >= 0 && x.open <= x.area)
      assert.ok(x.overlap >= 0 && x.overlap <= x.beds)
      assert.ok(x.cover >= cover && x.cover <= 100)
      cover = x.cover
    }
    assert.deepEqual(plan, before)
  }
})

test('planting year controls both age and when a cell first counts', () => {
  const p = empty()
  p[0] = entry('ulu', 3)
  p[7] = entry('kalo', 4)
  const years = series(p)
  assert.deepEqual(years[1].marks, [0, 0, 0, 0])
  assert.equal(years[1].cover, 0)
  assert.equal(years[1].details[0], undefined)
  assert.equal(years[2].details[0].age, 1)
  assert.equal(years[2].details[0].radius, radius(1, 8))
  assert.equal(years[2].area, 0)
  assert.equal(years[3].area, 16)
  assert.deepEqual(years[3].marks, [0, 1, 0, 1])
  assert.deepEqual(years.map(x => x.lb), [0, 0, 0, 0, 0, 0, 5, 40, 75, 125])
})

test('a one-year stress loss affects that year only, at 0%, 50%, and 100%', () => {
  const plan = starter()
  const baseline = series(plan, {loss: 0, event: 1})
  for (const loss of [0, 50, 100]) {
    const stressed = series(plan, {loss, event: 7})
    const removed = 900 * loss / 100
    stressed.forEach((x, i) => {
      assert.equal(x.lb, baseline[i].lb - (x.year === 7 ? removed : 0))
      assert.equal(x.total, baseline[i].total - (x.year >= 7 ? removed : 0))
      assert.equal(x.cover, baseline[i].cover)
      assert.equal(x.open, baseline[i].open)
    })
  }
})

test('delay shifts the reference harvest curve independently of crown growth', () => {
  const p = empty()
  p[27] = entry('ulu', 2)
  const normal = series(p)
  const late = series(p, {delay: 2})
  assert.deepEqual(late.map(x => x.lb), [0, 0, 0, 0, 0, 0, 0, 5, 40, 75])
  assert.deepEqual(late.map(x => x.cover), normal.map(x => x.cover))
  assert.equal(series(p, {delay: 2, loss: 100, event: 8})[9].total, 115)
})

test('variety labels and site marks do not silently alter harvest or crown geometry', () => {
  const p = starter()
  const original = series(p)
  const relabeled = p.map(item => item?.kind === 'ulu' ? {...item, v: 5} : item)
  const marked = run(relabeled, defaults(), Array(48).fill(1))
  const metrics = ({lb, total, open, overlap, cover, close}) => [lb, total, open, overlap, cover, close]
  assert.deepEqual(marked.map(metrics), original.map(metrics))
  assert.deepEqual(marked[9].marks, [0, 24, 0, 0])
  assert.equal(marked[9].details[0].v, 5)
})

test('sampled crowns approximate the union of disks and clip to the plot', () => {
  const crowns = (...indices) => cells.map(c => indices.includes(c.id) ? entry('ulu') : null)
  const middle = evaluateAt(crowns(27))
  const pair = evaluateAt(crowns(27, 28))
  const corner = evaluateAt(crowns(0))
  // Analytic areas in m². Allow 1 m² of error for the 25 cm centre-point grid.
  const r = 4, d = 5, h = d / 2
  const circle = Math.PI * r ** 2
  const lens = 2 * r ** 2 * Math.acos(h / r) - d * Math.sqrt(r ** 2 - h ** 2)
  const clipped = circle / 4 + h ** 2 + h * Math.sqrt(r ** 2 - h ** 2) + r ** 2 * Math.asin(h / r)
  assert.ok(Math.abs(fieldArea(middle) - circle) < 1)
  assert.ok(Math.abs(fieldArea(pair) - (2 * circle - lens)) < 1)
  assert.ok(Math.abs(fieldArea(corner) - clipped) < 1)
  assert.equal(pair.close, 1)
  assert.equal(evaluateAt(crowns(27, 28, 35)).close, 3)
  assert.equal(evaluateAt(crowns(27, 29), 10, {width: 10}).close, 0, 'tangent crowns')
})

test('two crowns touching one bed count one affected bed, including full cover', () => {
  const p = empty()
  p[26] = p[28] = entry('ulu')
  p[27] = entry('uala')
  const mature = evaluateAt(p)
  assert.equal(mature.overlap, 1)
  assert.equal(mature.details[27].open, 9.25)
  assert.equal(mature.open, 9.25)
  assert.equal(evaluateAt(p, 1).open, 16)
  assert.equal(evaluateAt(p, 10, {width: 12}).open, 0)
})

test('month windows distinguish the same year, crossing December, and next year', () => {
  const window = (kind, month) => windowFor({kind, month})
  assert.deepEqual(window('uala', 2), {
    text: 'Aug–Sep', check: true, peak: true, following: false, cross: false
  })
  assert.deepEqual(window('uala', 6), {
    text: 'Dec–Jan', check: false, peak: true, following: false, cross: true
  })
  assert.deepEqual(window('uala', 10), {
    text: 'Apr–May', check: false, peak: false, following: true, cross: false
  })
  assert.deepEqual(window('kalo', 0), {
    text: 'Nov–Jan', check: false, peak: true, following: false, cross: true
  })
  assert.equal(window('kalo', 3).text, 'Feb–Apr')
  assert.equal(window('kalo', 3).following, true)
})

test('one flooded loʻi per active kalo square, including previously saved layouts', () => {
  assert.equal(names.kalo, 'Loʻi kalo')
  const data = initial()
  data.plans[0] = empty()
  data.plans[0][1] = entry('uala')
  data.plans[0][2] = entry('ulu')
  data.plans[0][4] = entry('kalo', 3)
  data.plans[0][47] = entry('kalo', 7)
  const [a, b] = parse(data).plans.map(plan => series(plan))
  assert.deepEqual(a.map(loiCount), [0, 0, 1, 1, 1, 1, 2, 2, 2, 2])
  for (const row of a) assert.equal(row.area, 16 * (loiCount(row) + 1))
  assert.equal(loiCount(b[0]), 6)
})

test('a loʻi harvest stays 10–12 months after planting even beyond the decade', () => {
  const harvest = (month, start) => windowFor({...entry('kalo', start), month}).firstHarvest
  assert.equal(windowFor(entry('kalo')).firstHarvest, 'Feb–Apr · Y2')
  assert.equal(harvest(0, 4), 'Nov Y4–Jan Y5')
  assert.equal(harvest(1, 9), 'Dec Y9–Feb Y10')
  assert.equal(harvest(2, 4), 'Jan–Mar · Y5')
  assert.equal(harvest(11, 10), 'Oct–Dec · Y11')
})

test('JSON round trip retains custom edits and strips unrelated properties', () => {
  const data = initial()
  data.settings = {width: 12, delay: 2, event: 10, loss: 100}
  data.plans[1][7] = {...entry('ulu', 10, 5), month: 11}
  data.site[7] = 3
  const edited = JSON.parse(JSON.stringify(data))
  edited.extra = true
  edited.plans[1][7].extra = true
  const restored = parse(edited)
  assert.deepEqual(restored, data)
  restored.plans[1][7].month = 0
  restored.site[7] = 0
  assert.equal(edited.plans[1][7].month, 11)
  assert.equal(edited.site[7], 3)
})

test('import rejects malformed settings, layouts, crop entries and site marks', () => {
  assert.throws(() => parse(null))
  const bad = change => {
    const d = initial()
    change(d)
    assert.throws(() => parse(d))
  }
  bad(d => { d.version = 2 })
  bad(d => { d.plans.pop() })
  bad(d => { d.plans[0].pop() })
  bad(d => { d.site.pop() })
  bad(d => { d.site[0] = 4 })
  for (const [key, value] of [['width', 5], ['width', '8'], ['delay', 3], ['loss', -1],
    ['loss', 101], ['event', 0], ['event', 11]]) {
    bad(d => { d.settings[key] = value })
  }
  for (const [key, value] of [['kind', 'other'], ['kind', '__proto__'], ['kind', ['ulu']],
    ['v', 6], ['start', 0], ['start', 11], ['start', 1.5], ['month', 12], ['month', -1]]) {
    bad(d => { d.plans[0][0][key] = value })
  }
})

test('CSV has two ordered decades with units, settings, and stress-adjusted totals', () => {
  const data = initial()
  data.settings.loss = 50
  const [header, ...rows] = table(data).split('\r\n').map(line => line.split(','))
  assert.equal(rows.length, 20)
  assert.equal(header.length, 17)
  assert.equal(header[3], 'ulu_scenario_lb')
  assert.equal(header[8], 'beds_outside_crowns_m2')
  rows.forEach((row, i) => {
    assert.equal(row.length, header.length)
    assert.equal(row[0], i < 10 ? 'A' : 'B')
    assert.equal(+row[1], i % 10 + 1)
    assert.ok(row.slice(1).every(v => v !== '' && Number.isFinite(+v)))
    assert.deepEqual(row.slice(-4), ['8', '0', '7', '50'])
  })
  assert.deepEqual(rows[6].slice(3, 5), ['450', '990'])
  assert.deepEqual(rows[9].slice(3, 10), ['2400', '6990', '44.71', '0', '192', '154.875', '8'])
  assert.deepEqual(rows[19].slice(3, 5), ['1600', '4660'])
})
