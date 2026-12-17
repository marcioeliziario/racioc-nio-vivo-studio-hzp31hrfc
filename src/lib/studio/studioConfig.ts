import { defaultConfig } from '@/lib/studio/presets'
import type { AspectKey, FrameConfig, SceneLayerName, StudioConfig } from '@/types/studio'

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
