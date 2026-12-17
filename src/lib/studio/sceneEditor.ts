import type { AspectKey, FrameConfig } from '@/types/studio'

export interface NormalizedRect {
  x: number
  y: number
  w: number
  h: number
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export const cloneFrame = (frame: FrameConfig): FrameConfig => structuredClone(frame)

export const cloneFrames = (frames: Record<AspectKey, FrameConfig>) => ({
  '16:9': cloneFrame(frames['16:9']),
  '9:16': cloneFrame(frames['9:16']),
})

export const clampRect = (
  origin: NormalizedRect,
  patch: Partial<NormalizedRect>,
  minW = 0.06,
  minH = 0.04,
): NormalizedRect => {
  const w = clamp(patch.w ?? origin.w, minW, 1)
  const h = clamp(patch.h ?? origin.h, minH, 1)
  const x = clamp(patch.x ?? origin.x, 0, 1 - w)
  const y = clamp(patch.y ?? origin.y, 0, 1 - h)
  return {
    x: Number(x.toFixed(6)),
    y: Number(y.toFixed(6)),
    w: Number(w.toFixed(6)),
    h: Number(h.toFixed(6)),
  }
}

export const applyFrameToAspect = (
  frames: Record<AspectKey, FrameConfig>,
  aspect: AspectKey,
  patch: Partial<FrameConfig>,
) => ({
  ...cloneFrames(frames),
  [aspect]: { ...cloneFrame(frames[aspect]), ...structuredClone(patch) },
})

export const sceneStorageKey = (owner: string, projectId: string) =>
  `rv-studio-scenes-v1:${owner || 'anonymous'}:${projectId || 'global'}`

export const projectConfigStorageKey = (owner: string, projectId: string) =>
  `rv-studio-config-v1:${owner || 'anonymous'}:${projectId || 'global'}`

export const readLocalProjectConfig = <T>(owner: string, projectId: string, storage?: Storage): T | null => {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined)
    const raw = target?.getItem(projectConfigStorageKey(owner, projectId))
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export const writeLocalProjectConfig = (owner: string, projectId: string, value: unknown, storage?: Storage) => {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined)
    if (!target) return false
    target.setItem(projectConfigStorageKey(owner, projectId), JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
