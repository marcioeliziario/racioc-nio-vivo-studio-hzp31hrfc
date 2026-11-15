/**
 * SIMULAÇÃO DE FALHAS — EXCLUSIVA DO AMBIENTE DE DESENVOLVIMENTO (validação do P-6.1).
 *
 * Permite simular, separadamente:
 *  - falha do gravador horizontal (16:9)  → token 'h'
 *  - falha do gravador vertical (9:16)    → token 'v'
 *  - falha de persistência do horizontal  → token 'ph'
 *  - falha de persistência do vertical    → token 'pv'
 *
 * A flag é lida de localStorage (chave 'rv_dev_faults') ou do query param
 * `?rvFault=h,pv` (que tem precedência e é gravado no localStorage). Não há
 * NENHUMA interface no produto: a flag é setada pelo DevTools (console) ou
 * pela URL, e limpa com `localStorage.removeItem('rv_dev_faults')`.
 *
 * PRODUÇÃO: todo o acesso passa pelo gate `import.meta.env.DEV`. O Vite
 * substitui essa constante por `false` no build de produção, tornando o
 * ramo morto — o minificador elimina a leitura da flag e as exportações
 * viram no-ops que sempre devolvem false. Nenhum comando de simulação
 * existe no app publicado.
 *
 * Ponto de injeção (mínimo, P-6.1):
 *  - gravador: useStudioRecorder.stop() marca o slot do formato como errodo
 *    e sem chunks — o resultado null segue o MESMO caminho de uma falha real.
 *  - persistência: o callback `persist` da finalização segura (Estudio)
 *    lança um erro — o formato falha no estágio 'storage' como na vida real.
 */
import type { AspectKey } from '@/types/studio'

export const DEV_FAULTS_KEY = 'rv_dev_faults'

export interface DevFaults {
  /** formatos cujo gravador falha ao finalizar */
  recording: AspectKey[]
  /** formatos cuja persistência no armazenamento local falha */
  persist: AspectKey[]
}

const EMPTY: DevFaults = { recording: [], persist: [] }

/**
 * Parse puro dos tokens da flag — exportado para teste unitário.
 * Tokens: h, v (gravador) · ph, pv (persistência) · all (gravador nos dois).
 * Tokens desconhecidos são ignorados.
 */
export const parseDevFaults = (raw: string): DevFaults => {
  const faults: DevFaults = { recording: [], persist: [] }
  for (const token of raw.split(',')) {
    const t = token.trim().toLowerCase()
    if (t === 'h') faults.recording.push('16:9')
    else if (t === 'v') faults.recording.push('9:16')
    else if (t === 'ph') faults.persist.push('16:9')
    else if (t === 'pv') faults.persist.push('9:16')
    else if (t === 'all') faults.recording.push('16:9', '9:16')
  }
  return faults
}

const loadFaults = (): DevFaults => {
  // GATE DE PRODUÇÃO — nada abaixo roda no build publicado.
  if (!import.meta.env.DEV) return EMPTY
  try {
    const url = new URL(window.location.href)
    if (url.searchParams.has('rvFault')) {
      const raw = url.searchParams.get('rvFault') ?? ''
      window.localStorage.setItem(DEV_FAULTS_KEY, raw)
    }
    const raw = window.localStorage.getItem(DEV_FAULTS_KEY)
    if (!raw) return EMPTY
    const faults = parseDevFaults(raw)
    if (faults.recording.length || faults.persist.length) {
      console.info(
        '[dev] Simulação de falhas ATIVA — gravador:',
        faults.recording,
        '· persistência:',
        faults.persist,
        `· limpar: localStorage.removeItem('${DEV_FAULTS_KEY}') e recarregar`,
      )
    }
    return faults
  } catch {
    return EMPTY
  }
}

const faults = loadFaults()

/** true quando o gravador do formato deve falhar — SEMPRE false em produção */
export const shouldFailRecorder = (aspect: AspectKey): boolean => faults.recording.includes(aspect)

/** true quando a persistência do formato deve falhar — SEMPRE false em produção */
export const shouldFailPersist = (aspect: AspectKey): boolean => faults.persist.includes(aspect)
