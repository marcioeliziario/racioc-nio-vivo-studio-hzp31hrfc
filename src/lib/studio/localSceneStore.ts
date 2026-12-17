import type { AspectKey, FrameConfig } from '@/types/studio'
import { sceneStorageKey } from './sceneEditor'

export interface LocalSceneTemplate {
  id: string
  name: string
  builtIn: boolean
  frames: Record<AspectKey, FrameConfig>
  createdAt: string
  updatedAt: string
}

const canUseStorage = (storage?: Storage) => {
  try {
    return Boolean(storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined))
  } catch {
    return false
  }
}

const read = (key: string, storage?: Storage): LocalSceneTemplate[] => {
  if (!canUseStorage(storage)) return []
  try {
    const target = storage ?? window.localStorage
    const raw = target.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as LocalSceneTemplate[]) : []
  } catch {
    return []
  }
}

const write = (key: string, templates: LocalSceneTemplate[], storage?: Storage) => {
  if (!canUseStorage(storage)) return false
  try {
    const target = storage ?? window.localStorage
    target.setItem(key, JSON.stringify(templates))
    return true
  } catch {
    return false
  }
}

export const localSceneStore = {
  key: sceneStorageKey,
  list(owner: string, projectId: string, storage?: Storage) {
    return read(sceneStorageKey(owner, projectId), storage)
  },
  save(owner: string, projectId: string, template: LocalSceneTemplate, storage?: Storage) {
    const key = sceneStorageKey(owner, projectId)
    const current = read(key, storage).filter((item) => item.id !== template.id)
    return write(key, [...current, template], storage)
  },
  remove(owner: string, projectId: string, id: string, storage?: Storage) {
    const key = sceneStorageKey(owner, projectId)
    return write(key, read(key, storage).filter((item) => item.id !== id), storage)
  },
}
