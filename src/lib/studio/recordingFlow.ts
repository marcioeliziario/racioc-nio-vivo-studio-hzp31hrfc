/**
 * Máquina de estados da finalização de gravação (P-15.1).
 * PURA — sem DOM, sem MediaRecorder, sem React: só transições de estado,
 * para ser testável em unidade.
 *
 * Estados visuais: Gravando → Finalizando → Salvando → Salvo localmente | Falha ao salvar
 *
 * Requisito do usuário: "não considerar o recebimento do evento stop como
 * confirmação suficiente de persistência" — a fase só chega em 'saved'
 * depois de TODOS os formatos confirmados no IndexedDB (persist resolve).
 */
import type { AspectKey, RecordingResult } from '@/types/studio'

export type FinalizationPhase =
  | 'idle' // nada acontecendo
  | 'recording' // gravadores ativos
  | 'finalizing' // stop() dos gravadores em andamento
  | 'saving' // persistindo no IndexedDB
  | 'saved' // TODOS os formatos confirmados no armazenamento
  | 'save-failed' // pelo menos um formato não foi salvo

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
        phase: 'save-failed',
        failed: [
          ...state.failed,
          { aspect: action.aspect, stage: action.stage, message: action.message },
        ],
      }
    case 'COMPLETED':
      // só chega aqui quando NENHUM formato falhou e todos foram persistidos
      return { ...state, phase: 'saved' }
    case 'RESET':
      return finalizationInitial
  }
}

/**
 * Decide se a navegação deve estar bloqueada.
 * Bloqueia: gravando, finalizando, salvando — e também 'save-failed',
 * porque nessa fase ainda há dados somente em memória que morreriam com a aba.
 * Libera: 'saved' (persistência confirmada) e 'idle'.
 */
export const shouldBlockNavigation = (phase: FinalizationPhase): boolean =>
  phase === 'recording' || phase === 'finalizing' || phase === 'saving' || phase === 'save-failed'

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
    default:
      return 'Pronto para gravar'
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
      dispatch({ type: 'ASPECT_SAVED', aspect })
      saved.push(aspect)
    } catch (error) {
      const message = `Falha ao salvar ${aspect} no armazenamento local: ${(error as Error)?.message || 'erro desconhecido'}`
      dispatch({ type: 'ASPECT_FAILED', aspect, stage: 'storage', message })
      failed.push({ aspect, stage: 'storage', message })
    }
  }

  // Confirmação de persistência: só 'saved' quando TODOS os formatos
  // pedidos foram gravados no IndexedDB — o evento stop, sozinho, não basta.
  if (failed.length === 0 && saved.length === deps.aspects.length) {
    dispatch({ type: 'COMPLETED' })
  }

  return { saved, failed }
}
