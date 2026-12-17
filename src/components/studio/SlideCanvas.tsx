import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { fitCanvas, RV_CANVAS } from '@/lib/presentations/canvas'
import { visibleObjects, type EducationalObject, type PresentationScene } from '@/lib/presentations/document'
import { getSlideLayout, isVisualObject, type SlideRect } from '@/lib/presentations/slideLayout'
import type { PresenterOverlay } from '@/lib/presentations/presenterControl'
import { createLibrary, type LibraryAssetKind } from '@/lib/presentations/library'
import { ScientificVisual } from '@/components/studio/ScientificVisual'

// 960 design pixels render a 1920 × 1080 logical slide at half resolution.
const DESIGN = { width: RV_CANVAS.width / 2, height: RV_CANVAS.height / 2 }
const library = createLibrary()

type SlideProps = {
  scene: PresentationScene
  revealStep: number
  ownerId: string
  renderVisual: (object: EducationalObject) => ReactNode
  publicView?: boolean
  hidden?: boolean
  onResourceStateChange?: (objectId: string, state: unknown) => void
}

type CanvasProps = SlideProps & {
  fit?: 'frame' | 'presenter' | 'viewport' | 'available'
  selectedId?: string | null
  onSelect?: (id: string) => void
  onPointer?: (x: number, y: number) => void
  overlay?: PresenterOverlay
}

function SlideMedia({ object, ownerId, publicView }: {object: EducationalObject; ownerId: string; publicView?: boolean}) {
  const [resource, setResource] = useState<{url: string; kind: LibraryAssetKind} | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let disposed = false
    let url: string | undefined
    setResource(null); setFailed(false)
    if (object.assetId) void library.get(ownerId, object.assetId).then(asset => {
      if (disposed) return
      if (!asset) { setFailed(true); return }
      url = URL.createObjectURL(asset.original)
      setResource({url, kind: asset.kind})
    }).catch(() => { if (!disposed) setFailed(true) })
    return () => { disposed = true; if (url) URL.revokeObjectURL(url) }
  }, [object.assetId, ownerId])
  if (!object.assetId) return null
  if (!resource) return <p className="my-2 text-sm" role="status">{failed ? 'Recurso indisponível neste navegador.' : 'Carregando recurso…'}</p>
  if (resource.kind === 'audio') return publicView
    ? <p className="my-2 text-sm">Áudio disponível no controle do professor.</p>
    : <audio aria-label={object.assetCaption || object.title || 'Áudio'} src={resource.url} controls preload="metadata" className="my-2 w-full"/>
  return <figure className="my-2 flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden">
    <img src={resource.url} alt={object.assetCaption || object.title || 'Imagem da apresentação'} className="min-h-0 max-w-full flex-1 object-contain" style={{ width:'100%', maxHeight:'100%', opacity:object.assetOpacity??1, transform:`rotate(${object.assetRotation??0}deg) scale(${object.assetScale??1})` }}/>
    {object.assetCaption && <figcaption className="shrink-0 text-center text-sm">{object.assetCaption}</figcaption>}
  </figure>
}

function CardContent({ object, ownerId, renderVisual, publicView, onResourceStateChange }: Omit<SlideProps, 'scene'|'revealStep'|'hidden'> & {object: EducationalObject; onResourceStateChange?: (objectId: string, state: unknown) => void}) {
  return <>
    {object.title && <h2 className="mb-1 shrink-0 break-words font-semibold leading-tight">{object.title}</h2>}
    {object.content && <p className="shrink-0 whitespace-pre-wrap break-words leading-snug">{object.content}</p>}
    {object.assetId && <SlideMedia object={object} ownerId={ownerId} publicView={publicView}/>}
    {isVisualObject(object) && <div className="shrink-0 [&_svg]:max-h-[210px]">{object.interactiveResource ? <ScientificVisual object={object} onResourceStateChange={state => onResourceStateChange?.(object.id, state)} /> : renderVisual(object)}</div>}
  </>
}

function CanvasCard({object,rect,selected,onSelect,ownerId,renderVisual,publicView,onResourceStateChange}: Omit<SlideProps,'scene'|'revealStep'|'hidden'> & {object: EducationalObject;rect:SlideRect;selected?:boolean;onSelect?: (id:string)=>void;onResourceStateChange?: (objectId:string,state:unknown)=>void}) {
  const contentRef = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)
  useLayoutEffect(() => {
    const element = contentRef.current
    if (!element) return
    const measure = () => setOverflow(element.scrollHeight > element.clientHeight + 2)
    const view = element.ownerDocument.defaultView as (Window & typeof globalThis) | null
    // ResizeObserver in the target window also works for a projected React portal.
    const observer = view?.ResizeObserver ? new view.ResizeObserver(measure) : null
    const mutation = view?.MutationObserver ? new view.MutationObserver(measure) : null
    observer?.observe(element)
    mutation?.observe(element, { subtree:true, childList:true, characterData:true, attributes:true })
    measure()
    element.addEventListener('load',measure,true)
    return () => {observer?.disconnect(); mutation?.disconnect(); element.removeEventListener('load',measure,true)}
  }, [object])
  return <section data-object-id={object.id} className={`absolute overflow-hidden rounded-lg border border-[#d8e0d8] bg-white/90 p-3 text-[18px] ${selected?'ring-2 ring-[#527866]':''}`}
    style={{left:`${rect.x*100}%`,top:`${rect.y*100}%`,width:`${rect.width*100}%`,height:`${rect.height*100}%`,zIndex:Math.min(90,Math.max(0,object.assetLayer??0))}}
    onClick={onSelect ? ()=>onSelect(object.id) : undefined}>
    <div ref={contentRef} className="flex h-full min-h-0 flex-col overflow-auto">
      <CardContent object={object} ownerId={ownerId} renderVisual={renderVisual} publicView={publicView} onResourceStateChange={onResourceStateChange}/>
    </div>
    {overflow && !publicView && <span className="pointer-events-none absolute bottom-1 right-1 rounded bg-amber-100 px-1 text-xs text-amber-900">Conteúdo excede a área</span>}
  </section>
}

export function SlideCanvas({scene,revealStep,ownerId,renderVisual,publicView,hidden,fit='frame',selectedId,onSelect,onPointer,overlay, onResourceStateChange}: CanvasProps) {
  const viewport = useRef<HTMLDivElement>(null)
  const [size,setSize] = useState({width:0,height:0})
  useLayoutEffect(() => {
    const element=viewport.current
    if(!element) return
    const view=element.ownerDocument.defaultView as (Window & typeof globalThis) | null
    const measure=()=>setSize({width:element.clientWidth,height:element.clientHeight})
    const observer=view?.ResizeObserver ? new view.ResizeObserver(measure) : null
    observer?.observe(element); view?.addEventListener('resize',measure); measure()
    return ()=>{observer?.disconnect();view?.removeEventListener('resize',measure)}
  },[fit])
  const frame=fitCanvas(size,DESIGN)
  const layout=getSlideLayout(scene)
  return <div ref={viewport} data-rv-canvas="16:9" className="relative w-full overflow-hidden bg-[#202b26]" style={fit==='viewport'?{height:'100dvh'}:fit==='available'?{height:'100%'}:fit==='presenter'?{aspectRatio:'16 / 9',maxHeight:'max(140px, calc(100dvh - 190px))'}:{aspectRatio:'16 / 9'}}>
    <div data-rv-stage className="absolute isolate overflow-hidden bg-[#F4EFE5] text-[#344E43]" style={{width:DESIGN.width,height:DESIGN.height,left:frame.x,top:frame.y,transform:`scale(${frame.scale})`,transformOrigin:'top left'}}
      onPointerMove={onPointer ? event=>{const bounds=event.currentTarget.getBoundingClientRect();if(bounds.width&&bounds.height)onPointer(Math.min(1,Math.max(0,(event.clientX-bounds.left)/bounds.width)),Math.min(1,Math.max(0,(event.clientY-bounds.top)/bounds.height)))} : undefined}>
      <header className="absolute inset-x-8 top-6 h-[76px] overflow-auto"><h1 className="break-words font-display text-[32px] leading-[1.12]">{scene.title}</h1></header>
      <div className="absolute inset-x-8 bottom-6 top-[112px]">
        {visibleObjects(scene,revealStep).map(object=><CanvasCard key={object.id} object={object} rect={layout.get(object.id)!} ownerId={ownerId} renderVisual={renderVisual} publicView={publicView} selected={selectedId===object.id} onSelect={onSelect} onResourceStateChange={onResourceStateChange}/>)}
      </div>
      {hidden && <div className="absolute inset-0 z-[100] bg-[#344E43]" />}
      {overlay && !hidden && <div aria-hidden="true" className="pointer-events-none absolute z-[110] h-5 w-5 rounded-full border-2 border-white bg-[#B47B65] shadow-lg" style={{left:`${overlay.x*100}%`,top:`${overlay.y*100}%`,transform:'translate(-50%,-50%)'}}/>}
    </div>
  </div>
}

/** Portrait reading is a separate view. It never changes the document or the projected stage. */
export function SlideStudy({scene,revealStep,ownerId,renderVisual,publicView,hidden,onResourceStateChange}:SlideProps) {
  if(hidden) return <div className="min-h-48 rounded bg-[#344E43]" aria-label="Apresentação oculta"/>
  return <div className="space-y-4 rounded bg-[#F4EFE5] p-4 text-[#344E43]">
    <h1 className="break-words font-display text-2xl leading-tight">{scene.title}</h1>
    {visibleObjects(scene,revealStep).map(object=><section key={object.id} className="rounded-lg border border-[#d8e0d8] bg-white p-4 text-base [&_img]:max-h-72">
      <CardContent object={object} ownerId={ownerId} renderVisual={renderVisual} publicView={publicView} onResourceStateChange={onResourceStateChange}/>
    </section>)}
  </div>
}
