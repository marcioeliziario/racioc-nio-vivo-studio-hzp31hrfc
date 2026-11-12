/** Anotações sobre os slides: caneta, marca-texto e borracha (pontos normalizados). */
import { useCallback, useRef, useState } from 'react'
import type { Stroke } from '@/types/studio'

export const ANNOTATION_COLORS = ['#E8B23A', '#FFFFFF', '#1F2937', '#D64545', '#2F7DD1', '#3FA46A']

export const newStroke = (
  tool: Stroke['tool'],
  color: string,
  width: number,
  slideIndex: number,
  first: { x: number; y: number; p: number },
): Stroke => ({
  id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  tool,
  color,
  width,
  points: [first],
  slideIndex,
  createdAt: Date.now(),
})

export const strokeWidthFor = (tool: Stroke['tool']) => {
  if (tool === 'marca-texto') return 22
  if (tool === 'borracha') return 26
  return 5
}

/** Desenha as anotações de um slide no canvas do quadro (escala independente). */
export const drawStrokes = (
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  slideIndex: number,
  w: number,
  h: number,
  scale = 1,
) => {
  const list = strokes.filter((s) => s.slideIndex === slideIndex)
  if (!list.length) return
  ctx.save()
  for (const stroke of list) {
    if (stroke.points.length < 2) {
      if (stroke.tool === 'borracha') continue
      const p = stroke.points[0]
      ctx.beginPath()
      ctx.fillStyle = stroke.color
      ctx.globalAlpha = stroke.tool === 'marca-texto' ? 0.32 : 1
      ctx.arc(p.x * w, p.y * h, (stroke.width * scale) / 2, 0, Math.PI * 2)
      ctx.fill()
      continue
    }
    ctx.strokeStyle = stroke.color
    ctx.lineWidth = stroke.width * scale
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.globalCompositeOperation = 'source-over'
    if (stroke.tool === 'marca-texto') {
      ctx.globalAlpha = 0.3
      ctx.lineWidth = stroke.width * scale * 1.15
    } else if (stroke.tool === 'borracha') {
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'destination-out'
      ctx.lineWidth = stroke.width * scale
    } else {
      ctx.globalAlpha = 1
    }
    ctx.beginPath()
    ctx.moveTo(stroke.points[0].x * w, stroke.points[0].y * h)
    for (let i = 1; i < stroke.points.length; i += 1) {
      const prev = stroke.points[i - 1]
      const point = stroke.points[i]
      const midX = ((prev.x + point.x) / 2) * w
      const midY = ((prev.y + point.y) / 2) * h
      ctx.quadraticCurveTo(prev.x * w, prev.y * h, midX, midY)
    }
    const last = stroke.points[stroke.points.length - 1]
    ctx.lineTo(last.x * w, last.y * h)
    ctx.stroke()
  }
  ctx.restore()
}

export const useAnnotations = (initialIndex = 0) => {
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [activeSlide, setActiveSlide] = useState(initialIndex)
  const [tool, setTool] = useState<Stroke['tool'] | null>(null)
  const [color, setColor] = useState(ANNOTATION_COLORS[0])
  const drawingRef = useRef<Stroke | null>(null)

  const begin = useCallback(
    (point: { x: number; y: number; pressure: number }) => {
      if (!tool) return
      const stroke = newStroke(tool, color, strokeWidthFor(tool), activeSlide, {
        x: point.x,
        y: point.y,
        p: point.pressure,
      })
      drawingRef.current = stroke
      setStrokes((prev) => {
        if (stroke.tool === 'borracha') {
          // borracha remove traços próximos ao ponto inicial
          const radius = 0.02
          return prev.filter(
            (s) =>
              s.slideIndex !== stroke.slideIndex ||
              !s.points.some((p) => Math.hypot(p.x - point.x, p.y - point.y) < radius),
          )
        }
        return [...prev, stroke]
      })
    },
    [activeSlide, color, tool],
  )

  const extend = useCallback((point: { x: number; y: number; pressure: number }) => {
    const current = drawingRef.current
    if (!current) return
    const last = current.points[current.points.length - 1]
    if (Math.hypot(point.x - last.x, point.y - last.y) < 0.002) return
    const next = { x: point.x, y: point.y, p: point.pressure }
    current.points.push(next)
    if (current.tool === 'borracha') {
      const radius = 0.018
      setStrokes((prev) =>
        prev.filter(
          (s) =>
            s.slideIndex !== current.slideIndex ||
            !s.points.some((p) => Math.hypot(p.x - point.x, p.y - point.y) < radius),
        ),
      )
      return
    }
    setStrokes((prev) =>
      prev.map((s) => (s.id === current.id ? { ...s, points: [...current.points] } : s)),
    )
  }, [])

  const end = useCallback(() => {
    drawingRef.current = null
  }, [])

  const clearSlide = useCallback(() => {
    setStrokes((prev) => prev.filter((s) => s.slideIndex !== activeSlide))
  }, [activeSlide])

  const clearAll = useCallback(() => setStrokes([]), [])

  const undo = useCallback(() => {
    setStrokes((prev) => {
      const last = [...prev].reverse().find((s) => s.slideIndex === activeSlide)
      if (!last) return prev
      return prev.filter((s) => s.id !== last.id)
    })
  }, [activeSlide])

  return {
    strokes,
    setStrokes,
    activeSlide,
    setActiveSlide,
    tool,
    setTool,
    color,
    setColor,
    begin,
    extend,
    end,
    clearSlide,
    clearAll,
    undo,
  }
}
