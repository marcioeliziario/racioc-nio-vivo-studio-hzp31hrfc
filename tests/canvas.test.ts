import { describe, expect, it } from 'vitest'
import { fitCanvas } from '../src/lib/presentations/canvas'

describe('RV Canvas', () => {
  it('fits a full HD screen exactly', () => {
    expect(fitCanvas({ width: 1920, height: 1080 })).toEqual({scale:1,width:1920,height:1080,x:0,y:0})
  })
  it('preserves the aspect ratio on a portrait phone', () => {
    const result = fitCanvas({width:390,height:844})
    expect(result.width).toBeCloseTo(390)
    expect(result.height).toBeCloseTo(219.375)
    expect(result.y).toBeCloseTo(312.3125)
  })
  it('centers on a 4:3 projector', () => {
    expect(fitCanvas({width:1024,height:768})).toMatchObject({width:1024,height:576,x:0,y:96})
  })
  it('handles a hidden or invalid viewport', () => {
    expect(fitCanvas({width:0,height:768}).scale).toBe(0)
    expect(fitCanvas({width:NaN,height:768}).scale).toBe(0)
  })
})
