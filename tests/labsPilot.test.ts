import { describe, expect, it } from 'vitest'
import { createLabsPilotPresentation } from '@/lib/presentations/document'

describe('RV Labs pilot presentation', () => {
  it('includes all requested synthetic teaching scenarios with exam answers hidden', () => {
    const document = createLabsPilotPresentation()
    const serialized = JSON.stringify(document)
    expect(document.scenes).toHaveLength(5)
    expect(serialized).toContain('Fibrilação atrial')
    expect(serialized).toContain('Bloqueio AV de primeiro grau')
    expect(serialized).toContain('sopro-ea')
    expect(document.scenes.every(scene => scene.objects.every(object => object.reviewStatus === 'em_revisao'))).toBe(true)
    expect(document.scenes.some(scene => scene.objects.some(object => object.interactiveResource?.educationalOnly))).toBe(true)
  })
})
