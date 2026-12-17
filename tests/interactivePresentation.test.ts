import { describe, expect, it } from 'vitest'
import { createPilotPresentation } from '@/lib/presentations/document'
import { validateInteractiveResource } from '@/lib/presentations/interactiveResource'

const descriptor = {
  contract: 'rv.interactive-resource' as const, version: 1 as const, kind: 'ecg' as const,
  resourceId: 'resource-1', title: 'ECG sintético', aspect: '16:9' as const,
  state: { rhythm: 'sinusal', heartRate: 72, seed: 9 },
  staticFallback: { kind: 'message' as const, label: 'Traçado alternativo' },
  educationalOnly: true as const, provenance: { source: 'synthetic' as const },
}

describe('interactive resources in presentations', () => {
  it('can be serialized with versioned state and validate independently', () => {
    const document = createPilotPresentation()
    document.scenes[0].objects.push({ id: 'resource-object', kind: 'simulacao', title: 'ECG sintético', content: 'Material educacional', revealAt: 0, references: [], reviewStatus: 'em_revisao', interactiveResource: descriptor })
    const restored = JSON.parse(JSON.stringify(document))
    expect(restored.scenes[0].objects.at(-1).interactiveResource).toEqual(descriptor)
    expect(validateInteractiveResource(restored.scenes[0].objects.at(-1).interactiveResource)).toBe(true)
  })

  it('rejects unsupported resource versions without changing legacy objects', () => {
    const document = createPilotPresentation()
    const oldObject = structuredClone(document.scenes[0].objects[0])
    expect(validateInteractiveResource({ ...descriptor, version: 7 })).toBe(false)
    expect(document.scenes[0].objects[0]).toEqual(oldObject)
  })
})
