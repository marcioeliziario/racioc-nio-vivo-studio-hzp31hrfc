/**
 * Renderização do quadro do estúdio.
 * Desenha, para um canvas de destino, o slide (ou câmera cheia), a câmera
 * sobreposta no enquadramento escolhido, marca d'água e teleprompter.
 * Usado tanto pela prévia quanto pela gravação — a mesma função garante que
 * o vídeo exportado é exatamente o que se vê na tela.
 */
import type { AspectKey, FrameConfig, StudioSlide } from '@/types/studio'
import { BRAND } from '@/lib/studio/presets'

export interface SceneSources {
  camera: HTMLVideoElement | null
  screen: HTMLVideoElement | null
  slideImage: HTMLImageElement | null
  /** Shared live raster for authored presentations; both aspect renders sample it. */
  slideCanvas?: HTMLCanvasElement | null
  slide: StudioSlide | null
}

export interface SceneOptions {
  aspect: AspectKey
  frame: FrameConfig
  sources: SceneSources
  watermark: boolean
  brandName: string
  logo: HTMLImageElement | null
  promptText?: string
  promptFontSize?: number
  promptMirrored?: boolean
  showPrompt?: boolean
  /** Slide vazio: mostra o fundo com a marca */
  emptyHint?: string
}

const coverRect = (
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): { x: number; y: number; w: number; h: number } => {
  const ratio = Math.max(dstW / srcW, dstH / srcH)
  const w = srcW * ratio
  const h = srcH * ratio
  return { x: (dstW - w) / 2, y: (dstH - h) / 2, w, h }
}

const containRect = (
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): { x: number; y: number; w: number; h: number } => {
  const ratio = Math.min(dstW / srcW, dstH / srcH)
  const w = srcW * ratio
  const h = srcH * ratio
  return { x: (dstW - w) / 2, y: (dstH - h) / 2, w, h }
}

const roundRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) => {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

const drawBackground = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: FrameConfig['slide']['background'],
) => {
  if (mode === 'claro') {
    ctx.fillStyle = '#F4F5F6'
  } else if (mode === 'marca') {
    const gradient = ctx.createLinearGradient(0, 0, w, h)
    gradient.addColorStop(0, '#24282D')
    gradient.addColorStop(1, '#15181B')
    ctx.fillStyle = gradient
  } else {
    ctx.fillStyle = BRAND.stage
  }
  ctx.fillRect(0, 0, w, h)
}

const drawEmptyState = (ctx: CanvasRenderingContext2D, w: number, h: number, brand: string) => {
  const unit = w / 100
  ctx.save()
  ctx.strokeStyle = 'rgba(198,154,59,0.55)'
  ctx.lineWidth = Math.max(1.5, unit * 0.28)
  ctx.beginPath()
  ctx.arc(w / 2, h / 2 - unit * 6, unit * 8, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = 'rgba(198,154,59,0.85)'
  ctx.beginPath()
  ctx.arc(w / 2, h / 2 - unit * 6, unit * 2.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.82)'
  ctx.font = `600 ${Math.round(unit * 3.1)}px Montserrat, Inter, sans-serif`
  ctx.textAlign = 'center'
  ctx.fillText(brand.toUpperCase(), w / 2, h / 2 + unit * 9)
  ctx.fillStyle = 'rgba(255,255,255,0.42)'
  ctx.font = `400 ${Math.round(unit * 2.1)}px Inter, sans-serif`
  ctx.fillText('Importe um PDF ou uma imagem para começar', w / 2, h / 2 + unit * 14)
  ctx.restore()
}

const drawSlide = (ctx: CanvasRenderingContext2D, w: number, h: number, opts: SceneOptions) => {
  const { frame, sources } = opts
  const slide = sources.slide
  const useScreen = slide?.kind === 'tela' && sources.screen
  const img = sources.slideImage

  drawBackground(ctx, w, h, frame.slide.background)

  if (useScreen && sources.screen && sources.screen.readyState >= 2 && sources.screen.videoWidth > 0) {
    const video = sources.screen
    const vw = video.videoWidth || 1280
    const vh = video.videoHeight || 720
    const rect = coverRect(vw, vh, w, h)
    ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h)
    return
  }

  const live = sources.slideCanvas
  const source = live && live.width > 0 && live.height > 0 ? live : img && img.complete && img.naturalWidth > 0 ? img : null
  if (source) {
    const sourceWidth = source === live ? live!.width : img!.naturalWidth
    const sourceHeight = source === live ? live!.height : img!.naturalHeight
    const base =
      frame.slide.fit === 'cover'
        ? coverRect(sourceWidth, sourceHeight, w, h)
        : containRect(sourceWidth, sourceHeight, w, h)
    const zoom = Math.max(0.5, Math.min(3, frame.slide.zoom || 1))
    const dw = base.w * zoom
    const dh = base.h * zoom
    const dx = base.x - (dw - base.w) / 2 + (frame.slide.offsetX || 0) * w
    const dy = base.y - (dh - base.h) / 2 + (frame.slide.offsetY || 0) * h
    ctx.drawImage(source, dx, dy, dw, dh)
  } else {
    drawEmptyState(ctx, w, h, opts.brandName || BRAND.name)
  }
}

const drawCamera = (ctx: CanvasRenderingContext2D, w: number, h: number, opts: SceneOptions) => {
  const { frame, sources, aspect } = opts
  const video = sources.camera
  if (!video || !frame.camera.visible || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return
  const vw = video.videoWidth || 1280
  const vh = video.videoHeight || 720
  if (!vw || !vh) return

  const camW = Math.max(0.06, frame.camera.w) * w
  const camH = Math.max(0.06, frame.camera.h) * h
  const cx = frame.camera.x * w
  const cy = frame.camera.y * h

  ctx.save()
  if (frame.camera.shadow !== false) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = Math.min(w, h) * 0.02
    ctx.shadowOffsetY = Math.min(w, h) * 0.006
  }
  if (frame.camera.border) {
    ctx.fillStyle = 'rgba(198,154,59,0.92)'
    const pad = Math.min(w, h) * 0.004
    if (frame.camera.shape === 'circle') {
      ctx.beginPath()
      ctx.arc(cx + camW / 2, cy + camH / 2, Math.min(camW, camH) / 2 + pad, 0, Math.PI * 2)
      ctx.fill()
    } else {
      roundRect(ctx, cx - pad, cy - pad, camW + pad * 2, camH + pad * 2, Math.min(w, h) * 0.02)
      ctx.fill()
    }
  }
  ctx.restore()

  ctx.save()
  if (frame.camera.shape === 'circle') {
    ctx.beginPath()
    ctx.arc(cx + camW / 2, cy + camH / 2, Math.min(camW, camH) / 2, 0, Math.PI * 2)
    ctx.clip()
  } else {
    roundRect(ctx, cx, cy, camW, camH, Math.min(w, h) * 0.016)
    ctx.clip()
  }
  ctx.fillStyle = '#0F1114'
  ctx.fillRect(cx, cy, camW, camH)

  const rect = coverRect(vw, vh, camW, camH)
  if (frame.camera.mirror) {
    ctx.translate(cx + camW, cy)
    ctx.scale(-1, 1)
    ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h)
  } else {
    ctx.drawImage(video, cx + rect.x, cy + rect.y, rect.w, rect.h)
  }
  ctx.restore()
}

const drawPrompt = (ctx: CanvasRenderingContext2D, w: number, h: number, opts: SceneOptions) => {
  const text = (opts.promptText || '').trim()
  if (!text || !opts.showPrompt) return
  const { frame, aspect } = opts
  const unit = w / 100
  const fontSize = Math.max(12, opts.promptFontSize || 44) * (w / 1920) * 1.6
  const maxWidth = (frame.prompt.width || 0.8) * w
  const padding = unit * 1.8
  ctx.save()
  ctx.font = `600 ${Math.round(fontSize)}px Inter, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const words = text.split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const test = current ? `${current} ${word}` : word
    if (ctx.measureText(test).width > maxWidth - padding * 2 && current) {
      lines.push(current)
      current = word
    } else {
      current = test
    }
  }
  if (current) lines.push(current)

  const maxLines = aspect === '9:16' ? 4 : 2
  const visible = lines.slice(0, maxLines)
  const lineHeight = fontSize * 1.35
  const blockH = visible.length * lineHeight + padding * 2
  let blockY = h - blockH - h * 0.06
  if (frame.prompt.position === 'topo') blockY = h * 0.06
  if (frame.prompt.position === 'centro') blockY = (h - blockH) / 2

  ctx.globalAlpha = frame.prompt.opacity || 0.8
  ctx.fillStyle = 'rgba(12,14,16,0.86)'
  roundRect(ctx, (w - maxWidth) / 2, blockY, maxWidth, blockH, unit * 1.2)
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.fillStyle = '#F7F3E8'
  if (opts.promptMirrored) {
    ctx.translate(w, 0)
    ctx.scale(-1, 1)
  }
  visible.forEach((line, i) => {
    ctx.fillText(line, w / 2, blockY + padding + lineHeight * (i + 0.5))
  })
  ctx.restore()
}

const drawBrandMark = (ctx: CanvasRenderingContext2D, w: number, h: number, opts: SceneOptions) => {
  if (!opts.watermark) return
  const unit = w / 100
  const pad = unit * 2.6
  const fontSize = Math.round(unit * 1.7)
  ctx.save()
  ctx.globalAlpha = 0.9
  ctx.font = `600 ${fontSize}px Montserrat, Inter, sans-serif`
  ctx.textBaseline = 'middle'
  const label = (opts.brandName || BRAND.name).toUpperCase()
  const textW = ctx.measureText(label).width
  const markW = fontSize * 1.1
  const totalW = markW + unit * 0.9 + textW
  const x = w - pad - totalW
  const y = h - pad - fontSize / 2
  ctx.strokeStyle = 'rgba(198,154,59,0.9)'
  ctx.lineWidth = Math.max(1.2, unit * 0.22)
  ctx.beginPath()
  ctx.arc(x + markW / 2, y, markW / 2, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = 'rgba(198,154,59,0.95)'
  ctx.beginPath()
  ctx.arc(x + markW / 2, y, markW * 0.22, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.86)'
  ctx.fillText(label, x + markW + unit * 0.9, y)
  ctx.restore()
}

const drawTitle = (ctx: CanvasRenderingContext2D, w: number, h: number, opts: SceneOptions) => {
  const title = opts.frame.title
  if (!title || !title.visible) return
  const text = (title.text || '').trim()
  if (!text) return
  const boxW = Math.max(0.05, title.w) * w
  const boxH = Math.max(0.03, title.h) * h
  const bx = title.x * w
  const by = title.y * h
  // fontSize é definido na referência de largura 1920
  const fontSize = Math.max(10, title.fontSize || 56) * (w / 1920)
  const lineHeight = fontSize * 1.3
  ctx.save()
  ctx.globalAlpha = Math.max(0.05, Math.min(1, title.opacity ?? 1))
  ctx.textBaseline = 'top'
  // quebra o texto nas linhas que cabem na caixa
  ctx.font = `600 ${Math.round(fontSize)}px Montserrat, Inter, sans-serif`
  const words = text.split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const test = current ? `${current} ${word}` : word
    if (ctx.measureText(test).width > boxW && current) {
      lines.push(current)
      current = word
    } else {
      current = test
    }
  }
  if (current) lines.push(current)
  const visible = lines.slice(0, Math.max(1, Math.floor(boxH / lineHeight)))
  ctx.fillStyle = title.color || '#FFFFFF'
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = Math.min(w, h) * 0.012
  visible.forEach((line, i) => {
    ctx.fillText(line, bx, by + lineHeight * i)
  })
  ctx.restore()
}

const drawLogo = (ctx: CanvasRenderingContext2D, w: number, h: number, opts: SceneOptions) => {
  const logo = opts.frame.logo
  if (!logo || !logo.visible) return
  const img = opts.logo && opts.logo.complete && opts.logo.naturalWidth > 0 ? opts.logo : null
  if (!img && !opts.watermark) return
  const lw = Math.max(0.03, logo.w) * w
  const lx = logo.x * w
  const ly = logo.y * h
  ctx.save()
  ctx.globalAlpha = Math.max(0.05, Math.min(1, logo.opacity ?? 1))
  if (img) {
    const ratio = img.naturalHeight / img.naturalWidth
    const lh = lw * ratio
    ctx.drawImage(img, lx, ly, lw, lh)
  } else {
    // marca textual no lugar da imagem não enviada
    const unit = w / 100
    const fontSize = Math.max(10, lw * 0.3)
    ctx.font = `600 ${Math.round(fontSize)}px Montserrat, Inter, sans-serif`
    ctx.textBaseline = 'top'
    const label = (opts.brandName || BRAND.name).toUpperCase()
    ctx.strokeStyle = 'rgba(198,154,59,0.9)'
    ctx.lineWidth = Math.max(1.2, unit * 0.2)
    const markW = fontSize * 1.1
    ctx.beginPath()
    ctx.arc(lx + markW / 2, ly + fontSize / 2, markW / 2, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.86)'
    ctx.fillText(label, lx + markW + unit * 0.8, ly)
  }
  ctx.restore()
}

/** Desenha o quadro completo de um formato no canvas informado. */
export const drawFrame = (
  canvas: HTMLCanvasElement,
  opts: SceneOptions,
  annotations?: { draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void },
) => {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width: w, height: h } = canvas
  ctx.save()
  ctx.clearRect(0, 0, w, h)

  if (opts.frame.mode === 'camada_cheia' && opts.sources.camera && opts.sources.camera.readyState >= 2 && opts.sources.camera.videoWidth > 0) {
    drawBackground(ctx, w, h, 'marca')
    const video = opts.sources.camera
    const vw = video.videoWidth || 1280
    const vh = video.videoHeight || 720
    const rect = coverRect(vw, vh, w, h)
    if (opts.frame.camera.mirror) {
      ctx.translate(w, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    } else {
      ctx.drawImage(video, rect.x, rect.y, rect.w, rect.h)
    }
  } else {
    for (const layer of opts.frame.layers) {
      if (layer === 'slide') drawSlide(ctx, w, h, opts)
      else if (layer === 'camera') drawCamera(ctx, w, h, opts)
      else if (layer === 'title') drawTitle(ctx, w, h, opts)
      else if (layer === 'logo') drawLogo(ctx, w, h, opts)
    }
  }

  annotations?.draw(ctx, w, h)
  drawPrompt(ctx, w, h, opts)
  if (opts.frame.mode === 'camada_cheia' && opts.sources.camera && opts.sources.camera.readyState >= 2 && opts.sources.camera.videoWidth > 0) {
    // Nesse modo as camadas normais não foram compostas: título e logomarca
    // ainda precisam aparecer sobre a câmera em tela cheia.
    drawTitle(ctx, w, h, opts)
    drawLogo(ctx, w, h, opts)
  }
  drawBrandMark(ctx, w, h, opts)
  ctx.restore()
}

/** Prévia leve: desenha no canvas pequeno reaproveitando a mesma composição. */
export const drawPreview = (
  canvas: HTMLCanvasElement,
  opts: SceneOptions,
  annotations?: { draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void },
) => drawFrame(canvas, opts, annotations)
