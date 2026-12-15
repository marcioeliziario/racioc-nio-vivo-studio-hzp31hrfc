/**
 * P-6.1 — Testes do gravador com slots independentes (useStudioRecorder).
 * MediaRecorder, captureStream e performance.now são mockados; cada formato
 * (16:9 / 9:16) tem recorder, eventos e stop próprios — a falha de um não
 * derruba o outro.
 *
 * Nota: a plataforma Skip não executa a suíte (vitest não instalado nela);
 * roda com `pnpm vitest run`.
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useStudioRecorder } from '@/hooks/useStudioRecorder'
import type { AspectKey, RecordingResult } from '@/types/studio'

/* ------------------------------------------------------------------ */
/* Mocks do MediaRecorder por slot                                     */
/* ------------------------------------------------------------------ */

interface FakeRecorder {
  state: 'inactive' | 'recording' | 'paused'
  ondataavailable: ((event: { data: Blob }) => void) | null
  onerror: ((event: unknown) => void) | null
  onstop: (() => void) | null
  mimeType: string
  start: (timeslice?: number) => void
  pause: () => void
  resume: () => void
  requestData: () => void
  stop: () => void
  /** dispara manualmente os eventos (usado pelos testes) */
  emitError: () => void
  emitStop: (withData: boolean) => void
}

const recordersByAspect = new Map<AspectKey, FakeRecorder>()
let captureStreamShouldThrow = false

const makeFakeRecorder = (mimeType: string): FakeRecorder => {
  const recorder: FakeRecorder = {
    state: 'recording',
    ondataavailable: null,
    onerror: null,
    onstop: null,
    mimeType,
    start: vi.fn(function (this: FakeRecorder) {}),
    pause: vi.fn(function (this: FakeRecorder) {
      recorder.state = 'paused'
    }),
    resume: vi.fn(function (this: FakeRecorder) {
      recorder.state = 'recording'
    }),
    requestData: vi.fn(),
    stop: vi.fn(function (this: FakeRecorder) {
      recorder.state = 'inactive'
    }),
    emitError: () => {
      recorder.onerror?.({})
    },
    emitStop: (withData: boolean) => {
      if (withData && recorder.ondataavailable) {
        recorder.ondataavailable({ data: new Blob(['video'], { type: mimeType }) })
      }
      recorder.onstop?.()
    },
  }
  return recorder
}

const makeCanvas = () => {
  const canvas = document.createElement('canvas')
  canvas.captureStream = vi.fn(() => {
    if (captureStreamShouldThrow) throw new Error('canvas capturado de outra origem')
    return {
      getTracks: () => [
        { kind: 'video', stop: vi.fn() } as unknown as MediaStreamTrack,
      ],
      addTrack: vi.fn(),
    } as unknown as MediaStream
  })
  return canvas
}

const audioTrack = {
  kind: 'audio',
  stop: vi.fn(),
  enabled: true,
} as unknown as MediaStreamTrack

beforeEach(() => {
  recordersByAspect.clear()
  captureStreamShouldThrow = false
  vi.stubGlobal(
    'MediaRecorder',
    vi.fn().mockImplementation(function (_stream: MediaStream, options?: { mimeType?: string }) {
      // cada formato cria seu próprio recorder — mapeado pela ordem de criação
      const aspects: AspectKey[] = ['16:9', '9:16']
      const aspect = aspects[recordersByAspect.size] ?? '16:9'
      const recorder = makeFakeRecorder(options?.mimeType ?? 'video/webm')
      recordersByAspect.set(aspect, recorder)
      return recorder
    }),
  )
  vi.stubGlobal('performance', {
    ...performance,
    now: vi.fn(() => Date.now()),
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const setupHook = () => {
  const canvases: Partial<Record<AspectKey, HTMLCanvasElement>> = {
    '16:9': makeCanvas(),
    '9:16': makeCanvas(),
  }
  const onError = vi.fn<(message: string) => void>()
  const rendered = renderHook(() =>
    useStudioRecorder({ canvases, fps: 30, onError }),
  )
  return { rendered, onError }
}

describe('P-6.1 — gravadores independentes (useStudioRecorder)', () => {
  it('(a) ambos os gravadores concluídos: stop() devolve os dois resultados', async () => {
    const { rendered } = setupHook()

    act(() => {
      expect(rendered.result.current.start(['16:9', '9:16'], audioTrack)).toBe(true)
    })
    expect(recordersByAspect.size).toBe(2)

    let results: RecordingResult[] = []
    await act(async () => {
      const stopPromise = rendered.result.current.stop()
      // cada recorder emite seus eventos de stop — em momentos distintos
      recordersByAspect.get('16:9')?.emitStop(true)
      recordersByAspect.get('9:16')?.emitStop(true)
      results = await stopPromise
    })

    expect(results.map((r) => r.aspect)).toEqual(['16:9', '9:16'])
    const status = rendered.result.current.aspectStatus
    expect(status['16:9']?.phase).toBe('done')
    expect(status['9:16']?.phase).toBe('done')
  })

  it('(b) falha do gravador HORIZONTAL: erro isolado no 16:9 e 9:16 intacto', async () => {
    const { rendered, onError } = setupHook()

    act(() => {
      rendered.result.current.start(['16:9', '9:16'], audioTrack)
    })

    act(() => {
      recordersByAspect.get('16:9')?.emitError()
    })
    await waitFor(() => {
      expect(rendered.result.current.aspectStatus['16:9']?.phase).toBe('failed')
    })
    expect(rendered.result.current.aspectStatus['16:9']?.message).toContain('interrompida')
    expect(rendered.result.current.aspectStatus['9:16']?.phase).toBe('recording')
    expect(onError).toHaveBeenCalled()

    let results: RecordingResult[] = []
    await act(async () => {
      const stopPromise = rendered.result.current.stop()
      recordersByAspect.get('9:16')?.emitStop(true)
      recordersByAspect.get('16:9')?.emitStop(false)
      results = await stopPromise
    })
    expect(results.map((r) => r.aspect)).toEqual(['9:16'])
  })

  it('(c) falha do gravador VERTICAL: erro isolado no 9:16 e 16:9 intacto', async () => {
    const { rendered } = setupHook()

    act(() => {
      rendered.result.current.start(['16:9', '9:16'], audioTrack)
    })

    act(() => {
      recordersByAspect.get('9:16')?.emitError()
    })
    await waitFor(() => {
      expect(rendered.result.current.aspectStatus['9:16']?.phase).toBe('failed')
    })
    expect(rendered.result.current.aspectStatus['16:9']?.phase).toBe('recording')

    let results: RecordingResult[] = []
    await act(async () => {
      const stopPromise = rendered.result.current.stop()
      recordersByAspect.get('16:9')?.emitStop(true)
      recordersByAspect.get('9:16')?.emitStop(false)
      results = await stopPromise
    })
    expect(results.map((r) => r.aspect)).toEqual(['16:9'])
  })

  it('(d) stop de um formato nunca rejeita o stop do outro (promessas separadas)', async () => {
    const { rendered } = setupHook()

    act(() => {
      rendered.result.current.start(['16:9', '9:16'], audioTrack)
    })

    let results: RecordingResult[] = []
    await act(async () => {
      vi.useFakeTimers()
      const stopPromise = rendered.result.current.stop()
      // apenas o 9:16 emite stop; o 16:9 cai na rede de segurança (5s, fake timers)
      recordersByAspect.get('9:16')?.emitStop(true)
      await vi.advanceTimersByTimeAsync(5100)
      results = await stopPromise
      vi.useRealTimers()
    })
    expect(results.map((r) => r.aspect)).toEqual(['9:16'])
    expect(rendered.result.current.aspectStatus['16:9']?.phase).toBe('failed')
  })
})
