// RV ECG Engine 1. Original educational waveform synthesis, no legacy assets.
export const SAMPLE_RATE = 500
export const SESSION_SECONDS = 180
export const RHYTHMS = [
  { id: 'sinus', label: 'Ritmo sinusal', bpm: 75, min: 60, max: 100, clue: 'Compare ondas P, regularidade e relação P-QRS.' },
  { id: 'brady', label: 'Bradicardia sinusal', bpm: 45, min: 30, max: 59, clue: 'Observe o espaçamento entre complexos com padrão sinusal.' },
  { id: 'tachy', label: 'Taquicardia sinusal', bpm: 125, min: 101, max: 170, clue: 'Procure ondas P e relação P-QRS em um ritmo rápido.' },
  { id: 'sinus-arrhythmia', label: 'Arritmia sinusal', bpm: 75, min: 55, max: 95, clue: 'Compare a variação cíclica dos intervalos RR, com ondas P.' },
  { id: 'af', label: 'Fibrilação atrial', bpm: 105, min: 45, max: 155, clue: 'Procure ausência de ondas P organizadas e irregularidade dos RR.' },
  { id: 'flutter', label: 'Flutter atrial 2:1', bpm: 150, min: 120, max: 175, clue: 'Observe atividade atrial repetitiva e condução ventricular 2:1.' },
  { id: 'pvc', label: 'Extrassístoles ventriculares', bpm: 75, min: 55, max: 100, clue: 'Compare o complexo prematuro largo e o intervalo pós-extrassístole.' },
  { id: 'av1', label: 'BAV de primeiro grau', bpm: 65, min: 45, max: 85, clue: 'Observe condução P-QRS com intervalo PR prolongado.' },
  { id: 'vt', label: 'Taquicardia ventricular monomórfica', bpm: 165, min: 120, max: 200, clue: 'Observe taquicardia regular com complexos largos; a tira isolada não prova origem ventricular.' },
  { id: 'asystole', label: 'Assistolia (modelo idealizado)', bpm: 0, min: 0, max: 0, clue: 'Ausência de atividade organizada no modelo; na prática é necessário excluir falha de aquisição.' },
] as const
export type RhythmId = typeof RHYTHMS[number]['id']
export const rhythmInfo = (id: RhythmId) => RHYTHMS.find(r => r.id === id)!
export type EcgConfig = { rhythm: RhythmId; bpm: number; seed: number; speed: 25 | 50; gain: 5 | 10 | 20; showDiagnosis: boolean }
export const defaultEcgConfig: EcgConfig = { rhythm: 'sinus', bpm: 75, seed: 4201, speed: 25, gain: 10, showDiagnosis: false }
export function isEcgConfig(value: unknown): value is EcgConfig {
  if (typeof value !== 'object' || !value) return false
  const x = value as Record<string, unknown>
  const r = RHYTHMS.find(r => r.id === x.rhythm)
  return !!r && typeof x.bpm === 'number' && Number.isInteger(x.bpm) && x.bpm >= r.min && x.bpm <= r.max &&
    typeof x.seed === 'number' && Number.isInteger(x.seed) && x.seed >= 0 && x.seed <= 4294967295 &&
    (x.speed === 25 || x.speed === 50) && (x.gain === 5 || x.gain === 10 || x.gain === 20) && typeof x.showDiagnosis === 'boolean'
}
export function withRhythm(config: EcgConfig, rhythm: RhythmId): EcgConfig {
  return { ...config, rhythm, bpm: rhythmInfo(rhythm).bpm }
}
export type EcgEvent = { time: number; kind: 'normal' | 'pvc' | 'wide' }
export type Signal = { samples: Float32Array; events: EcgEvent[]; seconds: number }
function rng(seed: number) {
  let state = seed >>> 0
  return () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296 }
}
export function makeSignal(config: EcgConfig, seconds = SESSION_SECONDS): Signal {
  if (!isEcgConfig(config) || !Number.isFinite(seconds) || seconds < 1 || seconds > SESSION_SECONDS) throw new Error('Configuração ECG inválida')
  const n = Math.round(seconds * SAMPLE_RATE), samples = new Float32Array(n), events: EcgEvent[] = []
  const { rhythm, bpm } = config
  if (rhythm === 'asystole') return { samples, events, seconds: n / SAMPLE_RATE }
  const random = rng(config.seed), rr = 60 / bpm
  const stamp = (center: number, amplitude: number, sigma: number) => {
    const lo = Math.max(0, Math.floor((center - 4 * sigma) * SAMPLE_RATE))
    const hi = Math.min(n - 1, Math.ceil((center + 4 * sigma) * SAMPLE_RATE))
    for (let i = lo; i <= hi; i++) { const v = (i / SAMPLE_RATE - center) / sigma; samples[i] += amplitude * Math.exp(-v * v / 2) }
  }
  // Build atrial baseline separately from ventricular events.
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE
    if (rhythm === 'af') samples[i] = 0.025 * Math.sin(2 * Math.PI * 6.1 * t) + 0.018 * Math.sin(2 * Math.PI * 8.7 * t + 0.8)
    if (rhythm === 'flutter') {
      const phase = (t * 2 * bpm / 60 + 0.4) % 1
      samples[i] = 0.13 * (phase < 0.8 ? 1 - 2 * phase / 0.8 : -1 + 2 * (phase - 0.8) / 0.2)
    }
  }
  const beat = (time: number, kind: EcgEvent['kind']) => {
    if (time >= 0 && time < n / SAMPLE_RATE) events.push({ time, kind })
    const wide = kind !== 'normal'
    if (!wide && rhythm !== 'af' && rhythm !== 'flutter') {
      const prCenter = rhythm === 'av1' ? 0.27 : Math.min(0.165, 0.33 * rr)
      stamp(time - prCenter, 0.13, 0.023)
    }
    if (wide) {
      stamp(time - 0.045, -0.26, 0.021); stamp(time, 1.12, 0.032); stamp(time + 0.065, -0.52, 0.027)
      stamp(time + Math.min(0.20, rr * 0.50), -0.28, 0.045)
    } else {
      stamp(time - 0.026, -0.12, 0.009); stamp(time, 1.05, 0.012); stamp(time + 0.027, -0.23, 0.012)
      stamp(time + Math.min(0.25, rr * 0.50), 0.29, Math.min(0.050, rr * 0.10))
    }
  }
  let index = 0
  for (let t = -rr; t < n / SAMPLE_RATE + 0.4;) {
    let interval = rr
    if (rhythm === 'af') interval = rr * (0.66 + 0.68 * random())
    if (rhythm === 'sinus-arrhythmia') interval = rr * (1 + 0.16 * Math.sin(2 * Math.PI * t / 4.2))
    beat(t, rhythm === 'vt' ? 'wide' : 'normal')
    if (rhythm === 'pvc' && index % 4 === 2) { beat(t + 0.62 * rr, 'pvc'); interval = 2 * rr }
    t += interval
    index++
  }
  return { samples, events, seconds: n / SAMPLE_RATE }
}
export const windowSeconds = (speed: EcgConfig['speed']) => 150 / speed
export function sampleWindow(signal: Signal, endSeconds: number, config: EcgConfig): Float32Array {
  const count = Math.round(windowSeconds(config.speed) * SAMPLE_RATE)
  const end = Math.min(signal.samples.length, Math.max(count, Math.round(endSeconds * SAMPLE_RATE)))
  return signal.samples.slice(end - count, end)
}
export function visibleRate(signal: Signal, endSeconds: number, config: EcgConfig): number | null {
  const end = Math.min(signal.seconds, Math.max(windowSeconds(config.speed), endSeconds))
  const list = signal.events.filter(e => e.time >= end - windowSeconds(config.speed) && e.time < end)
  if (config.rhythm === 'asystole') return 0
  if (list.length < 2) return null
  return Math.round(60 * (list.length - 1) / (list[list.length - 1].time - list[0].time))
}
