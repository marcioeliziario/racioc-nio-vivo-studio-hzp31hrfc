import { describe, expect, it } from 'vitest'
import { defaultEcgConfig, RHYTHMS, makeSignal, windowSeconds, SAMPLE_RATE, sampleWindow, isEcgConfig, withRhythm, visibleRate } from '../src/lib/ecg/engine'
import { ecgVisualSchema } from '../src/lib/ecg/schema'
describe('RV ECG Engine',()=>{
  it('generates finite deterministic samples for every preset',()=>{
    for(const r of RHYTHMS){const c=withRhythm(defaultEcgConfig,r.id);const a=makeSignal(c,12),b=makeSignal(c,12);expect(a.samples.length).toBe(6000);expect(a.samples.every(Number.isFinite)).toBe(true);expect(a.samples).toEqual(b.samples)}
  })
  it('keeps normal RR and measured rate at configured frequency',()=>{const a=makeSignal(defaultEcgConfig,12);expect(a.events[1].time-a.events[0].time).toBeCloseTo(.8);expect(visibleRate(a,10,defaultEcgConfig)).toBe(75)})
  it('produces irregular RR in AF without identical seed sequences',()=>{const c=withRhythm(defaultEcgConfig,'af'),a=makeSignal(c,12),b=makeSignal({...c,seed:2},12);const gaps=a.events.slice(1).map((e,i)=>e.time-a.events[i].time);expect(Math.max(...gaps)-Math.min(...gaps)).toBeGreaterThan(.1);expect(a.events).not.toEqual(b.events)})
  it('generates early ectopy and compensatory pattern',()=>{const a=makeSignal(withRhythm(defaultEcgConfig,'pvc'),12);const i=a.events.findIndex(e=>e.kind==='pvc');expect(a.events[i].time-a.events[i-1].time).toBeLessThan(.8);expect(a.events[i+1].time-a.events[i-1].time).toBeCloseTo(1.6)})
  it('returns zero in idealized asystole',()=>{const c=withRhythm(defaultEcgConfig,'asystole');const a=makeSignal(c,8);expect(a.events).toHaveLength(0);expect(a.samples.every(v=>v===0)).toBe(true);expect(visibleRate(a,8,c)).toBe(0)})
  it('preserves time calibration with fixed width',()=>{const a=makeSignal(defaultEcgConfig,12);expect(windowSeconds(25)).toBe(6);expect(windowSeconds(50)).toBe(3);expect(sampleWindow(a,10,defaultEcgConfig)).toHaveLength(6*SAMPLE_RATE);expect(sampleWindow(a,10,{...defaultEcgConfig,speed:50})).toHaveLength(3*SAMPLE_RATE)})
  it('rejects malformed parameters, versions, and excess duration',()=>{expect(isEcgConfig({...defaultEcgConfig,bpm:9999})).toBe(false);expect(isEcgConfig({...defaultEcgConfig,seed:NaN})).toBe(false);expect(isEcgConfig({...defaultEcgConfig,rhythm:'unknown'})).toBe(false);expect(()=>makeSignal(defaultEcgConfig,99999)).toThrow();expect(ecgVisualSchema.safeParse({type:'ecg',engineVersion:2,config:defaultEcgConfig}).success).toBe(false)})
  it('uses the RV educational sinus limits with no overlap',()=>{
    for(const bpm of [50,100]) expect(isEcgConfig({...defaultEcgConfig,bpm})).toBe(true)
    for(const bpm of [49,101]) expect(isEcgConfig({...defaultEcgConfig,bpm})).toBe(false)
    const brady=withRhythm(defaultEcgConfig,'brady')
    expect(isEcgConfig({...brady,bpm:49})).toBe(true)
    expect(isEcgConfig({...brady,bpm:50})).toBe(false)
    const tachy=withRhythm(defaultEcgConfig,'tachy')
    expect(isEcgConfig({...tachy,bpm:101})).toBe(true)
    expect(isEcgConfig({...tachy,bpm:100})).toBe(false)
  })
  it('round-trips versioned configuration',()=>{const v={type:'ecg',engineVersion:1,config:defaultEcgConfig};expect(ecgVisualSchema.parse(JSON.parse(JSON.stringify(v)))).toEqual(v)})
})
