/**
 * Palco de prévia: duas molduras independentes (16:9 e 9:16) desenhadas em
 * canvas com o mesmo renderizador usado na gravação. A câmera pode ser
 * arrastada e redimensionada dentro de cada moldura.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AspectKey, FrameConfig, StudioSlide } from '@/types/studio'
import { BRAND, frameSize } from '@/lib/studio/presets'
import { drawPreview, type SceneSources } from '@/lib/studio/scene'
import { drawStrokes } from '@/lib/studio/annotations'
import type { Stroke } from '@/types/studio'

interface StageFrameProps {
  aspect: AspectKey
  frame: FrameConfig
  quality: 'fhd' | 'hd'
  sources: SceneSources
  active: boolean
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
  canvasRef: (node: HTMLCanvasElement | null) => void
  onAnnotateStart: (p: { x: number; y: number; pressure: number }) => void
  onAnnotateMove: (p: { x: number; y: number; pressure: number }) => void
  onAnnotateEnd: () => void
  onError?: (message: string) => void
}

type DragMode =
  | { kind: 'move'; startX: number; startY: number; origin: { x: number; y: number } }
  | { kind: 'resize'; startX: number; startY: number; origin: { w: number; h: number } }
  | null

export const StageFrame = ({
  aspect,
  frame,
  quality,
  sources,
  active,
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
  canvasRef,
  onAnnotateStart,
  onAnnotateMove,
  onAnnotateEnd,
}: StageFrameProps) => {
  const localCanvas = useRef<HTMLCanvasElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const dragRef = useRef<DragMode>(null)
  const [dragging, setDragging] = useState(false)
  const [annotating, setAnnotating] = useState(false)
  const overlayRef = useRef<HTMLCanvasElement | null>(null)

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

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    onActivate()
    const point = toNormalized(event)
    if (annotationTool) {
      event.currentTarget.setPointerCapture(event.pointerId)
      setAnnotating(true)
      onAnnotateStart(point)
      return
    }
    if (!dragEnabled) return
    const insideCamera =
      point.x >= frame.camera.x &&
      point.x <= frame.camera.x + frame.camera.w &&
      point.y >= frame.camera.y &&
      point.y <= frame.camera.y + frame.camera.h
    if (!insideCamera || !frame.camera.visible) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const nearCorner =
      Math.abs(point.x - (frame.camera.x + frame.camera.w)) < 0.04 &&
      Math.abs(point.y - (frame.camera.y + frame.camera.h)) < 0.06
    setDragging(true)
    dragRef.current = nearCorner
      ? {
          kind: 'resize',
          startX: point.x,
          startY: point.y,
          origin: { w: frame.camera.w, h: frame.camera.h },
        }
      : {
          kind: 'move',
          startX: point.x,
          startY: point.y,
          origin: { x: frame.camera.x, y: frame.camera.y },
        }
  }

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const point = toNormalized(event)
    if (annotating) {
      onAnnotateMove(point)
      return
    }
    const drag = dragRef.current
    if (!drag) return
    if (drag.kind === 'move') {
      const dx = point.x - drag.startX
      const dy = point.y - drag.startY
      const x = Math.min(1 - frame.camera.w, Math.max(0, drag.origin.x + dx))
      const y = Math.min(1 - frame.camera.h, Math.max(0, drag.origin.y + dy))
      onFrameChange({ camera: { ...frame.camera, x, y } })
    } else {
      const w = Math.min(
        1 - frame.camera.x,
        Math.max(0.08, drag.origin.w + (point.x - drag.startX)),
      )
      const h = Math.min(
        1 - frame.camera.y,
        Math.max(0.08, drag.origin.h + (point.y - drag.startY)),
      )
      onFrameChange({ camera: { ...frame.camera, w, h } })
    }
  }

  const onPointerUp = () => {
    if (annotating) {
      setAnnotating(false)
      onAnnotateEnd()
    }
    if (dragging) setDragging(false)
    dragRef.current = null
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
      <div
        className="relative w-full cursor-default select-none overflow-hidden rounded-lg bg-brand-stage ring-1 ring-black/10"
        style={{ aspectRatio: `${ratio}`, touchAction: 'none' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <canvas ref={setCanvas} className="h-full w-full" />
        <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 hidden" />
        {frame.camera.visible && dragEnabled && !annotationTool ? (
          <div
            className={`pointer-events-none absolute rounded-md border-2 transition-colors ${
              dragging
                ? 'border-brand-gold'
                : 'border-brand-gold/0 group-hover:border-brand-gold/70'
            }`}
            style={{
              left: `${frame.camera.x * 100}%`,
              top: `${frame.camera.y * 100}%`,
              width: `${frame.camera.w * 100}%`,
              height: `${frame.camera.h * 100}%`,
            }}
          >
            <span className="absolute -bottom-2 -right-2 h-4 w-4 rounded-sm border-2 border-brand-gold bg-white/90 opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
        ) : null}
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
        <span>{frame.camera.visible ? 'Câmera visível' : 'Câmera oculta'}</span>
        <span>{BRAND.studio}</span>
      </div>
    </div>
  )
}

export default StageFrame
