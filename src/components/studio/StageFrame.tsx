/**
 * Palco de prévia: duas molduras independentes (16:9 e 9:16) desenhadas em
 * canvas com o mesmo renderizador usado na gravação. Câmera, título e
 * logomarca podem ser arrastados e redimensionados dentro de cada moldura.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AspectKey, FrameConfig, SceneLayerName, StudioSlide } from '@/types/studio'
import { BRAND, frameSize } from '@/lib/studio/presets'
import { drawPreview, type SceneSources } from '@/lib/studio/scene'
import { drawStrokes } from '@/lib/studio/annotations'
import { clampRect } from '@/lib/studio/sceneEditor'
import type { Stroke } from '@/types/studio'

interface StageFrameProps {
  aspect: AspectKey
  frame: FrameConfig
  quality: 'fhd' | 'hd'
  sources: SceneSources
  logo: HTMLImageElement | null
  active: boolean
  selectedLayer: SceneLayerName | null
  onSelectLayer: (layer: SceneLayerName | null) => void
  onActivate: () => void
  onFrameChange: (patch: Partial<FrameConfig>) => void
  strokes: Stroke[]
  slideIndex: number
  annotationTool: Stroke['tool'] | null
  showAnnotations: boolean
  promptText: string
  promptFontSize: number
  promptMirrored: boolean
  showPrompt: boolean
  showWatermark: boolean
  brandName: string
  dragEnabled: boolean
  editingLocked?: boolean
  canvasRef: (node: HTMLCanvasElement | null) => void
  onAnnotateStart: (p: { x: number; y: number; pressure: number }) => void
  onAnnotateMove: (p: { x: number; y: number; pressure: number }) => void
  onAnnotateEnd: () => void
  onError?: (message: string) => void
}

interface ElementRect {
  x: number
  y: number
  w: number
  h: number
}

/** Caixa do elemento selecionável no quadro, ou null quando não visível */
const elementRect = (frame: FrameConfig, layer: SceneLayerName): ElementRect | null => {
  if (layer === 'camera') {
    return frame.camera.visible
      ? { x: frame.camera.x, y: frame.camera.y, w: frame.camera.w, h: frame.camera.h }
      : null
  }
  if (layer === 'title') {
    const title = frame.title
    return title.visible && (title.text || '').trim()
      ? { x: title.x, y: title.y, w: title.w, h: title.h }
      : null
  }
  if (layer === 'logo') {
    const logo = frame.logo
    const ratio = 0.35 // proporção aproximada da marca textual
    return logo.visible ? { x: logo.x, y: logo.y, w: logo.w, h: logo.w * ratio } : null
  }
  if (layer === 'slide') {
    return frame.slide.visible && frame.mode !== 'camada_cheia'
      ? { x: 0, y: 0, w: 1, h: 1 }
      : null
  }
  return null
}

type DragMode =
  | { layer: SceneLayerName; kind: 'move'; startX: number; startY: number; origin: ElementRect }
  | { layer: SceneLayerName; kind: 'resize'; startX: number; startY: number; origin: ElementRect }
  | null

export const StageFrame = ({
  aspect,
  frame,
  quality,
  sources,
  logo,
  active,
  selectedLayer,
  onSelectLayer,
  onActivate,
  onFrameChange,
  strokes,
  slideIndex,
  annotationTool,
  showAnnotations,
  promptText,
  promptFontSize,
  promptMirrored,
  showPrompt,
  showWatermark,
  brandName,
  dragEnabled,
  editingLocked = false,
  canvasRef,
  onAnnotateStart,
  onAnnotateMove,
  onAnnotateEnd,
}: StageFrameProps) => {
  const localCanvas = useRef<HTMLCanvasElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const dragRef = useRef<DragMode>(null)
  const [dragging, setDragging] = useState<SceneLayerName | null>(null)
  const [annotating, setAnnotating] = useState(false)

  const setCanvas = useCallback(
    (node: HTMLCanvasElement | null) => {
      localCanvas.current = node
      canvasRef(node)
    },
    [canvasRef],
  )

  useEffect(() => {
    const canvas = localCanvas.current
    if (!canvas) return
    const [w, h] = frameSize(aspect, quality)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
  }, [aspect, quality])

  useEffect(() => {
    let mounted = true
    const loop = () => {
      if (!mounted) return
      const canvas = localCanvas.current
      if (canvas) {
        const scale = canvas.width / 1920
        drawPreview(
          canvas,
          {
            aspect,
            frame,
            sources,
            logo,
            watermark: showWatermark,
            brandName,
            promptText,
            promptFontSize,
            promptMirrored,
            showPrompt,
          },
          showAnnotations && strokes.length
            ? {
                draw: (ctx, w, h) =>
                  drawStrokes(ctx, strokes, slideIndex, w, h, Math.max(0.6, scale)),
              }
            : undefined,
        )
      }
      rafRef.current = requestAnimationFrame(loop)
    }
    rafRef.current = requestAnimationFrame(loop)
    return () => {
      mounted = false
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [
    aspect,
    brandName,
    frame,
    logo,
    promptFontSize,
    promptMirrored,
    promptText,
    showAnnotations,
    showPrompt,
    showWatermark,
    slideIndex,
    sources,
    strokes,
  ])

  const ratio = aspect === '16:9' ? 16 / 9 : 9 / 16

  const toNormalized = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
      pressure: event.pressure > 0 ? event.pressure : 0.5,
    }
  }

  /** Elemento mais à frente (na ordem de camadas) sob o ponteiro */
  const hitLayer = (point: { x: number; y: number }): SceneLayerName | null => {
    const order = [...frame.layers].reverse()
    for (const layer of order) {
      const rect = elementRect(frame, layer)
      if (!rect) continue
      if (
        point.x >= rect.x &&
        point.x <= rect.x + rect.w &&
        point.y >= rect.y &&
        point.y <= rect.y + rect.h
      ) {
        return layer
      }
    }
    return null
  }

  const patchElement = (layer: SceneLayerName, rect: ElementRect) => {
    if (layer === 'camera') {
      onFrameChange({ camera: { ...frame.camera, x: rect.x, y: rect.y, w: rect.w, h: rect.h } })
    } else if (layer === 'title') {
      onFrameChange({ title: { ...frame.title, x: rect.x, y: rect.y, w: rect.w, h: rect.h } })
    } else if (layer === 'logo') {
      onFrameChange({ logo: { ...frame.logo, x: rect.x, y: rect.y, w: rect.w } })
    } else if (layer === 'slide') {
      onFrameChange({ slide: { ...frame.slide, zoom: Math.max(0.5, Math.min(3, frame.slide.zoom + rect.w - 1)) } })
    }
  }

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (annotationTool) {
      event.currentTarget.setPointerCapture(event.pointerId)
      setAnnotating(true)
      onAnnotateStart(toNormalized(event))
      return
    }
    if (editingLocked) return
    onActivate()
    const point = toNormalized(event)
    if (!dragEnabled) return
    const layer = hitLayer(point)
    if (!layer) {
      onSelectLayer(null)
      return
    }
    onSelectLayer(layer)
    const rect = elementRect(frame, layer)
    if (!rect) {
      onSelectLayer(null)
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    const nearCorner =
      layer !== 'slide' &&
      Math.abs(point.x - (rect.x + rect.w)) < 0.05 &&
      Math.abs(point.y - (rect.y + rect.h)) < 0.07
    setDragging(layer)
    dragRef.current = nearCorner
      ? { layer, kind: 'resize', startX: point.x, startY: point.y, origin: rect }
      : { layer, kind: 'move', startX: point.x, startY: point.y, origin: rect }
  }

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (editingLocked) return
    const point = toNormalized(event)
    if (annotating) {
      onAnnotateMove(point)
      return
    }
    const drag = dragRef.current
    if (!drag) return
    const origin = drag.origin
    if (drag.kind === 'move') {
      const next = clampRect(origin, {
        x: origin.x + point.x - drag.startX,
        y: origin.y + point.y - drag.startY,
      })
      if (drag.layer === 'slide') {
        const offsetX = frame.slide.offsetX + point.x - drag.startX
        const offsetY = frame.slide.offsetY + point.y - drag.startY
        onFrameChange({ slide: { ...frame.slide, offsetX: Math.max(-1, Math.min(1, offsetX)), offsetY: Math.max(-1, Math.min(1, offsetY)) } })
      } else {
        patchElement(drag.layer, next)
      }
    } else {
      const next = clampRect(origin, {
        w: origin.w + point.x - drag.startX,
        h: origin.h + point.y - drag.startY,
      })
      patchElement(drag.layer, next)
    }
  }

  const onPointerUp = () => {
    if (annotating) {
      setAnnotating(false)
      onAnnotateEnd()
    }
    if (dragging) setDragging(null)
    dragRef.current = null
  }

  const selectedRect = selectedLayer ? elementRect(frame, selectedLayer) : null

  const renderSelection = (layer: SceneLayerName, rect: ElementRect) => {
    const isSelected = selectedLayer === layer
    const isDragging = dragging === layer
    if (!dragEnabled || annotationTool) return null
    return (
      <div
        className={`pointer-events-none absolute rounded-md border-2 transition-colors ${
          isDragging
            ? 'border-brand-gold'
            : isSelected
              ? 'border-brand-gold/90'
              : 'border-brand-gold/0 group-hover:border-brand-gold/50'
        }`}
        style={{
          left: `${rect.x * 100}%`,
          top: `${rect.y * 100}%`,
          width: `${rect.w * 100}%`,
          height: `${rect.h * 100}%`,
        }}
      >
        <span
          className={`absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 rounded-sm border-2 border-brand-gold bg-white/90 ${
            isSelected || isDragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        />
      </div>
    )
  }

  return (
    <div
      className={`group relative flex flex-col items-center justify-center rounded-xl border p-2 transition-all ${
        active ? 'border-brand-gold/70 bg-white shadow-elevation' : 'border-border/70 bg-white/50'
      }`}
      data-testid={`stage-${aspect.replace(':', 'x')}`}
    >
      <div className="mb-2 flex w-full items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className="rv-label">{aspect === '16:9' ? 'Horizontal' : 'Vertical'}</span>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
            {aspect}
          </span>
        </div>
        <span
          className={`text-[10px] font-semibold uppercase tracking-wide ${
            active ? 'text-brand-gold' : 'text-muted-foreground/60'
          }`}
        >
          {active ? 'Em edição' : 'Clique para editar'}
        </span>
      </div>
      {editingLocked ? (
        <div className="absolute left-2 top-2 rounded-md border border-white/20 bg-black/65 px-2 py-1 text-[10px] font-medium text-white">
          Edição estrutural bloqueada durante a gravação
        </div>
      ) : null}
      <div
        className="relative w-full cursor-default select-none overflow-hidden rounded-lg bg-brand-stage ring-1 ring-black/10"
        style={{ aspectRatio: `${ratio}`, touchAction: 'none' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <canvas ref={setCanvas} className="h-full w-full" />
        {(['camera', 'title', 'logo'] as SceneLayerName[]).map((layer) => {
          const rect = elementRect(frame, layer)
          return rect ? renderSelection(layer, rect) : null
        })}
        {annotationTool ? (
          <div className="pointer-events-none absolute left-2 top-2 rounded bg-black/55 px-2 py-1 text-[10px] font-medium text-white/85">
            {annotationTool === 'caneta'
              ? 'Caneta'
              : annotationTool === 'marca-texto'
                ? 'Marca-texto'
                : 'Borracha'}{' '}
            ativa
          </div>
        ) : null}
      </div>
      <div className="mt-2 flex w-full items-center justify-between px-1 text-[10px] text-muted-foreground">
        <span>
          {selectedRect
            ? `Selecionado: ${
                selectedLayer === 'camera'
                  ? 'Câmera'
                  : selectedLayer === 'title'
                    ? 'Título'
                    : selectedLayer === 'logo'
                      ? 'Logomarca'
                      : 'Slide'
              }`
            : frame.camera.visible
              ? 'Câmera visível'
              : 'Câmera oculta'}
        </span>
        <span>{BRAND.studio}</span>
      </div>
    </div>
  )
}

export default StageFrame
