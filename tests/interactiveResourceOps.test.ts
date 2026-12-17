import { describe, expect, it } from 'vitest'
import { createLabsPilotPresentation } from '@/lib/presentations/document'
import { duplicateEducationalObject, moveEducationalObject, removeEducationalObject } from '@/lib/presentations/interactiveResourceOps'

describe('interactive resource editing operations', () => {
  it('duplicates a resource without aliasing ids or state', () => {
    const objects = createLabsPilotPresentation().scenes[0].objects
    const copy = duplicateEducationalObject(objects, objects[0].id, (() => { let i = 0; return () => `copy-${++i}` })())
    expect(copy).toHaveLength(objects.length + 1)
    expect(copy[1]).not.toBe(objects[0])
    expect(copy[1].id).not.toBe(objects[0].id)
    if (copy[1].interactiveResource && objects[0].interactiveResource) expect(copy[1].interactiveResource.resourceId).not.toBe(objects[0].interactiveResource.resourceId)
  })
  it('moves and removes resources without changing other objects', () => {
    const objects = createLabsPilotPresentation().scenes[0].objects
    const moved = moveEducationalObject(objects, objects[0].id, 1)
    expect(moved[1].id).toBe(objects[0].id)
    expect(removeEducationalObject(moved, objects[0].id)).toHaveLength(objects.length - 1)
  })
})
