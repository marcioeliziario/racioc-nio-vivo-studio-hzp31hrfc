import type { AspectKey } from '@/types/studio'

export type CardioSound = 'B1' | 'B2' | 'B2-desdobrado' | 'B3' | 'B4' | 'sopro-ea' | 'sopro-im' | 'sopro-ia' | 'sopro-em'
export type CardioPhase = 'sistole' | 'diastole' | 'transicao'

export interface CardioParameters {
  heartRate: number
  focus: 'aortico' | 'pulmonar' | 'tricuspide' | 'mitral'
  intensity: number
  sound: CardioSound
  seed: number
}

export interface CardioLabState {
  schemaVersion: 1
  aspect: AspectKey
  paused: boolean
  loop: boolean
  elapsedSeconds: number
  parameters: CardioParameters
  mode: 'ensino' | 'avaliacao'
  answerVisible: boolean
}

export const CARDIO_SOUNDS: ReadonlyArray<{ id: CardioSound; label: string; mechanism: string; phase: CardioPhase; location: string; irradiation: string }> = [
  { id: 'B1', label: 'B1', mechanism: 'Fechamento das válvulas AV, representação sintética', phase: 'transicao', location: 'Focos mitral e tricúspide', irradiation: 'Sem irradiação modelada' },
  { id: 'B2', label: 'B2', mechanism: 'Fechamento das válvulas semilunares, representação sintética', phase: 'transicao', location: 'Focos aórtico e pulmonar', irradiation: 'Sem irradiação modelada' },
  { id: 'B2-desdobrado', label: 'B2 desdobrado', mechanism: 'Separação temporal ilustrativa de A2 e P2', phase: 'transicao', location: 'Foco pulmonar', irradiation: 'Sem irradiação modelada' },
  { id: 'B3', label: 'B3', mechanism: 'Som de baixa frequência na fase de enchimento rápido, modelo didático', phase: 'diastole', location: 'Foco mitral', irradiation: 'Sem irradiação modelada' },
  { id: 'B4', label: 'B4', mechanism: 'Som de baixa frequência associado à contração atrial, modelo didático', phase: 'diastole', location: 'Foco mitral', irradiation: 'Sem irradiação modelada' },
  { id: 'sopro-ea', label: 'Sopro de estenose aórtica', mechanism: 'Ruído sistólico crescente/decrescente sintético', phase: 'sistole', location: 'Foco aórtico', irradiation: 'Irradiação cervical apenas como rótulo didático' },
  { id: 'sopro-im', label: 'Sopro de insuficiência mitral', mechanism: 'Ruído holossistólico sintético', phase: 'sistole', location: 'Foco mitral', irradiation: 'Irradiação axilar apenas como rótulo didático' },
  { id: 'sopro-ia', label: 'Sopro de insuficiência aórtica', mechanism: 'Ruído diastólico decrescente sintético', phase: 'diastole', location: 'Foco aórtico', irradiation: 'Borda esternal apenas como rótulo didático' },
  { id: 'sopro-em', label: 'Sopro de estenose mitral', mechanism: 'Ruído diastólico sintético', phase: 'diastole', location: 'Foco mitral', irradiation: 'Sem irradiação modelada' },
]

export const DEFAULT_CARDIO_PARAMETERS: CardioParameters = { heartRate: 72, focus: 'mitral', intensity: 0.7, sound: 'B1', seed: 2801 }
export const cardioStateKey = (ownerId: string, projectId: string) => `rv-cardio-lab-v1:${ownerId || 'local'}:${projectId || 'standalone'}`
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, Number.isFinite(v) ? v : min))

export const normalizeCardioParameters = (input: Partial<CardioParameters> = {}): CardioParameters => ({
  heartRate: Math.round(clamp(input.heartRate ?? DEFAULT_CARDIO_PARAMETERS.heartRate, 30, 220)),
  focus: input.focus === 'aortico' || input.focus === 'pulmonar' || input.focus === 'tricuspide' || input.focus === 'mitral' ? input.focus : 'mitral',
  intensity: clamp(input.intensity ?? DEFAULT_CARDIO_PARAMETERS.intensity, 0, 1),
  sound: CARDIO_SOUNDS.some((sound) => sound.id === input.sound) ? input.sound as CardioSound : 'B1',
  seed: Math.round(clamp(input.seed ?? DEFAULT_CARDIO_PARAMETERS.seed, 1, 2_147_483_647)),
})

const hash = (n: number, seed: number) => {
  let x = (n + seed) | 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  return ((x ^ (x >>> 16)) >>> 0) / 0xffffffff
}

export const cardioCycle = (elapsedSeconds: number, parameters: CardioParameters) => {
  const p = normalizeCardioParameters(parameters)
  const cycle = 60 / p.heartRate
  const phase = ((elapsedSeconds % cycle) + cycle) % cycle / cycle
  return { cycleSeconds: cycle, phase, mechanical: phase < 0.35 ? 'sistole' as const : 'diastole' as const, heartRate: p.heartRate }
}

export const sampleCardioSignal = (elapsedSeconds: number, parameters: CardioParameters) => {
  const p = normalizeCardioParameters(parameters)
  const cycle = cardioCycle(elapsedSeconds, p)
  const pulse = Math.sin(cycle.phase * Math.PI * 2)
  const harmonic = Math.sin(cycle.phase * Math.PI * 4 + hash(Math.floor(elapsedSeconds * 20), p.seed))
  const onset = p.sound === 'B1' ? Math.exp(-Math.pow((cycle.phase - 0.04) / 0.025, 2)) : p.sound === 'B2' ? Math.exp(-Math.pow((cycle.phase - 0.34) / 0.025, 2)) : 0
  const murmur = p.sound.startsWith('sopro') ? Math.max(0, Math.sin(cycle.phase * Math.PI * 2)) * 0.65 : 0
  const low = p.sound === 'B3' ? Math.exp(-Math.pow((cycle.phase - 0.58) / 0.05, 2)) : p.sound === 'B4' ? Math.exp(-Math.pow((cycle.phase - 0.92) / 0.04, 2)) : 0
  return (onset * 0.9 + low * 0.55 + murmur * 0.35 + pulse * 0.04 + harmonic * 0.025) * p.intensity
}

export const serializeCardioState = (state: CardioLabState) => JSON.stringify({ ...state, schemaVersion: 1 })
export const parseCardioState = (raw: string): CardioLabState | null => {
  try {
    const value = JSON.parse(raw) as Partial<CardioLabState>
    if (value.schemaVersion !== 1 || !value.parameters || !['16:9', '9:16'].includes(String(value.aspect))) return null
    return { schemaVersion: 1, aspect: value.aspect as AspectKey, paused: Boolean(value.paused), loop: Boolean(value.loop), elapsedSeconds: Math.max(0, Number(value.elapsedSeconds) || 0), parameters: normalizeCardioParameters(value.parameters), mode: value.mode === 'avaliacao' ? 'avaliacao' : 'ensino', answerVisible: Boolean(value.answerVisible) }
  } catch { return null }
}
