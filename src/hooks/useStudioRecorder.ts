/**
 * Gravador real baseado em MediaRecorder.
 * Cada formato (16:9 e 9:16) tem seu próprio canvas e seu próprio MediaRecorder,
 * gravados ao mesmo tempo e mixando o áudio do microfone (e da tela, se houver).
 * Nada é enviado para servidores: os Blobs ficam na memória/IndexedDB do navegador.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AspectKey, RecordingResult, RecorderStatus } from '@/types/studio'
import { pickMimeType } from '@/lib/studio/presets'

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
}

export interface RecorderOptions {
  canvases: Partial<Record<AspectKey, HTMLCanvasElement | null>>
  fps?: number
  onError?: (message: string) => void
  /** Chamado quando um gravador específico falha (P-6.1) */
  onAspectError?: (aspect: AspectKey, stage: 'recording', message: string) => void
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
  const slotsRef = useRef<Partial<Record<AspectKey, Slot>>>({})
  const tickRef = useRef<number | null>(null)
  const mimeRef = useRef('')
  /** Falhas por formato, lidas pela finalização segura (recordingFlow) */
  const aspectErrorsRef = useRef<Partial<Record<AspectKey, string>>>({})
  const onAspectErrorRef = useRef(onAspectError)
  onAspectErrorRef.current = onAspectError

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
      for (const aspect of aspects) {
        const canvas = canvases[aspect]
        if (!canvas) continue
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
          }
          recorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) slot.chunks.push(event.data)
          }
          recorder.onerror = () => {
            const message = 'A gravação deste formato foi interrompida por um erro do navegador.'
            aspectErrorsRef.current[aspect] = message
            onAspectErrorRef.current?.(aspect, 'recording', message)
            onError?.(message)
          }
          recorder.start(1000)
          created[aspect] = slot
        } catch (error) {
          const message = `Não foi possível iniciar a gravação: ${(error as Error)?.message || 'erro desconhecido'}`
          aspectErrorsRef.current[aspect] = message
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
    [canvases, currentDuration, fps, onError, stopTicker, supportedMime],
  )

  const pause = useCallback(() => {
    const slots = Object.values(slotsRef.current) as Slot[]
    let pausedAny = false
    for (const slot of slots) {
      if (slot.recorder.state === 'recording') {
        slot.recorder.pause()
        slot.pausedAt = performance.now()
        pausedAny = true
      }
    }
    if (pausedAny) setStatus('paused')
  }, [])

  const resume = useCallback(() => {
    const slots = Object.values(slotsRef.current) as Slot[]
    let resumed = false
    for (const slot of slots) {
      if (slot.recorder.state === 'paused') {
        slot.recorder.resume()
        if (slot.pausedAt) slot.pausedTotal += performance.now() - slot.pausedAt
        slot.pausedAt = null
        resumed = true
      }
    }
    if (resumed) setStatus('recording')
  }, [])

  const stop = useCallback(async (): Promise<RecordingResult[]> => {
    const slots = Object.entries(slotsRef.current) as [AspectKey, Slot][]
    if (!slots.length) {
      setStatus('idle')
      return []
    }
    setStatus('processing')
    stopTicker()
    const results = await Promise.all(
      slots.map(
        ([aspect, slot]) =>
          new Promise<RecordingResult>((resolve) => {
            const finish = () => {
              const blob = new Blob(slot.chunks, { type: slot.mimeType })
              const paused = slot.pausedAt ? performance.now() - slot.pausedAt : 0
              const durationMs = Math.max(
                0,
                performance.now() - slot.startedAt - slot.pausedTotal - paused,
              )
              slot.stream.getTracks().forEach((track) => {
                if (track.kind === 'video') track.stop()
              })
              slot.durationMs = durationMs
              const ext = slot.mimeType.includes('mp4') ? 'mp4' : 'webm'
              resolve({
                aspect,
                blob,
                mimeType: slot.mimeType,
                filename: `aula-${aspect.replace(':', 'x')}-${Date.now()}.${ext}`,
                durationMs,
                bytes: blob.size,
              })
            }
            if (slot.recorder.state === 'inactive') {
              finish()
              return
            }
            slot.recorder.onstop = finish
            try {
              slot.recorder.requestData()
            } catch {
              /* alguns navegadores ignoram antes do stop */
            }
            slot.recorder.stop()
          }),
      ),
    )
    slotsRef.current = {}
    setRecordingAspects([])
    setStatus('idle')
    setElapsed(0)
    // inclui resultados com bytes == 0 para que a finalização segura
    // possa diferenciar "gravador não produziu dados" de "falha de storage"
    return results
  }, [stopTicker])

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
