/** Serviços de dados do estúdio (PocketBase). Apenas metadados: vídeos ficam no navegador. */
import pb from '@/lib/pocketbase/client'
import { defaultConfig } from '@/lib/studio/presets'
import type {
  AspectKey,
  FrameConfig,
  SceneLayerName,
  StudioConfig,
  StudioProject,
  StudioScene,
  StudioSettings,
  StudioSlide,
} from '@/types/studio'

const projects = () => pb.collection('studio_projects')
const slides = () => pb.collection('studio_slides')
const settings = () => pb.collection('studio_settings')
const takes = () => pb.collection('studio_takes')
const scenes = () => pb.collection('studio_scenes')

/** id do usuário autenticado — as regras de acesso exigem owner = @request.auth.id */
const ownerId = () => (pb.authStore.record as { id?: string } | null)?.id ?? ''

export const projectThumbUrl = (project: StudioProject) =>
  project.thumbnail ? pb.files.getURL(project as never, project.thumbnail) : ''

export const slideImageUrl = (slide: StudioSlide) =>
  slide.image ? pb.files.getURL(slide as never, slide.image) : ''

export const settingsLogoUrl = (value: StudioSettings) =>
  value.logo ? pb.files.getURL(value as never, value.logo) : ''

const mergeFrame = (base: StudioConfig, incoming: Partial<StudioConfig>, aspect: AspectKey) => {
  const frameBase = base.frames[aspect]
  const frameIn = incoming.frames?.[aspect]
  return {
    ...frameBase,
    ...(frameIn ?? {}),
    camera: { ...frameBase.camera, ...(frameIn?.camera ?? {}) },
    slide: { ...frameBase.slide, ...(frameIn?.slide ?? {}) },
    prompt: { ...frameBase.prompt, ...(frameIn?.prompt ?? {}) },
    title: { ...frameBase.title, ...(frameIn?.title ?? {}) },
    logo: { ...frameBase.logo, ...(frameIn?.logo ?? {}) },
    // ordem de camadas: aceita somente nomes válidos; completa o que faltar
    layers: (() => {
      const valid: SceneLayerName[] = ['slide', 'camera', 'title', 'logo']
      const incoming = Array.isArray(frameIn?.layers) ? frameIn.layers : []
      const merged = [
        ...incoming.filter((l) => valid.includes(l)),
        ...valid.filter((l) => !incoming.includes(l)),
      ]
      return merged
    })(),
  }
}

export const mergeConfig = (config: StudioConfig | null | undefined): StudioConfig => {
  const base = defaultConfig()
  if (!config) return base
  return {
    ...base,
    ...config,
    frames: {
      '16:9': mergeFrame(base, config, '16:9'),
      '9:16': mergeFrame(base, config, '9:16'),
    },
  }
}

export const studioService = {
  async listProjects(): Promise<StudioProject[]> {
    return projects().getFullList<StudioProject>({ sort: '-updated' })
  },

  async getProject(id: string): Promise<StudioProject> {
    return projects().getOne<StudioProject>(id)
  },

  async createProject(input: { title: string; description?: string; config?: StudioConfig }) {
    return projects().create<StudioProject>({
      owner: ownerId(),
      title: input.title || 'Nova aula',
      description: input.description ?? '',
      status: 'rascunho',
      prompt_text: '',
      config: input.config ?? defaultConfig(),
    })
  },

  async updateProject(id: string, patch: Record<string, unknown> | FormData) {
    return projects().update<StudioProject>(id, patch as never)
  },

  async deleteProject(id: string) {
    return projects().delete(id)
  },

  async touchProject(id: string) {
    return projects().update<StudioProject>(id, { last_opened: new Date().toISOString() })
  },

  async listSlides(projectId: string): Promise<StudioSlide[]> {
    return slides().getFullList<StudioSlide>({
      filter: pb.filter('project = {:p}', { p: projectId }),
      sort: 'position',
    })
  },

  async createSlide(input: {
    projectId: string
    title: string
    blob: Blob
    kind: 'imagem' | 'pdf' | 'tela'
    position: number
  }) {
    const form = new FormData()
    form.append('owner', ownerId())
    form.append('project', input.projectId)
    form.append('title', input.title)
    form.append('kind', input.kind)
    form.append('position', String(input.position))
    const ext = input.blob.type.includes('png') ? 'png' : 'jpg'
    form.append('image', input.blob, `slide-${Date.now()}.${ext}`)
    return slides().create<StudioSlide>(form)
  },

  async updateSlide(id: string, patch: Record<string, unknown>) {
    return slides().update<StudioSlide>(id, patch)
  },

  async deleteSlide(id: string) {
    return slides().delete(id)
  },

  /** Metadados da tomada (sem o vídeo). */
  async createTake(input: {
    projectId: string
    aspect: AspectKey
    filename: string
    mimeType: string
    bytes: number
    durationMs: number
  }) {
    return takes().create({
      owner: ownerId(),
      project: input.projectId,
      aspect: input.aspect,
      filename: input.filename,
      mime_type: input.mimeType,
      bytes: input.bytes,
      duration_ms: Math.round(input.durationMs),
    })
  },

  async getSettings(): Promise<StudioSettings | null> {
    try {
      const list = await settings().getFullList<StudioSettings>({ perPage: 1 })
      return list[0] ?? null
    } catch {
      return null
    }
  },

  async saveSettings(id: string | null, patch: Record<string, unknown>) {
    if (id) return settings().update<StudioSettings>(id, patch as never)
    const form = patch instanceof FormData ? patch : new FormData()
    if (!(patch instanceof FormData)) {
      Object.entries(patch).forEach(([key, value]) => form.append(key, String(value)))
    }
    form.append('owner', ownerId())
    return settings().create<StudioSettings>(form)
  },
}

export const aspectLabel = (aspect: AspectKey) =>
  aspect === '16:9' ? 'Horizontal 16:9' : 'Vertical 9:16'

/* ---------- Modelos de cenas (studio_scenes) ---------- */

export interface SceneTemplate {
  id: string
  name: string
  builtIn: boolean
  /** frames completos por aspecto (já mesclados com os defaults) */
  frames: Record<AspectKey, FrameConfig>
}

const toTemplate = (scene: StudioScene): SceneTemplate => {
  const base = defaultConfig()
  const frames: Record<AspectKey, FrameConfig> = {
    '16:9': mergeConfig({ ...base, ...(scene.config ?? {}) } as StudioConfig).frames['16:9'],
    '9:16': mergeConfig({ ...base, ...(scene.config ?? {}) } as StudioConfig).frames['9:16'],
  }
  return { id: scene.id, name: scene.name, builtIn: scene.built_in, frames }
}

export const sceneService = {
  async list(): Promise<SceneTemplate[]> {
    const rows = await scenes().getFullList<StudioScene>({ sort: '-created' })
    return rows.map(toTemplate)
  },

  async create(
    name: string,
    frames: Record<AspectKey, FrameConfig>,
    builtIn = false,
  ): Promise<SceneTemplate> {
    const record = await scenes().create<StudioScene>({
      owner: ownerId(),
      name,
      config: { frames },
      built_in: builtIn,
    })
    return toTemplate(record)
  },

  async update(id: string, patch: { name?: string; frames?: Record<AspectKey, FrameConfig> }) {
    const body: Record<string, unknown> = {}
    if (patch.name !== undefined) body.name = patch.name
    if (patch.frames !== undefined) body.config = { frames: patch.frames }
    return scenes().update<StudioScene>(id, body as never)
  },

  async remove(id: string) {
    return scenes().delete(id)
  },
}

/** Valida o JSON de um modelo importado; devolve os frames prontos para aplicar. */
export const validateSceneImport = (value: unknown): Record<AspectKey, FrameConfig> => {
  if (typeof value !== 'object' || value === null) {
    throw new Error('O arquivo não contém um modelo válido.')
  }
  const raw = value as Record<string, unknown>
  const config = (raw.config ?? {}) as Record<string, unknown>
  const source = (raw.frames ?? config.frames ?? raw) as Record<string, unknown>
  const base = defaultConfig()
  const out = {} as Record<AspectKey, FrameConfig>
  let found = false
  for (const aspect of ['16:9', '9:16'] as AspectKey[]) {
    if (source[aspect] && typeof source[aspect] === 'object') {
      out[aspect] = mergeConfig({
        ...base,
        frames: { ...base.frames, [aspect]: source[aspect] as FrameConfig },
      }).frames[aspect]
      found = true
    } else {
      out[aspect] = base.frames[aspect]
    }
  }
  if (!found) throw new Error('Nenhum layout de 16:9 ou 9:16 encontrado no arquivo.')
  return out
}
