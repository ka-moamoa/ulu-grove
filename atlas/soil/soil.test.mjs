import assert from 'node:assert/strict'
import test from 'node:test'
import {soil} from './soil.js'
import grid from './soil.json' with {type:'json'}

test('natural drainage, weighted water storage and minimum bedrock remain distinct', () => {
  assert.deepEqual(soil(19.69, -155.13), {
    name:'Hilo hydrous silty clay loam, 10 to 20 percent slopes', code:'903',
    survey:'HI801', mukey:'2424228', drainage:'Well drained', hydrologicGroup:'C',
    waterMm:303.2, bedrockCm:null
  })
  const kona = soil(19.61, -155.96)
  assert.equal(kona.mukey, '2371681')
  assert.equal(kona.waterMm, 53)
  assert.equal(kona.bedrockCm, 38)
  assert.equal(soil(20.09236, -155.70875).drainage, 'Poorly drained')
  assert.equal(soil(19.4, -155.27).survey, 'HI701')
})

test('unrated lava, numeric zeros, no coverage and invalid inputs are different', () => {
  const lava = soil(19.54236, -155.36569)
  assert.equal(lava.mukey, '2371215')
  assert.equal(lava.drainage, null)
  assert.equal(lava.bedrockCm, 0)
  assert.equal(lava.waterMm, 0)
  for(const p of [[19.1,-154.9],[21,-156],[19,204.8],[-155,19.6],[NaN,0],[null,-155]]) {
    assert.equal(soil(...p), null)
  }
})

test('run starts and ends select the expected unit, including no-data margins', () => {
  assert.equal(grid.units.length, 601)
  assert.equal(grid.units[0], null)
  let count = 0
  const seen = new Set()
  for(const [y,entry] of grid.rows.entries()) {
    const bytes = Buffer.from(entry, 'base64')
    let x = 0
    for(let i=0; i<bytes.length; i+=3) {
      const record = bytes.readUIntLE(i,3), end = record >> 10, unit = record & 1023
      assert.ok(end > x && end <= grid.width && unit < grid.units.length)
      if(unit) {
        count += end - x
        seen.add(unit)
      }
      for(const col of [x, end-1]) {
        assert.equal(soil(grid.north-(y+.5)/grid.scale, grid.west+(col+.5)/grid.scale), grid.units[unit])
      }
      x = end
    }
    assert.equal(x, grid.width)
  }
  assert.equal(seen.size, 599)
  assert.equal(count, 11643905)
})
