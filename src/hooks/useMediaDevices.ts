/** Captura de mídia: webcam, microfone e tela, com permissões explícitas. */
import { useCallback, useEffect, useRef, useState } from 'react'

export type PermissionState = 'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported'

export interface MediaStatus {
  camera: PermissionState
  microphone: PermissionState
  screen: PermissionState
  cameraLabel: string
  microphoneLabel: string
  screenLabel: string
  error: string | null
  audioLevel: number
}

const initialStatus: MediaStatus = {
  camera: 'idle',
  microphone: 'idle',
  screen: 'idle',
  cameraLabel: '',
  microphoneLabel: '',
  screenLabel: '',
  error: null,
  audioLevel: 0,
}

export const isMediaSupported = () =>
  typeof navigator !== 'undefined' &&
  !!navigator.mediaDevices &&
  typeof navigator.mediaDevices.getUserMedia === 'function'

export const isScreenShareSupported = () =>
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia

/** Traduz erros do navegador em mensagens úteis em português. */
export const describeMediaError = (error: unknown): string => {
  const err = error as DOMException & { name?: string }
  switch (err?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Permissão negada pelo navegador. Libere câmera e microfone nas configurações do site.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Nenhum dispositivo compatível foi encontrado. Verifique se há câmera e microfone conectados.'
    case 'NotReadableError':
      return 'O dispositivo está em uso por outro aplicativo. Feche-o e tente novamente.'
    case 'AbortError':
      return 'A captura foi interrompida pelo sistema. Tente novamente.'
    default:
      return err?.message || 'Não foi possível acessar a mídia.'
  }
}

interface UseMediaOptions {
  onCameraLost?: () => void
}

export const useMediaDevices = (options: UseMediaOptions = {}) => {
  const [status, setStatus] = useState<MediaStatus>(initialStatus)
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([])
  const [microphones, setMicrophones] = useState<MediaDeviceInfo[]>([])

  const cameraStreamRef = useRef<MediaStream | null>(null)
  const screenStreamRef = useRef<MediaStream | null>(null)
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null)
  const screenVideoRef = useRef<HTMLVideoElement | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const rafRef = useRef<number | null>(null)
  const deviceIdRef = useRef<{ camera?: string; microphone?: string }>({})

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      setCameras(devices.filter((d) => d.kind === 'videoinput'))
      setMicrophones(devices.filter((d) => d.kind === 'audioinput'))
    } catch {
      /* sem permissão para listar dispositivos */
    }
  }, [])

  const meterAudio = useCallback((stream: MediaStream) => {
    if (!stream.getAudioTracks().length) return
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new AudioCtx()
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 512
      source.connect(analyser)
      audioContextRef.current = ctx
      analyserRef.current = analyser
      const buffer = new Uint8Array(analyser.frequencyBinCount)
      const tick = () => {
        if (!analyserRef.current) return
        analyserRef.current.getByteFrequencyData(buffer)
        let sum = 0
        for (let i = 0; i < buffer.length; i += 1) sum += buffer[i]
        const level = Math.min(100, Math.round((sum / buffer.length) * 1.8))
        setStatus((prev) =>
          Math.abs(prev.audioLevel - level) > 2 ? { ...prev, audioLevel: level } : prev,
        )
        rafRef.current = requestAnimationFrame(tick)
      }
      rafRef.current = requestAnimationFrame(tick)
    } catch {
      /* medidor é opcional */
    }
  }, [])

  const stopMeter = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
    analyserRef.current = null
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => undefined)
    }
    audioContextRef.current = null
    setStatus((prev) => ({ ...prev, audioLevel: 0 }))
  }, [])

  const attachCamera = useCallback((stream: MediaStream) => {
    const video = cameraVideoRef.current
    if (!video) return
    video.srcObject = stream
    video.muted = true
    video.play().catch(() => undefined)
  }, [])

  const attachScreen = useCallback((stream: MediaStream) => {
    const video = screenVideoRef.current
    if (!video) return
    video.srcObject = stream
    video.muted = true
    video.play().catch(() => undefined)
  }, [])

  /** Pede autorização explícita de câmera e microfone (ou de um deles). */
  const requestCamera = useCallback(
    async (
      opts: { video?: boolean; audio?: boolean; cameraId?: string; microphoneId?: string } = {},
    ) => {
      const wantVideo = opts.video !== false
      const wantAudio = opts.audio !== false
      if (!isMediaSupported()) {
        setStatus((prev) => ({
          ...prev,
          camera: 'unsupported',
          microphone: 'unsupported',
          error: 'Este navegador não oferece captura de mídia. Use o Chrome atualizado no macOS.',
        }))
        return null
      }
      setStatus((prev) => ({
        ...prev,
        camera: wantVideo ? 'requesting' : prev.camera,
        microphone: wantAudio ? 'requesting' : prev.microphone,
        error: null,
      }))
      try {
        const constraints: MediaStreamConstraints = {
          video: wantVideo
            ? {
                deviceId:
                  opts.cameraId || deviceIdRef.current.camera
                    ? { exact: opts.cameraId || deviceIdRef.current.camera }
                    : undefined,
                width: { ideal: 1280 },
                height: { ideal: 720 },
                frameRate: { ideal: 30 },
                facingMode: 'user',
              }
            : false,
          audio: wantAudio
            ? {
                deviceId:
                  opts.microphoneId || deviceIdRef.current.microphone
                    ? { exact: opts.microphoneId || deviceIdRef.current.microphone }
                    : undefined,
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              }
            : false,
        }
        const stream = await navigator.mediaDevices.getUserMedia(constraints)
        cameraStreamRef.current?.getTracks().forEach((t) => t.stop())
        cameraStreamRef.current = stream
        attachCamera(stream)
        stopMeter()
        if (wantAudio) meterAudio(stream)

        const videoTrack = stream.getVideoTracks()[0]
        const audioTrack = stream.getAudioTracks()[0]
        if (videoTrack?.getSettings().deviceId)
          deviceIdRef.current.camera = videoTrack.getSettings().deviceId
        if (audioTrack?.getSettings().deviceId)
          deviceIdRef.current.microphone = audioTrack.getSettings().deviceId

        videoTrack?.addEventListener('ended', () => options.onCameraLost?.())

        setStatus((prev) => ({
          ...prev,
          camera: wantVideo ? 'granted' : prev.camera,
          microphone: wantAudio ? 'granted' : prev.microphone,
          cameraLabel: videoTrack?.label || prev.cameraLabel,
          microphoneLabel: audioTrack?.label || prev.microphoneLabel,
          error: null,
        }))
        await refreshDevices()
        return stream
      } catch (error) {
        setStatus((prev) => ({
          ...prev,
          camera: wantVideo ? 'denied' : prev.camera,
          microphone: wantAudio ? 'denied' : prev.microphone,
          error: describeMediaError(error),
        }))
        return null
      }
    },
    [attachCamera, meterAudio, options, refreshDevices, stopMeter],
  )

  /** Compartilhamento de tela (Chrome: janela, aba ou tela inteira). */
  const requestScreen = useCallback(async () => {
    if (!isScreenShareSupported()) {
      setStatus((prev) => ({
        ...prev,
        screen: 'unsupported',
        error: 'Compartilhamento de tela indisponível neste navegador.',
      }))
      return null
    }
    setStatus((prev) => ({ ...prev, screen: 'requesting', error: null }))
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30 }, width: { ideal: 1920 } },
        audio: false,
      })
      screenStreamRef.current?.getTracks().forEach((t) => t.stop())
      screenStreamRef.current = stream
      attachScreen(stream)
      const track = stream.getVideoTracks()[0]
      track?.addEventListener('ended', () => {
        setStatus((prev) => ({ ...prev, screen: 'idle', screenLabel: '' }))
        screenStreamRef.current = null
      })
      setStatus((prev) => ({
        ...prev,
        screen: 'granted',
        screenLabel: track?.label || 'Tela compartilhada',
      }))
      return stream
    } catch (error) {
      setStatus((prev) => ({
        ...prev,
        screen: 'denied',
        error:
          (error as DOMException)?.name === 'NotAllowedError' ? null : describeMediaError(error),
      }))
      return null
    }
  }, [attachScreen])

  const stopScreen = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop())
    screenStreamRef.current = null
    if (screenVideoRef.current) screenVideoRef.current.srcObject = null
    setStatus((prev) => ({ ...prev, screen: 'idle', screenLabel: '' }))
  }, [])

  const stopAll = useCallback(() => {
    cameraStreamRef.current?.getTracks().forEach((t) => t.stop())
    cameraStreamRef.current = null
    screenStreamRef.current?.getTracks().forEach((t) => t.stop())
    screenStreamRef.current = null
    if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null
    if (screenVideoRef.current) screenVideoRef.current.srcObject = null
    stopMeter()
    setStatus(initialStatus)
  }, [stopMeter])

  /** Mixa microfone + áudio da tela em uma única faixa para a gravação. */
  const buildRecordingAudioTrack = useCallback((): MediaStreamTrack | null => {
    const audioTracks: MediaStreamTrack[] = []
    cameraStreamRef.current?.getAudioTracks().forEach((t) => audioTracks.push(t))
    screenStreamRef.current?.getAudioTracks().forEach((t) => audioTracks.push(t))
    if (!audioTracks.length) return null
    if (audioTracks.length === 1) return audioTracks[0]
    try {
      const ctx = new AudioContext()
      const destination = ctx.createMediaStreamDestination()
      for (const track of audioTracks) {
        const source = ctx.createMediaStreamSource(new MediaStream([track]))
        source.connect(destination)
      }
      return destination.stream.getAudioTracks()[0] ?? null
    } catch {
      return audioTracks[0]
    }
  }, [])

  useEffect(() => {
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices)
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices)
      stopAll()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return {
    status,
    cameras,
    microphones,
    cameraVideoRef,
    screenVideoRef,
    cameraStreamRef,
    screenStreamRef,
    requestCamera,
    requestScreen,
    stopScreen,
    stopAll,
    refreshDevices,
    buildRecordingAudioTrack,
  }
}
