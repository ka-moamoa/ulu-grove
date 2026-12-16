import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {rain,annualRain} from './rain.js'

test('UH climatology samples the containing grid cell, including seasonality and annual error',()=>{
 const hilo=rain(19.7203,-155.0485)
 assert.deepEqual(hilo,{
  annual:3303,error:43,dryMonth:6,driest:198,wetMonth:11,wettest:397,
  monthly:[245,247,356,316,222,198,279,256,259,257,397,270]
 })
 const kona=rain(19.7388,-156.0456)
 assert.deepEqual([kona.annual,kona.error,kona.dryMonth,kona.driest],[343,24,7,18])
 assert.equal(annualRain(19.7388,-156.0456),343)
 for(const coord of [[19.2,-154.8],[21.3,-157.8],[NaN,-155.1],[19.4,null],[19.4,155.2]]){
  assert.equal(rain(...coord),null)
  assert.equal(annualRain(...coord),null)
 }
})

test('all 462,000 cells agree with a digest of the original ASCII grids after millimeter rounding',()=>{
 const hash=createHash('sha256')
 let valid=0
 for(let row=0;row<660;row++){
  const buffer=Buffer.alloc(700*16*2)
  for(let col=0;col<700;col++){
   const lat=18.849+(659-row+.5)*.00225,lon=-156.243+(col+.5)*.00225
   const q=rain(lat,lon)
   assert.equal(annualRain(lat,lon),q?.annual??null)
   if(!q)continue
   valid++
   const fields=[q.annual,q.error,q.dryMonth,q.wetMonth,...q.monthly]
   for(let i=0;i<16;i++)buffer.writeUInt16LE(fields[i],(16*col+i)*2)
   assert.equal(q.driest,Math.min(...q.monthly))
   assert.equal(q.wettest,Math.max(...q.monthly))
  }
  hash.update(buffer)
 }
 assert.equal(valid,179685)
 assert.equal(hash.digest('hex'),'22b6dba4a5ca153944f06df6ab32c5b3cb178a16cf55567fa974e8f136bd33f1')
})
