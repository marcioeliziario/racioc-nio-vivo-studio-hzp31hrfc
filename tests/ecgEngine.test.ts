import { describe, expect, it } from 'vitest'
import { DEFAULT_ECG_PARAMETERS, ECG_LEADS, generateEcg, parseEcgState, sampleLead, serializeEcgState, type EcgParameters } from '@/lib/ecg/ecgEngine'

const params = (patch: Partial<EcgParameters> = {}) => ({ ...DEFAULT_ECG_PARAMETERS, ...patch })

describe('synthetic ECG engine', () => {
  it('generates deterministic related signals across twelve leads', () => {
    const first = generateEcg(params({ seed: 41 }), 2)
    const second = generateEcg(params({ seed: 41 }), 2)
    expect(first.signals.I).toEqual(second.signals.I)
    expect(Object.keys(first.signals)).toHaveLength(12)
    expect(first.signals.I).not.toEqual(first.signals.II)
    expect(first.signals.III[100]).toBeCloseTo(first.signals.II[100] - first.signals.I[100], 2)
  })

  it('clamps rhythm-specific sinus rates to the mission thresholds', () => {
    expect(generateEcg(params({ rhythm: 'bradicardia-sinusal', heartRate: 72 }), 1).parameters.heartRate).toBe(49)
    expect(generateEcg(params({ rhythm: 'taquicardia-sinusal', heartRate: 72 }), 1).parameters.heartRate).toBe(101)
    expect(generateEcg(params({ rhythm: 'sinusal', heartRate: 49 }), 1).parameters.heartRate).toBe(49)
  })

  it('respects duration/sample frequency, calibration, gain and speed', () => {
    const result = generateEcg(params({ gainMmPerMv: 20 }), 3)
    expect(result.signals.II).toHaveLength(750)
    expect(result.sampleRate).toBe(250)
    expect(result.parameters.gainMmPerMv).toBe(20)
    expect(ECG_LEADS).toHaveLength(12)
  })

  it('produces different rhythms and deterministic noise', () => {
    const clean = params({ noiseMv: 0, seed: 9 })
    const noisy = params({ noiseMv: 0.2, seed: 9 })
    expect(sampleLead('II', 0.4, clean)).not.toBe(sampleLead('II', 0.4, noisy))
    expect(generateEcg(params({ rhythm: 'fibrilacao-ventricular', seed: 7 }), 1).signals.V1).toEqual(
      generateEcg(params({ rhythm: 'fibrilacao-ventricular', seed: 7 }), 1).signals.V1,
    )
  })

  it('round-trips and validates serializable lab state', () => {
    const state = { schemaVersion: 1 as const, aspect: '9:16' as const, paused: true, durationSeconds: 6, parameters: params({ rhythm: 'flutter-atrial' }), answerVisible: false }
    expect(parseEcgState(serializeEcgState(state))).toEqual(state)
    expect(parseEcgState('{broken')).toBeNull()
  })
})
