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
  visible: boolean
}

export interface PromptFrame {
  visible: boolean
  width: number
  position: 'rodape' | 'topo' | 'centro'
  opacity: number
}

/** Camadas que compõem um quadro, do fundo para a frente */
export type SceneLayerName = 'slide' | 'camera' | 'title' | 'logo'

export interface TitleFrame {
  visible: boolean
  text: string
  /** Posição e tamanho normalizados (0..1) da caixa do título */
  x: number
  y: number
  w: number
  h: number
  /** Tamanho da fonte em px na referência de largura 1920 */
  fontSize: number
  color: string
  opacity: number
}

export interface LogoFrame {
  visible: boolean
  /** true desenha a marca textual no lugar da imagem enviada */
  useText: boolean
  /** Posição normalizada; a altura deriva da proporção da imagem */
  x: number
  y: number
  w: number
  opacity: number
}

export interface FrameConfig {
  camera: CameraFrame
  slide: SlideFrame
  prompt: PromptFrame
  title: TitleFrame
  logo: LogoFrame
  /** Ordem de sobreposição das camadas, do fundo para a frente */
  layers: SceneLayerName[]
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

export interface StudioScene {
  id: string
  owner: string
  name: string
  config: { frames?: Partial<Record<AspectKey, FrameConfig>> } | null
  built_in: boolean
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

/** Estado de UM gravador (por formato) — P-6.1 */
export type AspectRecorderPhase =
  | 'idle' // não iniciado
  | 'recording' // gravando
  | 'paused' // pausado
  | 'finalizing' // stop() em andamento, aguardando onstop
  | 'failed' // o gravador produziu erro / não produziu dados
  | 'done' // stop concluído, dados produzidos (antes da persistência)

/** Estado visível de um formato durante a sessão de gravação — P-6.1 */
export interface AspectStatus {
  phase: AspectRecorderPhase
  /** mensagem de erro específica (pt-BR) quando phase = 'failed' */
  message?: string
}

export type AspectStatusMap = Partial<Record<AspectKey, AspectStatus>>
>>>>>>>