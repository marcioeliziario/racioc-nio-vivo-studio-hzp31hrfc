/** Tipos do Raciocínio Vivo Studio */

export type AspectKey = '16:9' | '9:16'

export interface CameraFrame {
  visible: boolean
  /** Coordenadas e tamanho normalizados (0..1) dentro do quadro */
  x: number
  y: number
  w: number
  h: number
  shape: 'rect' | 'circle'
  mirror: boolean
  border: boolean
  shadow: boolean
}

export interface SlideFrame {
  fit: 'contain' | 'cover'
  /** Enquadramento manual (zoom + deslocamento) aplicado à mídia do slide */
  zoom: number
  offsetX: number
  offsetY: number
  background: 'claro' | 'escuro' | 'marca'
}

export interface PromptFrame {
  visible: boolean
  width: number
  position: 'rodape' | 'topo' | 'centro'
  opacity: number
}

export interface FrameConfig {
  camera: CameraFrame
  slide: SlideFrame
  prompt: PromptFrame
  /** 'apresentacao' = slide de fundo; 'camada_cheia' = câmera ocupando o quadro */
  mode: 'apresentacao' | 'camada_cheia'
}

export interface StudioConfig {
  frames: Record<AspectKey, FrameConfig>
  activeAspect: AspectKey
  mirrorPreview: boolean
  quality: 'fhd' | 'hd'
  showAnnotationsInRecording: boolean
  showWatermark: boolean
  countdown: 0 | 3 | 5
  fps: 25 | 30
}

export interface StudioProject {
  id: string
  owner: string
  title: string
  description: string
  status: 'rascunho' | 'em_gravacao' | 'gravado' | 'publicado'
  prompt_text: string
  config: StudioConfig | null
  thumbnail?: string
  last_opened?: string
  created: string
  updated: string
}

export interface StudioSlide {
  id: string
  project: string
  owner: string
  position: number
  title: string
  notes: string
  image?: string
  kind: 'imagem' | 'pdf' | 'tela'
  created: string
  updated: string
}

export interface StudioSettings {
  id: string
  owner: string
  brand_name: string
  brand_tagline: string
  primary_color: string
  accent_color: string
  logo?: string
  watermark: boolean
  prompt_font_size: number
  prompt_speed: number
  prefs: Record<string, unknown> | null
}

export interface Stroke {
  id: string
  tool: 'caneta' | 'marca-texto' | 'borracha'
  color: string
  width: number
  /** Pontos normalizados (0..1) dentro da área do slide */
  points: { x: number; y: number; p: number }[]
  slideIndex: number
  createdAt: number
}

export interface PromptConfig {
  text: string
  fontSize: number
  speed: number
  opacity: number
  mirrored: boolean
  playing: boolean
}

export interface LocalTake {
  id: string
  projectId: string
  aspect: AspectKey
  filename: string
  mimeType: string
  bytes: number
  durationMs: number
  createdAt: number
  blob: Blob
}

export interface RecordingResult {
  aspect: AspectKey
  blob: Blob
  mimeType: string
  filename: string
  durationMs: number
  bytes: number
}

export type RecorderStatus = 'idle' | 'countdown' | 'recording' | 'paused' | 'processing'
