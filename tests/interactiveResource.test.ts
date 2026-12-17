import { describe, expect, it } from 'vitest'
import { INTERACTIVE_RESOURCE_CONTRACT, SingleAudioCoordinator, importInteractiveResource, lifecycleTransition, validateInteractiveResource, type InteractiveResourceDescriptor } from '@/lib/presentations/interactiveResource'

describe('interactive resource contract', () => {
  const descriptor: InteractiveResourceDescriptor = { contract: INTERACTIVE_RESOURCE_CONTRACT, version: 1, kind: 'ecg', resourceId: 'ecg-1', title: 'ECG didático', aspect: '16:9', state: { paused: false }, staticFallback: { kind: 'message', label: 'Traçado indisponível' }, educationalOnly: true, provenance: { source: 'synthetic' } }
  it('validates versioned descriptors and rejects unsafe shapes', () => { expect(validateInteractiveResource(descriptor)).toBe(true); expect(validateInteractiveResource({ ...descriptor, version: 2 })).toBe(false); expect(validateInteractiveResource({ ...descriptor, educationalOnly: false })).toBe(false) })
  it('keeps one active audio owner and releases it', () => { const audio = new SingleAudioCoordinator(); expect(audio.acquire('ecg-1')).toBe(true); expect(audio.acquire('cardio-1')).toBe(false); audio.release('ecg-1'); expect(audio.acquire('cardio-1')).toBe(true) })
  it('defines safe lifecycle transitions', () => { expect(lifecycleTransition('created', 'mount')).toBe('mounted'); expect(lifecycleTransition('mounted', 'play')).toBe('active'); expect(lifecycleTransition('active', 'pause')).toBe('paused'); expect(lifecycleTransition('disposed', 'play')).toBe('disposed') })
  it('returns static fallback when import fails', () => { expect(importInteractiveResource({ ...descriptor, kind: 'cardio' }, () => { throw new Error('decode') })).toEqual({ ok: false, fallback: descriptor.staticFallback }) })
})
