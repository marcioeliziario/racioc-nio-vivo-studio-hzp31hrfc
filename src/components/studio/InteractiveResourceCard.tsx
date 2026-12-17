import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { SingleAudioCoordinator } from '@/lib/presentations/interactiveResource'
import { ECG_RHYTHMS, DEFAULT_ECG_PARAMETERS, generateEcg, normalizeEcgParameters, type EcgParameters, type EcgRhythm } from '@/lib/ecg/ecgEngine'
import { CARDIO_SOUNDS, DEFAULT_CARDIO_PARAMETERS, normalizeCardioParameters, sampleCardioSignal, type CardioParameters, type CardioSound } from '@/lib/cardio/cardioEngine'
import type { InteractiveResourceReference } from '@/lib/presentations/document'

const safety = 'Traçado sintético educacional. Não usar para diagnóstico nem como reprodução de exame real.'
const sharedAudio = new SingleAudioCoordinator()
const normalizeEcgState = (value: unknown): EcgParameters => {
  if (typeof value !== 'object' || value === null) return DEFAULT_ECG_PARAMETERS
  const raw = value as Partial<EcgParameters>
  return normalizeEcgParameters({
    ...raw,
    rhythm: ECG_RHYTHMS.some(item => item.id === raw.rhythm) ? raw.rhythm : 'sinusal',
  })
}
const normalizeCardioState = (value: unknown): CardioParameters => {
  if (typeof value !== 'object' || value === null) return DEFAULT_CARDIO_PARAMETERS
  const raw = value as Partial<CardioParameters>
  return normalizeCardioParameters({
    ...raw,
    sound: CARDIO_SOUNDS.some(item => item.id === raw.sound) ? raw.sound as CardioSound : 'B1',
  })
}

export function EcgResourceCard({ resource, onSave }: { resource: InteractiveResourceReference; onSave?: (state: unknown) => void }) {
  const [parameters, setParameters] = useState(() => normalizeEcgState(resource.state))
  const audioOwner = useRef(`${resource.resourceId}:${Math.random().toString(36).slice(2)}`)
  const [audioActive, setAudioActive] = useState(false)
  useEffect(() => () => { sharedAudio.release(audioOwner.current) }, [])
  const generated = useMemo(() => generateEcg(parameters, 6), [parameters])
  const update = (next: EcgParameters) => { const normalized=normalizeEcgParameters(next); setParameters(normalized); onSave?.(normalized) }
  const signal = generated.signals.II
  const points = signal.filter((_, index) => index % 3 === 0).map((value, index) => `${index / Math.max(1, Math.ceil(signal.length / 3) - 1) * 900},${100 - value * 55}`).join(' ')
  return <section className="rounded border border-[#c4cfc7] bg-[#F4EFE5] p-3 text-[#344E43]" aria-label={resource.title}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{resource.title}</h3><span className="rounded bg-white px-2 py-1 text-[10px] font-semibold">ECG SINTÉTICO</span></div>
    <svg viewBox="0 0 900 200" role="img" aria-label={`Traçado sintético ${parameters.rhythm}`} className="mt-2 w-full rounded bg-white"><defs><pattern id={`ecg-grid-${resource.resourceId}`} width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="#eadbd1" strokeWidth="1"/></pattern></defs><rect width="900" height="200" fill={`url(#ecg-grid-${resource.resourceId})`}/><polyline points={points} fill="none" stroke="#344E43" strokeWidth="2"/></svg>
    {!resource.state || typeof resource.state !== 'object' ? <p className="my-2 text-xs">{resource.staticFallback.label}</p> : null}
    <label className="mt-2 block text-xs">Ritmo<select className="ml-2 rounded border bg-white px-2 py-1" value={parameters.rhythm} onChange={event => update({ ...parameters, rhythm: event.target.value as EcgRhythm })}>{ECG_RHYTHMS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
    <div className="mt-2 flex gap-2"><Button size="sm" variant="outline" onClick={() => update({ ...parameters, heartRate: Math.max(20, parameters.heartRate - 5) })}>FC −</Button><span className="self-center text-xs">{parameters.heartRate} bpm</span><Button size="sm" variant="outline" onClick={() => update({ ...parameters, heartRate: Math.min(240, parameters.heartRate + 5) })}>FC +</Button></div>
    <p className="mt-2 text-[10px]">{safety}</p>
  </section>
}

export function CardioResourceCard({ resource, onSave }: { resource: InteractiveResourceReference; onSave?: (state: unknown) => void }) {
  const [parameters, setParameters] = useState(() => normalizeCardioState(resource.state))
  const audioOwner = useRef(`${resource.resourceId}:${Math.random().toString(36).slice(2)}`)
  const [playing, setPlaying] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => () => { sharedAudio.release(audioOwner.current) }, [])
  const updateCardio = (next: CardioParameters) => { const normalized=normalizeCardioParameters(next); setParameters(normalized); onSave?.(normalized) }
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setElapsed(value => value + 0.05), 50)
    return () => window.clearInterval(timer)
  }, [playing])
  const samples = useMemo(() => Array.from({ length: 220 }, (_, index) => sampleCardioSignal(elapsed + index / 220, parameters)), [elapsed, parameters])
  const points = samples.map((value, index) => `${index / (samples.length - 1) * 900},${90 - value * 75}`).join(' ')
  const sound = CARDIO_SOUNDS.find(item => item.id === parameters.sound)!
  return <section className="rounded border border-[#c4cfc7] bg-[#F4EFE5] p-3 text-[#344E43]" aria-label={resource.title}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{resource.title}</h3><span className="rounded bg-white px-2 py-1 text-[10px] font-semibold">AUSCULTA SINTÉTICA</span></div>
    <svg viewBox="0 0 900 180" role="img" aria-label={`Fonocardiograma sintético ${sound.label}`} className="mt-2 w-full rounded bg-white"><path d="M0 90H900" stroke="#eadbd1"/><polyline points={points} fill="none" stroke="#344E43" strokeWidth="2"/></svg>
    <label className="mt-2 block text-xs">Som<select className="ml-2 rounded border bg-white px-2 py-1" value={parameters.sound} onChange={event => updateCardio({ ...parameters, sound: event.target.value as CardioSound })}>{CARDIO_SOUNDS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
    <div className="mt-2 flex gap-2"><Button size="sm" variant="outline" onClick={() => { if (playing) { sharedAudio.release(audioOwner.current); setPlaying(false) } else if (sharedAudio.acquire(audioOwner.current)) setPlaying(true) }}>{playing ? 'Pausar áudio' : 'Ativar áudio'}</Button><Button size="sm" variant="outline" onClick={() => setElapsed(value => value + 0.5)}>Avançar ciclo</Button><Button size="sm" variant="outline" onClick={() => updateCardio({ ...parameters, intensity: parameters.intensity > 0 ? 0 : 0.7 })}>Alternar volume</Button><span className="self-center text-xs">{parameters.heartRate} bpm · {Math.round(parameters.intensity * 100)}%</span></div>
    <p className="mt-2 text-[10px]">{resource.staticFallback.label} · modelo sintético; não representa gravação clínica.</p>
  </section>
}
