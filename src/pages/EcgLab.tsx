import { useEffect, useMemo, useState } from 'react'
import { Download, Pause, Play, RotateCcw, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { useStudioAuth } from '@/context/StudioAuth'
import {
  DEFAULT_ECG_PARAMETERS,
  ECG_LEADS,
  ECG_RHYTHMS,
  ecgStateKey,
  generateEcg,
  parseEcgState,
  serializeEcgState,
  type EcgLabState,
  type EcgParameters,
  type EcgRhythm,
} from '@/lib/ecg/ecgEngine'

const BRAND = { ink: '#344E43', gold: '#B9822D', paper: '#F4EFE5', line: '#527866' }
const storageFor = (owner: string) => ecgStateKey(owner, 'standalone')

const initialState = (owner: string): EcgLabState => {
  if (typeof window !== 'undefined') {
    const restored = parseEcgState(window.localStorage.getItem(storageFor(owner)) ?? '')
    if (restored) return restored
  }
  return { schemaVersion: 1, aspect: '16:9', paused: false, durationSeconds: 8, parameters: DEFAULT_ECG_PARAMETERS, answerVisible: false }
}

const updateParam = <K extends keyof EcgParameters>(parameters: EcgParameters, key: K, value: EcgParameters[K]) => ({ ...parameters, [key]: value })

function EkgPlot({ parameters, durationSeconds, paused }: { parameters: EcgParameters; durationSeconds: number; paused: boolean }) {
  const generated = useMemo(() => generateEcg(parameters, durationSeconds), [parameters, durationSeconds])
  const width = 1200
  const height = 260
  const lead = generated.signals.II
  const stride = Math.max(1, Math.floor(lead.length / 1400))
  const points = lead.filter((_, index) => index % stride === 0).map((value, index, values) => {
    const x = (index / Math.max(1, values.length - 1)) * width
    const y = height / 2 - value * 80
    return `${x.toFixed(1)},${Math.max(15, Math.min(height - 15, y)).toFixed(1)}`
  }).join(' ')
  return (
    <figure className="rounded-lg border bg-white p-3" aria-labelledby="ecg-plot-title">
      <div className="mb-2 flex items-center justify-between gap-2">
        <figcaption id="ecg-plot-title" className="text-sm font-semibold" style={{ color: BRAND.ink }}>Derivação II · traçado sintético</figcaption>
        <span className="text-xs text-muted-foreground">{paused ? 'Pausado' : 'Demonstração'}</span>
      </div>
      <div className="overflow-x-auto rounded border" style={{ backgroundColor: '#fffdf8' }}>
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Traçado sintético de ECG na derivação II" className="min-w-[720px] w-full">
          <defs><pattern id="ecg-grid-small" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M 12 0 L 0 0 0 12" fill="none" stroke="#ecd9cf" strokeWidth="0.8" /></pattern><pattern id="ecg-grid-large" width="60" height="60" patternUnits="userSpaceOnUse"><rect width="60" height="60" fill="url(#ecg-grid-small)" /><path d="M 60 0 L 0 0 0 60" fill="none" stroke="#d9b5a7" strokeWidth="1.2" /></pattern></defs>
          <rect width={width} height={height} fill="url(#ecg-grid-large)" />
          <line x1="0" x2={width} y1={height / 2} y2={height / 2} stroke="#b8a59b" strokeWidth="1" />
          <polyline points={points} fill="none" stroke={BRAND.ink} strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Sinal sintético educacional. Não representa um exame, não é calibrado para uso diagnóstico e requer revisão clínica antes de publicação.</p>
    </figure>
  )
}

const NumberControl = ({ label, value, min, max, step, onChange, suffix }: { label: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void; suffix: string }) => (
  <label className="space-y-1 text-xs">
    <span className="flex justify-between gap-2"><span>{label}</span><strong>{value}{suffix}</strong></span>
    <Slider value={[value]} min={min} max={max} step={step} onValueChange={([next]) => onChange(next)} aria-label={label} />
  </label>
)

export default function EcgLab() {
  const { user } = useStudioAuth()
  const owner = user?.id ?? 'local'
  const [state, setState] = useState<EcgLabState>(() => initialState(owner))
  const [exercise, setExercise] = useState(false)
  const [savedMessage, setSavedMessage] = useState('')
  const [now, setNow] = useState(0)
  const p = state.parameters

  useEffect(() => {
    if (state.paused) return
    const timer = window.setInterval(() => setNow((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [state.paused])

  const setParameters = (parameters: EcgParameters) => setState((current) => ({ ...current, parameters }))
  const patch = <K extends keyof EcgParameters>(key: K, value: EcgParameters[K]) => setParameters(updateParam(p, key, value))
  const saveState = () => {
    try {
      window.localStorage.setItem(storageFor(owner), serializeEcgState(state))
      setSavedMessage('Estado salvo neste navegador.')
    } catch { setSavedMessage('Não foi possível salvar neste navegador.') }
  }
  const reset = () => setState({ schemaVersion: 1, aspect: '16:9', paused: false, durationSeconds: 8, parameters: DEFAULT_ECG_PARAMETERS, answerVisible: false })
  const exportTrace = () => {
    const result = generateEcg(p, state.durationSeconds)
    const payload = { kind: 'rv-ecg-synthetic-trace', schemaVersion: 1, educationalOnly: true, exportedAt: new Date().toISOString(), ...result }
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a'); link.href = url; link.download = 'rv-ecg-tracado-sintetico.json'; link.click(); URL.revokeObjectURL(url)
  }
  const rhythm = ECG_RHYTHMS.find((item) => item.id === p.rhythm)
  const exerciseAnswer = p.rhythm === 'sinusal' || p.rhythm === 'bradicardia-sinusal' || p.rhythm === 'taquicardia-sinusal' ? 'O catálogo está configurado para um ritmo sinusal didático.' : rhythm?.label

  return (
    <div className="mx-auto w-full max-w-[1500px] px-4 py-6" style={{ color: BRAND.ink }}>
      <header className="mb-5 rounded-xl border p-5" style={{ backgroundColor: BRAND.paper, borderColor: '#d9c9ad' }}>
        <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: BRAND.gold }}>Raciocínio Vivo · Laboratório</p>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4"><div><h1 className="font-display text-3xl font-semibold">RV ECG Lab</h1><p className="mt-2 max-w-3xl text-sm text-slate-700">Explore relações entre frequência, intervalos, eixo e morfologia usando sinais sintéticos determinísticos para ensino.</p></div><span className="rounded-full border px-3 py-1 text-xs font-semibold">SINTÉTICO · EDUCACIONAL</span></div>
      </header>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_350px]">
        <main className="space-y-4">
          <EkgPlot parameters={p} durationSeconds={state.durationSeconds} paused={state.paused} />
          <section className="rounded-lg border bg-white p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Derivações e calibração didática</h2><span className="text-xs text-muted-foreground">25 mm/s · 10 mm/mV</span></div><div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{ECG_LEADS.map((lead) => <div key={lead} className="rounded border px-3 py-2 text-sm"><strong>{lead}</strong><span className="ml-2 text-xs text-muted-foreground">vetor relacionado</span></div>)}</div><p className="mt-3 text-xs text-muted-foreground">Relações entre derivações são calculadas pelo mesmo modelo vetorial simplificado; elas não substituem calibração, aquisição ou interpretação clínica.</p></section>
          <section className="rounded-lg border bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Modo exercício</h2><Switch checked={exercise} onCheckedChange={setExercise} aria-label="Ativar modo exercício" /></div>{exercise && <div className="mt-3 rounded border p-3 text-sm"><p>Observe o traçado e escolha uma hipótese para discussão. A resposta fica oculta até revelar.</p><div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" onClick={() => setState((current) => ({ ...current, answerVisible: !current.answerVisible }))}>{state.answerVisible ? 'Ocultar resposta' : 'Revelar resposta'}</Button>{state.answerVisible && <span className="rounded bg-secondary px-3 py-2">{exerciseAnswer}</span>}</div></div>}</section>
        </main>
        <aside className="space-y-4">
          <section className="space-y-4 rounded-lg border bg-white p-4"><div className="flex items-center justify-between"><h2 className="font-semibold">Parâmetros</h2><span className="text-xs text-muted-foreground">t = {now}s</span></div><Label>Ritmo<select className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm" value={p.rhythm} onChange={(event) => patch('rhythm', event.target.value as EcgRhythm)}>{ECG_RHYTHMS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Label><p className="text-xs text-muted-foreground">{rhythm?.rateHint}</p><NumberControl label="Frequência cardíaca" value={p.heartRate} min={20} max={240} step={1} suffix=" bpm" onChange={(value) => patch('heartRate', value)} /><NumberControl label="PR" value={p.prMs} min={80} max={400} step={5} suffix=" ms" onChange={(value) => patch('prMs', value)} /><NumberControl label="QRS" value={p.qrsMs} min={50} max={240} step={5} suffix=" ms" onChange={(value) => patch('qrsMs', value)} /><NumberControl label="QT" value={p.qtMs} min={200} max={700} step={5} suffix=" ms" onChange={(value) => patch('qtMs', value)} /><NumberControl label="Eixo" value={p.axisDegrees} min={-180} max={180} step={1} suffix="°" onChange={(value) => patch('axisDegrees', value)} /><NumberControl label="Amplitude" value={p.amplitudeMv} min={0.1} max={5} step={0.1} suffix=" mV" onChange={(value) => patch('amplitudeMv', value)} /><NumberControl label="Ruído" value={p.noiseMv} min={0} max={0.3} step={0.01} suffix=" mV" onChange={(value) => patch('noiseMv', value)} /></section>
          <section className="space-y-3 rounded-lg border bg-white p-4"><h2 className="font-semibold">Reprodução e exportação</h2><Label>Duração<Select value={String(state.durationSeconds)} onValueChange={(value) => setState((current) => ({ ...current, durationSeconds: Number(value) }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{[4, 8, 12, 20].map((value) => <SelectItem key={value} value={String(value)}>{value} segundos</SelectItem>)}</SelectContent></Select></Label><div className="grid grid-cols-2 gap-2"><Label>Velocidade<select className="mt-1 w-full rounded-md border bg-background px-2 py-2 text-sm" value={String(p.speedMmPerSecond)} onChange={(event) => patch('speedMmPerSecond', Number(event.target.value) as 25 | 50)}><option value="25">25 mm/s</option><option value="50">50 mm/s</option></select></Label><Label>Ganho<select className="mt-1 w-full rounded-md border bg-background px-2 py-2 text-sm" value={String(p.gainMmPerMv)} onChange={(event) => patch('gainMmPerMv', Number(event.target.value) as 5 | 10 | 20)}><option value="5">5 mm/mV</option><option value="10">10 mm/mV</option><option value="20">20 mm/mV</option></select></Label></div><div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => setState((current) => ({ ...current, paused: !current.paused }))}>{state.paused ? <Play className="mr-1 h-4 w-4" /> : <Pause className="mr-1 h-4 w-4" />}{state.paused ? 'Retomar' : 'Pausar'}</Button><Button size="sm" variant="outline" onClick={reset}><RotateCcw className="mr-1 h-4 w-4" />Resetar</Button><Button size="sm" variant="outline" onClick={saveState}><Save className="mr-1 h-4 w-4" />Salvar</Button><Button size="sm" variant="outline" onClick={exportTrace}><Download className="mr-1 h-4 w-4" />Exportar</Button></div>{savedMessage && <p role="status" className="text-xs text-muted-foreground">{savedMessage}</p>}</section>
          <section className="rounded-lg border p-4 text-xs" style={{ backgroundColor: BRAND.paper, borderColor: '#d9c9ad' }}><strong>Nota de segurança</strong><p className="mt-1">Este laboratório gera sinais artificiais para ensino. Não use para diagnóstico, triagem, decisão terapêutica ou validação de equipamento. A revisão clínica é obrigatória antes de qualquer publicação.</p></section>
        </aside>
      </div>
    </div>
  )
}
