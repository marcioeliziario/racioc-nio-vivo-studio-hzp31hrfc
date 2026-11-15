/**
 * Gravador real baseado em MediaRecorder.
 * Cada formato (16:9 e 9:16) tem seu próprio canvas e seu próprio MediaRecorder,
 * gravados ao mesmo tempo e mixando o áudio do microfone (e da tela, se houver).
 * Nada é enviado para servidores: os Blobs ficam na memória/IndexedDB do navegador.
 *
 * P-6.1: cada gravador tem estado INDEPENDENTE (recording/paused/finalizing/
 * failed/done) e seus eventos error/stop/dataavailable são tratados por slot —
 * a falha de um formato nunca destrói o arquivo válido do outro.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  AspectKey,
  AspectRecorderPhase,
  AspectStatusMap,
  RecordingResult,
  RecorderStatus,
} from '@/types/studio'
import { pickMimeType } from '@/lib/studio/presets'
import { shouldFailRecorder } from '@/lib/studio/devFaults'

interface Slot {
  recorder: MediaRecorder
  chunks: Blob[]
  mimeType: string
  startedAt: number
  pausedTotal: number
  pausedAt: number | null
  canvas: HTMLCanvasElement
  stream: MediaStream
  audioTrack: MediaStreamTrack | null
  durationMs: number
  /** true quando o MediaRecorder reportou erro ou não produziu dados */
  errored: boolean
  /** true quando o evento stop já foi processado para este slot */
  stopped: boolean
  /** resolve pendente da promessa individual de stop */
  resolveStop: ((result: RecordingResult | null) => void) | null
}

export interface RecorderOptions {
  canvases: Partial<Record<AspectKey, HTMLCanvasElement | null>>
  fps?: number
  onError?: (message: string) => void
  /** Chamado quando um gravador específico falha (P-6.1) */
  onAspectError?: (aspect: AspectKey, stage: 'recording', message: string) => void
}

/**
 * Extrai um resultado de um slot — ou null quando o slot não produziu dados
 * (erro do gravador, zero chunks). O resultado null é convertido em falha
 * pela finalização segura (recordingFlow), sem contaminar o outro formato.
 */
const resultFromSlot = (aspect: AspectKey, slot: Slot): RecordingResult | null => {
  const blob = new Blob(slot.chunks, { type: slot.mimeType })
  if (blob.size === 0) return null
  const ext = slot.mimeType.includes('mp4') ? 'mp4' : 'webm'
  return {
    aspect,
    blob,
    mimeType: slot.mimeType,
    filename: `aula-${aspect.replace(':', 'x')}-${Date.now()}.${ext}`,
    durationMs: slot.durationMs,
    bytes: blob.size,
  }
}

export const useStudioRecorder = ({
  canvases,
  fps = 30,
  onError,
  onAspectError,
}: RecorderOptions) => {
  const [status, setStatus] = useState<RecorderStatus>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [recordingAspects, setRecordingAspects] = useState<AspectKey[]>([])
  /** Estado visível de cada gravador (P-6.1) */
  const [aspectStatus, setAspectStatus] = useState<AspectStatusMap>({})
  const slotsRef = useRef<Partial<Record<AspectKey, Slot>>>({})
  const tickRef = useRef<number | null>(null)
  const mimeRef = useRef('')
  /** Falhas por formato, lidas pela finalização segura (recordingFlow) */
  const aspectErrorsRef = useRef<Partial<Record<AspectKey, string>>>({})
  const onAspectErrorRef = useRef(onAspectError)
  onAspectErrorRef.current = onAspectError

  const setAspectPhase = useCallback(
    (aspect: AspectKey, phase: AspectRecorderPhase, message?: string) => {
      setAspectStatus((prev) => ({ ...prev, [aspect]: message ? { phase, message } : { phase } }))
    },
    [],
  )

  const supportedMime = useCallback(() => {
    if (!mimeRef.current) mimeRef.current = pickMimeType()
    return mimeRef.current
  }, [])

  const stopTicker = useCallback(() => {
    if (tickRef.current) window.clearInterval(tickRef.current)
    tickRef.current = null
  }, [])

  const currentDuration = useCallback(() => {
    const slots = Object.values(slotsRef.current) as Slot[]
    if (!slots.length) return 0
    return Math.max(...slots.map((s) => s.durationMs || 0))
  }, [])

  const start = useCallback(
    (aspects: AspectKey[], audioTrack: MediaStreamTrack | null) => {
      const mimeType = supportedMime()
      if (!mimeType) {
        onError?.('Este navegador não suporta gravação com MediaRecorder. Use o Chrome atualizado.')
        return false
      }
      const created: Partial<Record<AspectKey, Slot>> = {}
      aspectErrorsRef.current = {}
      setAspectStatus({})
      for (const aspect of aspects) {
        const canvas = canvases[aspect]
        if (!canvas) {
          const message = 'Nenhum palco disponível para este formato.'
          aspectErrorsRef.current[aspect] = message
          setAspectPhase(aspect, 'failed', message)
          onAspectErrorRef.current?.(aspect, 'recording', message)
          onError?.(message)
          continue
        }
        try {
          const stream = canvas.captureStream(fps)
          if (audioTrack) stream.addTrack(audioTrack)
          const recorder = new MediaRecorder(stream, {
            mimeType,
            videoBitsPerSecond: aspect === '16:9' ? 8_000_000 : 6_000_000,
            audioBitsPerSecond: 128_000,
          })
          const slot: Slot = {
            recorder,
            chunks: [],
            mimeType,
            startedAt: performance.now(),
            pausedTotal: 0,
            pausedAt: null,
            canvas,
            stream,
            audioTrack: null,
            durationMs: 0,
            errored: false,
            stopped: false,
            resolveStop: null,
          }
          recorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) slot.chunks.push(event.data)
          }
          recorder.onerror = () => {
            const message = 'A gravação deste formato foi interrompida por um erro do navegador.'
            slot.errored = true
            aspectErrorsRef.current[aspect] = message
            setAspectPhase(aspect, 'failed', message)
            onAspectErrorRef.current?.(aspect, 'recording', message)
            onError?.(message)
          }
          recorder.start(1000)
          created[aspect] = slot
          setAspectPhase(aspect, 'recording')
        } catch (error) {
          const message = `Não foi possível iniciar a gravação: ${(error as Error)?.message || 'erro desconhecido'}`
          aspectErrorsRef.current[aspect] = message
          setAspectPhase(aspect, 'failed', message)
          onAspectErrorRef.current?.(aspect, 'recording', message)
          onError?.(message)
        }
      }
      if (!Object.keys(created).length) return false
      slotsRef.current = created
      setRecordingAspects(Object.keys(created) as AspectKey[])
      setStatus('recording')
      setElapsed(0)
      stopTicker()
      tickRef.current = window.setInterval(() => {
        setElapsed(currentDuration())
        const slots = Object.values(slotsRef.current) as Slot[]
        for (const slot of slots) {
          const paused = slot.pausedAt ? performance.now() - slot.pausedAt : 0
          slot.durationMs = performance.now() - slot.startedAt - slot.pausedTotal - paused
        }
      }, 200)
      return true
    },
    [canvases, currentDuration, fps, onError, setAspectPhase, stopTicker, supportedMime],
  )

  const pause = useCallback(() => {
    const slots = Object.entries(slotsRef.current) as [AspectKey, Slot][]
    let pausedAny = false
    for (const [aspect, slot] of slots) {
      if (slot.recorder.state === 'recording') {
        slot.recorder.pause()
        slot.pausedAt = performance.now()
        setAspectPhase(aspect, 'paused')
        pausedAny = true
      }
    }
    if (pausedAny) setStatus('paused')
  }, [setAspectPhase])

  const resume = useCallback(() => {
    const slots = Object.entries(slotsRef.current) as [AspectKey, Slot][]
    let resumed = false
    for (const [aspect, slot] of slots) {
      if (slot.recorder.state === 'paused') {
        slot.recorder.resume()
        if (slot.pausedAt) slot.pausedTotal += performance.now() - slot.pausedAt
        slot.pausedAt = null
        setAspectPhase(aspect, 'recording')
        resumed = true
      }
    }
    if (resumed) setStatus('recording')
  }, [setAspectPhase])

  /**
   * P-6.1: cada gravador é finalizado INDIVIDUALMENTE e tem sua própria
   * promessa de stop. A falha de um stop (gravador já inativo, onstop que
   * nunca chega, erro no meio) não rejeita a promessa do outro: o formato
   * saudável devolve seu RecordingResult normalmente.
   */
  const stop = useCallback(async (): Promise<RecordingResult[]> => {
    const entries = Object.entries(slotsRef.current) as [AspectKey, Slot][]
    if (!entries.length) {
      setStatus('idle')
      setRecordingAspects([])
      return []
    }
    setStatus('processing')
    stopTicker()

    const stopOne = ([aspect, slot]: [AspectKey, Slot]) =>
      new Promise<RecordingResult | null>((resolve) => {
        const finish = () => {
          if (slot.stopped) return
          slot.stopped = true
          // SIMULAÇÃO DEV-ONLY (validação do P-6.1): marca o slot como falho
          // ANTES de calcular o resultado — o null segue o MESMO caminho de
          // uma falha real. Em produção shouldFailRecorder sempre devolve false.
          if (shouldFailRecorder(aspect)) {
            slot.errored = true
            slot.chunks = []
            setAspectPhase(aspect, 'failed', 'Simulação dev-only: gravador deste formato falhou.')
          }
          const paused = slot.pausedAt ? performance.now() - slot.pausedAt : 0
          slot.durationMs = Math.max(
            0,
            performance.now() - slot.startedAt - slot.pausedTotal - paused,
          )
          try {
            slot.stream.getTracks().forEach((track) => {
              if (track.kind === 'video') track.stop()
            })
          } catch {
            /* tracks já encerradas */
          }
          setAspectPhase(aspect, slot.errored || !slot.chunks.length ? 'failed' : 'done')
          resolve(resultFromSlot(aspect, slot))
        }
        slot.resolveStop = finish
        if (slot.recorder.state === 'inactive') {
          finish()
          return
        }
        try {
          slot.recorder.requestData()
        } catch {
          /* alguns navegadores ignoram antes do stop */
        }
        try {
          slot.recorder.stop()
        } catch {
          finish()
          return
        }
        // rede de segurança: se o onstop não chegar em até 5s, resolve igual
        window.setTimeout(() => {
          if (!slot.stopped) finish()
        }, 5000)
        slot.recorder.onstop = finish
      })

    const settled = await Promise.all(
      entries.map(async ([aspect, slot]) => {
        try {
          return await stopOne([aspect, slot])
        } catch {
          // qualquer erro inesperado vira falha daquele formato apenas
          setAspectPhase(aspect, 'failed', 'Não foi possível finalizar este formato.')
          return null
        }
      }),
    )

    slotsRef.current = {}
    setRecordingAspects([])
    setStatus('idle')
    setElapsed(0)
    // resultados nulos (sem dados) são mantidos fora: a finalização segura
    // os reporta como falha daquele formato, e o formato salvo continua íntegro
    return settled.filter((r): r is RecordingResult => r !== null)
  }, [setAspectPhase, stopTicker])

  useEffect(
    () => () => {
      stopTicker()
      const slots = Object.values(slotsRef.current) as Slot[]
      for (const slot of slots) {
        try {
          if (slot.recorder.state !== 'inactive') slot.recorder.stop()
        } catch {
          /* noop */
        }
        slot.stream.getTracks().forEach((t) => t.stop())
      }
    },
    [stopTicker],
  )

  return {
    status,
    elapsed,
    recordingAspects,
    aspectStatus,
    supportedMime,
    start,
    pause,
    resume,
    stop,
    setStatus,
    /** Erros por formato registrados durante a gravação (P-6.1) */
    aspectErrors: aspectErrorsRef.current,
  }
}
