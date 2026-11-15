/**
 * Máquina de estados da finalização de gravação (P-15.1 + P-6.1).
 * PURA — sem DOM, sem MediaRecorder, sem React: só transições de estado,
 * para ser testável em unidade.
 *
 * Estados visuais: Gravando → Finalizando → Salvando → Salvo localmente | Falha ao salvar | Parcial
 *
 * Requisito do usuário: "não considerar o recebimento do evento stop como
 * confirmação suficiente de persistência" — a fase só chega em 'saved'
 * depois de TODOS os formatos confirmados no IndexedDB (persist resolve).
 *
 * P-6.1: cada MediaRecorder (16:9 e 9:16) é acompanhado individualmente;
 * a falha de um formato NUNCA descarta o arquivo do outro — uma finalização
 * com um formato salvo e outro falho termina em 'partial', nunca em 'saved'.
 */
import type { AspectKey, AspectRecorderPhase, RecordingResult } from '@/types/studio'

export type FinalizationPhase =
  | 'idle' // nada acontecendo
  | 'recording' // gravadores ativos
  | 'finalizing' // stop() dos gravadores em andamento
  | 'saving' // persistindo no IndexedDB
  | 'saved' // TODOS os formatos confirmados no armazenamento
  | 'save-failed' // nenhum formato foi salvo
  | 'partial' // P-6.1: pelo menos um formato salvo, mas não todos

/**
 * Estágio da falha — diferencia:
 *  - 'recording': o gravador não produziu dados (falha de gravação)
 *  - 'finalizing': o stop/finalização do MediaRecorder falhou
 *  - 'storage': os dados existem, mas o IndexedDB recusou (falha de armazenamento)
 */
export type FailureStage = 'recording' | 'finalizing' | 'storage'

export interface AspectFailure {
  aspect: AspectKey
  stage: FailureStage
  message: string
}

export interface FinalizationState {
  phase: FinalizationPhase
  /** formatos efetivamente confirmados no armazenamento local */
  saved: AspectKey[]
  /** formatos que falharam, com estágio e mensagem */
  failed: AspectFailure[]
}

export type FinalizationAction =
  | { type: 'START' }
  | { type: 'FINALIZING' }
  | { type: 'ASPECT_SAVING'; aspect: AspectKey }
  | { type: 'ASPECT_SAVED'; aspect: AspectKey }
  | { type: 'ASPECT_FAILED'; aspect: AspectKey; stage: FailureStage; message: string }
  | { type: 'COMPLETED' }
  | { type: 'PARTIAL' }
  | { type: 'SAVE_FAILED' }
  | { type: 'RESET' }

export const finalizationInitial: FinalizationState = {
  phase: 'idle',
  saved: [],
  failed: [],
}

export const finalizationReducer = (
  state: FinalizationState,
  action: FinalizationAction,
): FinalizationState => {
  switch (action.type) {
    case 'START':
      return { phase: 'recording', saved: [], failed: [] }
    case 'FINALIZING':
      return { ...state, phase: 'finalizing' }
    case 'ASPECT_SAVING':
      return { ...state, phase: 'saving' }
    case 'ASPECT_SAVED':
      return { ...state, phase: 'saving', saved: [...state.saved, action.aspect] }
    case 'ASPECT_FAILED':
      return {
        ...state,
        failed: [
          ...state.failed,
          { aspect: action.aspect, stage: action.stage, message: action.message },
        ],
      }
    case 'COMPLETED':
      // P-6.1: conclusão completa SOMENTE quando nenhum formato falhou
      return { ...state, phase: 'saved' }
    case 'PARTIAL':
      // P-6.1: um formato salvo + outro falho = conclusão PARCIAL (nunca 'saved')
      return { ...state, phase: 'partial' }
    case 'SAVE_FAILED':
      // nenhum formato foi salvo
      return { ...state, phase: 'save-failed' }
    case 'RESET':
      return finalizationInitial
  }
}

/**
 * Decide se a navegação deve estar bloqueada.
 * Bloqueia: gravando, finalizando, salvando — e também 'save-failed' e 'partial',
 * porque nessas fases ainda pode haver dados somente em memória.
 * Libera: 'saved' (persistência confirmada) e 'idle'.
 */
export const shouldBlockNavigation = (phase: FinalizationPhase): boolean =>
  phase === 'recording' ||
  phase === 'finalizing' ||
  phase === 'saving' ||
  phase === 'save-failed' ||
  phase === 'partial'

/**
 * A gravação está em risco imediato de perda por saída?
 * (gravação ativa ou finalização em andamento — os blobs ainda são voláteis)
 */
export const isLossRisk = (phase: FinalizationPhase): boolean =>
  phase === 'recording' || phase === 'finalizing'

/** Rótulo de UI para o estado atual (pt-BR) */
export const uiLabelFor = (phase: FinalizationPhase): string => {
  switch (phase) {
    case 'recording':
      return 'Gravando'
    case 'finalizing':
      return 'Finalizando'
    case 'saving':
      return 'Salvando'
    case 'saved':
      return 'Salvo localmente'
    case 'save-failed':
      return 'Falha ao salvar'
    case 'partial':
      return 'Concluído parcialmente'
    default:
      return 'Pronto para gravar'
  }
}

/**
 * Mensagem pt-BR de UMA falha, para o badge global (P-6.1).
 * Considera o estágio: gravação, finalização ou armazenamento.
 */
export const failureMessageFor = (failure: AspectFailure): string => {
  switch (failure.stage) {
    case 'recording':
      return `${failure.aspect} não gravou: ${failure.message}`
    case 'finalizing':
      return `${failure.aspect} falhou ao finalizar: ${failure.message}`
    case 'storage':
      return `${failure.aspect} não pôde ser salvo: ${failure.message}`
    default:
      return `${failure.aspect}: ${failure.message}`
  }
}

/** Rotula UM formato a partir da fase do seu gravador (P-6.1, pt-BR) */
export const aspectStatusLabel = (status: AspectRecorderPhase): string => {
  switch (status) {
    case 'recording':
      return 'Gravando'
    case 'paused':
      return 'Pausado'
    case 'finalizing':
      return 'Finalizando'
    case 'done':
      return 'Gravado'
    case 'failed':
      return 'Falhou'
    default:
      return 'Preparando'
  }
}

/**
 * Orquestra a finalização segura. Não é pura, mas é isolada atrás de
 * dependências injetáveis para poder ser testada sem MediaRecorder/IndexedDB.
 *
 * Fluxo: FINALIZING → stop dos gravadores (aguarda os eventos de stop de
 * cada um) → para cada formato: checa dados, persiste, confirma → COMPLETED
 * apenas se tudo foi salvo. Falha em um formato NUNCA descarta o outro.
 */
export interface FinalizeDeps {
  /** finaliza os dois gravadores e devolve os resultados (aguarda onstop) */
  stopRecorders: () => Promise<RecordingResult[]>
  /** persiste UM formato no armazenamento local — resolve = confirmado */
  persist: (result: RecordingResult) => Promise<void>
  /** formatos que estavam sendo gravados */
  aspects: AspectKey[]
}

export type FinalizationOutcome = {
  saved: AspectKey[]
  failed: AspectFailure[]
}

export const runFinalization = async (
  deps: FinalizeDeps,
  dispatch: (action: FinalizationAction) => void,
): Promise<FinalizationOutcome> => {
  dispatch({ type: 'FINALIZING' })

  let results: RecordingResult[]
  try {
    results = await deps.stopRecorders()
  } catch (error) {
    // falha total de finalização: nenhum formato produziu arquivo
    const message = `Não foi possível finalizar a gravação: ${(error as Error)?.message || 'erro desconhecido'}`
    for (const aspect of deps.aspects) {
      dispatch({ type: 'ASPECT_FAILED', aspect, stage: 'finalizing', message })
    }
    return {
      saved: [],
      failed: deps.aspects.map((aspect) => ({ aspect, stage: 'finalizing' as const, message })),
    }
  }

  const saved: AspectKey[] = []
  const failed: AspectFailure[] = []

  for (const aspect of deps.aspects) {
    const result = results.find((r) => r.aspect === aspect)
    if (!result) {
      const message = `Gravação ${aspect} não produziu dados.`
      dispatch({ type: 'ASPECT_FAILED', aspect, stage: 'finalizing', message })
      failed.push({ aspect, stage: 'finalizing', message })
      continue
    }
    if (!result.blob || result.bytes === 0) {
      const message = `Gravação ${aspect} não produziu dados.`
      dispatch({ type: 'ASPECT_FAILED', aspect, stage: 'recording', message })
      failed.push({ aspect, stage: 'recording', message })
      continue
    }
    dispatch({ type: 'ASPECT_SAVING', aspect })
    try {
      await deps.persist(result)
      // persist confirmou: o take já está no IndexedDB (lido de volta na confirmação)
      dispatch({ type: 'ASPECT_SAVED', aspect })
      saved.push(aspect)
    } catch (error) {
      const message = `Falha ao salvar ${aspect} no armazenamento local: ${(error as Error)?.message || 'erro desconhecido'}`
      dispatch({ type: 'ASPECT_FAILED', aspect, stage: 'storage', message })
      failed.push({ aspect, stage: 'storage', message })
    }
  }

  // P-6.1: completa (COMPLETED) apenas quando NENHUM formato falhou e TODOS
  // foram persistidos. Um formato salvo + outro falho = conclusão PARCIAL.
  if (failed.length === 0 && saved.length === deps.aspects.length) {
    dispatch({ type: 'COMPLETED' })
  } else if (saved.length > 0) {
    dispatch({ type: 'PARTIAL' })
  } else {
    dispatch({ type: 'SAVE_FAILED' })
  }

  return { saved, failed }
}
