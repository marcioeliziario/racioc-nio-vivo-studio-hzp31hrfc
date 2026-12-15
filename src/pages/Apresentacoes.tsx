import { useEffect, useRef, useState } from 'react'
import { ScientificVisual } from '@/components/studio/ScientificVisual'
import { useStudioAuth } from '@/context/StudioAuth'
import { createPilotPresentation, visibleObjects, type PresentationDocument, type EducationalObject } from '@/lib/presentations/document'

const uid = () => crypto.randomUUID()
const button = 'rounded border border-[#527866] px-3 py-2 text-sm hover:bg-[#e5e9df] disabled:opacity-40'
const field = 'w-full rounded border border-[#b5a17b] bg-white p-2 text-sm text-[#344e43]'
const kinds: EducationalObject['kind'][] = ['titulo','texto','pergunta','quadro','diagrama','grafico']
function fresh(): PresentationDocument {
  return { schemaVersion:1,id:uid(),title:'Nova apresentação',course:'',module:'',reviewStatus:'em_revisao',scenes:[{id:uid(),title:'Cena 1',teacherNotes:'',objects:[]}] }
}
function Editor({ owner }: { owner: string }) {
  const key = 'rv-studio-editor-v1:' + owner
  const [load] = useState(() => {
    try {
      const raw = localStorage.getItem(key)
      const docs = raw ? JSON.parse(raw) : [createPilotPresentation()]
      if (!Array.isArray(docs) || !docs.length || docs.some(d => d.schemaVersion !== 1 || !Array.isArray(d.scenes) || !d.scenes.length || d.scenes.some((s: any) => !Array.isArray(s.objects)))) throw new Error()
      return { docs: docs as PresentationDocument[], failed:false }
    } catch { return {docs:[createPilotPresentation()],failed:true} }
  })
  const [docs,setDocs] = useState(load.docs)
  const [docId,setDocId] = useState(load.docs[0].id)
  const [index,setIndex] = useState(0)
  const [selected,setSelected] = useState('')
  const [step,setStep] = useState(0)
  const [present,setPresent] = useState(false)
  const [notes,setNotes] = useState(false)
  const projection = useRef<Window | null>(null)
  const [projectionError,setProjectionError] = useState('')
  const [status,setStatus] = useState('')
  const [past,setPast] = useState<PresentationDocument[][]>([])
  const [future,setFuture] = useState<PresentationDocument[][]>([])
  const doc = docs.find(d => d.id === docId) || docs[0]
  const scene = doc.scenes[Math.min(index,doc.scenes.length-1)]
  const object = scene.objects.find(o => o.id === selected)
  const maxStep = Math.max(0,...scene.objects.map(o=>o.revealAt))
  useEffect(() => {
    if (load.failed) {setStatus('Recuperação bloqueada: dados locais ilegíveis. Exporte antes de continuar.');return}
    try {localStorage.setItem(key,JSON.stringify(docs));setStatus('Salvo neste navegador')}
    catch {setStatus('Falha ao salvar. Exporte o JSON para preservar o trabalho.')}
  },[docs,key,load.failed])
  useEffect(() => {
    const w=projection.current
    if(!w || w.closed)return
    if(!present){w.close();projection.current=null;return}
    try {
      const root=w.document.getElementById('rv-projection')
      const source=document.getElementById('rv-public-scene')
      if(root && source)root.replaceChildren(source.cloneNode(true))
    } catch {setProjectionError('Não foi possível atualizar a projeção.')}
  },[present,scene,step])
  useEffect(()=>()=>{projection.current?.close()},[])
  function openProjection(){
    const w=window.open('','_blank','popup,width=1280,height=720')
    if(!w){setProjectionError('Permita janelas pop-up para projetar.');return}
    projection.current?.close();projection.current=w
    try{
      w.document.title='Raciocínio Vivo | Projeção'
      w.document.body.style.cssText='margin:0;background:#F4EFE5;color:#344E43;padding:4vw;font:22px system-ui;'
      document.querySelectorAll('style,link[rel=stylesheet]').forEach(el=>w.document.head.appendChild(el.cloneNode(true)))
      const root=w.document.createElement('main');root.id='rv-projection';w.document.body.replaceChildren(root)
      const source=document.getElementById('rv-public-scene');if(source)root.appendChild(source.cloneNode(true))
      setProjectionError('')
    }catch{w.close();projection.current=null;setProjectionError('Falha ao abrir projeção.')}
  }
  function change(next: PresentationDocument[]) {
    setPast(p=>[...p.slice(-39),docs]);setFuture([]);setDocs(next)
  }
  function update(patch: Partial<PresentationDocument>) {change(docs.map(d=>d.id===doc.id?{...d,...patch}:d))}
  function updateScene(patch: Partial<typeof scene>) {update({scenes:doc.scenes.map(s=>s.id===scene.id?{...s,...patch}:s)})}
  function updateObject(patch: Partial<EducationalObject>) {updateScene({objects:scene.objects.map(o=>o.id===selected?{...o,...patch}:o)})}
  function navigate(i:number) {setIndex(Math.max(0,Math.min(i,doc.scenes.length-1)));setSelected('');setStep(0)}
  function next() {if(step<maxStep)setStep(step+1);else navigate(index+1)}
  function exportJson() {
    const url=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}))
    const a=document.createElement('a');a.href=url;a.download=doc.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  const renderObject=(o:EducationalObject)=><article key={o.id} className="rounded border border-[#b5a17b] bg-white/70 p-4"><h3 className="font-serif text-xl">{o.title}</h3><p className="whitespace-pre-wrap break-words">{o.content}</p><ScientificVisual object={o}/></article>
  if(present)return <section className="min-h-screen bg-[#F4EFE5] p-6 text-[#344E43]">
    <div className="flex flex-wrap gap-2"><button className={button} onClick={()=>setPresent(false)}>Voltar ao editor</button><button className={button} onClick={()=>step>0?setStep(step-1):navigate(index-1)}>Anterior</button><button className={button} onClick={next} disabled={index===doc.scenes.length-1&&step>=maxStep}>Avançar</button><button className={button} onClick={()=>setNotes(!notes)}>Notas (somente nesta tela)</button><button className={button} onClick={openProjection}>Abrir projeção independente</button>{projectionError&&<p role="alert">{projectionError}</p>}</div>
    <div className="mx-auto mt-8 max-w-5xl"><div id="rv-public-scene"><p className="text-sm">Material em revisão · {index+1}/{doc.scenes.length}</p><h1 className="my-6 font-serif text-4xl">{scene.title}</h1><div className="grid gap-4">{visibleObjects(scene,step).map(renderObject)}</div></div><aside className="mt-4 rounded border p-3 text-sm">Próxima cena: {doc.scenes[index+1]?.title || "Fim da apresentação"} · Revelação {step}/{maxStep}</aside>{notes&&<aside className="mt-6 border-t p-4 whitespace-pre-wrap">{scene.teacherNotes}</aside>}</div>
  </section>
  return <section className="min-h-screen bg-[#F4EFE5] p-4 text-[#344E43]">
    <h1 className="font-serif text-3xl">Studio · Apresentações</h1>
    <p className="my-2 text-sm">Homologação local. Use somente conteúdo fictício. Dados não sincronizados; não há isolamento seguro entre usuários do mesmo navegador.</p>
    <div className="my-3 flex flex-wrap items-center gap-2">
      <select aria-label="Apresentação" className={button} value={doc.id} onChange={e=>{setDocId(e.target.value);navigate(0)}}>{docs.map(d=><option key={d.id} value={d.id}>{d.title}</option>)}</select>
      <button className={button} onClick={()=>{const d=fresh();change([...docs,d]);setDocId(d.id);navigate(0)}}>Nova apresentação</button>
      <button className={button} disabled={!past.length} onClick={()=>{setFuture(f=>[docs,...f]);setDocs(past[past.length-1]);setPast(p=>p.slice(0,-1));navigate(0)}}>Desfazer</button>
      <button className={button} disabled={!future.length} onClick={()=>{setPast(p=>[...p,docs]);setDocs(future[0]);setFuture(f=>f.slice(1));navigate(0)}}>Refazer</button>
      <button className={button} onClick={()=>{setStep(0);setNotes(false);setPresent(true)}}>Apresentar</button>
      <button className={button} onClick={exportJson}>Exportar JSON</button>
      <span role="status" className="text-sm">{status}</span>
    </div>
    <div className="grid gap-3 lg:grid-cols-[200px_minmax(0,1fr)_280px]">
      <aside className="space-y-2"><h2 className="font-serif text-xl">Cenas</h2>{doc.scenes.map((s,i)=><button key={s.id} className={button+' block w-full text-left '+(scene.id===s.id?'bg-[#dce5db]':'')} onClick={()=>navigate(i)}>{i+1}. {s.title}</button>)}<button className={button} onClick={()=>{update({scenes:[...doc.scenes,{id:uid(),title:'Nova cena',teacherNotes:'',objects:[]}]});setIndex(doc.scenes.length);setSelected('')}}>Adicionar cena</button></aside>
      <main className="space-y-3">
        <label className="block text-sm">Título da apresentação<input className={field} value={doc.title} onChange={e=>update({title:e.target.value})}/></label>
        <label className="block text-sm">Curso<input className={field} value={doc.course} onChange={e=>update({course:e.target.value})}/></label>
        <label className="block text-sm">Núcleo<input className={field} value={doc.module} onChange={e=>update({module:e.target.value})}/></label>
        <div className="min-h-64 rounded border bg-[#fffaf0] p-5"><input aria-label="Título da cena" className={field+' font-serif text-xl'} value={scene.title} onChange={e=>updateScene({title:e.target.value})}/><div className="mt-4 grid gap-2">{scene.objects.map(o=><button key={o.id} className={'rounded border p-3 text-left '+(selected===o.id?'border-[#527866] bg-[#e5e9df]':'border-[#b5a17b]')} onClick={()=>setSelected(o.id)}><strong>{o.title}</strong><p className="whitespace-pre-wrap break-words">{o.content}</p><ScientificVisual object={o}/><small>Revelação {o.revealAt}</small></button>)}</div></div>
        <label className="block text-sm">Notas do professor<textarea className={field} rows={4} value={scene.teacherNotes} onChange={e=>updateScene({teacherNotes:e.target.value})}/></label>
      </main>
      <aside className="space-y-3"><h2 className="font-serif text-xl">Objetos</h2><div className="flex flex-wrap gap-1">{kinds.map(kind=><button key={kind} className={button} onClick={()=>{const o:EducationalObject={id:uid(),kind,title:kind,content:'',revealAt:0,references:[],reviewStatus:'em_revisao'};updateScene({objects:[...scene.objects,o]});setSelected(o.id)}}>+ {kind}</button>)}</div>
        {object&&<><label className="block text-sm">Título<input className={field} value={object.title} onChange={e=>updateObject({title:e.target.value})}/></label><label className="block text-sm">Conteúdo<textarea className={field} rows={6} value={object.content} onChange={e=>updateObject({content:e.target.value})}/></label>{object.kind==='diagrama'&&<label className="block text-sm">Etapas (separadas por →)<textarea className={field} value={object.visual?.type==='flow'?object.visual.nodes.join(' → '):object.content} onChange={e=>updateObject({visual:{type:'flow',nodes:e.target.value.split('→').map(s=>s.trim())}})}/></label>}{object.kind==='grafico'&&<CurveFields key={object.id} object={object} update={updateObject}/>}<label className="block text-sm">Etapa de revelação<input className={field} type="number" min={0} max={100} value={object.revealAt} onChange={e=>updateObject({revealAt:Math.max(0,Math.min(100,Math.floor(Number(e.target.value)||0)))})}/></label><label className="block text-sm">Referências (uma por linha)<textarea className={field} value={object.references.join('\n')} onChange={e=>updateObject({references:e.target.value.split('\n')})}/></label><button className={button} onClick={()=>{updateScene({objects:scene.objects.filter(o=>o.id!==selected)});setSelected('')}}>Remover objeto</button></>}
      </aside>
    </div>
  </section>
}
export default function Apresentacoes() {
  const {user}=useStudioAuth()
  return user ? <Editor key={user.id} owner={user.id}/> : null
}

function CurveFields({object,update}:{object:EducationalObject;update:(patch:Partial<EducationalObject>)=>void}) {
  const v=object.visual?.type==='curve'?object.visual:{type:'curve' as const,xLabel:'Eixo X',yLabel:'Eixo Y',series:[{label:'Série 1',values:[10,40,70,90]}]}
  const [draft,setDraft]=useState(()=>JSON.stringify(v.series,null,2))
  const [error,setError]=useState('')
  return <div className="space-y-2">
    <label className="block text-sm">Eixo X<input className={field} value={v.xLabel} onChange={e=>update({visual:{...v,xLabel:e.target.value}})}/></label>
    <label className="block text-sm">Eixo Y<input className={field} value={v.yLabel} onChange={e=>update({visual:{...v,yLabel:e.target.value}})}/></label>
    <label className="block text-sm">Séries (JSON; valores ilustrativos de 0 a 100)<textarea className={field} rows={8} value={draft} onChange={e=>setDraft(e.target.value)}/></label>
    <button className={button} onClick={()=>{try{const series=JSON.parse(draft);if(!Array.isArray(series)||series.length<1||series.length>6||!series.every(s=>typeof s.label==='string'&&Array.isArray(s.values)&&s.values.length>=2&&s.values.length<=100&&s.values.every((n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100)))throw new Error();update({visual:{...v,series}});setError('')}catch{setError('Séries inválidas. Os dados anteriores foram preservados.')}}}>Aplicar dados</button>
    {error&&<p role="alert">{error}</p>}
  </div>
}
