import { describe, expect, it } from 'vitest'
import { createLabsPilotPresentation } from '@/lib/presentations/document'
import { moveScene, insertScene, duplicateScene, removeScene } from '@/lib/presentations/sceneOps'

describe('operações de slides', () => {
  it('move sem alterar conteúdo, IDs ou referências e insere após a seleção', () => {
    const scenes = createLabsPilotPresentation().scenes
    const original = structuredClone(scenes)
    const moved = moveScene(scenes, scenes[4].id, 0)
    expect(moved).toEqual([scenes[4], ...scenes.slice(0,4)])
    expect(moveScene(moved, scenes[4].id, 4)).toEqual(original)
    expect(moveScene(scenes, scenes[0].id, -1)).toBe(scenes)
    const fresh = { id: 'new', title: 'Novo', teacherNotes: '', objects: [] }
    expect(insertScene(scenes, scenes[1].id, fresh)[2]).toBe(fresh)
    expect(scenes).toEqual(original)
  })

  it('duplica com novos IDs e parâmetros independentes, preservando a biblioteca', () => {
    const source = createLabsPilotPresentation().scenes[0]
    source.objects[0].assetId = 'asset-original'
    let id = 0
    const copy = duplicateScene(source, () => 'new-' + ++id)
    expect(copy.id).not.toBe(source.id)
    expect(copy.objects[0].id).not.toBe(source.objects[0].id)
    expect(copy.objects[0].interactiveResource?.resourceId).not.toBe(source.objects[0].interactiveResource?.resourceId)
    expect(copy.objects[0].assetId).toBe('asset-original')
    expect(copy.teacherNotes).toBe(source.teacherNotes)
    expect(copy.objects[0].interactiveResource?.state).toEqual(source.objects[0].interactiveResource?.state)
    expect(copy.objects[0].interactiveResource?.state).not.toBe(source.objects[0].interactiveResource?.state)
    expect(removeScene([source, copy], copy.id)).toEqual([source])
    expect(removeScene([source], source.id)).toEqual([source])
  })
})
