import { remotePresenterEnabled } from '@/lib/presentations/releaseFlags'
import { PresenterPairing } from '@/components/studio/PresenterPairing'
import { usePresenterRemoteHost } from '@/hooks/usePresenterRemoteHost'
import { SlideCanvas, SlideStudy } from '@/components/studio/SlideCanvas'
import { getSlideLayout, clampSlideRect, type SlideRect } from '@/lib/presentations/slideLayout'
import { EdemaControlContext, type EdemaState } from '@/components/studio/EdemaSimulation'
import { bindPresenterKey, canHandlePresenterKey, commandForKey, defaultPresenterMapping, initialPresenterState, normalizePresenterMapping, reducePresenter, type PresenterCommand, type PresenterMapping, type PresenterOverlay, type PresenterState } from '@/lib/presentations/presenterControl'
import { createPortal } from 'react-dom'
import { createLibrary, type LibraryAssetMeta } from '@/lib/presentations/library'
import { exportRvDeck, importRvDeck } from '@/lib/presentations/rvdeck'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ScientificVisual } from '@/components/studio/ScientificVisual'
import { useStudioAuth } from '@/context/StudioAuth'
import { createLabsPilotPresentation, createPilotPresentation, type EducationalObject, type PresentationDocument, type InteractiveResourceReference } from '@/lib/presentations/document'
import { validateInteractiveResource } from '@/lib/presentations/interactiveResource'
import { duplicateEducationalObject, moveEducationalObject } from '@/lib/presentations/interactiveResourceOps'
import { DEFAULT_ECG_PARAMETERS, type EcgParameters } from '@/lib/ecg/ecgEngine'
import { DEFAULT_CARDIO_PARAMETERS, type CardioParameters } from '@/lib/cardio/cardioEngine'

import { documentSchema, presentationsKey, loadDocuments } from '@/lib/presentations/storage'
const saveDocuments = (key: string, docs: PresentationDocument[]) => localStorage.setItem(key, JSON.stringify(docs))
const exportDocument = (doc: PresentationDocument) => JSON.stringify(doc, null, 2)

const uid = () => crypto.randomUUID()
const emptyScene = () => ({ id: uid(), title: 'Novo slide', teacherNotes: '', objects: [] as EducationalObject[] })
const emptyDoc = (): PresentationDocument => ({ schemaVersion: 1, id: uid(), title: 'Nova apresentação', course: '', module: '', reviewStatus: 'em_revisao', scenes: [emptyScene()] })
const clone = <T,>(value: T): T => structuredClone(value)
function makeInteractiveResource(kind: 'ecg' | 'cardio', aspect: '16:9' | '9:16'): InteractiveResourceReference {
  const resourceId = uid()
  const state: EcgParameters | CardioParameters = kind === 'ecg' ? { ...DEFAULT_ECG_PARAMETERS } : { ...DEFAULT_CARDIO_PARAMETERS }
  return {
    contract: 'rv.interactive-resource',
    version: 1,
    kind,
    resourceId,
    title: kind === 'ecg' ? 'ECG sintético' : 'Ausculta sintética',
    aspect,
    state,
    staticFallback: { kind: 'message', label: kind === 'ecg' ? 'Traçado ECG sintético indisponível' : 'Fonocardiograma sintético indisponível' },
    educationalOnly: true,
    provenance: { source: 'synthetic' },
  }
}
const field = 'w-full rounded border border-[#c4cfc7] bg-white px-2 py-1.5 text-sm'
const button = 'rounded border border-[#c4cfc7] bg-white px-3 py-2 text-sm hover:bg-[#e8efe9]'
const BUILD_VERSION = 'rv-presenter-universal-homolog-01'

function ConceptualFrankStarlingChart() {
  const points = [
    { x: 42, y: 166, label: 'Enchimento baixo', description: 'Representação conceitual: desempenho relativo baixo' },
    { x: 86, y: 136, label: 'Enchimento intermediário', description: 'Representação conceitual: desempenho relativo crescente' },
    { x: 130, y: 108, label: 'Faixa de melhor resposta', description: 'Representação conceitual: resposta relativamente maior' },
    { x: 174, y: 92, label: 'Platô conceitual', description: 'Representação conceitual: aumento adicional com resposta limitada' },
    { x: 218, y: 98, label: 'Além da faixa', description: 'Representação conceitual: desempenho pode reduzir' },
  ]
  const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')
  return <figure aria-labelledby="frank-starling-title" className="rounded border border-[#c4cfc7] bg-white p-4 text-[#344E43]">
    <figcaption id="frank-starling-title" className="mb-3 font-semibold">Enchimento e desempenho · representação conceitual</figcaption>
    <p className="mb-3 text-xs text-slate-600">Curva ilustrativa sem escala, números ou valor clínico. Use como apoio à discussão, nunca como ferramenta de decisão.</p>
    <svg className="h-auto w-full overflow-visible" viewBox="0 0 250 205" role="img" aria-describedby="frank-starling-description">
      <desc id="frank-starling-description">Curva conceitual ascendente que atinge um platô e depois declina levemente.</desc>
      <line x1="32" y1="178" x2="232" y2="178" stroke="#9aa8a0" strokeWidth="1" />
      <line x1="32" y1="178" x2="32" y2="28" stroke="#9aa8a0" strokeWidth="1" />
      <path d="M 32 145 C 88 115, 116 70, 164 70 C 192 70, 206 88, 224 112" fill="none" stroke="#527866" strokeWidth="2" strokeLinecap="round" />
      <path d={path} fill="none" stroke="#b9822d" strokeWidth="1.5" strokeDasharray="5 4" opacity="0.75" />
      {points.map(point => <circle key={point.x} cx={point.x} cy={point.y} r="5" fill="#527866" stroke="#fff" strokeWidth="2" tabIndex={0} aria-label={`${point.label}. ${point.description}`}><title>{point.label}</title></circle>)}
      <text x="122" y="201" textAnchor="middle" fontSize="10" fill="#344E43">Enchimento ventricular (conceitual)</text>
      <text x="12" y="104" textAnchor="middle" fontSize="10" fill="#344E43" transform="rotate(-90 12 104)">Desempenho (conceitual)</text>
    </svg>
    <details className="mt-3 text-xs">
      <summary className="cursor-pointer font-semibold">Tabela acessível da figura</summary>
      <table className="mt-2 w-full border-collapse text-left"><caption className="sr-only">Pontos conceituais da curva</caption><thead><tr><th className="border-b p-1">Faixa</th><th className="border-b p-1">Leitura didática</th></tr></thead><tbody>{points.map(point => <tr key={point.label}><th className="border-b p-1 font-normal">{point.label}</th><td className="border-b p-1">{point.description}</td></tr>)}</tbody></table>
    </details>
  </figure>
}

export default function Apresentacoes() {
  const { user } = useStudioAuth()
  const key = presentationsKey(user?.id)
  const [initial] = useState(() => loadDocuments(key))
  const [docs, setDocs] = useState<PresentationDocument[]>(initial.docs)
  const library = useRef(createLibrary())
  const [libraryAssets, setLibraryAssets] = useState<LibraryAssetMeta[]>([])
  const [libraryQuery, setLibraryQuery] = useState('')
  const [libraryCategory, setLibraryCategory] = useState('')
  const [libraryCourse, setLibraryCourse] = useState('')
  const [libraryTheme, setLibraryTheme] = useState('')
  const [libraryFavoritesOnly, setLibraryFavoritesOnly] = useState(false)
  const [libraryError, setLibraryError] = useState('')
  const [assetUrls, setAssetUrls] = useState<Record<string, string>>({})
  const [editingAsset, setEditingAsset] = useState<string | null>(null)
  const [assetMessage, setAssetMessage] = useState('')
  const [rvDeckError, setRvDeckError] = useState('')
  const [active, setActive] = useState<string | null>(null)
  const [sceneId, setSceneId] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [presenting, setPresenting] = useState(false)
  const [immersive, setImmersive] = useState(false)
  const [displayMode, setDisplayMode] = useState<'auto'|'canvas'|'study'>('auto')
  const [portraitPhone, setPortraitPhone] = useState(() => window.matchMedia?.('(max-width: 767px) and (orientation: portrait)')?.matches ?? false)
  useEffect(() => {
    const media = window.matchMedia?.('(max-width: 767px) and (orientation: portrait)')
    if (!media) return
    const refresh = () => setPortraitPhone(media.matches)
    media.addEventListener('change', refresh)
    refresh()
    return () => media.removeEventListener('change', refresh)
  }, [])
  const studyMode = !immersive && (displayMode === 'study' || (displayMode === 'auto' && portraitPhone))
  const [presenterState, setPresenterState] = useState<PresenterState>(initialPresenterState())
  const [mapping, setMapping] = useState<PresenterMapping>(() => { try { return normalizePresenterMapping(JSON.parse(localStorage.getItem('rv-presenter-keymap-v1') ?? 'null')) } catch { return defaultPresenterMapping } })
  const [showSetup, setShowSetup] = useState(false)
  const [showRemote,setShowRemote]=useState(false)
  const keyTester=useRef<HTMLDivElement>(null)
  const stageArea=useRef<HTMLDivElement>(null)
  const [setupLastKey, setSetupLastKey] = useState('')
  const [pointerMode, setPointerMode] = useState(false)
  const projection = useRef<Window | null>(null)
  const [projectionError, setProjectionError] = useState('')
  const [showNotes,setShowNotes] = useState(false)
  const [elapsed,setElapsed]=useState(0)
  useEffect(()=>{if(!presenting)return;const start=Date.now();setElapsed(0);const timer=window.setInterval(()=>setElapsed(Math.floor((Date.now()-start)/1000)),1000);return()=>window.clearInterval(timer)},[presenting])
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [codeDraft, setCodeDraft] = useState('')
  const [codeError, setCodeError] = useState('')
  const importCode = () => {
    try {
      if (new Blob([codeDraft]).size > 5_000_000) throw Error('size')
      const parsed = documentSchema.parse(JSON.parse(codeDraft))
      parsed.scenes.forEach(scene => scene.objects.forEach(object => {
        if (object.interactiveResource && !validateInteractiveResource(object.interactiveResource)) throw new Error('Recurso interativo incompatível')
        if (object.interactiveResource && new Blob([JSON.stringify(object.interactiveResource)]).size > 64 * 1024) throw new Error('Recurso interativo excede o limite permitido')
      }))
      const imported = { ...parsed, id: uid(), reviewStatus: 'em_revisao' as const, scenes: parsed.scenes.map(s => ({ ...s, id: uid(), objects: s.objects.map(o => ({ ...o, id: uid(), reviewStatus: 'em_revisao' as const, interactiveResource: o.interactiveResource ? { ...o.interactiveResource, resourceId: uid() } : undefined })) })) }
      change(items => items.push(imported)); open(imported); setCodeDraft(''); setCodeError('')
    } catch { setCodeError('Código JSON inválido ou incompatível. Nenhuma apresentação foi alterada.') }
  }
  const [past, setPast] = useState<PresentationDocument[][]>([])
  const [future, setFuture] = useState<PresentationDocument[][]>([])
  const doc = docs.find(d => d.id === active)
  const scene = doc?.scenes.find(s => s.id === sceneId) ?? doc?.scenes[0]
  const presenterScene = presenting ? doc?.scenes[presenterState.sceneIndex] ?? scene : scene
  const presenterStep = presenting ? presenterState.revealStep : step
  const object = scene?.objects.find(o => o.id === selected)
  useEffect(() => { let cancelled = false; void library.current.list(user?.id ?? 'local').then(items => { if (!cancelled) setLibraryAssets(items) }).catch(error => { if (!cancelled) setLibraryError(error instanceof Error ? error.message : 'Biblioteca indisponível') }); return () => { cancelled = true; Object.values(assetUrls).forEach(URL.revokeObjectURL) } }, [user?.id])
  const addLibraryAsset = async (file: File | undefined, kind: 'image' | 'audio') => { if (!file) return; try { const asset = await library.current.add(user?.id ?? 'local', file, { kind, title: file.name.replace(/\.[^.]+$/, '') }); setLibraryAssets(items => [asset, ...items.filter(item => item.id !== asset.id)]); setLibraryError('') } catch (error) { setLibraryError(error instanceof Error ? error.message : 'Não foi possível importar o recurso') } }
  const updateLibraryAsset = async (assetId: string, patch: Parameters<ReturnType<typeof createLibrary>['update']>[2]) => { try { const updated = await library.current.update(user?.id ?? 'local', assetId, patch); setLibraryAssets(items => items.map(item => item.id === updated.id ? updated : item)); setAssetMessage('Metadados salvos'); setEditingAsset(null) } catch (error) { setLibraryError(error instanceof Error ? error.message : 'Não foi possível salvar os metadados') } }
  const toggleFavorite = (asset: LibraryAssetMeta) => void updateLibraryAsset(asset.id, { favorite: !asset.favorite })
  const removeLibraryAsset = async (asset: LibraryAssetMeta) => { try { await library.current.remove(user?.id ?? 'local', asset.id, docs); setLibraryAssets(items => items.filter(item => item.id !== asset.id)); const url = assetUrls[asset.id]; if (url) { URL.revokeObjectURL(url); setAssetUrls(current => { const next = {...current}; delete next[asset.id]; return next }) } setAssetMessage('Recurso excluído') } catch (error) { setLibraryError(error instanceof Error ? error.message : 'Recurso não pode ser excluído') } }
  const previewAsset = async (asset: LibraryAssetMeta) => { if (assetUrls[asset.id]) return; const url = await library.current.originalUrl(user?.id ?? 'local', asset.id); if (url) setAssetUrls(current => ({...current, [asset.id]: url})) }
  const insertLibraryAsset = (asset: LibraryAssetMeta) => { if (!scene) return; const object: EducationalObject = { id: uid(), kind: asset.kind === 'image' ? 'quadro' : 'texto', title: asset.title, content: asset.description, assetId: asset.id, assetSha256: asset.sha256, assetCaption: asset.title, assetOpacity: 1, assetRotation: 0, assetScale: 1, assetLayer: 0, revealAt: 0, references: [], reviewStatus: 'em_revisao' }; updateScene(current => current.objects.push(object)); setSelected(object.id) }
  const filteredLibrary = libraryAssets.filter(asset => `${asset.title} ${asset.category} ${asset.tags.join(' ')}`.toLowerCase().includes(libraryQuery.toLowerCase()) && (!libraryCategory || asset.category === libraryCategory) && (!libraryCourse || asset.course === libraryCourse) && (!libraryTheme || asset.theme === libraryTheme) && (!libraryFavoritesOnly || asset.favorite))
  const renderVisual = (o:EducationalObject) => o.kind==='grafico' && !o.visual && o.id==='curva' ? <ConceptualFrankStarlingChart/> : <ScientificVisual object={o}/>
  const dispatchPresenter = useCallback((command: PresenterCommand) => {
    if (!presenting || !doc?.scenes.length) return
    setPresenterState(current => {
      const activeScene=doc.scenes[current.sceneIndex]
      if(!activeScene)return current
      return reducePresenter(current,command,Math.max(0,...activeScene.objects.map(item=>item.revealAt)),doc.scenes.length-1)
    })
  },[doc,presenting])
  // Synchronize editing selection after the reducer runs; no stale closure or nested setState.
  useEffect(()=>{
    if(!presenting||!doc)return
    setSceneId(doc.scenes[presenterState.sceneIndex]?.id??null)
    setStep(presenterState.revealStep)
  },[presenting,doc,presenterState.sceneIndex,presenterState.revealStep])
  const remote=usePresenterRemoteHost(Boolean(remotePresenterEnabled&&presenting&&user&&doc&&presenterScene),presenting&&doc&&presenterScene?{
    slideIndex:presenterState.sceneIndex,slideCount:doc.scenes.length,revealStep:presenterStep,
    maxReveal:Math.max(0,...presenterScene.objects.map(item=>item.revealAt)),hidden:presenterState.hidden
  }:null,dispatchPresenter)
  useEffect(()=>{if(showSetup&&!immersive)keyTester.current?.focus()},[showSetup,immersive])
  useEffect(()=>{if(presenting)stageArea.current?.focus({preventScroll:true})},[presenting])
  useEffect(() => { try { localStorage.setItem('rv-presenter-keymap-v1', JSON.stringify(mapping)) } catch { /* mapping remains in memory */ } }, [mapping])
  const setTemporaryOverlay = (overlay: PresenterOverlay) => setPresenterState(state => ({...state,overlay}))
  const [experienceStates,setExperienceStates]=useState<Record<string,EdemaState>>({})
  const updateExperience=(id:string,state:EdemaState)=>setExperienceStates(prev=>({...prev,[id]:state}))
  const [projectionRoot,setProjectionRoot]=useState<HTMLElement|null>(null)
  useEffect(() => {
    if (!presenting) return
    const onKeyDown = (event:KeyboardEvent) => {
      if(event.defaultPrevented || !canHandlePresenterKey(event))return
      if (immersive && event.key==='Escape') {event.preventDefault();setImmersive(false);return}
      if (showSetup&&!immersive) {
        if (['Shift','Control','Alt','Meta'].includes(event.key))return
        const key=event.key==='Unidentified'?event.code:event.key
        if(key){event.preventDefault();setSetupLastKey(key)}
        return
      }
      const command=commandForKey(event.key,mapping)??commandForKey(event.code,mapping)
      if(!command)return
      event.preventDefault()
      dispatchPresenter(command==='next'?'advance':command)
    }
    const projectionWindow=projectionRoot?.ownerDocument.defaultView
    window.addEventListener('keydown',onKeyDown)
    projectionWindow?.addEventListener('keydown',onKeyDown)
    return()=>{window.removeEventListener('keydown',onKeyDown);projectionWindow?.removeEventListener('keydown',onKeyDown)}
  },[presenting,mapping,immersive,showSetup,projectionRoot,dispatchPresenter])
  useEffect(()=>{
    if(!presenting){projection.current?.close();projection.current=null;setProjectionRoot(null)}
  },[presenting])
  useEffect(()=>()=>{projection.current?.close()},[])
  const openProjection = () => {
    if(projection.current && !projection.current.closed){projection.current.focus();return}
    const w=window.open('','_blank','popup,width=1280,height=720')
    if(!w){setProjectionError('Permita pop-ups para abrir a projeção.');return}
    projection.current=w
    try{
      w.document.title='Raciocínio Vivo | Projeção'
      w.document.body.style.cssText='margin:0;background:#202b26;color:#344E43;padding:0;overflow:hidden;font:16px system-ui'
      w.document.documentElement.lang=document.documentElement.lang || 'pt-BR'
      w.document.documentElement.className=document.documentElement.className
      // Resolve stylesheet URLs against the host rather than the blank popup.
      const base=w.document.createElement('base');base.href=document.baseURI;w.document.head.appendChild(base)
      document.querySelectorAll('style,link[rel="stylesheet"]').forEach(el=>{
        if(el instanceof HTMLLinkElement){
          const link=w.document.createElement('link');link.rel='stylesheet';link.href=el.href;link.media=el.media
          link.addEventListener('error',()=>setProjectionError('A projeção não conseguiu carregar os estilos. Feche a janela e tente novamente.'),{once:true})
          w.document.head.appendChild(link)
        }else{const style=w.document.createElement('style');style.textContent=el.textContent;w.document.head.appendChild(style)}
      })
      const root=w.document.createElement('main');root.id='rv-projection';root.style.cssText='width:100vw;height:100dvh';w.document.body.replaceChildren(root)
      setProjectionRoot(root)
      w.addEventListener('pagehide',()=>{if(projection.current===w){projection.current=null;setProjectionRoot(null)}},{once:true})
      setProjectionError('')
    }catch{w.close();projection.current=null;setProjectionRoot(null);setProjectionError('Falha ao abrir a projeção.')}
  }
  useEffect(() => { if (initial.failure) return; try { saveDocuments(key, docs); setError(''); void Promise.all(docs.map(document => library.current.savePresentation(user?.id ?? 'local', document))).catch(() => setLibraryError('Não foi possível atualizar a cópia da biblioteca')) } catch { setError('Não foi possível salvar neste navegador. Exporte uma cópia antes de sair.') } }, [docs, key, initial.failure, user?.id])
  const change = (fn: (items: PresentationDocument[]) => void) => {
    setPast(p => [...p.slice(-29), clone(docs)]); setFuture([])
    const next = clone(docs); fn(next); setDocs(next)
  }
  const update = (fn: (d: PresentationDocument) => void) => change(items => { const d = items.find(x => x.id === active); if (d) fn(d) })
  const updateScene = (fn: (s: NonNullable<typeof scene>) => void) => update(d => { const s = d.scenes.find(x => x.id === scene?.id); if (s) fn(s) })
const duplicateObject = (objectId: string) => {
    if (!scene) return
    let newId = ''
    updateScene(current => {
      const next = duplicateEducationalObject(current.objects, objectId)
      const sourceIndex = current.objects.findIndex(item => item.id === objectId)
      newId = next[sourceIndex + 1]?.id ?? ''
      current.objects = next
    })
    if (newId) setSelected(newId)
  }
  const moveObject = (objectId: string, direction: -1 | 1) => updateScene(current => { current.objects = moveEducationalObject(current.objects, objectId, direction) })
  const duplicateLabsResource = (objectId: string) => {
    if (!scene) return
    let duplicatedId = ''
    updateScene(current => {
      const sourceIndex = current.objects.findIndex(source => source.id === objectId)
      const next = duplicateEducationalObject(current.objects, objectId)
      duplicatedId = next[sourceIndex + 1]?.id ?? ''
      current.objects = next
    })
    if (duplicatedId) setSelected(duplicatedId)
  }
  const updateInteractiveState = (objectId: string, state: unknown) => updateScene(current => {
    const target = current.objects.find(item => item.id === objectId)
    if (target?.interactiveResource) target.interactiveResource = { ...target.interactiveResource, state: structuredClone(state) }
  })

  const open = (d: PresentationDocument) => { setActive(d.id); setSceneId(d.scenes[0]?.id ?? null); setSelected(null); setPresenting(false); setPresenterState(initialPresenterState()); setStep(0) }
const addDoc = (pilot = false) => { const original = pilot ? createPilotPresentation() : emptyDoc(); const d = { ...original, id: uid(), scenes: original.scenes.map(scene => ({ ...scene, id: uid(), objects: scene.objects.map(object => ({ ...object, id: uid() })) })) }; change(items => items.push(d)); open(d) }
  const addLabsPilot = () => {
    const original = createLabsPilotPresentation()
    const d = { ...original, id: uid(), scenes: original.scenes.map(scene => ({ ...scene, id: uid(), objects: scene.objects.map(object => ({ ...object, id: uid(), interactiveResource: object.interactiveResource ? { ...object.interactiveResource, resourceId: uid() } : undefined })) })) }
    change(items => items.push(d)); open(d)
  }
  const importJsonDocument = async (file: File) => {
    if (file.size > 5_000_000) throw new Error('Arquivo JSON excede 5 MB')
    const parsed = documentSchema.parse(JSON.parse(await file.text()))
      const imported = { ...parsed, id: uid(), scenes: parsed.scenes.map(scene => ({ ...scene, id: uid(), objects: scene.objects.map(object => ({ ...object, id: uid(), interactiveResource: object.interactiveResource ? { ...object.interactiveResource, resourceId: uid() } : undefined })) })) }
    change(items => items.push(imported)); open(imported)
  }
  const importFile = async (file: File | undefined) => {
    if (!file) return
    try { await importJsonDocument(file); setError('') } catch { setError('Não foi possível importar a apresentação. Use JSON válido ou RVDeck válido; nenhum dado foi alterado.') }
  }
  const download = () => { if (!doc) return; const u = URL.createObjectURL(new Blob([exportDocument(doc)], {type:'application/json'})); const a = document.createElement('a'); a.href = u; a.download = 'apresentacao-raciocinio-vivo.json'; a.click(); URL.revokeObjectURL(u) }
  const downloadRvDeck = async () => { if (!doc) return; try { const selectedAssets = await Promise.all(doc.scenes.flatMap(scene => scene.objects.map(object => object.assetId)).filter((assetId): assetId is string => Boolean(assetId)).map(assetId => library.current.get(user?.id ?? 'local', assetId))); const assets = selectedAssets.filter((asset): asset is NonNullable<typeof asset> => Boolean(asset)); const deck = await exportRvDeck(doc, assets); const url = URL.createObjectURL(deck); const link = document.createElement('a'); link.href = url; link.download = `${doc.title.replace(/[^a-z0-9]+/gi,'-').toLowerCase() || 'apresentacao'}.rvdeck`; link.click(); setTimeout(()=>URL.revokeObjectURL(url), 1000); setRvDeckError('') } catch (error) { setRvDeckError(error instanceof Error ? error.message : 'Não foi possível exportar o RVDeck') } }
  const importRvDeckFile = async (file: File | undefined) => {
    if (!file) return
    try {
      if (initial.failure) throw new Error('Recupere a biblioteca local antes de importar.')
      const previous = localStorage.getItem(key)
      const recovered = await importRvDeck(file)
      const imported = documentSchema.parse(recovered.document)
      imported.id = uid()
      const entries = recovered.assets.map(asset => ({
        file: asset.original,
        input: { ...asset.metadata, kind: asset.kind, title: asset.title },
      }))
      const importedAssets = await library.current.addMany(user?.id ?? 'local', entries, assets => {
        const ids = new Map(recovered.assets.map((asset, index) => [asset.id, assets[index].id]))
        for (const scene of imported.scenes) {
          scene.id = uid()
          for (const object of scene.objects) {
            object.id = uid()
            if (object.assetId) object.assetId = ids.get(object.assetId)!
          }
        }
        if (localStorage.getItem(key) !== previous) throw new Error('A biblioteca mudou. Tente importar novamente.')
        const saved = JSON.stringify([...docs, imported])
        localStorage.setItem(key, saved)
        return () => {
          if (localStorage.getItem(key) !== saved) return
          if (previous === null) localStorage.removeItem(key)
          else localStorage.setItem(key, previous)
        }
      })
      setLibraryAssets(items => [...importedAssets, ...items.filter(item => !importedAssets.some(asset => asset.id === item.id))])
      change(items => items.push(imported))
      open(imported)
      setRvDeckError('')
    } catch (error) {
      setRvDeckError(error instanceof Error ? error.message : 'Não foi possível importar o RVDeck')
    }
  }
  const undo = () => { if (!past.length) return; setFuture(f => [clone(docs), ...f]); setDocs(past[past.length - 1]); setPast(p => p.slice(0, -1)) }
  const redo = () => { if (!future.length) return; setPast(p => [...p, clone(docs)]); setDocs(future[0]); setFuture(f => f.slice(1)) }
  if (initial.failure) return <div className="mx-auto max-w-5xl p-6"><h1 className="font-display text-3xl">Não foi possível abrir as apresentações</h1><p role="alert" className="my-3">O armazenamento está indisponível ou os dados não puderam ser lidos. Nenhum dado foi substituído. Preserve os dados do navegador e procure suporte antes de tentar recuperá-los.</p></div>
  if (!doc) return <div className="mx-auto max-w-5xl p-6"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#527866]">Raciocínio Vivo · Studio de autoria</p><h1 className="mt-2 font-display text-3xl">Apresentações</h1><p className="my-3 max-w-3xl text-sm text-slate-600">Crie materiais editáveis para aulas e gravações. Projetos ficam somente neste navegador; exporte o JSON para backup ou transferência. Não use dados identificáveis de pacientes.</p><div className="my-5 flex flex-wrap gap-2"><button className={button} onClick={() => addDoc()}>Criar apresentação</button><button className={button} onClick={() => addDoc(true)}>Criar demonstração clínica</button><button className={button} onClick={addLabsPilot}>Criar piloto RV Labs</button><label className={button}>Importar apresentação<input className="sr-only" type="file" accept="application/vnd.raciocinio-vivo.rvdeck+zip,.rvdeck,application/json,.json" onChange={e=>{const file=e.target.files?.[0];if(file?.name.toLowerCase().endsWith('.rvdeck'))void importRvDeckFile(file);else void importFile(file);e.target.value='' }}/></label></div><details className="my-5 rounded border border-[#B5A17B] bg-[#F4EFE5] p-4 text-[#344E43]"><summary className="cursor-pointer font-semibold">Importar código RV Slides (JSON)</summary><p className="my-2 text-sm">Cole um documento JSON no formato atual do Studio. YAML e mídia animada ainda não são suportados.</p><textarea aria-label="Código RV Slides" className={field + ' min-h-48 font-mono'} value={codeDraft} onChange={e=>setCodeDraft(e.target.value)}/><button className={button} disabled={!codeDraft.trim()} onClick={importCode}>Criar apresentação pelo código</button>{codeError && <p role="alert" className="text-red-700">{codeError}</p>}</details><div className="grid gap-2">{docs.map(d => <button key={d.id} className={`${button} block w-full text-left`} onClick={() => open(d)}><span className="font-semibold">{d.title}</span><span className="ml-2 text-xs text-slate-500">{d.scenes.length} slides · {d.reviewStatus === 'em_revisao' ? 'Em revisão' : 'Aprovado'}</span></button>)}</div>{(error || rvDeckError) && <p role="alert" className="mt-4 text-sm text-red-700">{error || rvDeckError}</p>}</div>
  if (presenting && presenterScene) return (
    <div className="min-h-screen bg-[#344E43] p-3 text-white sm:p-6">
      <div className="mx-auto max-w-5xl">
        <div hidden={immersive} className="mb-3 rounded border border-white/30 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm">{doc.title} · Modo professor</p><span aria-label="Tempo de apresentação" className="font-mono tabular-nums">{String(Math.floor(elapsed/3600)).padStart(2,'0')}:{String(Math.floor(elapsed/60)%60).padStart(2,'0')}:{String(elapsed%60).padStart(2,'0')}</span></div><p className="mt-1 text-xs">{projectionRoot?'Projeção aberta em outra janela':'Projeção não aberta'}</p></div>
        <p aria-live="polite" className="mb-2 text-xs" hidden={immersive}>Cena {presenterState.sceneIndex + 1}/{doc.scenes.length} · Etapa {presenterState.revealStep}</p>
        <EdemaControlContext.Provider value={{ states: experienceStates, update: updateExperience, publicView: false }}>
          <div className={immersive?'hidden':'mb-3 flex flex-wrap gap-2'} aria-label="Formato da visualização">
            {(['auto','canvas','study'] as const).map(mode => <button key={mode} className={`${button} text-[#344E43]`} aria-pressed={displayMode===mode} onClick={()=>setDisplayMode(mode)}>{mode==='auto'?'Automático':mode==='canvas'?'Slide 16:9':'Leitura vertical'}</button>)}
            {!studyMode && !immersive && <button className={button+' text-[#344E43]'} onClick={()=>setImmersive(true)}>Tela limpa</button>}
          </div>
          <div id="rv-public-scene" ref={stageArea} tabIndex={0} aria-label="Área de apresentação" onClick={event=>{if(!(event.target as Element).closest?.('button,input,textarea,select,a,audio,video,[role="button"]'))stageArea.current?.focus({preventScroll:true})}} className={immersive?'fixed inset-0 z-[1000] flex flex-col overflow-hidden bg-[#202b26]':''}>
          <div className={immersive?'min-h-0 flex-1':''}>
            {studyMode ? <SlideStudy scene={presenterScene} revealStep={presenterStep} ownerId={user?.id??'local'} renderVisual={renderVisual} hidden={presenterState.hidden}/> :
              <SlideCanvas scene={presenterScene} revealStep={presenterStep} ownerId={user?.id??'local'} renderVisual={renderVisual} hidden={presenterState.hidden} overlay={presenterState.overlay} publicView fit={immersive?'available':'presenter'} onResourceStateChange={updateInteractiveState} onPointer={pointerMode?(x,y)=>setTemporaryOverlay({type:'pointer',x,y}):undefined}/>}
          </div>
          {immersive && <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 p-2" aria-label="Controles da tela limpa">
            <button className={button+' text-[#344E43]'} onClick={()=>dispatchPresenter('previous')}>Anterior</button>
            <button className={button+' text-[#344E43]'} onClick={()=>dispatchPresenter('advance')}>Próximo / revelar</button>
            <button className={button+' text-[#344E43]'} onClick={()=>setImmersive(false)}>Sair da tela limpa</button>
          </div>}
          </div>
        </EdemaControlContext.Provider>
        {projectionRoot && createPortal(<EdemaControlContext.Provider value={{ states: experienceStates, update: updateExperience, publicView: true }}>
          <SlideCanvas scene={presenterScene} revealStep={presenterStep} ownerId={user?.id??'local'} renderVisual={renderVisual} hidden={presenterState.hidden} overlay={presenterState.overlay} publicView fit="viewport" onResourceStateChange={updateInteractiveState}/>
        </EdemaControlContext.Provider>, projectionRoot)}
        {projectionError && <p role="alert" className="my-2 rounded bg-white p-2 text-red-700">{projectionError}</p>}
        <div className={immersive?'hidden':'my-4 flex flex-wrap gap-2'}><button className={`${button} text-black`} onClick={() => dispatchPresenter('previous')}>Anterior</button><button className={`${button} text-black`} onClick={() => dispatchPresenter('advance')}>Próximo / revelar</button><button className={`${button} text-black`} disabled={studyMode} aria-pressed={pointerMode} onClick={() => setPointerMode(value => !value)}>Apontador</button><button className={`${button} text-black`} onClick={() => setTemporaryOverlay(null)}>Limpar apontamentos</button><button className={`${button} text-black`} onClick={() => dispatchPresenter('hide')}>{presenterState.hidden ? 'Mostrar projeção' : 'Ocultar projeção'}</button><button className={`${button} text-black`} onClick={openProjection}>Abrir projeção</button><button className={`${button} text-black`} onClick={() => setShowNotes(value => !value)}>{showNotes ? 'Ocultar notas' : 'Mostrar notas'}</button>{remotePresenterEnabled && <button className={`${button} text-black`} aria-expanded={showRemote} onClick={()=>setShowRemote(value=>!value)}>Conectar celular/tablet{remote.session?.status==='approved'?' · conectado':''}</button>}<button className={`${button} text-black`} aria-expanded={showSetup} onClick={() => {setSetupLastKey('');setShowSetup(value => !value)}}>Configurar passador</button><button className={`${button} text-black`} onClick={() => setPresenting(false)}>Sair</button></div>
        {!remotePresenterEnabled&&!immersive&&<p className="mb-3 text-xs text-white/85">Controle remoto entre dispositivos: aguardando configuração do servidor. O passador Bluetooth/USB e os controles na tela continuam disponíveis.</p>}
        {remotePresenterEnabled&&showRemote&&!immersive&&<PresenterPairing remote={remote}/>}
        {showSetup && !immersive && <section className="mb-4 rounded bg-white p-4 text-[#344E43]">
          <h2 className="font-display text-xl font-semibold">Passador Bluetooth ou USB</h2>
          <p className="my-2 text-sm">Conecte o passador ao computador nas configurações do sistema. Se funcionar como teclado, o Studio detecta as teclas, sem instalação ou permissão adicional. Clique na área do slide para manter o foco do passador.</p>
          <div ref={keyTester} tabIndex={0} className="my-3 rounded border-2 border-[#527866] bg-[#e8efe9] p-3 focus:outline focus:outline-2 focus:outline-[#527866]" aria-label="Área de teste do passador">
            <p role="status">Última tecla: <strong>{setupLastKey===' '?'Espaço':setupLastKey||'pressione o botão físico do passador'}</strong></p>
            <p className="text-xs">Durante o teste, as teclas detectadas não mudam os slides.</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {([['next','Avançar / revelar'],['previous','Anterior'],['reveal','Revelar etapa'],['hide','Ocultar / mostrar']] as const).map(([key,label])=>
              <div key={key} className="rounded border p-3"><p className="font-semibold">{label}</p><p className="my-1 break-all text-sm">{mapping[key].map(k=>k===' '?'Espaço':k).join(', ')||'Sem tecla'}</p>
                <button className={button} disabled={!setupLastKey} onClick={()=>{setMapping(current=>bindPresenterKey(current,key,setupLastKey));keyTester.current?.focus()}}>Associar última tecla</button></div>)}
          </div>
          <div className="mt-3 flex flex-wrap gap-2"><button className={button} onClick={()=>setMapping(structuredClone(defaultPresenterMapping))}>Restaurar padrão</button><button className={button} onClick={()=>{setShowSetup(false);stageArea.current?.focus({preventScroll:true})}}>Concluir teste</button></div>
        </section>}
        {!immersive && !studyMode && <div className="grid gap-3 md:grid-cols-2"><aside className="rounded border border-white/30 p-3"><h2 className="mb-2 font-semibold">Próximo slide</h2>{doc.scenes[presenterState.sceneIndex+1]?<><p className="mb-2 text-sm">{doc.scenes[presenterState.sceneIndex+1].title}</p><SlideCanvas scene={doc.scenes[presenterState.sceneIndex+1]} revealStep={0} ownerId={user?.id??'local'} renderVisual={()=>null} publicView/></>:<p>Fim da apresentação.</p>}</aside>{showNotes && <aside className="whitespace-pre-wrap rounded border border-white/30 p-3"><h2 className="mb-2 font-semibold">Notas privadas do professor</h2>{presenterScene.teacherNotes || 'Sem notas.'}</aside>}</div>}
        {!immersive && studyMode && showNotes && <div className="my-4"><aside className="whitespace-pre-wrap rounded border border-white/30 p-3"><h2 className="mb-2 font-semibold">Notas privadas do professor</h2>{presenterScene.teacherNotes || 'Sem notas.'}</aside></div>}
      </div>
    </div>
  )

<<<<<<< HEAD
  return <div className="mx-auto max-w-[1600px] p-5"><div className="flex flex-wrap items-center gap-2"><button className={button} onClick={() => setActive(null)}>Apresentações</button><input aria-label="Título da apresentação" className={`${field} max-w-sm`} value={doc.title} onChange={e => update(d => {d.title = e.target.value})}/><button className={button} onClick={undo} disabled={!past.length}>Desfazer</button><button className={button} onClick={redo} disabled={!future.length}>Refazer</button><button className={button} onClick={download}>Exportar JSON</button><button className={button} onClick={()=>void downloadRvDeck()}>Exportar RVDeck</button><label className={button}>Importar RVDeck<input className="sr-only" type="file" accept="application/vnd.raciocinio-vivo.rvdeck+json,.rvdeck" onChange={e=>{void importRvDeckFile(e.target.files?.[0]);e.target.value='' }}/></label><button className={button} onClick={() => {setExperienceStates({});setStep(0);setPresenterState(initialPresenterState(Math.max(0,doc.scenes.findIndex(s=>s.id===scene?.id))));setDisplayMode('auto');setImmersive(false);setPointerMode(false);setShowSetup(false);setShowRemote(false);setPresenting(true)}}>Apresentar</button></div><p className="my-3 text-xs text-slate-600">Versão {BUILD_VERSION} · Salvo somente neste navegador. Exporte JSON para manter uma cópia. Não insira dados de pacientes. {error} {rvDeckError&&<span role="alert" className="text-red-700">{rvDeckError}</span>}</p><div className="grid gap-4 lg:grid-cols-[200px_minmax(0,1fr)_270px]"><aside className="space-y-2"><h2 className="font-semibold">Slides</h2>{doc.scenes.map((s,i) => <button key={s.id} className={`${button} block w-full text-left ${scene?.id === s.id ? 'border-[#527866] bg-[#e8efe9]' : ''}`} onClick={() => {setSceneId(s.id);setSelected(null)}}>{i+1}. {s.title}</button>)}<button className={button} onClick={() => {const s=emptyScene();update(d => d.scenes.push(s));setSceneId(s.id);setSelected(null)}}>Adicionar slide</button></aside>{scene && <main><label className="text-sm font-semibold">Título do slide<input className={field} value={scene.title} onChange={e => updateScene(s => {s.title=e.target.value})}/></label><div className="mt-3 rounded border border-[#c4cfc7] overflow-hidden"><SlideCanvas scene={scene} revealStep={50} ownerId={user?.id??'local'} renderVisual={renderVisual} selectedId={selected} onSelect={setSelected} onResourceStateChange={updateInteractiveState}/></div><div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-xs text-slate-600"><span>1920 × 1080 · 16:9 · prévia ajustada à tela</span><span>Todas as etapas visíveis para edição</span></div><div className="mt-3 flex flex-wrap gap-2" aria-label="Selecionar objeto">{scene.objects.map(o=><button key={o.id} type="button" className={button} aria-pressed={selected===o.id} onClick={()=>setSelected(o.id)}>{o.title || 'Objeto sem título'} · etapa {o.revealAt}</button>)}</div><div className="mt-2 flex flex-wrap gap-2">{object && <><button className={button} onClick={() => duplicateObject(object.id)}>Duplicar objeto</button><button className={button} onClick={() => moveObject(object.id, -1)}>Subir camada</button><button className={button} onClick={() => moveObject(object.id, 1)}>Descer camada</button>{object.interactiveResource && <button className={button} onClick={() => duplicateLabsResource(object.id)}>Duplicar laboratório</button>}</>}</div><div className="mt-3 flex flex-wrap gap-2">{(['titulo','texto','pergunta','quadro','diagrama','grafico','simulacao'] as const).map(kind => <button className={button} key={kind} onClick={() => {const o: EducationalObject = {id:uid(),kind,title:kind==='simulacao'?'Palpação do edema':kind,...(kind==='simulacao'?{visual:{type:'edema' as const}}:{}),content:'',revealAt:0,references:[],reviewStatus:'em_revisao'}; updateScene(s => s.objects.push(o));setSelected(o.id)}}>+ {kind}</button>)}<button className={button} onClick={() => {const o: EducationalObject = { id: uid(), kind: 'simulacao', title: 'ECG sintético', content: 'Demonstração sintética educacional; não diagnóstica.', revealAt: 0, references: [], reviewStatus: 'em_revisao', interactiveResource: makeInteractiveResource('ecg', '16:9') }; updateScene(s => s.objects.push(o)); setSelected(o.id) }}>+ ECG Lab</button><button className={button} onClick={() => {const o: EducationalObject = { id: uid(), kind: 'simulacao', title: 'CardioLab sintético', content: 'Demonstração sintética educacional; não representa gravação clínica.', revealAt: 0, references: [], reviewStatus: 'em_revisao', interactiveResource: makeInteractiveResource('cardio', '16:9') }; updateScene(s => s.objects.push(o)); setSelected(o.id) }}>+ CardioLab</button></div><div className="my-3 flex flex-wrap items-center gap-2"><input aria-label="Pesquisar biblioteca" className={field + ' max-w-sm'} placeholder="Pesquisar recursos" value={libraryQuery} onChange={e=>setLibraryQuery(e.target.value)}/><input aria-label="Filtrar categoria" className={field+' max-w-40'} placeholder="Categoria" value={libraryCategory} onChange={e=>setLibraryCategory(e.target.value)}/><input aria-label="Filtrar curso" className={field+' max-w-40'} placeholder="Curso" value={libraryCourse} onChange={e=>setLibraryCourse(e.target.value)}/><input aria-label="Filtrar tema" className={field+' max-w-40'} placeholder="Tema" value={libraryTheme} onChange={e=>setLibraryTheme(e.target.value)}/><label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={libraryFavoritesOnly} onChange={e=>setLibraryFavoritesOnly(e.target.checked)}/>Favoritos</label><label className={button}>Importar imagem<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{void addLibraryAsset(e.target.files?.[0],'image');e.target.value='' }}/></label><label className={button}>Importar áudio<input className="sr-only" type="file" accept="audio/*" onChange={e=>{void addLibraryAsset(e.target.files?.[0],'audio');e.target.value='' }}/></label><label className={button}>Colar imagem<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{void addLibraryAsset(e.target.files?.[0],'image');e.target.value='' }}/></label>{libraryError&&<span role="alert" className="text-sm text-red-700">{libraryError}</span>}</div><div className="mb-4 flex flex-wrap gap-2">{filteredLibrary.map(asset=><div key={asset.id} className="flex flex-wrap items-center gap-1 rounded border border-[#c4cfc7] bg-white p-1"><button type="button" className={button} onClick={()=>insertLibraryAsset(asset)} title={`${asset.category} · SHA-256 ${asset.sha256}`}>+ {asset.title} {asset.favorite?'★':''}</button><button type="button" className={button} onClick={()=>void previewAsset(asset)}>Prévia</button><button type="button" className={button} onClick={()=>toggleFavorite(asset)}>{asset.favorite?'Desfavoritar':'Favoritar'}</button><button type="button" className={button} onClick={()=>setEditingAsset(asset.id)}>Metadados</button><button type="button" className={button} onClick={()=>void removeLibraryAsset(asset)}>Excluir</button>{assetUrls[asset.id]&&asset.kind==='image'&&<img src={assetUrls[asset.id]} alt={asset.title} className="h-16 w-24 object-contain"/>}{assetUrls[asset.id]&&asset.kind==='audio'&&<audio src={assetUrls[asset.id]} controls preload="metadata"/>}{editingAsset===asset.id&&<div className="basis-full space-y-1 p-2"><input aria-label="Título do recurso" className={field} defaultValue={asset.title} onBlur={e=>void updateLibraryAsset(asset.id,{title:e.target.value})}/><input aria-label="Categoria do recurso" className={field} defaultValue={asset.category} onBlur={e=>void updateLibraryAsset(asset.id,{category:e.target.value})}/><input aria-label="Etiquetas do recurso" className={field} defaultValue={asset.tags.join(', ')} onBlur={e=>void updateLibraryAsset(asset.id,{tags:e.target.value.split(',').map(tag=>tag.trim()).filter(Boolean)})}/><textarea aria-label="Descrição do recurso" className={field} defaultValue={asset.description} onBlur={e=>void updateLibraryAsset(asset.id,{description:e.target.value})}/></div>}</div>)}</div>{assetMessage&&<p className="mb-2 text-sm text-[#527866]">{assetMessage}</p>}<label className="mt-4 block text-sm font-semibold">Notas do professor<textarea className={`${field} min-h-24`} value={scene.teacherNotes} onChange={e => updateScene(s => {s.teacherNotes=e.target.value})}/></label></main>}<aside><h2 className="mb-3 font-semibold">Propriedades</h2>{object ? <div className="space-y-3"><label className="block text-sm">Título<input className={field} value={object.title} onChange={e => updateScene(s => {s.objects.find(o=>o.id===object.id)!.title=e.target.value})}/></label><label className="block text-sm">Conteúdo<textarea className={`${field} min-h-36`} value={object.content} onChange={e => updateScene(s => {s.objects.find(o=>o.id===object.id)!.content=e.target.value})}/></label>{object.kind === "diagrama" && <label className="block text-sm">Fluxo (etapas separadas por →)<textarea className={field} value={object.visual?.type==="flow"?object.visual.nodes.join(" → "):object.content} onChange={e=>updateScene(s=>{s.objects.find(o=>o.id===object.id)!.visual={type:"flow",nodes:e.target.value.split("→").map(x=>x.trim()).slice(0,40)}})}/></label>}{object.kind==="grafico" && <CurveFields key={object.id} object={object} onChange={visual=>updateScene(s=>{s.objects.find(o=>o.id===object.id)!.visual=visual})}/>}<label className="block text-sm">Etapa de revelação<input className={field} type="number" min="0" max="50" value={object.revealAt} onChange={e => updateScene(s => {s.objects.find(o=>o.id===object.id)!.revealAt=Math.max(0, Math.min(50, Math.trunc(Number(e.target.value) || 0)))})}/></label><LayoutFields value={getSlideLayout(scene!).get(object.id)!} onChange={layout=>updateScene(s=>{const target=s.objects.find(o=>o.id===object.id)!;target.layout={...target.layout,...layout}})} onReset={()=>updateScene(s=>{delete s.objects.find(o=>o.id===object.id)!.layout})}/><label className="block text-sm">Entrada<input className={field} value={object.motion?.enter ?? 'none'} onChange={e=>updateScene(s=>{s.objects.find(o=>o.id===object.id)!.motion={...s.objects.find(o=>o.id===object.id)!.motion,enter:e.target.value as 'none'|'fade'|'rise'|'zoom'}})}/></label><button className={button} onClick={() => {updateScene(s => s.objects = s.objects.filter(o=>o.id!==object.id));setSelected(null)}}>Remover objeto</button></div> : <p className="text-sm text-slate-500">Selecione um objeto para editar.</p>}</aside></div></div>
=======
  return <div className="mx-auto max-w-[1600px] p-5"><div className="flex flex-wrap items-center gap-2"><button className={button} onClick={() => setActive(null)}>Apresentações</button><input aria-label="Título da apresentação" className={`${field} max-w-sm`} value={doc.title} onChange={e => update(d => {d.title = e.target.value})}/><button className={button} onClick={undo} disabled={!past.length}>Desfazer</button><button className={button} onClick={redo} disabled={!future.length}>Refazer</button><button className={button} onClick={download}>Exportar JSON</button><button className={button} onClick={()=>void downloadRvDeck()}>Exportar RVDeck</button><label className={button}>Importar RVDeck<input className="sr-only" type="file" accept="application/vnd.raciocinio-vivo.rvdeck+json,.rvdeck" onChange={e=>{void importRvDeckFile(e.target.files?.[0]);e.target.value='' }}/></label><button className={button} onClick={() => {setExperienceStates({});setStep(0);setPresenterState(initialPresenterState(Math.max(0,doc.scenes.findIndex(s=>s.id===scene?.id))));setDisplayMode('auto');setImmersive(false);setPointerMode(false);setShowSetup(false);setShowRemote(false);setPresenting(true)}}>Apresentar</button></div><p className="my-3 text-xs text-slate-600">Versão {BUILD_VERSION} · Salvo somente neste navegador. Exporte RVDeck para manter uma cópia com mídias. Não insira dados de pacientes. {error} {rvDeckError&&<span role="alert" className="text-red-700">{rvDeckError}</span>}</p><div className="grid gap-4 lg:grid-cols-[200px_minmax(0,1fr)_270px]"><aside className="space-y-2"><h2 className="font-semibold">Slides</h2>{doc.scenes.map((s,i) => <button key={s.id} className={`${button} block w-full text-left ${scene?.id === s.id ? 'border-[#527866] bg-[#e8efe9]' : ''}`} onClick={() => {setSceneId(s.id);setSelected(null)}}>{i+1}. {s.title}</button>)}<button className={button} onClick={() => {const s=emptyScene();update(d => d.scenes.push(s));setSceneId(s.id);setSelected(null)}}>Adicionar slide</button></aside>{scene && <main><label className="text-sm font-semibold">Título do slide<input className={field} value={scene.title} onChange={e => updateScene(s => {s.title=e.target.value})}/></label><div className="mt-3 rounded border border-[#c4cfc7] overflow-hidden"><SlideCanvas scene={scene} revealStep={50} ownerId={user?.id??'local'} renderVisual={renderVisual} selectedId={selected} onSelect={setSelected}/></div><div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-xs text-slate-600"><span>1920 × 1080 · 16:9 · prévia ajustada à tela</span><span>Todas as etapas visíveis para edição</span></div><div className="mt-3 flex flex-wrap gap-2" aria-label="Selecionar objeto">{scene.objects.map(o=><button key={o.id} type="button" className={button} aria-pressed={selected===o.id} onClick={()=>setSelected(o.id)}>{o.title || 'Objeto sem título'} · etapa {o.revealAt}</button>)}</div><div className="mt-3 flex flex-wrap gap-2">{(['titulo','texto','pergunta','quadro','diagrama','grafico','simulacao'] as const).map(kind => <button className={button} key={kind} onClick={() => {const o: EducationalObject = {id:uid(),kind,title:kind==='simulacao'?'Palpação do edema':kind,...(kind==='simulacao'?{visual:{type:'edema' as const}}:{}),content:'',revealAt:0,references:[],reviewStatus:'em_revisao'}; updateScene(s => s.objects.push(o));setSelected(o.id)}}>+ {kind}</button>)}</div><div className="my-3 flex flex-wrap items-center gap-2"><input aria-label="Pesquisar biblioteca" className={field + ' max-w-sm'} placeholder="Pesquisar recursos" value={libraryQuery} onChange={e=>setLibraryQuery(e.target.value)}/><input aria-label="Filtrar categoria" className={field+' max-w-40'} placeholder="Categoria" value={libraryCategory} onChange={e=>setLibraryCategory(e.target.value)}/><input aria-label="Filtrar curso" className={field+' max-w-40'} placeholder="Curso" value={libraryCourse} onChange={e=>setLibraryCourse(e.target.value)}/><input aria-label="Filtrar tema" className={field+' max-w-40'} placeholder="Tema" value={libraryTheme} onChange={e=>setLibraryTheme(e.target.value)}/><label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={libraryFavoritesOnly} onChange={e=>setLibraryFavoritesOnly(e.target.checked)}/>Favoritos</label><label className={button}>Importar imagem<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{void addLibraryAsset(e.target.files?.[0],'image');e.target.value='' }}/></label><label className={button}>Importar áudio<input className="sr-only" type="file" accept="audio/*" onChange={e=>{void addLibraryAsset(e.target.files?.[0],'audio');e.target.value='' }}/></label><label className={button}>Colar imagem<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{void addLibraryAsset(e.target.files?.[0],'image');e.target.value='' }}/></label>{libraryError&&<span role="alert" className="text-sm text-red-700">{libraryError}</span>}</div><div className="mb-4 flex flex-wrap gap-2">{filteredLibrary.map(asset=><div key={asset.id} className="flex flex-wrap items-center gap-1 rounded border border-[#c4cfc7] bg-white p-1"><button type="button" className={button} onClick={()=>insertLibraryAsset(asset)} title={`${asset.category} · SHA-256 ${asset.sha256}`}>+ {asset.title} {asset.favorite?'★':''}</button><button type="button" className={button} onClick={()=>void previewAsset(asset)}>Prévia</button><button type="button" className={button} onClick={()=>toggleFavorite(asset)}>{asset.favorite?'Desfavoritar':'Favoritar'}</button><button type="button" className={button} onClick={()=>setEditingAsset(asset.id)}>Metadados</button><button type="button" className={button} onClick={()=>void removeLibraryAsset(asset)}>Excluir</button>{assetUrls[asset.id]&&asset.kind==='image'&&<img src={assetUrls[asset.id]} alt={asset.title} className="h-16 w-24 object-contain"/>}{assetUrls[asset.id]&&asset.kind==='audio'&&<audio src={assetUrls[asset.id]} controls preload="metadata"/>}{editingAsset===asset.id&&<div className="basis-full space-y-1 p-2"><input aria-label="Título do recurso" className={field} defaultValue={asset.title} onBlur={e=>void updateLibraryAsset(asset.id,{title:e.target.value})}/><input aria-label="Categoria do recurso" className={field} defaultValue={asset.category} onBlur={e=>void updateLibraryAsset(asset.id,{category:e.target.value})}/><input aria-label="Etiquetas do recurso" className={field} defaultValue={asset.tags.join(', ')} onBlur={e=>void updateLibraryAsset(asset.id,{tags:e.target.value.split(',').map(tag=>tag.trim()).filter(Boolean)})}/><textarea aria-label="Descrição do recurso" className={field} defaultValue={asset.description} onBlur={e=>void updateLibraryAsset(asset.id,{description:e.target.value})}/></div>}</div>)}</div>{assetMessage&&<p className="mb-2 text-sm text-[#527866]">{assetMessage}</p>}<label className="mt-4 block text-sm font-semibold">Notas do professor<textarea className={`${field} min-h-24`} value={scene.teacherNotes} onChange={e => updateScene(s => {s.teacherNotes=e.target.value})}/></label></main>}<aside><h2 className="mb-3 font-semibold">Propriedades</h2>{object ? <div className="space-y-3"><label className="block text-sm">Título<input className={field} value={object.title} onChange={e => updateScene(s => {s.objects.find(o=>o.id===object.id)!.title=e.target.value})}/></label><label className="block text-sm">Conteúdo<textarea className={`${field} min-h-36`} value={object.content} onChange={e => updateScene(s => {s.objects.find(o=>o.id===object.id)!.content=e.target.value})}/></label>{object.kind === "diagrama" && <label className="block text-sm">Fluxo (etapas separadas por →)<textarea className={field} value={object.visual?.type==="flow"?object.visual.nodes.join(" → "):object.content} onChange={e=>updateScene(s=>{s.objects.find(o=>o.id===object.id)!.visual={type:"flow",nodes:e.target.value.split("→").map(x=>x.trim()).slice(0,40)}})}/></label>}{object.kind==="grafico" && <CurveFields key={object.id} object={object} onChange={visual=>updateScene(s=>{s.objects.find(o=>o.id===object.id)!.visual=visual})}/>}<label className="block text-sm">Etapa de revelação<input className={field} type="number" min="0" max="50" value={object.revealAt} onChange={e => updateScene(s => {s.objects.find(o=>o.id===object.id)!.revealAt=Math.max(0, Math.min(50, Math.trunc(Number(e.target.value) || 0)))})}/></label><LayoutFields value={getSlideLayout(scene!).get(object.id)!} onChange={layout=>updateScene(s=>{const target=s.objects.find(o=>o.id===object.id)!;target.layout={...target.layout,...layout}})} onReset={()=>updateScene(s=>{delete s.objects.find(o=>o.id===object.id)!.layout})}/><label className="block text-sm">Entrada<input className={field} value={object.motion?.enter ?? 'none'} onChange={e=>updateScene(s=>{s.objects.find(o=>o.id===object.id)!.motion={...s.objects.find(o=>o.id===object.id)!.motion,enter:e.target.value as 'none'|'fade'|'rise'|'zoom'}})}/></label><button className={button} onClick={() => {updateScene(s => s.objects = s.objects.filter(o=>o.id!==object.id));setSelected(null)}}>Remover objeto</button></div> : <p className="text-sm text-slate-500">Selecione um objeto para editar.</p>}</aside></div></div>
>>>>>>> 1a072e0 (fix: abortar importação RVDeck se o documento falhar e testar legado e licença)
}

type CurveVisual = Extract<NonNullable<EducationalObject['visual']>,{type:'curve'}>
function CurveFields({object,onChange}:{object:EducationalObject;onChange:(visual:CurveVisual)=>void}) {
  const visual:CurveVisual=object.visual?.type==='curve'?object.visual:{type:'curve',xLabel:'Enchimento',yLabel:'Desempenho',series:[{label:'Série conceitual',values:[10,30,55,75,85]}]}
  const [draft,setDraft]=useState(()=>JSON.stringify(visual.series,null,2))
  const [error,setError]=useState('')
  return <div className="space-y-2">
    <label className="block text-sm">Eixo horizontal<input className={field} value={visual.xLabel} onChange={e=>onChange({...visual,xLabel:e.target.value})}/></label>
    <label className="block text-sm">Eixo vertical<input className={field} value={visual.yLabel} onChange={e=>onChange({...visual,yLabel:e.target.value})}/></label>
    <label className="block text-sm">Séries JSON, escala ilustrativa 0 a 100<textarea className={field} rows={7} value={draft} onChange={e=>setDraft(e.target.value)}/></label>
    <button className={button} onClick={()=>{try{const series=JSON.parse(draft);if(!Array.isArray(series)||series.length<1||series.length>6||!series.every(s=>typeof s.label==='string'&&Array.isArray(s.values)&&s.values.length>=2&&s.values.length<=100&&s.values.every((n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100)))throw Error('invalid');onChange({...visual,series});setError('')}catch{setError('Séries inválidas. Os dados anteriores foram preservados.')}}}>Aplicar séries</button>
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    <p className="text-xs">A escala é didática e não corresponde a medidas clínicas.</p>
  </div>
}


function LayoutFields({value,onChange,onReset}:{value:SlideRect;onChange:(rect:SlideRect)=>void;onReset:()=>void}) {
  return <fieldset className="grid grid-cols-2 gap-2 rounded border border-[#c4cfc7] p-2">
    <legend className="px-1 text-sm font-semibold">Layout proporcional</legend>
    {([['x','Posição X'],['y','Posição Y'],['width','Largura'],['height','Altura']] as const).map(([key,label])=>
      <label key={key} className="text-xs">{label}<input className={field} type="number" min={key==='width'||key==='height'?0.01:0} max="1" step="0.01" value={Math.round(value[key]*100)/100} onChange={e=>{const number=e.currentTarget.valueAsNumber;if(Number.isFinite(number))onChange(clampSlideRect({...value,[key]:number}))}}/></label>)}
    <button className={button+' col-span-2'} onClick={onReset}>Layout automático</button>
  </fieldset>
}
