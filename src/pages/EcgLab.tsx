import { useState } from 'react'
import { Activity, Download, GraduationCap, MonitorPlay } from 'lucide-react'
import { EcgFields, EcgSimulation } from '../components/studio/EcgSimulation'
import { defaultEcgConfig, RHYTHMS, rhythmInfo, withRhythm, sampleWindow, SAMPLE_RATE, type RhythmId, type EcgConfig, type Signal } from '../lib/ecg/engine'
import { exportRvDeck } from '../lib/presentations/rvdeck'
import type { PresentationDocument } from '../lib/presentations/document'

function download(blob: Blob, name: string) {
  const url=URL.createObjectURL(blob), a=document.createElement('a')
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export default function EcgLab() {
  const [config,setConfig]=useState<EcgConfig>({...defaultEcgConfig,showDiagnosis:true})
  const [mode,setMode]=useState<'explore'|'quiz'>('explore')
  const [question,setQuestion]=useState(0)
  const [answer,setAnswer]=useState<RhythmId|null>(null)
  const [score,setScore]=useState({attempts:0,correct:0})
  const [error,setError]=useState('')
  const [exporting,setExporting]=useState(false)
  const pick=(previous:RhythmId)=>{const pool=RHYTHMS.filter(r=>r.id!==previous);return pool[Math.floor(Math.random()*pool.length)].id}
  const next=()=>{setConfig(c=>({...withRhythm(c,pick(c.rhythm)),seed:Math.floor(Math.random()*4294967296),showDiagnosis:false}));setAnswer(null);setQuestion(q=>q+1)}
  const switchMode=(m:'explore'|'quiz')=>{setMode(m);setAnswer(null);if(m==='quiz'){setScore({attempts:0,correct:0});next()}else setConfig(c=>({...c,showDiagnosis:true}))}
  const choose=(id:RhythmId)=>{if(answer!==null)return;setAnswer(id);setScore(s=>({attempts:s.attempts+1,correct:s.correct+(id===config.rhythm?1:0)}))}
  const capture=(signal:Signal,end:number)=>{
    const samples=sampleWindow(signal,end,config)
    download(new Blob(['time_s,voltage_mV\n',...Array.from(samples,(v,i)=>`${(i/SAMPLE_RATE).toFixed(3)},${v.toFixed(5)}\n`)],{type:'text/csv;charset=utf-8'}),'rv-ecg-sintetico.csv')
  }
  const saveDeck=async()=>{
    setExporting(true);setError('')
    try {
      const deck:PresentationDocument={schemaVersion:1,id:crypto.randomUUID(),title:'RV ECG Lab',course:'Formação Clínica Cardiovascular',module:'Arritmias',reviewStatus:'em_revisao',
        scenes:[{id:crypto.randomUUID(),title:'Interpretação do traçado',teacherNotes:`Modelo experimental. Ritmo de referência: ${rhythmInfo(config.rhythm).label}. Revise a morfologia antes de usar em aula.`,objects:[
          {id:crypto.randomUUID(),kind:'simulacao',layout:{x:0,y:0,width:1,height:0.76},title:'ECG sintético',content:'Observe o traçado e descreva seus achados.',revealAt:0,references:[],reviewStatus:'em_revisao',visual:{type:'ecg',engineVersion:1,config:{...config,showDiagnosis:false}}},
          {id:crypto.randomUUID(),kind:'texto',layout:{x:0,y:0.78,width:1,height:0.22},title:'Discussão',content:rhythmInfo(config.rhythm).label+' · '+rhythmInfo(config.rhythm).clue,revealAt:1,references:[],reviewStatus:'em_revisao'}
        ]}]}
      download(await exportRvDeck(deck,[]),'rv-ecg-lab.rvdeck')
    }catch(e){setError(e instanceof Error?e.message:'Falha ao exportar RVDeck')}finally{setExporting(false)}
  }
  const current={...config,showDiagnosis:mode==='quiz'?answer!==null:config.showDiagnosis}
  return <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 text-[#344e43] sm:px-8">
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#d5ded6] pb-4">
      <div className="flex items-center gap-3"><Activity className="h-10 w-10 text-[#527866]"/><div><p className="text-xs font-semibold text-[#947b4f]">Raciocínio Vivo · CardioLab</p><h1 className="font-display text-3xl font-semibold">ECG Lab</h1></div></div>
      <div className="flex flex-wrap gap-2"><button type="button" aria-pressed={mode==='explore'} className={`rounded-md px-4 py-2 text-sm font-medium ${mode==='explore'?'bg-[#344e43] text-white':'border bg-white'}`} onClick={()=>switchMode('explore')}><MonitorPlay className="mr-2 inline h-4 w-4"/>Explorar</button><button type="button" aria-pressed={mode==='quiz'} className={`rounded-md px-4 py-2 text-sm font-medium ${mode==='quiz'?'bg-[#344e43] text-white':'border bg-white'}`} onClick={()=>switchMode('quiz')}><GraduationCap className="mr-2 inline h-4 w-4"/>Desafio</button></div>
    </header>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section className="min-w-0"><EcgSimulation key={`${mode}-${question}-${config.rhythm}-${config.bpm}-${config.seed}`} config={current} onCapture={mode==='explore'?capture:undefined}/>
        {mode==='explore'&&<div className="mt-4 rounded-lg border bg-[#f4efe5] p-4"><h2 className="font-semibold">Observe</h2><p className="text-sm">{rhythmInfo(config.rhythm).clue}</p></div>}
        {mode==='quiz'&&<div className="mt-4 rounded-lg border bg-white p-4"><h2 className="font-semibold">Qual é o padrão deste traçado?</h2><p className="mb-3 text-sm">Acertos: {score.correct} / {score.attempts}</p><div className="grid gap-2 sm:grid-cols-2">{RHYTHMS.map(r=><button key={r.id} type="button" disabled={answer!==null} className={`rounded border p-2 text-left text-sm ${answer!==null&&r.id===config.rhythm?'border-green-700 bg-green-50':answer===r.id?'border-red-600 bg-red-50':'bg-white hover:bg-[#e8efe9]'}`} onClick={()=>choose(r.id)}>{r.label}</button>)}</div>{answer!==null&&<div aria-live="polite" className="mt-3"><p className="font-semibold">{answer===config.rhythm?'Correto.':'Revise o padrão: '+rhythmInfo(config.rhythm).label}</p><p className="text-sm">{rhythmInfo(config.rhythm).clue}</p><button type="button" className="mt-3 rounded bg-[#344e43] px-4 py-2 text-white" onClick={next}>Próximo traçado</button></div>}</div>}
      </section>
      <aside className="space-y-4">
        {mode==='explore'&&<div className="rounded-lg border bg-white p-4"><h2 className="mb-4 font-semibold">Parâmetros do traçado</h2><EcgFields config={config} onChange={setConfig}/></div>}
        {mode==='explore'&&<div className="rounded-lg border bg-white p-4"><h2 className="font-semibold">Usar em uma aula</h2><p className="my-2 text-sm text-slate-600">Exporte uma cena editável com ECG animado e revelação do diagnóstico na etapa seguinte. Importe em Apresentações.</p><button type="button" onClick={()=>void saveDeck()} disabled={exporting} className="flex w-full items-center justify-center gap-2 rounded bg-[#344e43] px-3 py-2 text-sm text-white"><Download className="h-4 w-4"/>{exporting?'Exportando…':'Exportar RVDeck'}</button>{error&&<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}</div>}
        <p className="rounded-lg border border-[#d5ded6] p-3 text-xs text-slate-600">Sinal sintético a 500 Hz · uma derivação ilustrativa · versão experimental. Não é equipamento médico nem método de decisão clínica.</p>
      </aside>
    </div>
  </main>
}
