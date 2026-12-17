import { describe, expect, it } from 'vitest'
import { DEFAULT_CARDIO_PARAMETERS, cardioCycle, normalizeCardioParameters, parseCardioState, sampleCardioSignal, serializeCardioState, type CardioLabState } from '@/lib/cardio/cardioEngine'

describe('cardiac cycle engine', () => {
  it('keeps cycle timing tied to heart rate', () => {
    expect(cardioCycle(0, { ...DEFAULT_CARDIO_PARAMETERS, heartRate: 60 }).cycleSeconds).toBe(1)
    expect(cardioCycle(0.5, { ...DEFAULT_CARDIO_PARAMETERS, heartRate: 60 }).mechanical).toBe('diastole')
  })
  it('normalizes safe audio parameters', () => {
    const value = normalizeCardioParameters({ heartRate: 999, intensity: -1, sound: 'invalid' as never })
    expect(value.heartRate).toBe(220)
    expect(value.intensity).toBe(0)
    expect(value.sound).toBe('B1')
  })
  it('is deterministic and differentiates heart sounds from murmurs', () => {
    const b1 = sampleCardioSignal(0.04, { ...DEFAULT_CARDIO_PARAMETERS, sound: 'B1', seed: 5 })
    const murmur = sampleCardioSignal(0.04, { ...DEFAULT_CARDIO_PARAMETERS, sound: 'sopro-ea', seed: 5 })
    expect(b1).not.toBe(murmur)
    expect(sampleCardioSignal(0.2, { ...DEFAULT_CARDIO_PARAMETERS, seed: 5 })).toBe(sampleCardioSignal(0.2, { ...DEFAULT_CARDIO_PARAMETERS, seed: 5 }))
  })
  it('round-trips serializable state and rejects invalid state', () => {
    const state: CardioLabState = { schemaVersion: 1, aspect: '16:9', paused: false, loop: true, elapsedSeconds: 2, parameters: DEFAULT_CARDIO_PARAMETERS, mode: 'ensino', answerVisible: false }
    expect(parseCardioState(serializeCardioState(state))).toEqual(state)
    expect(parseCardioState('invalid')).toBeNull()
  })
})
