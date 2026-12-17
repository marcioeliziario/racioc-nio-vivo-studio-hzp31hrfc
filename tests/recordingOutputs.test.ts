import { describe, expect, it, vi } from 'vitest'
import { recordingOutputs } from '@/lib/studio/recordingOutputs'
import { finalizationInitial, finalizationReducer, runFinalization, type FinalizationAction } from '@/lib/studio/recordingFlow'
import type { AspectKey, RecordingResult } from '@/types/studio'

const result = (aspect: AspectKey): RecordingResult => ({
  aspect, blob: new Blob(['video']), bytes: 5, durationMs: 1000,
  filename: 'take.webm', mimeType: 'video/webm',
})

describe('RV Recording: seleção de saídas', () => {
  it('mantém os dois formatos como padrão e permite saídas individuais', () => {
    expect(recordingOutputs('both')).toEqual(['16:9', '9:16'])
    expect(recordingOutputs('horizontal')).toEqual(['16:9'])
    expect(recordingOutputs('vertical')).toEqual(['9:16'])
  })
  it.each(['horizontal', 'vertical'] as const)('finaliza somente o formato %s solicitado', async (mode) => {
    const aspects = recordingOutputs(mode)
    const actions: FinalizationAction[] = []
    const persist = vi.fn(async (_r: RecordingResult) => {})
    const outcome = await runFinalization({
      aspects, stopRecorders: async () => aspects.map(result), persist,
    }, action => actions.push(action))
    expect(outcome.saved).toEqual(aspects)
    expect(outcome.failed).toEqual([])
    expect(persist).toHaveBeenCalledTimes(1)
    expect(actions.reduce(finalizationReducer, finalizationInitial).phase).toBe('saved')
  })
  it('mantém as duas saídas da tomada independentes apesar de outra seleção', () => {
    const take = recordingOutputs('both')
    recordingOutputs('vertical').pop()
    expect(take).toEqual(['16:9', '9:16'])
  })
})
