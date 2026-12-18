/** Valores padrão do estúdio, presets de enquadramento e helpers de mídia */
import type { AspectKey, FrameConfig, StudioConfig } from '@/types/studio'

export const ASPECTS: { key: AspectKey; label: string; ratio: string; hint: string }[] = [
  { key: '16:9', label: 'Horizontal', ratio: '16:9', hint: 'YouTube, aulas em tela cheia' },
  { key: '9:16', label: 'Vertical', ratio: '9:16', hint: 'Reels, Shorts, stories' },
]

export const RESOLUTIONS: Record<AspectKey, { fhd: [number, number]; hd: [number, number] }> = {
  '16:9': { fhd: [1920, 1080], hd: [1280, 720] },
  '9:16': { fhd: [1080, 1920], hd: [720, 1280] },
}

export const BRAND = {
  name: 'Raciocínio Vivo',
  studio: 'Studio',
  tagline: 'Estúdio de videoaulas',
  gold: '#C69A3B',
  ink: '#22262B',
  stage: '#1B1E22',
}

export const defaultFrame = (aspect: AspectKey): FrameConfig => {
  if (aspect === '16:9') {
    return {
      camera: {
        visible: true,
        x: 0.735,
        y: 0.6,
        w: 0.235,
        h: 0.34,
        shape: 'rect',
        mirror: true,
        border: true,
        shadow: true,
      },
      slide: {
        fit: 'contain',
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
        background: 'escuro',
        visible: true,
      },
      prompt: { visible: false, width: 0.8, position: 'rodape', opacity: 0.78 },
      title: {
        visible: false,
        text: '',
        x: 0.06,
        y: 0.06,
        w: 0.5,
        h: 0.18,
        fontSize: 56,
        color: '#FFFFFF',
        opacity: 1,
      },
      logo: { visible: false, useText: false, x: 0.9, y: 0.06, w: 0.07, opacity: 1 },
      layers: ['slide', 'camera', 'title', 'logo'],
      mode: 'apresentacao',
    }
  }
  return {
    camera: {
      visible: true,
      x: 0.115,
      y: 0.055,
      w: 0.77,
      h: 0.26,
      shape: 'rect',
      mirror: true,
      border: true,
      shadow: true,
    },
    slide: {
      fit: 'contain',
      zoom: 1,
      offsetX: 0,
      offsetY: 0.09,
      background: 'escuro',
      visible: true,
    },
    prompt: { visible: false, width: 0.86, position: 'rodape', opacity: 0.78 },
    title: {
      visible: false,
      text: '',
      x: 0.08,
      y: 0.4,
      w: 0.84,
      h: 0.16,
      fontSize: 56,
      color: '#FFFFFF',
      opacity: 1,
    },
    logo: { visible: false, useText: false, x: 0.85, y: 0.02, w: 0.12, opacity: 1 },
    layers: ['slide', 'camera', 'title', 'logo'],
    mode: 'apresentacao',
  }
}

export const defaultConfig = (): StudioConfig => ({
  frames: { '16:9': defaultFrame('16:9'), '9:16': defaultFrame('9:16') },
  activeAspect: '16:9',
  mirrorPreview: false,
  quality: 'fhd',
  showAnnotationsInRecording: true,
  showWatermark: true,
  countdown: 3,
  fps: 30,
})

export const defaultPrompt = {
  fontSize: 44,
  speed: 45,
  opacity: 0.85,
}

/** Resolução efetiva de cada quadro considerando a qualidade escolhida */
export const frameSize = (aspect: AspectKey, quality: 'fhd' | 'hd'): [number, number] => {
  const [w, h] = RESOLUTIONS[aspect][quality]
  return [w, h]
}

export const formatDuration = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export const formatBytes = (bytes: number): string => {
  if (!bytes) return '0 MB'
  const mb = bytes / (1024 * 1024)
  if (mb < 1) return `${(bytes / 1024).toFixed(0)} KB`
  return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`
}

export const fileExtensionForMime = (mime: string): string => {
  if (mime.includes('mp4')) return 'mp4'
  if (mime.includes('webm')) return 'webm'
  return 'webm'
}

export const slugify = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60) || 'aula'

/** Escolhe o melhor contêiner suportado pelo Chrome para gravação de tela/vídeo em canvas */
export const pickMimeType = (): string => {
  const candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.4D401E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ]
  if (typeof MediaRecorder === 'undefined') return ''
  // Alguns navegadores antigos e doubles de teste expõem MediaRecorder sem
  // isTypeSupported. Nesse caso, deixar o construtor decidir pelo contêiner
  // padrão mantém a gravação utilizável sem mascarar a ausência da API.
  if (typeof MediaRecorder.isTypeSupported !== 'function') return 'video/webm'
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type
    } catch {
      /* ignora tipos inválidos */
    }
  }
  return ''
}
