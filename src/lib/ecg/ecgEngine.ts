import type { AspectKey } from '@/types/studio'

export const ECG_SAMPLE_RATE = 250
export const ECG_LEADS = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'] as const
export type EcgLead = (typeof ECG_LEADS)[number]
export type EcgRhythm = 'sinusal' | 'bradicardia-sinusal' | 'taquicardia-sinusal' | 'fibrilacao-atrial' | 'flutter-atrial' | 'extrassistole-atrial' | 'extrassistole-ventricular' | 'bloqueio-av-1' | 'bloqueio-av-2' | 'bloqueio-av-3' | 'taquicardia-supraventricular' | 'taquicardia-ventricular' | 'fibrilacao-ventricular'

export interface EcgParameters {
  rhythm: EcgRhythm
  heartRate: number
  prMs: number
  qrsMs: number
  qtMs: number
  axisDegrees: number
  amplitudeMv: number
  noiseMv: number
  speedMmPerSecond: 25 | 50
  gainMmPerMv: 5 | 10 | 20
  seed: number
}

export interface EcgLabState {
  schemaVersion: 1
  aspect: AspectKey
  paused: boolean
  durationSeconds: number
  parameters: EcgParameters
  answerVisible: boolean
}

export const DEFAULT_ECG_PARAMETERS: EcgParameters = {
  rhythm: 'sinusal', heartRate: 72, prMs: 160, qrsMs: 90, qtMs: 380,
  axisDegrees: 45, amplitudeMv: 1, noiseMv: 0, speedMmPerSecond: 25, gainMmPerMv: 10, seed: 1731,
}

export const ECG_RHYTHMS: ReadonlyArray<{ id: EcgRhythm; label: string; rateHint: string }> = [
  { id: 'sinusal', label: 'Ritmo sinusal', rateHint: 'FC didática 50–100 bpm (limites desta aplicação)' },
  { id: 'bradicardia-sinusal', label: 'Bradicardia sinusal', rateHint: 'FC abaixo de 50 bpm neste catálogo' },
  { id: 'taquicardia-sinusal', label: 'Taquicardia sinusal', rateHint: 'FC acima de 100 bpm neste catálogo' },
  { id: 'fibrilacao-atrial', label: 'Fibrilação atrial', rateHint: 'R-R irregular; sem ondas P organizadas' },
  { id: 'flutter-atrial', label: 'Flutter atrial', rateHint: 'Atividade atrial periódica ilustrativa' },
  { id: 'extrassistole-atrial', label: 'Extrassístole atrial', rateHint: 'Batimento prematuro com morfologia atrial simplificada' },
  { id: 'extrassistole-ventricular', label: 'Extrassístole ventricular', rateHint: 'Batimento prematuro com QRS alargado simplificado' },
  { id: 'bloqueio-av-1', label: 'Bloqueio AV de primeiro grau', rateHint: 'PR prolongado ilustrativo' },
  { id: 'bloqueio-av-2', label: 'Bloqueio AV de segundo grau', rateHint: 'Condução intermitente simplificada; subtipos não diferenciados' },
  { id: 'bloqueio-av-3', label: 'Bloqueio AV avançado/completo', rateHint: 'Dissociação A-V ilustrativa' },
  { id: 'taquicardia-supraventricular', label: 'Taquicardia supraventricular', rateHint: 'Taquicardia regular didática' },
  { id: 'taquicardia-ventricular', label: 'Taquicardia ventricular', rateHint: 'Taquicardia regular com QRS largo ilustrativo' },
  { id: 'fibrilacao-ventricular', label: 'Fibrilação ventricular', rateHint: 'Traçado caótico sintético, não diagnóstico' },
]

export const normalizeEcgParameters = (input: Partial<EcgParameters> = {}): EcgParameters => {
  const p = { ...DEFAULT_ECG_PARAMETERS, ...input }
  const integer = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number.isFinite(v) ? v : lo)))
  const finite = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo))
  return {
    rhythm: ECG_RHYTHMS.some((rhythm) => rhythm.id === p.rhythm) ? p.rhythm : 'sinusal',
    heartRate: integer(p.heartRate, 20, 240), prMs: integer(p.prMs, 80, 400),
    qrsMs: integer(p.qrsMs, 50, 240), qtMs: integer(p.qtMs, 200, 700),
    axisDegrees: integer(p.axisDegrees, -180, 180), amplitudeMv: finite(p.amplitudeMv, 0.1, 5),
    noiseMv: finite(p.noiseMv, 0, 0.3),
    speedMmPerSecond: p.speedMmPerSecond === 50 ? 50 : 25,
    gainMmPerMv: p.gainMmPerMv === 5 || p.gainMmPerMv === 20 ? p.gainMmPerMv : 10,
    seed: integer(p.seed, 1, 2_147_483_647),
  }
}

const leadVector: Record<EcgLead, [number, number]> = {
  I: [0, 0.5], II: [0.866, 0.5], III: [0.866, 0], aVR: [-0.75, -0.433], aVL: [-0.25, 0.433], aVF: [0, -0.5],
  V1: [-0.4, -0.2], V2: [-0.2, 0.1], V3: [0.15, 0.35], V4: [0.55, 0.3], V5: [0.75, 0.15], V6: [0.9, 0.05],
}

const wrap = (v: number, period: number) => ((v % period) + period) % period
const gaussian = (phase: number, center: number, width: number) => Math.exp(-0.5 * (Math.abs(phase - center) / width) ** 2)
const seededNoise = (index: number, seed: number) => {
  let x = (index + seed) | 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  x ^= x >>> 16
  return (x >>> 0) / 0xffffffff * 2 - 1
}

const beatInterval = (index: number, p: EcgParameters) => {
  const nominal = 60 / p.heartRate
  if (p.rhythm === 'fibrilacao-atrial') return nominal * (0.72 + ((seededNoise(index, p.seed) + 1) / 2) * 0.56)
  return nominal
}

const isDroppedBeat = (index: number, rhythm: EcgRhythm) => rhythm === 'bloqueio-av-2' && index % 3 === 2
const isPremature = (index: number, rhythm: EcgRhythm) =>
  (rhythm === 'extrassistole-atrial' || rhythm === 'extrassistole-ventricular') && index % 4 === 3

const beatStart = (beat: number, p: EcgParameters) => {
  let t = 0
  for (let i = 0; i < beat; i++) t += beatInterval(i, p)
  return t
}

const rhythmOverride = (p: EcgParameters) => {
  if (p.rhythm === 'bradicardia-sinusal') return { ...p, heartRate: Math.min(49, p.heartRate) }
  if (p.rhythm === 'taquicardia-sinusal') return { ...p, heartRate: Math.max(101, p.heartRate) }
  if (p.rhythm === 'taquicardia-supraventricular') return { ...p, heartRate: Math.max(150, p.heartRate) }
  if (p.rhythm === 'taquicardia-ventricular') return { ...p, heartRate: Math.max(130, p.heartRate), qrsMs: Math.max(140, p.qrsMs) }
  return p
}

export const sampleLead = (lead: EcgLead, timeSeconds: number, input: EcgParameters = DEFAULT_ECG_PARAMETERS): number => {
  const p = rhythmOverride(normalizeEcgParameters(input))
  const [vx, vy] = leadVector[lead]
  const axis = (p.axisDegrees * Math.PI) / 180
  const projection = vx * Math.cos(axis) + vy * Math.sin(axis)
  const gain = p.gainMmPerMv / 10
  if (p.rhythm === 'fibrilacao-ventricular') {
    return (seededNoise(Math.floor(timeSeconds * ECG_SAMPLE_RATE), p.seed) * 0.55 + Math.sin(timeSeconds * 17) * 0.22 + Math.sin(timeSeconds * 29) * 0.12) * projection * p.amplitudeMv * gain
  }
  const heartPeriod = 60 / p.heartRate
  const estimatedBeat = Math.max(0, Math.floor(timeSeconds / Math.max(0.18, heartPeriod * 0.65)))
  let value = 0
  const flutter = p.rhythm === 'flutter-atrial'
  const fibrillation = p.rhythm === 'fibrilacao-atrial'
  for (let beat = Math.max(0, estimatedBeat - 3); beat <= estimatedBeat + 1; beat++) {
    const start = beatStart(beat, p)
    const interval = beatInterval(beat, p)
    const premature = isPremature(beat, p.rhythm)
    const actualStart = start + (premature ? -interval * 0.28 : 0)
    const phase = wrap(timeSeconds - actualStart, interval)
    const dropped = isDroppedBeat(beat, p.rhythm)
    const wide = p.rhythm === 'extrassistole-ventricular' && premature || p.rhythm === 'taquicardia-ventricular'
    if (!fibrillation && !dropped) {
      if (flutter) {
        const flutterPhase = wrap(timeSeconds, 0.24)
        value += projection * 0.09 * Math.sin((flutterPhase / 0.24) * Math.PI * 2)
      } else if (!fibrillation) {
        value += projection * 0.12 * gaussian(phase, interval * 0.16, interval * 0.035)
      }
      const qrsCenter = wide ? interval * 0.48 : interval * 0.42
      const qrsWidth = wide ? interval * 0.06 : interval * 0.018 * (p.qrsMs / 90)
      value += projection * p.amplitudeMv * (gaussian(phase, qrsCenter, qrsWidth * 0.38) - 0.25 * gaussian(phase, qrsCenter - qrsWidth, qrsWidth * 0.5) - 0.2 * gaussian(phase, qrsCenter + qrsWidth, qrsWidth * 0.65))
      value += projection * 0.28 * gaussian(phase, interval * 0.68, interval * 0.06)
    }
  }
  if (fibrillation) value += seededNoise(Math.floor(timeSeconds * 12), p.seed) * 0.08
  value += p.noiseMv * seededNoise(Math.floor(timeSeconds * ECG_SAMPLE_RATE), p.seed) + Math.sin(timeSeconds * 0.35) * 0.015
  return value * gain
}

export const generateEcg = (input: EcgParameters, durationSeconds = 8) => {
  const p = normalizeEcgParameters(input)
  const effective = rhythmOverride(p)
  const count = Math.max(1, Math.min(60_000, Math.round(durationSeconds * ECG_SAMPLE_RATE)))
  const signals = {} as Record<EcgLead, number[]>
  for (const lead of ECG_LEADS) {
    const values: number[] = []
    for (let index = 0; index < count; index++) values.push(sampleLead(lead, index / ECG_SAMPLE_RATE, effective))
    signals[lead] = values
  }
  return { sampleRate: ECG_SAMPLE_RATE, durationSeconds: count / ECG_SAMPLE_RATE, parameters: effective, signals }
}

export const ecgStateKey = (ownerId: string, projectId: string) => `rv-ecg-lab-v1:${ownerId || 'local'}:${projectId || 'standalone'}`

export const serializeEcgState = (state: EcgLabState) => JSON.stringify({ ...state, schemaVersion: 1 })
export const parseEcgState = (raw: string): EcgLabState | null => {
  try {
    const value = JSON.parse(raw) as Partial<EcgLabState>
    if (value.schemaVersion !== 1 || !value.parameters || !['16:9', '9:16'].includes(String(value.aspect))) return null
    return { schemaVersion: 1, aspect: value.aspect as AspectKey, paused: Boolean(value.paused), durationSeconds: Math.max(2, Math.min(30, value.durationSeconds ?? 8)), parameters: normalizeEcgParameters(value.parameters), answerVisible: Boolean(value.answerVisible) }
  } catch { return null }
}

export const ecgCalibration = { smallSquareMm: 1, largeSquareMm: 5, secondsAt25mmPerSecondPerLargeSquare: 0.2, secondsAt50mmPerSecondPerLargeSquare: 0.1, millimetersPerMillivoltAt10mmPerMillivolt: 10 }
