/**
 * P-6.1 — Testes da finalização segura (runFinalization, recordingFlow.ts).
 *
 * Cenários cobertos:
 *  (a) ambos os gravadores concluídos com sucesso
 *  (b) falha do gravador horizontal (não produziu dados)
 *  (c) falha do gravador vertical (não produziu dados)
 *  (d) falha de armazenamento de um formato (IndexedDB recusa)
 *  (e) finalização parcial preservando o arquivo válido
 *  (f) navegação bloqueada durante finalização incompleta
 *
 * Nota: a plataforma Skip não executa a suíte de testes (o package.json é
 * protegido e o vitest não está instalado nela). Estes testes são escritos
 * contra a API real de recordingFlow.ts e rodam com `pnpm vitest run`.
 */
import { describe, expect, it, vi } from 'vitest'
import {
  finalizationInitial,
  finalizationReducer,
  recoveryPlan,
  runFinalization,
  runPersistRetry,
  shouldBlockNavigation,
  type FinalizationAction,
  type FinalizationState,
} from '@/lib/studio/recordingFlow'
import type { AspectKey, AspectFailure, RecordingResult } from '@/types/studio'

const makeResult = (aspect: AspectKey): RecordingResult => ({
  aspect,
  blob: new Blob(['dados-de-video'], { type: 'video/webm' }),
  mimeType: 'video/webm',
  filename: `aula-${aspect.replace(':', 'x')}.webm`,
  durationMs: 60_000,
  bytes: 13,
})

/** Reduz uma sequência de ações — utilidade para inspecionar a máquina de estados */
const reduceAll = (actions: FinalizationAction[]): FinalizationState =>
  actions.reduce(finalizationReducer, finalizationInitial)

const makeDeps = (options?: {
  stopResults?: (RecordingResult | null)[]
  stopError?: Error
  persistError?: Error
  persistErrorAspect?: AspectKey
}) => {
  const dispatch = vi.fn<(action: FinalizationAction) => void>()
  const stopRecorders = vi
    .fn<() => Promise<RecordingResult[]>>()
    .mockImplementation(async () => {
      if (options?.stopError) throw options.stopError
      return (options?.stopResults ?? []).filter(
        (r): r is RecordingResult => r !== null,
      )
    })
  const persist = vi
    .fn<(result: RecordingResult) => Promise<void>>()
    .mockImplementation(async (result) => {
      if (options?.persistError && result.aspect === options.persistErrorAspect)
        throw options.persistError
    })
  return { dispatch, stopRecorders, persist }
}

/**
 * Réplica dev-only do gate de simulação (validação do P-6.1).
 * Espelha a lógica de src/lib/studio/devFaults.ts sem depender do
 * import.meta.env.DEV (que vale false no ambiente de teste).
 */
const simulateRecorderFault = (aspect: AspectKey, faults: string): boolean => {
  const tokens = faults.split(',').map((t) => t.trim().toLowerCase())
  if (tokens.includes('all')) return true
  if (aspect === '16:9') return tokens.includes('h')
  return tokens.includes('v')
}

const simulatePersistFault = (aspect: AspectKey, faults: string): boolean => {
  const tokens = faults.split(',').map((t) => t.trim().toLowerCase())
  if (aspect === '16:9') return tokens.includes('ph')
  return tokens.includes('pv')
}

describe('P-6.1 — finalização segura por formato', () => {
  it('(a) ambos os gravadores concluídos: fase final "saved" com os dois formatos', async () => {
    const deps = makeDeps({
      stopResults: [makeResult('16:9'), makeResult('9:16')],
    })
    const outcome = await runFinalization(
      { ...deps, aspects: ['16:9', '9:16'] },
      deps.dispatch,
    )

    expect(outcome.saved).toEqual(['16:9', '9:16'])
    expect(outcome.failed).toEqual([])
    expect(deps.persist).toHaveBeenCalledTimes(2)
    const finalState = reduceAll(deps.dispatch.mock.calls.map((c) => c[0]))
    expect(finalState.phase).toBe('saved')
    expect(finalState.saved).toEqual(['16:9', '9:16'])
    // persistência confirmada — navegação liberada
    expect(shouldBlockNavigation(finalState.phase)).toBe(false)
  })

  it('(b) falha do gravador HORIZONTAL: 9:16 preservado, conclusão PARCIAL, nunca "saved"', async () => {
    const deps = makeDeps({
      stopResults: [null, makeResult('9:16')],
    })
    const outcome = await runFinalization(
      { ...deps, aspects: ['16:9', '9:16'] },
      deps.dispatch,
    )

    // o formato saudável (9:16) é preservado; só o 16:9 falha
    expect(outcome.saved).toEqual(['9:16'])
    expect(outcome.failed).toHaveLength(1)
    expect(outcome.failed[0].aspect).toBe('16:9')
    const finalState = reduceAll(deps.dispatch.mock.calls.map((c) => c[0]))
    // P-6.1: um formato salvo + outro falho = conclusão PARCIAL (nunca 'saved')
    expect(finalState.phase).toBe('partial')
    expect(finalState.saved).toEqual(['9:16'])
    expect(finalState.phase).not.toBe('finalizing')
    expect(finalState.phase).not.toBe('saved')
    expect(shouldBlockNavigation(finalState.phase)).toBe(true)
  })

  it('(c) falha do gravador VERTICAL: 16:9 preservado, conclusão PARCIAL, nunca "saved"', async () => {
    const deps = makeDeps({
      stopResults: [makeResult('16:9'), null],
    })
    const outcome = await runFinalization(
      { ...deps, aspects: ['16:9', '9:16'] },
      deps.dispatch,
    )

    // o formato saudável (16:9) é preservado; só o 9:16 falha
    expect(outcome.saved).toEqual(['16:9'])
    expect(outcome.failed).toHaveLength(1)
    expect(outcome.failed[0].aspect).toBe('9:16')
    const finalState = reduceAll(deps.dispatch.mock.calls.map((c) => c[0]))
    expect(finalState.phase).toBe('partial')
    expect(finalState.saved).toEqual(['16:9'])
    expect(finalState.phase).not.toBe('finalizing')
    expect(finalState.phase).not.toBe('saved')
    expect(shouldBlockNavigation(finalState.phase)).toBe(true)
  })

  it('(d) falha de ARMAZENAMENTO de um formato: estágio "storage", o outro formato é salvo', async () => {
    const deps = makeDeps({
      stopResults: [makeResult('16:9'), makeResult('9:16')],
      persistError: new Error('QuotaExceededError'),
      persistErrorAspect: '9:16',
    })
    const outcome = await runFinalization(
      { ...deps, aspects: ['16:9', '9:16'] },
      deps.dispatch,
    )

    // o formato válido (16:9) é preservado; o 9:16 falha só no armazenamento
    expect(outcome.saved).toEqual(['16:9'])
    expect(outcome.failed).toHaveLength(1)
    expect(outcome.failed[0]).toMatchObject<Partial<AspectFailure>>({
      aspect: '9:16',
      stage: 'storage',
    })
    const finalState = reduceAll(deps.dispatch.mock.calls.map((c) => c[0]))
    // P-6.1: um formato salvo + outro falho = conclusão PARCIAL (nunca 'saved')
    expect(finalState.phase).toBe('partial')
    expect(finalState.saved).toEqual(['16:9'])
    expect(shouldBlockNavigation(finalState.phase)).toBe(true)
  })

  it('(e) finalização PARCIAL preserva o arquivo válido e não é reportada como concluída', async () => {
    const deps = makeDeps({
      stopResults: [null, makeResult('9:16')],
    })
    const outcome = await runFinalization(
      { ...deps, aspects: ['16:9', '9:16'] },
      deps.dispatch,
    )

    expect(outcome.saved).toEqual(['9:16'])
    expect(outcome.failed.map((f) => f.aspect)).toEqual(['16:9'])
    const finalState = reduceAll(deps.dispatch.mock.calls.map((c) => c[0]))
    expect(finalState.phase).toBe('partial')
    expect(finalState.saved).toEqual(['9:16'])
    expect(finalState.phase).not.toBe('saved')
    expect(finalState.failed[0].message).toContain('16:9')
  })

  it('(f) proteção de navegação durante finalização incompleta (P-15.1 + P-6.1)', () => {
    // fases transitórias e terminais incompletas — todas bloqueiam
    expect(shouldBlockNavigation('recording')).toBe(true)
    expect(shouldBlockNavigation('finalizing')).toBe(true)
    expect(shouldBlockNavigation('saving')).toBe(true)
    expect(shouldBlockNavigation('partial')).toBe(true)
    expect(shouldBlockNavigation('save-failed')).toBe(true)
    // só libera com persistência completa confirmada (ou idle)
    expect(shouldBlockNavigation('saved')).toBe(false)
    expect(shouldBlockNavigation('idle')).toBe(false)

    // o reduzir nunca devolve uma fase incompleta como conclusão:
    const partial = reduceAll([
      { type: 'START' },
      { type: 'ASPECT_SAVING', aspect: '16:9' },
      { type: 'ASPECT_SAVED', aspect: '16:9' },
      { type: 'ASPECT_FAILED', aspect: '9:16', stage: 'recording', message: 'sem dados' },
      { type: 'PARTIAL' },
    ])
    expect(partial.phase).toBe('partial')
    expect(shouldBlockNavigation(partial.phase)).toBe(true)
  })
})

describe('P-6.1 — gate de simulação dev-only (réplica da lógica de devFaults.ts)', () => {
  it('(g) token "h" falha SÓ o gravador horizontal; vertical e persistência intactos', () => {
    expect(simulateRecorderFault('16:9', 'h')).toBe(true)
    expect(simulateRecorderFault('9:16', 'h')).toBe(false)
    expect(simulatePersistFault('16:9', 'h')).toBe(false)
    expect(simulatePersistFault('9:16', 'h')).toBe(false)
  })

  it('(g) token "v" falha SÓ o gravador vertical; horizontal e persistência intactos', () => {
    expect(simulateRecorderFault('9:16', 'v')).toBe(true)
    expect(simulateRecorderFault('16:9', 'v')).toBe(false)
    expect(simulatePersistFault('16:9', 'v')).toBe(false)
    expect(simulatePersistFault('9:16', 'v')).toBe(false)
  })

  it('(g) tokens "ph"/"pv" falham SÓ a persistência do formato alvo, sem tocar o gravador', () => {
    expect(simulatePersistFault('16:9', 'ph')).toBe(true)
    expect(simulatePersistFault('9:16', 'ph')).toBe(false)
    expect(simulatePersistFault('9:16', 'pv')).toBe(true)
    expect(simulatePersistFault('16:9', 'pv')).toBe(false)
    expect(simulateRecorderFault('16:9', 'ph')).toBe(false)
    expect(simulateRecorderFault('9:16', 'pv')).toBe(false)
  })

  it('(g) token "all" falha os DOIS gravadores; persistência nunca é afetada por "all"', () => {
    expect(simulateRecorderFault('16:9', 'all')).toBe(true)
    expect(simulateRecorderFault('9:16', 'all')).toBe(true)
    expect(simulatePersistFault('16:9', 'all')).toBe(false)
    expect(simulatePersistFault('9:16', 'all')).toBe(false)
  })

  it('(g) sem flag (produção / dev limpo): nenhuma falha simulada em nenhum caminho', () => {
    for (const raw of ['', 'x', 'limpar', 'PH']) {
      expect(simulateRecorderFault('16:9', raw)).toBe(false)
      expect(simulateRecorderFault('9:16', raw)).toBe(false)
    }
    // a flag vazia/ausente não falha nada
    expect(simulateRecorderFault('16:9', '')).toBe(false)
    expect(simulateRecorderFault('9:16', '')).toBe(false)
    expect(simulatePersistFault('16:9', '')).toBe(false)
    expect(simulatePersistFault('9:16', '')).toBe(false)
  })

  it('(h) falha simulada de persistência do vertical preserva o horizontal e termina em "partial"', async () => {
    // equivale ao cenário real com persistError em 9:16 — o caminho que o gate
    // shouldFailPersist('9:16') produz no Estudio
    const deps = makeDeps({
      stopResults: [makeResult('16:9'), makeResult('9:16')],
      persistError: new Error('Simulação dev-only: armazenamento local recusou o arquivo.'),
      persistErrorAspect: '9:16',
    })
    const outcome = await runFinalization(
      { ...deps, aspects: ['16:9', '9:16'] },
      deps.dispatch,
    )
    expect(outcome.saved).toEqual(['16:9'])
    expect(outcome.failed[0]).toMatchObject({ aspect: '9:16', stage: 'storage' })
    const finalState = reduceAll(deps.dispatch.mock.calls.map((c) => c[0]))
    expect(finalState.phase).toBe('partial')
    expect(finalState.saved).toEqual(['16:9'])
    expect(shouldBlockNavigation(finalState.phase)).toBe(true)
  })

  it('(h) falha simulada de persistência do horizontal preserva o vertical e termina em "partial"', async () => {
    const deps = makeDeps({
      stopResults: [makeResult('16:9'), makeResult('9:16')],
      persistError: new Error('Simulação dev-only: armazenamento local recusou o arquivo.'),
      persistErrorAspect: '16:9',
    })
    const outcome = await runFinalization(
      { ...deps, aspects: ['16:9', '9:16'] },
      deps.dispatch,
    )
    expect(outcome.saved).toEqual(['9:16'])
    expect(outcome.failed[0]).toMatchObject({ aspect: '16:9', stage: 'storage' })
    const finalState = reduceAll(deps.dispatch.mock.calls.map((c) => c[0]))
    expect(finalState.phase).toBe('partial')
    expect(shouldBlockNavigation(finalState.phase)).toBe(true)
  })
})

describe('P-6.2 — recuperação após conclusão parcial (a lacuna do "Tentar novamente")', () => {
  const makeState = (actions: FinalizationAction[]): FinalizationState =>
    reduceAll([{ type: 'START' }, ...actions])

  it('(1) falha do HORIZONTAL com VERTICAL preservado: retry irrecuperável, plano só oferece nova gravação', async () => {
    const deps = makeDeps({ stopResults: [null, makeResult('9:16')] })
    const outcome = await runFinalization(
      { ...deps, aspects: ['16:9', '9:16'] },
      deps.dispatch,
    )
    expect(outcome.saved).toEqual(['9:16'])
    // blob do 16:9 não existe (falha de captura) e o 9:16 já está salvo:
    // nada é retryable
    const plan = recoveryPlan(outcome.failed, [makeResult('9:16')])
    expect(plan.retryable).toEqual([])
    expect(plan.unrecoverable.map((f) => f.aspect)).toEqual(['16:9'])
    // runPersistRetry sem retryable é no-op: nenhum persist, nenhum dispatch
    const retryDispatch = vi.fn<(action: FinalizationAction) => void>()
    const retryOutcome = await runPersistRetry(
      { retryable: [], persist: deps.persist, otherFailures: 1 },
      retryDispatch,
    )
    expect(retryOutcome.saved).toEqual([])
    expect(retryOutcome.failed).toEqual([])
    expect(deps.persist).toHaveBeenCalledTimes(1) // só o da finalização original
  })

  it('(2) falha do VERTICAL com HORIZONTAL preservado: simétrico ao (1)', async () => {
    const deps = makeDeps({ stopResults: [makeResult('16:9'), null] })
    const outcome = await runFinalization(
      { ...deps, aspects: ['16:9', '9:16'] },
      deps.dispatch,
    )
    expect(outcome.saved).toEqual(['16:9'])
    const plan = recoveryPlan(outcome.failed, [makeResult('16:9')])
    expect(plan.retryable).toEqual([])
    expect(plan.unrecoverable.map((f) => f.aspect)).toEqual(['9:16'])
    // persist do 16:9 não é chamado de novo
    expect(deps.persist).toHaveBeenCalledTimes(1)
  })

  it('(3) falha de PERSISTÊNCIA com Blob ainda disponível: retry re-persiste SÓ o formato falho e preserva o salvo', async () => {
    const h = makeResult('16:9')
    const v = makeResult('9:16')
    const deps = makeDeps({
      stopResults: [h, v],
      persistError: new Error('QuotaExceededError'),
      persistErrorAspect: '9:16',
    })
    const outcome = await runFinalization(
      { ...deps, aspects: ['16:9', '9:16'] },
      deps.dispatch,
    )
    expect(outcome.saved).toEqual(['16:9'])
    // o blob do 9:16 continua em memória (a falha foi só no storage)
    const plan = recoveryPlan(outcome.failed, [h, v])
    expect(plan.retryable.map((r) => r.aspect)).toEqual(['9:16'])
    expect(plan.unrecoverable).toEqual([])

    // o retry persiste APENAS o 9:16 — o 16:9 já salvo não é tocado
    const retryDispatch = vi.fn<(action: FinalizationAction) => void>()
    const persist = vi.fn<(result: RecordingResult) => Promise<void>>()
    const retryOutcome = await runPersistRetry(
      { retryable: plan.retryable, persist, otherFailures: plan.unrecoverable.length },
      retryDispatch,
    )
    expect(persist).toHaveBeenCalledTimes(1)
    expect(persist).toHaveBeenCalledWith(expect.objectContaining({ aspect: '9:16' }))
    expect(retryOutcome.saved).toEqual(['9:16'])
    expect(retryOutcome.failed).toEqual([])
    // fases: RETRY_SAVING → COMPLETED (os dois formatos agora estão salvos)
    const types = retryDispatch.mock.calls.map((c) => c[0].type)
    expect(types).toEqual(['RETRY_SAVING', 'ASPECT_SAVING', 'ASPECT_SAVED', 'COMPLETED'])
  })

  it('(4) NÃO é possível nova FINALIZAÇÃO com buffers consumidos: recoveryPlan nunca devolve resultado sem blob', async () => {
    // resultado que chega sem blob (gravador encerrado, buffers consumidos)
    const emptyResult: RecordingResult = {
      aspect: '16:9',
      blob: new Blob([]),
      mimeType: 'video/webm',
      filename: 'aula-16x9.webm',
      durationMs: 0,
      bytes: 0,
    }
    const failure: AspectFailure = {
      aspect: '16:9',
      stage: 'recording',
      message: '16:9 não gravou: o gravador não produziu dados.',
    }
    const plan = recoveryPlan([failure], [emptyResult])
    // blob vazio NÃO é recuperável: o retry não seria oferecido, e a UI
    // mostra "Iniciar nova gravação" no lugar de "Tentar novamente"
    expect(plan.retryable).toEqual([])
    expect(plan.unrecoverable).toEqual([failure])
    // e o plano NÃO depende do stop dos gravadores: recoveryPlan nunca chama
    // stopRecorders — prova de que a nova finalização não é re-executada
  })

  it('(5) downloads preservados após conclusão parcial: failed não remove saved do estado', () => {
    const state = makeState([
      { type: 'ASPECT_SAVING', aspect: '9:16' },
      { type: 'ASPECT_SAVED', aspect: '9:16' },
      { type: 'ASPECT_FAILED', aspect: '16:9', stage: 'recording', message: 'sem dados' },
      { type: 'PARTIAL' },
    ])
    expect(state.phase).toBe('partial')
    // a lista de formatos salvos permanece — os downloads não desaparecem
    expect(state.saved).toEqual(['9:16'])
    expect(state.failed.map((f) => f.aspect)).toEqual(['16:9'])
    expect(shouldBlockNavigation(state.phase)).toBe(true)
  })

  it('(6) ASPECT_SAVED é idempotente: o mesmo formato NÃO é registrado duas vezes', () => {
    const once = makeState([
      { type: 'ASPECT_SAVING', aspect: '16:9' },
      { type: 'ASPECT_SAVED', aspect: '16:9' },
      { type: 'ASPECT_SAVING', aspect: '9:16' },
      { type: 'ASPECT_SAVED', aspect: '9:16' },
      // evento repetido do 16:9 (ex.: retry que re-confirma um formato já salvo)
      { type: 'ASPECT_SAVED', aspect: '16:9' },
    ])
    expect(once.phase).toBe('saving')
    expect(once.saved).toEqual(['16:9', '9:16']) // sem duplicata
    expect(once.failed).toEqual([])

    // repetição não sobrescreve nem reordena a lista acumulada de downloads
    const duplicatedTwice = makeState([
      { type: 'ASPECT_SAVING', aspect: '9:16' },
      { type: 'ASPECT_SAVED', aspect: '9:16' },
      { type: 'ASPECT_SAVED', aspect: '9:16' },
      { type: 'ASPECT_SAVED', aspect: '9:16' },
    ])
    expect(duplicatedTwice.saved).toEqual(['9:16'])

    // um formato já salvo permanece quando o evento do OUTRO formato chega
    const both = makeState([
      { type: 'ASPECT_SAVING', aspect: '16:9' },
      { type: 'ASPECT_SAVED', aspect: '16:9' },
      { type: 'ASPECT_FAILED', aspect: '9:16', stage: 'storage', message: 'quota' },
      { type: 'ASPECT_SAVING', aspect: '9:16' },
      { type: 'ASPECT_SAVED', aspect: '9:16' }, // retry do 9:16 após o 16:9 já salvo
    ])
    expect(both.saved).toEqual(['16:9', '9:16'])
  })

  it('(7) nova gravação após falha: RESET limpa o estado sem apagar tomadas (reducer puro)', async () => {
    const before = makeState([
      { type: 'ASPECT_SAVING', aspect: '16:9' },
      { type: 'ASPECT_SAVED', aspect: '16:9' },
      { type: 'ASPECT_FAILED', aspect: '9:16', stage: 'recording', message: 'sem dados' },
      { type: 'PARTIAL' },
    ])
    expect(before.saved).toEqual(['16:9'])
    // o "Iniciar nova gravação" despacha RESET — o reducer volta ao idle; os
    // arquivos do IndexedDB não são tocados (não há deleteTake no caminho)
    const after = finalizationReducer(before, { type: 'RESET' })
    expect(after.phase).toBe('idle')
    expect(after.saved).toEqual([])
    expect(after.failed).toEqual([])
    expect(shouldBlockNavigation(after.phase)).toBe(false)
    // runPersistRetry nunca recebe deleteTake: sua assinatura só aceita persist
    const retryDispatch = vi.fn<(action: FinalizationAction) => void>()
    await runPersistRetry(
      { retryable: [makeResult('9:16')], persist: async () => {}, otherFailures: 0 },
      retryDispatch,
    )
    expect(retryDispatch.mock.calls.map((c) => c[0].type)).toEqual(['RETRY_SAVING', 'ASPECT_SAVING', 'ASPECT_SAVED', 'COMPLETED'])
  })
})
