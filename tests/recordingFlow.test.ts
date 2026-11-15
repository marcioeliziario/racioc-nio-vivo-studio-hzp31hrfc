/**
 * P-15.1 — Testes da finalização segura (runFinalization + recordingFlow).
 * Estes testes NÃO dependem de câmera/microfone/navegador real: gravadores,
 * persistência (IndexedDB) e timer são substituídos por dublês.
 *
 * Os cenários que exigem MediaRecorder real, getUserMedia e o aviso nativo
 * de beforeunload do navegador precisam de validação manual (ver
 * docs/TESTES-P15.1.md).
 */
import { describe, it, expect, vi } from 'vitest'
import {
  finalizationInitial,
  finalizationReducer,
  runFinalization,
  shouldBlockNavigation,
  type FinalizationOutcome,
} from '@/lib/studio/recordingFlow'
import type { RecordingResult } from '@/types/studio'

const blob = new Blob(['x'], { type: 'video/webm' })

const result = (aspect: '16:9' | '9:16'): RecordingResult => ({
  aspect,
  blob,
  mimeType: 'video/webm',
  filename: `aula-${aspect.replace(':', 'x')}.webm`,
  bytes: blob.size,
  durationMs: 1234,
})

describe('finalizationReducer', () => {
  it('começa em idle e não bloqueia navegação', () => {
    expect(finalizationInitial.phase).toBe('idle')
    expect(shouldBlockNavigation(finalizationInitial.phase)).toBe(false)
  })

  it('START vai para recording e bloqueia navegação', () => {
    const state = finalizationReducer(finalizationInitial, { type: 'START' })
    expect(state.phase).toBe('recording')
    expect(shouldBlockNavigation(state.phase)).toBe(true)
  })

  it('FINALIZING -> SAVING -> SAVED libera a navegação apenas no SAVED', () => {
    let state = finalizationReducer(finalizationInitial, { type: 'START' })
    state = finalizationReducer(state, { type: 'FINALIZING' })
    expect(shouldBlockNavigation(state.phase)).toBe(true)
    state = finalizationReducer(state, {
      type: 'ASPECT_SAVING',
      aspect: '16:9',
    })
    expect(state.phase).toBe('saving')
    expect(shouldBlockNavigation(state.phase)).toBe(true)
    state = finalizationReducer(state, { type: 'ASPECT_SAVED', aspect: '16:9' })
    state = finalizationReducer(state, { type: 'ASPECT_SAVING', aspect: '9:16' })
    state = finalizationReducer(state, { type: 'ASPECT_SAVED', aspect: '9:16' })
    state = finalizationReducer(state, { type: 'COMPLETED' })
    expect(state.phase).toBe('saved')
    expect(shouldBlockNavigation(state.phase)).toBe(false)
    expect(state.saved).toEqual(['16:9', '9:16'])
  })

  it('ASPECT_FAILED preserva o outro formato e marca a fase de falha', () => {
    let state = finalizationReducer(finalizationInitial, { type: 'START' })
    state = finalizationReducer(state, { type: 'ASPECT_SAVED', aspect: '16:9' })
    state = finalizationReducer(state, {
      type: 'ASPECT_FAILED',
      aspect: '9:16',
      stage: 'storage',
      message: 'Cota do IndexedDB esgotada.',
    })
    expect(state.phase).toBe('save-failed')
    expect(state.saved).toEqual(['16:9'])
    expect(state.failed).toHaveLength(1)
    expect(state.failed[0].aspect).toBe('9:16')
    expect(state.failed[0].stage).toBe('storage')
    // continua bloqueado: há dados só em memória
    expect(shouldBlockNavigation(state.phase)).toBe(true)
  })
})

describe('runFinalization — orquestração', () => {
  it('cenário 3 — finalização normal: finaliza, salva os dois formatos e completa', async () => {
    const dispatch = vi.fn()
    const stopRecorders = vi.fn().mockResolvedValue([result('16:9'), result('9:16')])
    const persist = vi.fn().mockResolvedValue(undefined)
    const outcome = await runFinalization(
      { aspects: ['16:9', '9:16'], stopRecorders, persist },
      dispatch,
    )
    expect(stopRecorders).toHaveBeenCalledTimes(1)
    expect(persist).toHaveBeenCalledTimes(2)
    expect(outcome).toEqual({
      saved: ['16:9', '9:16'],
      failed: [],
    } satisfies Pick<FinalizationOutcome, 'saved' | 'failed'>)
    const phases = dispatch.mock.calls.map((c) => c[0].type)
    expect(phases).toContain('FINALIZING')
    expect(phases).toContain('ASPECT_SAVING')
    expect(phases).toContain('ASPECT_SAVED')
    expect(phases).toContain('COMPLETED')
  })

  it('cenário 4 — falha de um gravador: o outro formato é preservado e salvo', async () => {
    const dispatch = vi.fn()
    // 16:9 falha na finalização; 9:16 grava bem
    const stopRecorders = vi.fn().mockResolvedValue([result('9:16')])
    const persist = vi.fn().mockResolvedValue(undefined)
    const outcome = await runFinalization(
      { aspects: ['16:9', '9:16'], stopRecorders, persist },
      dispatch,
    )
    expect(outcome.saved).toEqual(['9:16'])
    expect(outcome.failed).toEqual([
      { aspect: '16:9', stage: 'finalizing', message: 'Gravação 16:9 não produziu dados.' },
    ])
    const failed = dispatch.mock.calls.map((c) => c[0]).find((a) => a.type === 'ASPECT_FAILED')
    expect(failed).toMatchObject({ aspect: '16:9', stage: 'finalizing' })
  })

  it('cenário 5 — erro de persistência local: marca save-failed e não apresenta como salvo', async () => {
    const dispatch = vi.fn()
    const stopRecorders = vi.fn().mockResolvedValue([result('16:9'), result('9:16')])
    const persist = vi
      .fn()
      .mockRejectedValueOnce(new Error('Cota estourada'))
      .mockResolvedValueOnce(undefined)
    const outcome = await runFinalization(
      { aspects: ['16:9', '9:16'], stopRecorders, persist },
      dispatch,
    )
    expect(outcome.saved).toEqual(['9:16'])
    expect(outcome.failed).toHaveLength(1)
    expect(outcome.failed[0].stage).toBe('storage')
    expect(outcome.failed[0].message).toContain('Cota estourada')
    const failed = dispatch.mock.calls.map((c) => c[0]).find((a) => a.type === 'ASPECT_FAILED')
    expect(failed).toMatchObject({ aspect: '16:9', stage: 'storage' })
    expect(dispatch.mock.calls.map((c) => c[0].type)).not.toContain('COMPLETED')
  })

  it('nunca despacha COMPLETED quando há qualquer falha', async () => {
    const dispatch = vi.fn()
    const stopRecorders = vi.fn().mockRejectedValue(new Error('gravador travou'))
    const outcome = await runFinalization(
      { aspects: ['16:9', '9:16'], stopRecorders, persist: vi.fn() },
      dispatch,
    )
    expect(outcome.saved).toEqual([])
    expect(dispatch.mock.calls.map((c) => c[0].type)).not.toContain('COMPLETED')
  })
})
