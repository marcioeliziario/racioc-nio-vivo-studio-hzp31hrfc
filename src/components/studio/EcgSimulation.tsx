import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { defaultEcgConfig, makeSignal, sampleWindow, windowSeconds, visibleRate, rhythmInfo, RHYTHMS, withRhythm, SAMPLE_RATE, type EcgConfig, type RhythmId, type Signal } from '../../lib/ecg/engine'

type Clock = { anchorMs: number; elapsed: number; running: boolean }
type Sync = { epochMs: number; states: Record<string, Clock>; update: (id: string, state: Clock) => void; publicView: boolean }
export const EcgControlContext = createContext<Sync | null>(null)
export type EcgClock = Clock
const elapsedAt = (clock: Clock) => clock.elapsed + (clock.running ? Math.max(0, Date.now() - clock.anchorMs) / 1000 : 0)
const field = 'w-full rounded border border-[#c4cfc7] bg-white px-2 py-1.5 text-sm text-[#344e43]'
const btn = 'rounded border border-[#c4cfc7] bg-white px-3 py-2 text-sm font-medium text-[#344e43] hover:bg-[#e8efe9] focus-visible:outline focus-visible:outline-2'

export function EcgFields({ config, onChange }: { config: EcgConfig; onChange: (c: EcgConfig) => void }) {
  const r = rhythmInfo(config.rhythm)
  return <div className="grid gap-3 sm:grid-cols-2">
    <label className="block text-sm">Ritmo<select className={field} value={config.rhythm} onChange={e=>onChange(withRhythm(config,e.target.value as RhythmId))}>{RHYTHMS.map(r=><option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
    <label className="block text-sm">FC alvo: {config.bpm} bpm<input className="block w-full accent-[#527866]" type="range" min={r.min} max={r.max} value={config.bpm} disabled={r.min===r.max} onChange={e=>onChange({...config,bpm:Number(e.target.value)})}/></label>
    <label className="block text-sm">Velocidade<select className={field} value={config.speed} onChange={e=>onChange({...config,speed:Number(e.target.value) as 25|50})}><option value={25}>25 mm/s</option><option value={50}>50 mm/s</option></select></label>
    <label className="block text-sm">Ganho<select className={field} value={config.gain} onChange={e=>onChange({...config,gain:Number(e.target.value) as 5|10|20})}>{[5,10,20].map(v=><option key={v} value={v}>{v} mm/mV</option>)}</select></label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={config.showDiagnosis} onChange={e=>onChange({...config,showDiagnosis:e.target.checked})}/>Exibir diagnóstico no traçado</label>
  </div>
}
function draw(canvas: HTMLCanvasElement, signal: Signal, end: number, config: EcgConfig) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w=canvas.width,h=canvas.height, mm=w/150, baseline=h/2
  ctx.fillStyle='#fffafa';ctx.fillRect(0,0,w,h)
  for(let x=0;x<=150;x++){ctx.strokeStyle=x%5===0?'#e0a4a4':'#f5dddd';ctx.lineWidth=x%5===0?1.3:0.7;ctx.beginPath();ctx.moveTo(x*mm,0);ctx.lineTo(x*mm,h);ctx.stroke()}
  for(let y=0;y<=h/mm;y++){ctx.strokeStyle=y%5===0?'#e0a4a4':'#f5dddd';ctx.lineWidth=y%5===0?1.3:0.7;ctx.beginPath();ctx.moveTo(0,y*mm);ctx.lineTo(w,y*mm);ctx.stroke()}
  const values=sampleWindow(signal,end,config)
  ctx.strokeStyle='#253b32';ctx.lineWidth=2;ctx.beginPath()
  for(let i=0;i<values.length;i++){const x=i/SAMPLE_RATE*config.speed*mm,y=baseline-values[i]*config.gain*mm;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}
  ctx.stroke()
}
export function EcgSimulation({ config=defaultEcgConfig, objectId, compact=false, onCapture }: { config?: EcgConfig; objectId?: string; compact?: boolean; onCapture?: (signal: Signal, end: number) => void }) {
  const sync=useContext(EcgControlContext)
  const canvas=useRef<HTMLCanvasElement>(null)
  const [local,setLocal]=useState<Clock>(()=>({anchorMs:Date.now(),elapsed:0,running:!compact}))
  const shared=objectId&&sync ? sync.states[objectId]??{anchorMs:sync.epochMs,elapsed:0,running:true}:null
  const clock=shared??local
  const signal=useMemo(()=>makeSignal(config),[config.rhythm,config.bpm,config.seed])
  const [rate,setRate]=useState<number|null>(null)
  const [finished,setFinished]=useState(false)
  const end=()=>Math.min(signal.seconds, windowSeconds(config.speed)+elapsedAt(clock))
  const setClock=(next:Clock)=>{if(objectId&&sync)sync.update(objectId,next);else setLocal(next)}
  useEffect(()=>{
    const el=canvas.current;if(!el)return
    const win=el.ownerDocument.defaultView??window
    let frame=0,last=0,lastRate=0
    const tick=(now:number)=>{
      const e=end()
      if(now-last>=33||last===0){draw(el,signal,e,config);last=now}
      if(now-lastRate>=250||lastRate===0){setRate(visibleRate(signal,e,config));setFinished(e>=signal.seconds);lastRate=now}
      if(clock.running&&e<signal.seconds)frame=win.requestAnimationFrame(tick)
    }
    tick(0)
    return()=>win.cancelAnimationFrame(frame)
  },[signal,config.speed,config.gain,clock.anchorMs,clock.elapsed,clock.running])
  const toggle=()=>setClock({anchorMs:Date.now(),elapsed:elapsedAt(clock),running:!clock.running})
  const reset=()=>setClock({anchorMs:Date.now(),elapsed:0,running:true})
  return <figure className="my-2 min-w-0 rounded-lg border border-[#c4cfc7] bg-white p-2 text-[#344e43]">
    <div className="flex flex-wrap items-baseline justify-between gap-2 px-1 pb-2"><span className="font-semibold">{config.showDiagnosis?rhythmInfo(config.rhythm).label:'ECG sintético · DII ilustrativa'}</span><span className="text-sm tabular-nums">{config.showDiagnosis?(rate===null?'FC —':`FC estimada ${rate} bpm`):''}</span></div>
    <canvas ref={canvas} width={1200} height={400} className={`block h-auto w-full rounded border border-[#e8c8c8] ${compact?'max-h-[210px] object-contain':''}`} role="img" aria-label="Traçado eletrocardiográfico sintético de uma derivação. Não destinado à decisão clínica."/>
    <figcaption className="flex flex-wrap gap-x-4 gap-y-1 px-1 pt-2 text-xs">{config.speed} mm/s · {config.gain} mm/mV · {windowSeconds(config.speed)} s <span>Escala lógica; tamanho físico depende da tela.</span></figcaption>
    {!sync?.publicView&&<div className="mt-2 flex flex-wrap items-center gap-2"><button type="button" className={btn} onClick={toggle} disabled={finished}>{clock.running?'Congelar':'Reproduzir'}</button><button type="button" className={btn} onClick={reset}>Reiniciar</button>{onCapture&&<button type="button" className={btn} onClick={()=>onCapture(signal,end())}>Exportar tira CSV</button>}{finished&&<span className="text-xs">Fim da sessão de 180 s. Reinicie para continuar.</span>}</div>}
    {!compact&&<p className="mt-2 text-xs text-slate-600">Modelo didático experimental, não validado clinicamente.</p>}
  </figure>
}
