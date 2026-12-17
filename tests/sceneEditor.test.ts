import { describe, expect, it, beforeEach } from 'vitest'
import { applyFrameToAspect, clampRect, cloneFrames, sceneStorageKey, readLocalProjectConfig, writeLocalProjectConfig } from '@/lib/studio/sceneEditor'
import { defaultFrame } from '@/lib/studio/presets'
import { localSceneStore } from '@/lib/studio/localSceneStore'

const frames = { '16:9': defaultFrame('16:9'), '9:16': defaultFrame('9:16') }

beforeEach(() => localStorage.clear())

describe('scene editor state', () => {
  it('clones both aspect frames without aliases', () => {
    const cloned = cloneFrames(frames)
    cloned['16:9'].camera.x = 0.1
    cloned['16:9'].camera.border = false
    expect(frames['16:9'].camera.x).not.toBe(0.1)
    expect(frames['16:9'].camera.border).toBe(true)
    expect(cloned['9:16']).not.toBe(frames['9:16'])
  })

  it('changes one aspect while preserving the other', () => {
    const next = applyFrameToAspect(frames, '9:16', {
      camera: { ...frames['9:16'].camera, x: 0.4 },
    })
    expect(next['9:16'].camera.x).toBe(0.4)
    expect(next['16:9'].camera.x).toBe(frames['16:9'].camera.x)
    expect(next['16:9']).not.toBe(frames['16:9'])
  })

  it('keeps moved and resized elements inside the stage', () => {
    expect(clampRect({ x: 0.2, y: 0.2, w: 0.3, h: 0.3 }, { x: 0.9, y: -1, w: 0.8, h: 0.8 })).toEqual({
      x: 0.2,
      y: 0,
      w: 0.8,
      h: 0.8,
    })
  })

  it('isolates local persistence by owner and project', () => {
    expect(sceneStorageKey('user-a', 'project-1')).not.toBe(sceneStorageKey('user-a', 'project-2'))
    expect(sceneStorageKey('user-a', 'project-1')).not.toBe(sceneStorageKey('user-b', 'project-1'))
  })

  it('handles local storage write failures without throwing', () => {
    const brokenStorage = {
      getItem: () => null,
      setItem: () => { throw new Error('quota exceeded') },
      removeItem: () => undefined,
      clear: () => undefined,
      key: () => null,
      length: 0,
    } as Storage
    expect(localSceneStore.save('user-a', 'project-1', {
      id: 'scene-1',
      name: 'Modelo',
      builtIn: false,
      frames,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    }, brokenStorage)).toBe(false)
    expect(writeLocalProjectConfig('user-a', 'project-1', frames, brokenStorage)).toBe(false)
  })

  it('recovers a project configuration from local storage', () => {
    const value = { ...frames, activeAspect: '9:16' }
    expect(writeLocalProjectConfig('user-a', 'project-1', value)).toBe(true)
    expect(readLocalProjectConfig('user-a', 'project-1')).toEqual(value)
    expect(readLocalProjectConfig('user-a', 'project-2')).toBeNull()
  })
})
