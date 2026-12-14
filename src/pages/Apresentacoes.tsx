import { useEffect, useState } from 'react'
import { z } from 'zod'
import { useStudioAuth } from '@/context/StudioAuth'
import { createPilotPresentation, visibleObjects, type EducationalObject, type PresentationDocument } from '@/lib/presentations/document'

const documentSchema = z.object({ schemaVersion: z.literal(1), id: z.string(), title: z.string(), course: z.string(), module: z.string(), reviewStatus: z.enum(['em_revisao', 'aprovado']), scenes: z.array(z.object({ id: z.string(), title: z.string(), teacherNotes: z.string(), objects: z.array(z.object({ id: z.string(), kind: z.enum(['titulo', 'texto', 'pergunta', 'quadro', 'diagrama', 'grafico']), title: z.string(), content: z.string(), revealAt: z.number().int().min(0).max(50), references: z.array(z.string()), reviewStatus: z.enum(['em_revisao', 'aprovado']) })) })).min(1) })

const uid = () => crypto.randomUUID()
const emptyScene = () => ({ id: uid(), title: 'Novo slide', teacherNotes: '', objects: [] as EducationalObject[] })
const emptyDoc = (): PresentationDocument => ({ schemaVersion: 1, id: uid(), title: 'Nova apresentação', course: '', module: '', reviewStatus: 'em_revisao', scenes: [emptyScene()] })
const clone = <T,>(value: T): T => structuredClone(value)
const button = 'rounded border border-[#c4cfc7] bg-white px-3 py-2 text-sm hover:bg-[#e8efe9]'
const field = 'w-full rounded border border-[#c4cfc7] bg-white px-2 py-1.5 text-sm'

export default function Apresentacoes() {
  const { user } = useStudioAuth()
  const key = `rv-studio-presentations-v1:${user?.id}`
  const [initial] = useState(() => {
    try { const raw = localStorage.getItem(key); return {docs: raw ? z.array(documentSchema).parse(JSON.parse(raw)) : [], failure: false} }
    catch { return {docs: [] as PresentationDocument[], failure: true} }
  })
  const [docs, setDocs] = useState<PresentationDocument[]>(initial.docs)
  const [active, setActive] = useState<string | null>(null)
  const [sceneId, setSceneId] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [presenting, setPresenting] = useState(false)
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [past, setPast] = useState<PresentationDocument[][]>([])
  const [future, setFuture] = useState<PresentationDocument[][]>([])
  const doc = docs.find(d => d.id === active)
  const scene = doc?.scenes.find(s => s.id === sceneId) ?? doc?.scenes[0]
  const object = scene?.objects.find(o => o.id === selected)
  useEffect(() => { if (initial.failure) return; try { localStorage.setItem(key, JSON.stringify(docs)); setError('') } catch { setError('Não foi possível salvar neste navegador. Exporte uma cópia antes de sair.') } }, [docs, key, initial.failure])
  const change = (fn: (items: PresentationDocument[]) => void) => {
    setPast(p => [...p.slice(-29), clone(docs)]); setFuture([])
    const next = clone(docs); fn(next); setDocs(next)
  }
  const update = (fn: (d: PresentationDocument) => void) => change(items => { const d = items.find(x => x.id === active); if (d) fn(d) })
  const updateScene = (fn: (s: NonNullable<typeof scene>) => void) => update(d => { const s = d.scenes.find(x => x.id === scene?.id); if (s) fn(s) })
  const open = (d: PresentationDocument) => { setActive(d.id); setSceneId(d.scenes[0]?.id ?? null); setSelected(null); setPresenting(false); setStep(0) }
  const addDoc = (pilot = false) => { const d = pilot ? { ...createPilotPresentation(), id: uid() } : emptyDoc(); change(items => items.push(d)); open(d) }
  const download = () => { if (!doc) return; const u = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], {type:'application/json'})); const a = document.createElement('a'); a.href = u; a.download = 'apresentacao-raciocinio-vivo.json'; a.click(); URL.revokeObjectURL(u) }
  const importFile = async (file: File | undefined) => {
    if (!file) return
    try {
      if (file.size > 5_000_000) throw new Error('Arquivo excede 5 MB')
      const parsed = documentSchema.parse(JSON.parse(await file.text()))
      const imported = { ...parsed, id: uid() }
      change(items => items.push(imported)); open(imported); setError('')
    } catch { setError('Não foi possível importar o arquivo. Use um JSON válido exportado pelo Studio, com até 5 MB.') }
  }
  const undo = () => { if (!past.length) return; setFuture(f => [clone(docs), ...f]); setDocs(past[past.length - 1]); setPast(p => p.slice(0, -1)) }
  const redo = () => { if (!future.length) return; setPast(p => [...p, clone(docs)]); setDocs(future[0]); setFuture(f => f.slice(1)) }
  if (initial.failure) return <div className="mx-auto max-w-5xl p-6"><h1 className="font-display text-3xl">Não foi possível abrir as apresentações</h1><p role="alert" className="my-3">O armazenamento está indisponível ou os dados não puderam ser lidos. Nenhum dado foi substituído. Preserve os dados do navegador e procure suporte antes de tentar recuperá-los.</p></div>
  if (!doc) return <div className="mx-auto max-w-5xl p-6"><h1 className="font-display text-3xl">Apresentações</h1><p className="my-3 text-sm text-slate-600">Os arquivos são salvos apenas neste navegador. Exporte uma cópia JSON para backup. Não use dados de pacientes.</p><div className="my-5 flex gap-2"><button className={button} onClick={() => addDoc()}>Criar apresentação</button><button className={button} onClick={() => addDoc(true)}>Criar demonstração clínica</button><label className={button}>Importar JSON<input className="sr-only" type="file" accept="application/json,.json" onChange={e => { void importFile(e.target.files?.[0]); e.target.value = '' }}/></label></div>{docs.map(d => <button key={d.id} className={`${button} mb-2 block w-full text-left`} onClick={() => open(d)}>{d.title} · {d.scenes.length} slides</button>)}{error && <p role="alert">{error}</p>}</div>
  if (presenting && scene) return <div className="min-h-screen bg-[#344E43] p-6 text-white"><div className="mx-auto max-w-5xl"><p className="mb-2 text-sm">Material demonstrativo em revisão · {doc.title}</p><div className="min-h-[50vh] rounded bg-[#F4EFE5] p-10 text-[#344E43]"><h1 className="font-display text-4xl">{scene.title}</h1><div className="mt-8 space-y-5">{visibleObjects(scene, step).map(o => <section key={o.id}><h2 className="text-xl font-bold">{o.title}</h2><p className="whitespace-pre-wrap text-lg">{o.content}</p></section>)}</div></div><div className="my-4 flex flex-wrap gap-2"><button className={`${button} text-black`} onClick={() => { const i = doc.scenes.findIndex(s => s.id === scene.id); if (step > 0) setStep(step - 1); else if (i > 0) { setSceneId(doc.scenes[i-1].id); setStep(0) } }}>Anterior</button><button className={`${button} text-black`} onClick={() => { const max = Math.max(0, ...scene.objects.map(o => o.revealAt)); const i = doc.scenes.findIndex(s => s.id === scene.id); if (step < max) setStep(step + 1); else if (i < doc.scenes.length-1) { setSceneId(doc.scenes[i+1].id); setStep(0) } }}>Próximo / revelar</button><button className={`${button} text-black`} onClick={() => setPresenting(false)}>Sair da apresentação</button></div><details><summary>Notas do professor (visíveis nesta tela)</summary><p className="whitespace-pre-wrap">{scene.teacherNotes || 'Sem notas.'}</p></details></div></div>
  return <div className="mx-auto max-w-[1600px] p-5"><div className="flex flex-wrap items-center gap-2"><button className={button} onClick={() => setActive(null)}>Apresentações</button><input aria-label="Título da apresentação" className={`${field} max-w-sm`} value={doc.title} onChange={e => update(d => {d.title = e.target.value})}/><button className={button} onClick={undo} disabled={!past.length}>Desfazer</button><button className={button} onClick={redo} disabled={!future.length}>Refazer</button><button className={button} onClick={download}>Exportar JSON</button><button className={button} onClick={() => {setStep(0);setPresenting(true)}}>Apresentar</button></div><p className="my-3 text-xs text-slate-600">Salvo somente neste navegador. Exporte JSON para manter uma cópia. Não insira dados de pacientes. {error}</p><div className="grid gap-4 lg:grid-cols-[200px_minmax(0,1fr)_270px]"><aside className="space-y-2"><h2 className="font-semibold">Slides</h2>{doc.scenes.map((s,i) => <button key={s.id} className={`${button} block w-full text-left ${scene?.id === s.id ? 'border-[#527866] bg-[#e8efe9]' : ''}`} onClick={() => {setSceneId(s.id);setSelected(null)}}>{i+1}. {s.title}</button>)}<button className={button} onClick={() => {const s=emptyScene();update(d => d.scenes.push(s));setSceneId(s.id);setSelected(null)}}>Adicionar slide</button></aside>{scene && <main><label className="text-sm font-semibold">Título do slide<input className={field} value={scene.title} onChange={e => updateScene(s => {s.title=e.target.value})}/></label><div className="mt-3 min-h-[360px] space-y-3 rounded border bg-[#F4EFE5] p-6">{scene.objects.map(o => <button key={o.id} className={`block w-full rounded border p-3 text-left ${selected === o.id ? 'border-[#527866] bg-white' : 'border-transparent'}`} onClick={() => setSelected(o.id)}><strong>{o.title || 'Objeto sem título'}</strong><p className="whitespace-pre-wrap">{o.content}</p><small>Revelação {o.revealAt}</small></button>)}</div><div className="mt-3 flex flex-wrap gap-2">{(['titulo','texto','pergunta','quadro','diagrama','grafico'] as const).map(kind => <button className={button} key={kind} onClick={() => {const o: EducationalObject = {id:uid(),kind,title:kind,content:'',revealAt:0,references:[],reviewStatus:'em_revisao'}; updateScene(s => s.objects.push(o));setSelected(o.id)}}>+ {kind}</button>)}</div><label className="mt-4 block text-sm font-semibold">Notas do professor<textarea className={`${field} min-h-24`} value={scene.teacherNotes} onChange={e => updateScene(s => {s.teacherNotes=e.target.value})}/></label></main>}<aside><h2 className="mb-3 font-semibold">Propriedades</h2>{object ? <div className="space-y-3"><label className="block text-sm">Título<input className={field} value={object.title} onChange={e => updateScene(s => {s.objects.find(o=>o.id===object.id)!.title=e.target.value})}/></label><label className="block text-sm">Conteúdo<textarea className={`${field} min-h-36`} value={object.content} onChange={e => updateScene(s => {s.objects.find(o=>o.id===object.id)!.content=e.target.value})}/></label><label className="block text-sm">Etapa de revelação<input className={field} type="number" min="0" max="50" value={object.revealAt} onChange={e => updateScene(s => {s.objects.find(o=>o.id===object.id)!.revealAt=Math.max(0, Math.min(50, Number(e.target.value) || 0))})}/></label><button className={button} onClick={() => {updateScene(s => s.objects = s.objects.filter(o=>o.id!==object.id));setSelected(null)}}>Remover objeto</button></div> : <p className="text-sm text-slate-500">Selecione um objeto para editar.</p>}</aside></div></div>
}
