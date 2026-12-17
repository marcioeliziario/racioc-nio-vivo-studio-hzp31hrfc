import { canHandlePresenterKey, commandForKey, readPresenterMapping } from '@/lib/presentations/presenterControl'
import { useCallback, useEffectEvent, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Camera,
  CircleDot,
  Download,
  Eraser,
  FileUp,
  Highlighter,
  Loader2,
  Mic,
  MonitorUp,
  PenLine,
  Pause,
  Play,
  Save,
  Square,
  Trash2,
  Undo2,
  Volume2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import StageFrame from '@/components/studio/StageFrame'
import SceneStudio from '@/components/studio/SceneStudio'
import Teleprompter from '@/components/studio/Teleprompter'
import { useMediaDevices } from '@/hooks/useMediaDevices'
import { useStudioRecorder } from '@/hooks/useStudioRecorder'
import { useAnnotations, ANNOTATION_COLORS, drawStrokes } from '@/lib/studio/annotations'
import { importFile } from '@/lib/studio/importMedia'
import {
  deleteTake,
  downloadBlob,
  listTakes,
  saveTake,
  takeFilename,
} from '@/lib/studio/localTakes'
import {
  aspectLabel,
  mergeConfig,
  projectThumbUrl,
  settingsLogoUrl,
  slideImageUrl,
  studioService,
} from '@/services/studio'
import { formatBytes, formatDuration, defaultPrompt, pickMimeType } from '@/lib/studio/presets'
import { BUILT_IN_SCENES } from '@/lib/studio/builtinScenes'
import { recordingOutputs, type RecordingOutputMode } from '@/lib/studio/recordingOutputs'
import type {
  AspectKey,
  FrameConfig,
  RecordingResult,
  SceneLayerName,
  StudioProject,
  StudioSettings,
  StudioConfig,
  StudioSlide,
} from '@/types/studio'
import { describeAuthError } from '@/lib/studio/authErrors'
import type { StoredTakeMeta } from '@/lib/studio/localTakes'
import { useNavigationGuard } from '@/hooks/useNavigationGuard'
import { RecordingStatusBadge, AspectStatusBadges } from '@/components/studio/RecordingStatusBadge'
import ExitConfirmDialog from '@/components/studio/ExitConfirmDialog'
import {
  failureMessageFor,
  finalizationInitial,
  finalizationReducer,
  recoveryPlan,
  runFinalization,
  runPersistRetry,
  shouldBlockNavigation,
} from '@/lib/studio/recordingFlow'
import { shouldFailPersist } from '@/lib/studio/devFaults'
import { readLocalProjectConfig, writeLocalProjectConfig } from '@/lib/studio/sceneEditor'
import { useStudioAuth } from '@/context/StudioAuth'
import { loadDocuments, presentationsKey } from '@/lib/presentations/storage'
import { createLibrary } from '@/lib/presentations/library'
import { prepareNativeRecording, type NativeRecordingDeck } from '@/lib/presentations/nativeRecording'
import type { EdemaAction } from '@/lib/presentations/nativePlayback'
import { createAudioMixer, type RecordingAudioMixer, type AudioLevels } from '@/lib/studio/audioMixer'

const Estudio = () => {
  const { projectId = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useStudioAuth()
  const [nativeSource, setNativeSource] = useState<{ deck: NativeRecordingDeck; owner: string; project: string } | null>(null)
  const nativeDeck = nativeSource && nativeSource.owner === user?.id && nativeSource.project === projectId ? nativeSource.deck : null
  const [nativeLoading, setNativeLoading] = useState(false)
  const [nativeProgress, setNativeProgress] = useState('')
  const [nativeId, setNativeId] = useState('')
  const [nativeError, setNativeError] = useState('')
  const [,refreshNativeControls] = useState(0)
  const nativeGeneration = useRef(0)
  const nativeBusy = useRef(false)
  const nativeFailed = useRef(false)
  const nativeCurrent = useRef<NativeRecordingDeck | null>(null)
  const authoring = useMemo(() => loadDocuments(presentationsKey(user?.id)), [user?.id])
  useEffect(() => {
    ++nativeGeneration.current
    nativeBusy.current = false
    nativeFailed.current = false
    setNativeSource(null); setNativeLoading(false); setNativeId(''); setNativeError('')
    return () => {
      ++nativeGeneration.current
      nativeCurrent.current?.dispose()
      nativeCurrent.current = null
    }
  }, [user?.id, projectId])

  const reportNativeFailure = (error:unknown) => {
    if(nativeFailed.current)return
    nativeFailed.current=true
    const message = 'Fonte dinâmica interrompida. Se estiver gravando, finalize a tomada e recarregue a apresentação. ' + (error instanceof Error ? error.message : '')
    setNativeError(message)
    toast.error(message)
  }
  useEffect(() => {
    if (!nativeDeck) return
    let raf = 0
    const animate = (now:number) => {
      if(nativeFailed.current)return
      try {nativeDeck.playback.render(now)}
      catch(error){reportNativeFailure(error);return}
      raf = requestAnimationFrame(animate)
    }
    raf = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(raf)
  }, [nativeDeck])

  const [project, setProject] = useState<StudioProject | null>(null)
  const [storedSlides, setSlides] = useState<StudioSlide[]>([])
  const [settings, setSettings] = useState<StudioSettings | null>(null)
  const [config, setConfig] = useState(() => mergeConfig(null))
  const [promptText, setPromptText] = useState('')
  const [promptFontSize, setPromptFontSize] = useState(defaultPrompt.fontSize)
  const [promptSpeed, setPromptSpeed] = useState(defaultPrompt.speed)
  const [promptMirrored, setPromptMirrored] = useState(false)
  const [slideIndex, setSlideIndex] = useState(0)
  const [takes, setTakes] = useState<StoredTakeMeta[]>([])
  const [importing, setImporting] = useState(false)
  const [importStatus, setImportStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [results, setResults] = useState<RecordingResult[]>([])
  const [useScreen, setUseScreen] = useState(false)
  const [images, setImages] = useState<Record<string, HTMLImageElement>>({})
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null)
  const [mediaTick, setMediaTick] = useState(0)
  const [selectedLayer, setSelectedLayer] = useState<SceneLayerName | null>(null)
  const [outputMode, setOutputMode] = useState<RecordingOutputMode>('both')
  const [focusMode, setFocusMode] = useState(false)
  const [starting, setStarting] = useState(false)
  const startLockRef = useRef(false)
  const requestedOutputsRef = useRef<AspectKey[]>(recordingOutputs('both'))

  const canvasRefs = useRef<Partial<Record<AspectKey, HTMLCanvasElement | null>>>({})
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const saveTimer = useRef<number | null>(null)
  /** Acumula os resultados já persistidos (usado pela finalização segura) */
  const savedResultsRef = useRef<RecordingResult[]>([])
  /**
   * P-6.2: os resultados da ÚLTIMA finalização (blobs em memória). Necessário
   * para o recovery: um formato que falhou só no armazenamento ('storage')
   * pode ser re-persistido a partir do MESMO blob — retry de persistência.
   * Formatos sem blob recuperável não entram em retry nenhum.
   */
  const lastResultsRef = useRef<RecordingResult[]>([])
  /** falhas ainda pendentes que NÃO podem ser recuperadas (captura/finalização) */
  const unrecoverableCountRef = useRef(0)
  /** P-6.2: resultados com blob recuperável que podem ser re-persistidos */
  const retryableRef = useRef<RecordingResult[]>([])
  /** P-6.2: existe formato em falha cujo Blob ainda está disponível e íntegro? */
  const [recoveryAvailable, setRecoveryAvailable] = useState(false)
  /** true quando o usuário escolheu "Iniciar nova gravação" após falha irrecuperável */
  const [recoveryClosed, setRecoveryClosed] = useState(false)

  const media = useMediaDevices()
  const [includeCamera,setIncludeCamera]=useState(true)
  const [includeVoice,setIncludeVoice]=useState(true)
  const [microphoneId,setMicrophoneId]=useState('')
  const [voiceProcessing,setVoiceProcessing]=useState(true)
  const [levels,setLevels]=useState<AudioLevels>({voice:1,clip:0.8})
  const [playingClip,setPlayingClip]=useState<string|null>(null)
  const audioMixer=useRef<RecordingAudioMixer|null>(null)
  const audioGeneration=useRef(0)
  const clipGeneration=useRef(0)
  const closeMixer=()=>{
    ++audioGeneration.current
    ++clipGeneration.current
    const old=audioMixer.current;audioMixer.current=null
    if(old)void old.close()
    setPlayingClip(null)
  }
  const stopDidactic=()=>{++clipGeneration.current;audioMixer.current?.stopClip();setPlayingClip(null)}
  useEffect(()=>()=>{++audioGeneration.current;const old=audioMixer.current;audioMixer.current=null;if(old)void old.close()},[projectId,user?.id])
  useEffect(()=>{audioMixer.current?.setLevels(levels)},[levels])
  // A lost microphone remains visible as a warning; the stable mixed track is not replaced.
  useEffect(()=>{if(includeVoice&&media.status.microphone==='idle'&&media.status.error?.includes('Microfone desconectado'))toast.error(media.status.error)},[media.status.microphone,media.status.error,includeVoice])
  const annotations = useAnnotations(0)

  const recorder = useStudioRecorder({
    canvases: canvasRefs.current,
    fps: config.fps,
    onError: (message) => toast.error(message),
  })

  /** Máquina de estados da finalização (P-15.1) */
  const [finalization, dispatchFinalization] = useReducer(finalizationReducer, finalizationInitial)

  /**
   * Bloqueia navegação enquanto grava/finaliza/salva.
   * A liberação só acontece quando a persistência real termina (estado 'saved')
   * ou quando o usuário decide sair mesmo assim (bypass explícito).
   */
  const [guardBypass, setGuardBypass] = useState(false)
  const navigationBlocked = shouldBlockNavigation(finalization.phase)
  const blockActive =
    (navigationBlocked || recorder.status === 'recording' || recorder.status === 'paused') &&
    !guardBypass

  const guard = useNavigationGuard(blockActive)
  const exitDialogOpen = guard.pending

  /**
   * Navegação interna iniciada dentro da página. Não consulta o guard
   * manualmente: o useBlocker do useNavigationGuard intercepta qualquer
   * navegação (interna ou externa) quando o bloqueio está ativo e o
   * diálogo de confirmação abre via guard.pending.
   */
  const attemptNavigation = (to: string) => {
    // Deixa o useBlocker do guard decidir: quando o bloqueio está ativo,
    // ele segura a navegação e o diálogo de confirmação abre (guard.pending).
    navigate(to)
  }

  const slides = useMemo<StudioSlide[]>(() => nativeDeck ? nativeDeck.frames.map((frame, position) => ({
    id: 'native-' + position, project: projectId, owner: user?.id ?? '', position, title: frame.title,
    notes: '', kind: 'imagem', created: '', updated: '',
  })) : storedSlides, [nativeDeck, storedSlides, projectId, user?.id])
  const activeAspect = config.activeAspect
  const frame: FrameConfig = config.frames[activeAspect]
  const activeSlide = slides[slideIndex] ?? null
  const brandName = settings?.brand_name || 'Raciocínio Vivo'

  /**
   * Saída forçada: interrompe os gravadores sem salvar e libera a navegação.
   * Chamado quando o usuário confirma "Sair e perder a gravação" no diálogo —
   * é a decisão explícita do usuário diante do risco de perda.
   */
  const forceExit = () => {
    setGuardBypass(true)
    const recorderStatus = recorder.status
    guard.confirm()
    // se a finalização ainda está em curso, ela continua em background,
    // mas o usuário decidiu sair mesmo assim (decisão explícita de abandono)
    if (recorderStatus === 'recording' || recorderStatus === 'paused') {
      void recorder.stop()
      dispatchFinalization({ type: 'RESET' })
    }
    navigate('/biblioteca')
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [proj, list, cfg] = await Promise.all([
        studioService.getProject(projectId),
        studioService.listSlides(projectId),
        studioService.getSettings(),
      ])
      setProject(proj)
      setSlides(list)
      setSettings(cfg)
      const persistedConfig = mergeConfig(proj.config)
      const localConfig = readLocalProjectConfig<StudioConfig>(proj.owner, projectId)
      setConfig(
        mergeConfig({
          ...persistedConfig,
          ...(localConfig ?? {}),
          frames: { ...persistedConfig.frames, ...(localConfig?.frames ?? {}) },
        }),
      )
      setPromptText(proj.prompt_text || '')
      const prefs = (
        proj.config as { prompt?: { fontSize?: number; speed?: number; mirrored?: boolean } }
      )?.prompt
      if (prefs?.fontSize) setPromptFontSize(prefs.fontSize)
      else if (cfg?.prompt_font_size) setPromptFontSize(cfg.prompt_font_size)
      if (prefs?.speed) setPromptSpeed(prefs.speed)
      else if (cfg?.prompt_speed) setPromptSpeed(cfg.prompt_speed)
      if (prefs?.mirrored) setPromptMirrored(true)
      setTakes(await listTakes(projectId))
      studioService.touchProject(projectId).catch(() => undefined)
    } catch (error) {
      toast.error(describeAuthError(error))
      navigate('/biblioteca')
    } finally {
      setLoading(false)
    }
  }, [navigate, projectId])

  useEffect(() => {
    load()
  }, [load])

  // Pré-carrega as imagens dos slides para desenhar no canvas
  useEffect(() => {
    const next: Record<string, HTMLImageElement> = {}
    storedSlides.forEach((slide) => {
      const url = slideImageUrl(slide)
      if (!url) return
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.src = url
      next[slide.id] = img
    })
    setImages(next)
  }, [storedSlides])

  useEffect(() => {
    if (!settings?.logo) {
      setLogoImg(null)
      return
    }
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = settingsLogoUrl(settings)
    img.onload = () => setLogoImg(img)
  }, [settings])

  useEffect(() => {
    if (!settings?.logo) return
  }, [settings])

  const persist = useCallback(
    (patch: Record<string, unknown>) => {
      if (!project) return
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => {
        studioService.updateProject(project.id, patch).catch(() => undefined)
      }, 800)
    },
    [project],
  )

  const updateConfig = (next: typeof config) => {
    setConfig(next)
    if (project) writeLocalProjectConfig(project.owner, project.id, next)
    persist({ config: next })
  }

  const patchFrame = (patch: Partial<FrameConfig>) => {
    updateConfig({
      ...config,
      frames: { ...config.frames, [activeAspect]: { ...frame, ...patch } },
    })
  }

  /** Substitui os frames informados (usado ao aplicar/importar um modelo de cena). */
  const applyFrames = (frames: Partial<Record<AspectKey, FrameConfig>>) => {
    updateConfig({
      ...config,
      frames: { ...config.frames, ...frames },
    })
  }

  const sources = useMemo(
    () => ({
      camera: includeCamera && media.status.camera==='granted' ? media.cameraVideoRef.current : null,
      screen: media.screenVideoRef.current,
      slideCanvas: nativeDeck?.liveCanvas ?? null,
      slideImage: nativeDeck ? (nativeDeck.frames[slideIndex]?.image ?? null) : activeSlide ? (images[activeSlide.id] ?? null) : null,
      slide:
        useScreen && media.status.screen === 'granted'
          ? ({ ...activeSlide, kind: 'tela' } as StudioSlide)
          : activeSlide,
    }),
    [
      activeSlide,
      images,
      nativeDeck,
      slideIndex,
      media.cameraVideoRef,
      media.screenVideoRef,
      includeCamera,
      media.status.camera,
      media.status.screen,
      useScreen,
    ],
  )

  const handleImport = async (files: FileList | null) => {
    if (!files?.length || nativeDeck || nativeBusy.current) return
    setImporting(true)
    try {
      let position = slides.length
      for (const file of Array.from(files)) {
        setImportStatus(`Importando ${file.name}…`)
        const imported = await importFile(file, setImportStatus)
        for (const item of imported) {
          const created = await studioService.createSlide({
            projectId,
            title: item.title,
            blob: item.blob,
            kind: item.kind,
            position,
          })
          position += 1
          setSlides((prev) => [...prev, created])
        }
      }
      toast.success('Apresentação importada.')
    } catch (error) {
      toast.error((error as Error)?.message || 'Falha ao importar o arquivo.')
    } finally {
      setImporting(false)
      setImportStatus('')
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  // Atalho de teclado: Esc fecha o diálogo de saída quando aberto
  useEffect(() => {
    if (!exitDialogOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') guard.cancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [exitDialogOpen])

  const removeSlide = async (slide: StudioSlide) => {
    try {
      await studioService.deleteSlide(slide.id)
      setSlides((prev) => prev.filter((s) => s.id !== slide.id))
      setSlideIndex((prev) => Math.max(0, Math.min(prev, slides.length - 2)))
      annotations.setStrokes((prev) => prev.filter((s) => s.slideIndex !== slides.indexOf(slide)))
      toast.success('Slide removido.')
    } catch (error) {
      toast.error(describeAuthError(error))
    }
  }

  const startRecording = async () => {
    if(nativeDeck && nativeFailed.current){toast.error('Recarregue a apresentação antes de gravar.');return}
    if (nativeBusy.current || importing || startLockRef.current || busy || blockActive || recorder.status !== 'idle') return
    startLockRef.current = true
    setStarting(true)
    requestedOutputsRef.current = recordingOutputs(outputMode)
    setRecoveryClosed(false)
    setRecoveryAvailable(false)
    retryableRef.current = []
    lastResultsRef.current = []
    unrecoverableCountRef.current = 0
    savedResultsRef.current = []
    closeMixer()
    const generation=audioGeneration.current
    try {
      // Resume Web Audio directly from the record gesture, before permission dialogs.
      const hasClips=Boolean(nativeDeck?.audioClips.size)
      if(includeVoice||hasClips){
        const context=new AudioContext()
        const mixer=createAudioMixer(context,{levels,hasClips,onClipEnd:()=>setPlayingClip(null)})
        audioMixer.current=mixer
        await mixer.resume()
        if(!mixer.track)throw Error('O navegador não disponibilizou a faixa de áudio.')
      }
      if(generation!==audioGeneration.current)return
      if(includeCamera&&!media.cameraStreamRef.current?.getVideoTracks().some(t=>t.readyState==='live')){
        if(!await media.requestCamera())throw Error('Autorize a câmera ou desmarque sua inclusão.')
        await new Promise(resolve=>setTimeout(resolve,300))
      }
      if(generation!==audioGeneration.current)return
      if(includeVoice&&!media.microphoneStreamRef.current?.getAudioTracks().some(t=>t.readyState==='live')){
        if(!await media.requestMicrophone(microphoneId,voiceProcessing))throw Error('Autorize o microfone ou desmarque sua inclusão.')
      }
      if(generation!==audioGeneration.current)return
      if(includeVoice){
        const stream=media.microphoneStreamRef.current
        if(!stream?.getAudioTracks().some(t=>t.readyState==='live'))throw Error('Microfone não está ativo.')
        audioMixer.current?.attachVoice(stream)
      }
      setMediaTick(t=>t+1)
    }catch(error){
      if(generation!==audioGeneration.current)return
      closeMixer();startLockRef.current=false;setStarting(false)
      toast.error((error as Error).message||'Não foi possível preparar as fontes de mídia.')
      return
    }
    setResults([])
    if (config.countdown > 0) {
      setCountdown(config.countdown)
    } else {
      beginRecording()
    }
  }

  const beginRecording = () => {
    if (!startLockRef.current) return
    setCountdown(null)
    setStarting(false)
    startLockRef.current = false
    if(includeVoice&&!media.microphoneStreamRef.current?.getAudioTracks().some(t=>t.readyState==='live')){
      closeMixer();toast.error('Microfone desconectado antes da gravação.');return
    }
    const audio = audioMixer.current?.track??null
    if((includeVoice||nativeDeck?.audioClips.size)&&(!audio||audio.readyState!=='live')){
      closeMixer();toast.error('Faixa de áudio indisponível. Prepare a gravação novamente.');return
    }
    setGuardBypass(false)
    dispatchFinalization({ type: 'START' })
    const started = recorder.start(requestedOutputsRef.current, audio)
    if (!started) {
      // nenhum gravador iniciou: volta ao repouso e libera a navegação
      closeMixer()
      dispatchFinalization({ type: 'RESET' })
      toast.error('Não foi possível iniciar o MediaRecorder neste navegador.')
    }
  }

  useEffect(() => {
    if (countdown === null) return
    if (countdown === 0) {
      beginRecording()
      return
    }
    const timer = window.setTimeout(
      () => setCountdown((value) => (value === null ? null : value - 1)),
      1000,
    )
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown])

  const captureThumbnail = async () => {
    const canvas = canvasRefs.current[requestedOutputsRef.current[0] ?? '16:9']
    if (!canvas) return null
    return new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.8)
    })
  }

  /**
   * Persiste UM formato no IndexedDB — id próprio (projectId + formato +
   * timestamp + aleatório), nunca sobrescreve uma tomada anterior.
   *
   * P-6.2: chamado pela finalização inicial e pela nova tentativa de
   * persistência ("Tentar salvar novamente"); em ambos os caminhos é a
   * MESMA função, com o MESMO contrato — resolve = confirmado no IndexedDB.
   * A simulação dev-only (shouldFailPersist) falha no MESMO estágio
   * 'storage' de uma falha real; em produção sempre devolve false.
   */
  const persistTake = async (result: RecordingResult) => {
    if (shouldFailPersist(result.aspect)) {
      throw new Error('Simulação dev-only: armazenamento local recusou o arquivo.')
    }
    if (!result.blob || result.bytes === 0) {
      throw new Error('Sem dados de vídeo para salvar.')
    }
    const filename = takeFilename(project?.title || 'aula', result.aspect, result.mimeType)
    const id = `${projectId}-${result.aspect.replace(':', 'x')}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}`
    await saveTake({
      id,
      projectId,
      aspect: result.aspect,
      filename,
      mimeType: result.mimeType,
      bytes: result.bytes,
      durationMs: result.durationMs,
      createdAt: Date.now(),
      blob: result.blob,
    })
    await studioService
      .createTake?.({
        projectId,
        aspect: result.aspect,
        filename,
        mimeType: result.mimeType,
        bytes: result.bytes,
        durationMs: result.durationMs,
      })
      .catch(() => undefined)
    savedResultsRef.current.push({ ...result, filename })
  }

  /**
   * Finalização segura (P-15.1): para os gravadores, espera os eventos stop,
   * verifica os blobs e persiste cada formato individualmente no IndexedDB.
   * O estado 'saving' só vira 'saved' depois da confirmação do saveTake —
   * o evento stop, por si só, NÃO é tratado como confirmação de persistência.
   *
   * P-6.2: roda UMA ÚNICA vez por tomada. Os resultados (blobs em memória)
   * ficam guardados em lastResultsRef para o recovery — "Tentar novamente"
   * NUNCA re-executa esta função (ver recoverFailedAspects).
   */
  const finishRecording = async () => {
    stopDidactic()
    setBusy(true)
    dispatchFinalization({ type: 'FINALIZING' })
    try {
      const outcome = await runFinalization(
        {
          aspects: requestedOutputsRef.current,
          // P-6.2: captura TODOS os resultados com blob (inclusive os de
          // formatos que falharam só no storage) para o recovery
          stopRecorders: async () => {
            const all = await recorder.stop()
            closeMixer()
            lastResultsRef.current = all.slice()
            return all
          },
          persist: persistTake,
        },
        dispatchFinalization,
      )

      // P-6.2: calcula o plano de recovery — quantas falhas são
      // IRRECUPERÁVEIS (sem blob: captura/finalização) e quais têm o Blob
      // original ainda disponível (falha de persistência = retry possível).
      const plan = recoveryPlan(outcome.failed, lastResultsRef.current)
      unrecoverableCountRef.current = plan.unrecoverable.length
      retryableRef.current = plan.retryable
      setRecoveryAvailable(plan.retryable.length > 0)

      setResults(savedResultsRef.current)
      setTakes(await listTakes(projectId))
      savedResultsRef.current = []

      const allSaved = outcome.failed.length === 0
      if (allSaved) {
        // Native authored presentation frames must never be uploaded as a project thumbnail.
        const thumb = nativeDeck ? null : await captureThumbnail()
        if (thumb && project) {
          const form = new FormData()
          form.append('thumbnail', thumb, 'capa.jpg')
          form.append('status', 'gravado')
          const updated = await studioService.updateProject(
            project.id,
            form as unknown as Record<string, unknown>,
          )
          setProject(updated)
        } else if (project) {
          await studioService.updateProject(project.id, { status: 'gravado' })
        }
        toast.success('Gravação concluída e salva neste navegador. Baixe os arquivos abaixo.')
      } else if (outcome.saved.length > 0) {
        const failedList = outcome.failed.map((f) => f.aspect).join(' e ')
        toast.error(
          `A gravação ${failedList} falhou, mas o formato ${outcome.saved.join(' e ')} foi salvo neste navegador. Conclusão parcial: o arquivo válido foi preservado.`,
        )
      } else {
        toast.error(
          `Nenhum formato pôde ser salvo: ${outcome.failed
            .map((f) => failureMessageFor(f))
            .join(' ')} O que estava em memória foi perdido.`,
        )
      }
    } catch (error) {
      // Erro fora do fluxo de runFinalization (ex.: listTakes/thumbnail): garante
      // fase TERMINAL — nunca deixa a finalização presa em 'finalizing'.
      const message = (error as Error)?.message || 'Falha ao finalizar a gravação.'
      dispatchFinalization({ type: 'SAVE_FAILED' })
      toast.error(`Falha ao concluir a gravação: ${message}`)
    } finally {
      closeMixer()
      setBusy(false)
    }
  }

  /**
   * P-6.2 — "Tentar novamente" após conclusão parcial. NUNCA re-executa
   * finishRecording (os MediaRecorder já estão encerrados e os buffers
   * consumidos — re-finalizar marcaria os DOIS formatos como "não produziu
   * dados" e esvaziaria a lista de downloads, a lacuna do cenário 8).
   *
   * A nova tentativa opera APENAS sobre a persistência dos formatos cujo
   * Blob original ainda está disponível e íntegro (falha no estágio
   * 'storage'). Os formatos já salvos não são tocados; cada retry gera id
   * PRÓPRIO (persistTake), nunca sobrescrevendo uma tomada anterior.
   */
  const retryPersist = async () => {
    const retryable = retryableRef.current
    if (!retryable.length) return
    setBusy(true)
    try {
      const outcome = await runPersistRetry(
        { retryable, persist: persistTake, otherFailures: unrecoverableCountRef.current },
        dispatchFinalization,
      )
      // merge: os downloads já confirmados permanecem — o retry NUNCA esvazia
      setResults((prev) => {
        const merged = [...prev]
        for (const item of savedResultsRef.current) {
          if (!merged.some((m) => m.aspect === item.aspect && m.filename === item.filename)) {
            merged.push(item)
          }
        }
        return merged
      })
      savedResultsRef.current = []
      setTakes(await listTakes(projectId))
      if (outcome.failed.length === 0 && unrecoverableCountRef.current === 0) {
        toast.success(
          `Formato ${outcome.saved.join(' e ')} salvo neste navegador após nova tentativa.`,
        )
      } else if (outcome.failed.length > 0) {
        toast.error(
          `Ainda não foi possível salvar ${outcome.failed
            .map((f) => f.aspect)
            .join(
              ' e ',
            )}: nova tentativa de salvamento falhou. Os formatos já salvos continuam disponíveis para download.`,
        )
      }
    } catch (error) {
      const message = (error as Error)?.message || 'Falha ao salvar novamente.'
      dispatchFinalization({ type: 'PARTIAL' })
      toast.error(`Nova tentativa de salvamento falhou: ${message}`)
    } finally {
      setBusy(false)
    }
  }

  /**
   * P-6.2 — "Iniciar nova gravação": usado quando o formato falho NÃO tem
   * dados recuperáveis (falha de captura/gravação ou de finalização). Limpa
   * o estado de recuperação SEM tocar em nenhum arquivo já persistido —
   * a nova gravação cria tomadas com ids próprios.
   */
  const startNewAfterFailure = () => {
    setRecoveryClosed(true)
    setRecoveryAvailable(false)
    retryableRef.current = []
    lastResultsRef.current = []
    unrecoverableCountRef.current = 0
    savedResultsRef.current = []
    dispatchFinalization({ type: 'RESET' })
    setGuardBypass(false)
  }

  const downloadAll = () => {
    results.forEach((result, index) => {
      window.setTimeout(() => downloadBlob(result.blob, result.filename), index * 400)
    })
  }

  const removeTake = async (take: StoredTakeMeta) => {
    await deleteTake(take.id)
    setTakes((prev) => prev.filter((t) => t.id !== take.id))
    toast.success('Tomada removida do navegador.')
  }

  const annotationPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
      pressure: event.pressure > 0 ? event.pressure : 0.5,
    }
  }

  const loadNative = async () => {
    if (nativeBusy.current || importing || starting || countdown !== null || blockActive || busy || recorder.status !== 'idle') return
    if (annotations.strokes.length) { setNativeError('Limpe as anotações atuais antes de trocar a fonte de slides.'); return }
    const document = authoring.docs.find(d => d.id === nativeId)
    if (!document || !user?.id) return
    const generation = nativeGeneration.current
    nativeBusy.current = true
    setNativeLoading(true); setNativeError(''); setNativeProgress('Validando apresentação…')
    try {
      const library = createLibrary()
      const candidate = await prepareNativeRecording(document, id => library.get(user.id, id), (done,total) => {
        if (generation === nativeGeneration.current) setNativeProgress(`Preparando ${done}/${total} quadros…`)
      })
      if (generation !== nativeGeneration.current) {candidate.dispose(); return}
      closeMixer()
      nativeCurrent.current?.dispose()
      nativeCurrent.current = candidate
      nativeFailed.current = false
      setNativeSource({deck:candidate,owner:user.id,project:projectId}); setUseScreen(false); setSlideIndex(0); annotations.setActiveSlide(0)
    } catch(error) {
      if(generation === nativeGeneration.current) setNativeError((error as Error).message || 'Não foi possível preparar a apresentação.')
    } finally {
      if(generation === nativeGeneration.current){nativeBusy.current=false;setNativeLoading(false);setNativeProgress('')}
    }
  }
  const restoreStored = () => {
    if (nativeBusy.current || starting || countdown !== null || blockActive || busy || recorder.status !== 'idle') return
    if (annotations.strokes.length) {setNativeError('Limpe as anotações atuais antes de trocar a fonte de slides.');return}
    closeMixer()
    nativeCurrent.current?.dispose(); nativeCurrent.current = null
    nativeFailed.current = false
    setNativeSource(null); setNativeError(''); setSlideIndex(0); annotations.setActiveSlide(0)
  }
  const goToSlide = (index: number) => {
    if (index < 0 || index >= slides.length) return
    if(nativeDeck && nativeFailed.current)return
    if(index!==slideIndex)stopDidactic()
    try {nativeDeck?.playback.select(index,performance.now())}
    catch(error){reportNativeFailure(error);return}
    setSlideIndex(index)
    annotations.setActiveSlide(index)
  }

  // Native frames already expand each reveal into one navigable step.
  const handleRecordingKey = useEffectEvent((event: KeyboardEvent) => {
    if (!nativeDeck || useScreen || exitDialogOpen || nativeLoading || event.defaultPrevented) return
    if (!canHandlePresenterKey(event) || document.querySelector('[role="dialog"],[role="listbox"]')) return
    const mapping = readPresenterMapping()
    const command = commandForKey(event.key, mapping) ?? commandForKey(event.code, mapping)
    if (command !== 'next' && command !== 'previous' && command !== 'reveal') return
    event.preventDefault()
    goToSlide(slideIndex + (command === 'previous' ? -1 : 1))
  })
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => handleRecordingKey(event)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const playDidactic=async(id:string)=>{
    const blob=nativeDeck?.audioClips.get(id)
    if(!blob||!nativeDeck?.visibleAudio(slideIndex).some(clip=>clip.id===id)||starting||countdown!==null||busy||recorder.status==='processing'||recorder.status==='paused')return
    if(playingClip===id){stopDidactic();return}
    audioMixer.current?.stopClip()
    const clipToken=++clipGeneration.current
    try{
      let mixer=audioMixer.current
      if(!mixer){
        if(recorder.status==='recording')throw Error('Mixer da tomada indisponível.')
        mixer=createAudioMixer(new AudioContext(),{levels,hasClips:true,onClipEnd:()=>setPlayingClip(null)})
        audioMixer.current=mixer
      }
      const generation=audioGeneration.current
      setPlayingClip(id)
      await mixer.resume()
      if(generation!==audioGeneration.current||clipToken!==clipGeneration.current||mixer!==audioMixer.current)return
      const played=await mixer.playClip(blob)
      if(!played&&generation===audioGeneration.current&&clipToken===clipGeneration.current)setPlayingClip(current=>current===id?null:current)
    }catch(error){if(clipToken===clipGeneration.current){setPlayingClip(null);toast.error((error as Error).message||'Não foi possível reproduzir o áudio.')}}
  }
  const controlNativeTissue = (id:string,action:EdemaAction) => {
    if(nativeFailed.current)return
    try {if(nativeDeck?.playback.controlTissue(id,action,performance.now()))refreshNativeControls(v=>v+1)}
    catch(error){reportNativeFailure(error)}
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-brand-gold" /> Abrindo o estúdio…
        </div>
      </div>
    )
  }

  const recording = recorder.status === 'recording' || recorder.status === 'paused'
  const locked = media.status.camera==='requesting' || media.status.microphone==='requesting' || nativeLoading || importing || starting || countdown !== null || recording || busy || blockActive || recorder.status === 'processing'

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-5">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,image/png,image/jpeg,image/webp"
        multiple
        className="hidden"
        onChange={(e) => handleImport(e.target.files)}
      />
      {/* vídeos ocultos que alimentam o canvas */}
      <video ref={media.cameraVideoRef} className="hidden" playsInline muted />
      <video ref={media.screenVideoRef} className="hidden" playsInline muted />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => attemptNavigation('/biblioteca')}
            aria-label="Voltar"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <Input
              value={project?.title || ''}
              onChange={(e) => {
                const title = e.target.value
                setProject((prev) => (prev ? { ...prev, title } : prev))
                persist({ title })
              }}
              className="h-8 w-full max-w-md border-transparent bg-transparent px-1 font-display text-lg font-semibold hover:border-input focus-visible:border-input"
            />
            <p className="px-1 text-[11px] text-muted-foreground">
              {slides.length} slide(s) ·{' '}
              {activeSlide ? `slide ${slideIndex + 1}` : 'sem apresentação'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
              media.status.camera === 'granted'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-secondary text-muted-foreground'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            {media.status.camera === 'granted' ? 'Câmera ativa' : 'Câmera desligada'}
          </span>
          <span
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
              media.status.microphone === 'granted'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-secondary text-muted-foreground'
            }`}
          >
            <Mic className="h-3.5 w-3.5" />
            {media.status.microphone === 'granted' ? 'Microfone ativo' : 'Microfone desligado'}
          </span>
          <Select
            value={activeAspect}
            onValueChange={(value) => { if (!recording) updateConfig({ ...config, activeAspect: value as AspectKey }) }}
          >
            <SelectTrigger className="h-8 w-[132px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="16:9">Horizontal 16:9</SelectItem>
              <SelectItem value="9:16">Vertical 9:16</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            disabled={nativeLoading}
            onClick={() => setUseScreen((v) => !v)}
          >
            <MonitorUp className="h-4 w-4" />
            {useScreen ? 'Tela na aula' : 'Compartilhar tela'}
          </Button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-3">
        <div>
          <p className="text-sm font-semibold text-[#344E43]">Estúdio de gravação</p>
          <p className="text-xs text-muted-foreground">Escolha a saída e prepare a composição da aula.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="rv-output-mode" className="text-xs">Arquivos de saída</Label>
          <Select value={outputMode} disabled={locked} onValueChange={(v) => setOutputMode(v as RecordingOutputMode)}>
            <SelectTrigger id="rv-output-mode" className="h-9 w-48 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="both">Horizontal + vertical</SelectItem>
              <SelectItem value="horizontal">Somente horizontal</SelectItem>
              <SelectItem value="vertical">Somente vertical</SelectItem>
            </SelectContent>
          </Select>
          <Button variant={focusMode ? 'default' : 'outline'} size="sm" aria-pressed={focusMode} onClick={() => setFocusMode(v => !v)}>
            {focusMode ? 'Voltar à edição' : 'Modo gravação'}
          </Button>
        </div>
      </div>
      <div className={`mt-4 grid gap-4 ${focusMode ? 'grid-cols-1' : 'xl:grid-cols-[minmax(0,1fr)_380px]'}`}>
        <div className="space-y-3">
          {/* Barra de mídia e gravação */}
          <div className="rv-card flex flex-wrap items-center gap-2 p-3">
            <Button size="sm" variant="outline" className="gap-2" disabled={locked||!includeCamera||media.status.camera==='requesting'} onClick={()=>media.status.camera==='granted'?media.stopCamera():void media.requestCamera()}>
              <Camera className="h-4 w-4" /> {media.status.camera==='granted'?'Desligar câmera':'Ativar câmera'}
            </Button>
            <Button size="sm" variant="outline" className="gap-2" disabled={locked||!includeVoice||media.status.microphone==='requesting'} onClick={()=>media.status.microphone==='granted'?media.stopMicrophone():void media.requestMicrophone(microphoneId,voiceProcessing)}>
              <Mic className="h-4 w-4" /> {media.status.microphone==='granted'?'Desligar microfone':'Ativar microfone'}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-2"
              onClick={async () => {
                if (media.status.screen === 'granted') {
                  media.stopScreen()
                  setUseScreen(false)
                } else {
                  const stream = await media.requestScreen()
                  if (stream) setUseScreen(true)
                }
              }}
            >
              <MonitorUp className="h-4 w-4" />
              {media.status.screen === 'granted' ? 'Parar tela' : 'Compartilhar tela'}
            </Button>

            <div className="mx-1 h-6 w-px bg-border" />

            {!recording ? (
              <Button
                size="sm"
                className="gap-2 bg-[#B8892F] text-white hover:bg-[#a67a27]"
                onClick={startRecording}
                disabled={locked}
              >
                <CircleDot className="h-4 w-4" /> {starting ? 'Preparando…' : 'Gravar'}
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-2"
                  onClick={() =>
                    recorder.status === 'paused' ? recorder.resume() : (stopDidactic(),recorder.pause())
                  }
                >
                  {recorder.status === 'paused' ? (
                    <Play className="h-4 w-4" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                  {recorder.status === 'paused' ? 'Retomar' : 'Pausar'}
                </Button>
                <Button
                  size="sm"
                  className="gap-2 bg-[#8E2F2F] text-white hover:bg-[#7c2828]"
                  onClick={finishRecording}
                  disabled={busy}
                >
                  <Square className="h-4 w-4" /> Parar
                </Button>
              </>
            )}

            <div className="flex items-center gap-2 text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  recorder.status === 'recording'
                    ? 'animate-pulse-rec bg-red-500'
                    : recorder.status === 'paused'
                      ? 'bg-amber-500'
                      : 'bg-muted-foreground/40'
                }`}
              />
              <span className="font-mono tabular-nums text-foreground">
                {formatDuration(recorder.elapsed)}
              </span>
              <span className="text-muted-foreground">
                {recorder.status === 'recording'
                  ? `gravando ${requestedOutputsRef.current.join(' + ')}`
                  : recorder.status === 'paused'
                    ? 'pausado'
                    : 'pronto para gravar'}
              </span>
            </div>

            <RecordingStatusBadge
              state={finalization}
              elapsed={recorder.elapsed}
              onDiscardFailure={() => {
                dispatchFinalization({ type: 'RESET' })
                setGuardBypass(false)
              }}
              onRetry={() => void retryPersist()}
              onNewRecording={startNewAfterFailure}
              retryAllowed={recoveryAvailable && !recoveryClosed}
            />
            <AspectStatusBadges
              status={recorder.aspectStatus}
              persisted={{
                '16:9': finalization.saved.includes('16:9'),
                '9:16': finalization.saved.includes('9:16'),
              }}
            />

            {media.status.microphone === 'granted' ? (
              <div className="ml-auto flex items-center gap-2">
                <Volume2 className="h-3.5 w-3.5 text-muted-foreground" />
                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-brand-gold transition-all"
                    style={{ width: `${media.status.audioLevel}%` }}
                  />
                </div>
              </div>
            ) : null}
          </div>

          <section className="rv-card space-y-3 p-3" aria-label="Áudio e fontes de mídia">
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-2"><input type="checkbox" checked={includeCamera} disabled={locked} onChange={e=>{setIncludeCamera(e.target.checked);if(!e.target.checked)media.stopCamera()}}/> Incluir câmera</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={includeVoice} disabled={locked} onChange={e=>{setIncludeVoice(e.target.checked);if(!e.target.checked)media.stopMicrophone()}}/> Incluir microfone</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={voiceProcessing} disabled={locked||!includeVoice} onChange={e=>{setVoiceProcessing(e.target.checked);media.stopMicrophone()}}/> Processamento de voz</label>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-xs">Microfone
                <select className="block w-full rounded border bg-background p-2" value={microphoneId} disabled={locked||!includeVoice||media.status.microphone==='requesting'} onChange={e=>{setMicrophoneId(e.target.value);media.stopMicrophone()}}>
                  <option value="">Padrão do sistema</option>
                  {media.microphones.filter(d=>d.deviceId).map((d,i)=><option key={d.deviceId} value={d.deviceId}>{d.label||`Microfone ${i+1}`}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs">Voz: {Math.round(levels.voice*100)}%
                <input className="block w-full" type="range" min="0" max="100" value={Math.round(levels.voice*100)} onChange={e=>setLevels(p=>({...p,voice:Number(e.target.value)/100}))}/>
              </label>
              <label className="space-y-1 text-xs">Áudio didático: {Math.round(levels.clip*100)}%
                <input className="block w-full" type="range" min="0" max="100" value={Math.round(levels.clip*100)} onChange={e=>setLevels(p=>({...p,clip:Number(e.target.value)/100}))}/>
              </label>
            </div>
            {media.status.clipping&&<p role="alert" className="text-xs text-destructive">Sinal do microfone muito alto. Reduza o ganho físico do dispositivo.</p>}
            {nativeDeck?.visibleAudio(slideIndex).map(clip=><div key={clip.id} className="flex items-center justify-between gap-2 text-sm"><span>{clip.title}</span><Button size="sm" variant="outline" disabled={starting||countdown!==null||busy||recorder.status==='paused'||recorder.status==='processing'} onClick={()=>void playDidactic(clip.id)}>{playingClip===clip.id?'Parar':'Reproduzir'}</Button></div>)}
            {Boolean(nativeDeck?.audioClips.size)&&<p className="text-xs text-muted-foreground">Use fones de ouvido para evitar que o microfone recapture os sons didáticos. O processamento de voz não é aplicado aos arquivos de áudio.</p>}
            {!includeCamera&&!includeVoice&&!nativeDeck?.audioClips.size&&<p className="text-xs text-muted-foreground">Gravação sem câmera e sem áudio.</p>}
          </section>

          {countdown !== null ? (
            <div className="rounded-lg border border-brand-gold/50 bg-brand-gold/10 px-4 py-2 text-sm font-medium text-foreground">
              <div className="flex items-center justify-between gap-2">
                <span>Gravando em {countdown}…</span>
                <Button size="sm" variant="outline" onClick={() => { startLockRef.current = false; closeMixer(); setStarting(false); setCountdown(null) }}>Cancelar</Button>
              </div>
            </div>
          ) : null}
          {media.status.error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2 text-xs text-destructive">
              {media.status.error}
            </div>
          ) : null}

          {/* Os dois canvases continuam montados: mudar a interface não interrompe a captura. */}
          <div className={`grid gap-3 ${focusMode && outputMode === 'vertical' ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.62fr)]' : 'lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]'}`}>
            <StageFrame
              aspect="16:9"
              frame={config.frames['16:9']}
              quality={config.quality}
              sources={sources}
              active={activeAspect === '16:9'}
              onActivate={() => { if (!recording) updateConfig({ ...config, activeAspect: '16:9' }) }}
              onFrameChange={(patch) => {
                if (recording) return
                updateConfig({
                  ...config,
                  frames: { ...config.frames, '16:9': { ...config.frames['16:9'], ...patch } },
                })
              }}
              strokes={annotations.strokes}
              slideIndex={slideIndex}
              annotationTool={annotations.tool}
              showAnnotations={config.showAnnotationsInRecording}
              promptText={promptText}
              promptFontSize={promptFontSize}
              promptMirrored={promptMirrored}
              showPrompt={config.frames['16:9'].prompt.visible}
              showWatermark={config.showWatermark}
              brandName={brandName}
              logo={logoImg}
              dragEnabled={!annotations.tool}
              selectedLayer={activeAspect === '16:9' ? selectedLayer : null}
              onSelectLayer={setSelectedLayer}
              editingLocked={recording}
              canvasRef={(node) => {
                canvasRefs.current['16:9'] = node
              }}
              onAnnotateStart={annotations.begin}
              onAnnotateMove={annotations.extend}
              onAnnotateEnd={annotations.end}
            />
            <StageFrame
              aspect="9:16"
              frame={config.frames['9:16']}
              quality={config.quality}
              sources={sources}
              active={activeAspect === '9:16'}
              onActivate={() => { if (!recording) updateConfig({ ...config, activeAspect: '9:16' }) }}
              onFrameChange={(patch) => {
                if (recording) return
                updateConfig({
                  ...config,
                  frames: { ...config.frames, '9:16': { ...config.frames['9:16'], ...patch } },
                })
              }}
              strokes={annotations.strokes}
              slideIndex={slideIndex}
              annotationTool={annotations.tool}
              showAnnotations={config.showAnnotationsInRecording}
              promptText={promptText}
              promptFontSize={promptFontSize}
              promptMirrored={promptMirrored}
              showPrompt={config.frames['9:16'].prompt.visible}
              showWatermark={config.showWatermark}
              brandName={brandName}
              logo={logoImg}
              dragEnabled={!annotations.tool}
              selectedLayer={activeAspect === '9:16' ? selectedLayer : null}
              onSelectLayer={setSelectedLayer}
              editingLocked={recording}
              canvasRef={(node) => {
                canvasRefs.current['9:16'] = node
              }}
              onAnnotateStart={annotations.begin}
              onAnnotateMove={annotations.extend}
              onAnnotateEnd={annotations.end}
            />
          </div>

          {/* Controles de aula acessíveis sem abrir o editor de cenas. */}
          <section className="rv-card space-y-3 p-3" aria-label="Controles rápidos de aula">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" disabled={slideIndex <= 0} onClick={() => goToSlide(slideIndex - 1)}>Anterior</Button>
                <span className="text-xs tabular-nums text-muted-foreground">{slides.length ? `${slideIndex + 1} / ${slides.length}` : 'Sem slides'}</span>
                <Button variant="outline" size="sm" disabled={slideIndex >= slides.length - 1} onClick={() => goToSlide(slideIndex + 1)}>Próximo</Button>
              </div>
              <span className="text-xs text-muted-foreground">Aplicar composição nos dois quadros</span>
            </div>
            {nativeDeck && !(useScreen && media.status.screen === 'granted') && (
              <div className="space-y-2" aria-label="Controles de apresentação dinâmica">
                {nativeDeck.playback.hasMotion() && <Button size="sm" variant="outline" onClick={()=>{if(nativeFailed.current)return;try{nativeDeck.playback.replay(performance.now())}catch(error){reportNativeFailure(error)}}}>Reproduzir entradas do quadro</Button>}
                {nativeDeck.playback.controls().map(control=>(
                  <div key={control.id} className="rounded border p-2">
                    <p className="mb-1 text-xs font-semibold">{control.title}</p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant={control.edema?'default':'outline'} aria-pressed={control.edema} onClick={()=>controlNativeTissue(control.id,'edema')}>Com edema</Button>
                      <Button size="sm" variant={!control.edema?'default':'outline'} aria-pressed={!control.edema} onClick={()=>controlNativeTissue(control.id,'normal')}>Sem edema</Button>
                      <Button size="sm" variant="outline" aria-pressed={control.pressed} onClick={()=>controlNativeTissue(control.id,control.pressed?'release':'press')}>{control.pressed?'Retirar o dedo':'Comprimir tecido'}</Button>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">Modelo qualitativo, sem graduação clínica. A simulação entra no vídeo; estes controles não.</p>
                  </div>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              {BUILT_IN_SCENES.map((preset) => (
                <Button key={preset.name} variant="outline" className="h-auto min-h-11 whitespace-normal text-xs" onClick={() => { applyFrames(structuredClone(preset.frames)); setSelectedLayer(null) }}>{preset.name}</Button>
              ))}
            </div>
          </section>
          {/* Anotações */}
          <div className="rv-card flex flex-wrap items-center gap-2 p-2.5">
            <span className="rv-label ml-1 mr-1">Anotações</span>
            {[
              { key: 'caneta' as const, icon: PenLine, label: 'Caneta' },
              { key: 'marca-texto' as const, icon: Highlighter, label: 'Marca-texto' },
              { key: 'borracha' as const, icon: Eraser, label: 'Borracha' },
            ].map((item) => (
              <Button
                key={item.key}
                size="sm"
                variant={annotations.tool === item.key ? 'default' : 'outline'}
                className="gap-1.5"
                onClick={() => annotations.setTool(annotations.tool === item.key ? null : item.key)}
              >
                <item.icon className="h-3.5 w-3.5" /> {item.label}
              </Button>
            ))}
            <div className="mx-1 h-6 w-px bg-border" />
            {ANNOTATION_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => annotations.setColor(color)}
                className="h-6 w-6 rounded-full border-2"
                style={{
                  backgroundColor: color,
                  borderColor: annotations.color === color ? '#22262B' : 'transparent',
                }}
                aria-label={`Cor ${color}`}
              />
            ))}
            <div className="mx-1 h-6 w-px bg-border" />
            <Button size="sm" variant="ghost" className="gap-1.5" onClick={annotations.undo}>
              <Undo2 className="h-3.5 w-3.5" /> Desfazer
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-muted-foreground"
              onClick={annotations.clearSlide}
            >
              Limpar slide
            </Button>
            <div className="ml-auto flex items-center gap-2 pr-1">
              <span className="text-[11px] text-muted-foreground">Gravar anotações</span>
              <Switch
                checked={config.showAnnotationsInRecording}
                onCheckedChange={(v) => updateConfig({ ...config, showAnnotationsInRecording: v })}
              />
            </div>
          </div>

          {/* Resultados */}
          {results.length ? (
            <div className="rv-card p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold">
                  {finalization.failed.length === 0 ? 'Gravação pronta' : 'Gravação concluída parcialmente'}
                </h2>
                <Button size="sm" className="gap-2" onClick={downloadAll}>
                  <Download className="h-4 w-4" />{' '}
                  {results.length === 2
                    ? 'Baixar os dois arquivos'
                    : `Baixar ${results.length === 1 ? 'o arquivo' : 'os arquivos'} salvo${
                        results.length === 1 ? '' : 's'
                      }`}
                </Button>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {results.map((result) => (
                  <div key={result.aspect} className="rounded-lg border bg-secondary/40 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">{result.aspect}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {formatDuration(result.durationMs)} · {formatBytes(result.bytes)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-[11px] text-muted-foreground">
                      {result.filename}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-2 w-full gap-1.5"
                      onClick={() => downloadBlob(result.blob, result.filename)}
                    >
                      <Download className="h-3.5 w-3.5" /> Baixar{' '}
                      {result.mimeType.includes('mp4') ? 'MP4' : 'WebM'}
                    </Button>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Os arquivos também ficaram guardados neste navegador (abaixo) — nenhum vídeo foi
                enviado ao servidor.
              </p>
              {/* P-6.2: recuperação pós-falha — nunca re-finaliza os gravadores */}
              {!finalization.failed.length ? null : (
                <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                  <p className="text-xs font-medium text-destructive">
                    {finalization.failed.map((f) => `${aspectLabel(f.aspect)} falhou`).join(' · ')}:
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {finalization.failed.map((f) => failureMessageFor(f)).join(' ')}
                    {recoveryAvailable
                      ? ' O arquivo desta tomada ainda está disponível — você pode tentar salvá-lo novamente sem afetar os formatos já salvos.'
                      : ' Não há como recuperar este vídeo — inicie uma nova gravação. Os formatos já salvos continuam disponíveis para download.'}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {recoveryAvailable && !recoveryClosed ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5"
                        disabled={busy}
                        onClick={() => void retryPersist()}
                      >
                        <Save className="h-3.5 w-3.5" /> Tentar salvar novamente
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={startNewAfterFailure}
                    >
                      <CircleDot className="h-3.5 w-3.5" /> Iniciar nova gravação
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {/* Tomadas locais */}
          {takes.length ? (
            <div className="rv-card p-4">
              <h2 className="font-display text-sm font-semibold">Tomadas neste navegador</h2>
              <ul className="mt-2 divide-y">
                {takes.map((take) => (
                  <li key={take.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{take.filename}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {take.aspect} · {formatDuration(take.durationMs)} ·{' '}
                        {formatBytes(take.bytes)} ·{' '}
                        {new Date(take.createdAt).toLocaleString('pt-BR')}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5"
                        onClick={async () => {
                          const { getTakeBlob } = await import('@/lib/studio/localTakes')
                          const blob = await getTakeBlob(take.id)
                          if (blob) downloadBlob(blob, take.filename)
                        }}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => removeTake(take)}
                        aria-label="Excluir tomada"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {/* Painel lateral */}
        <aside className="space-y-3">
          <Teleprompter
            text={promptText}
            fontSize={promptFontSize}
            speed={promptSpeed}
            mirrored={promptMirrored}
            onChange={(patch) => {
              if (patch.text !== undefined) {
                setPromptText(patch.text)
                persist({
                  prompt_text: patch.text,
                  config: {
                    ...config,
                    prompt: {
                      fontSize: promptFontSize,
                      speed: promptSpeed,
                      mirrored: promptMirrored,
                    },
                  },
                })
              }
              if (patch.fontSize !== undefined) {
                setPromptFontSize(patch.fontSize)
                persist({
                  config: {
                    ...config,
                    prompt: {
                      fontSize: patch.fontSize,
                      speed: promptSpeed,
                      mirrored: promptMirrored,
                    },
                  },
                })
              }
              if (patch.speed !== undefined) {
                setPromptSpeed(patch.speed)
                persist({
                  config: {
                    ...config,
                    prompt: {
                      fontSize: promptFontSize,
                      speed: patch.speed,
                      mirrored: promptMirrored,
                    },
                  },
                })
              }
              if (patch.mirrored !== undefined) {
                setPromptMirrored(patch.mirrored)
                persist({
                  config: {
                    ...config,
                    prompt: {
                      fontSize: promptFontSize,
                      speed: promptSpeed,
                      mirrored: patch.mirrored,
                    },
                  },
                })
              }
            }}
          />

          <section className="rv-card overflow-hidden">
            <Tabs defaultValue="slides">
              <TabsList className="w-full justify-start rounded-none border-b bg-transparent px-2 pt-1">
                <TabsTrigger value="slides" className="text-xs">
                  Slides
                </TabsTrigger>
                <TabsTrigger value="cenas" className="text-xs">
                  Cenas
                </TabsTrigger>
                <TabsTrigger value="quadro" className="text-xs">
                  Quadro
                </TabsTrigger>
                <TabsTrigger value="grava" className="text-xs">
                  Gravação
                </TabsTrigger>
              </TabsList>

              <TabsContent value="slides" className="m-0 p-3">
                <section className="mb-3 space-y-2 rounded border p-3" aria-label="Apresentações RV locais">
                  <Label htmlFor="native-deck">Apresentação RV deste navegador</Label>
                  <select id="native-deck" className="w-full rounded border bg-background p-2 text-xs" value={nativeId} disabled={locked} onChange={e=>setNativeId(e.target.value)}>
                    <option value="">Selecione uma apresentação</option>
                    {authoring.docs.map(d=><option key={d.id} value={d.id}>{d.title}</option>)}
                  </select>
                  <Button size="sm" variant="outline" className="w-full" disabled={locked || !nativeId || !user?.id} onClick={loadNative}>{nativeLoading ? nativeProgress : 'Usar na gravação'}</Button>
                  {authoring.failure && <p role="alert" className="text-xs text-destructive">Não foi possível ler as apresentações locais.</p>}
                  {nativeError && <p role="alert" className="text-xs text-destructive">{nativeError}</p>}
                  {nativeDeck ? <><p className="text-xs">Fonte local: {nativeDeck.title} · {nativeDeck.frames.length} quadros</p><Button size="sm" variant="outline" disabled={locked} onClick={restoreStored}>Voltar aos slides do projeto</Button></> : <p className="text-xs text-muted-foreground">Revelações progressivas, animações de entrada e simulação de edema. Não envia os slides ao servidor.</p>}
                </section>
                <Button
                  variant="outline"
                  className="w-full gap-2 border-dashed"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={locked || Boolean(nativeDeck)}
                >
                  {importing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FileUp className="h-4 w-4" />
                  )}
                  {importing ? importStatus || 'Importando…' : 'Importar PDF ou imagem'}
                </Button>
                <div className="mt-3 grid max-h-64 grid-cols-3 gap-2 overflow-y-auto rv-scroll-thin">
                  {slides.map((slide, index) => (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => goToSlide(index)}
                      className={`group relative overflow-hidden rounded-md border-2 ${
                        index === slideIndex
                          ? 'border-brand-gold'
                          : 'border-transparent hover:border-border'
                      }`}
                    >
                      <img
                        src={nativeDeck?.frames[index]?.url ?? slideImageUrl(slide)}
                        alt={slide.title}
                        className="aspect-video w-full object-cover"
                      />
                      <span className="absolute bottom-0 left-0 right-0 bg-black/55 px-1 py-0.5 text-left text-[9px] text-white/90">
                        {index + 1}
                      </span>
                      {!nativeDeck && !locked && <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation()
                          removeSlide(slide)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') removeSlide(slide)
                        }}
                        className="absolute right-1 top-1 hidden rounded bg-black/60 p-1 text-white group-hover:block"
                      >
                        <Trash2 className="h-3 w-3" />
                      </span>}
                    </button>
                  ))}
                </div>
                {!slides.length ? (
                  <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                    Importe um PDF (cada página vira um slide) ou imagens JPG/PNG/WebP.
                  </p>
                ) : null}
              </TabsContent>

              <TabsContent value="cenas" className="m-0 p-3">
                <SceneStudio
                  config={config}
                  project={project}
                  frame={frame}
                  aspect={activeAspect}
                  selectedLayer={selectedLayer}
                  onSelectLayer={setSelectedLayer}
                  onFrameChange={patchFrame}
                  onApplyFrames={applyFrames}
                  logoAvailable={Boolean(logoImg)}
                  isRecording={recording}
                />
              </TabsContent>

              <TabsContent value="quadro" className="m-0 space-y-4 p-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px]">Modo de composição</Label>
                  <Select
                    value={frame.mode}
                    onValueChange={(value) => patchFrame({ mode: value as FrameConfig['mode'] })}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="apresentacao">Apresentação + câmera</SelectItem>
                      <SelectItem value="camada_cheia">Câmera em tela cheia</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between">
                  <Label className="text-[11px]">Câmera visível</Label>
                  <Switch
                    checked={frame.camera.visible}
                    onCheckedChange={(v) => patchFrame({ camera: { ...frame.camera, visible: v } })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-[11px]">Espelhar câmera</Label>
                  <Switch
                    checked={frame.camera.mirror}
                    onCheckedChange={(v) => patchFrame({ camera: { ...frame.camera, mirror: v } })}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-[11px]">Moldura dourada</Label>
                  <Switch
                    checked={frame.camera.border}
                    onCheckedChange={(v) => patchFrame({ camera: { ...frame.camera, border: v } })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px]">Formato da câmera</Label>
                  <Select
                    value={frame.camera.shape}
                    onValueChange={(value) =>
                      patchFrame({ camera: { ...frame.camera, shape: value as 'rect' | 'circle' } })
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="rect">Retângulo</SelectItem>
                      <SelectItem value="circle">Círculo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px]">Tamanho da câmera</Label>
                    <span className="text-[10px] text-muted-foreground">
                      {Math.round(frame.camera.w * 100)}%
                    </span>
                  </div>
                  <Slider
                    value={[frame.camera.w * 100]}
                    min={10}
                    max={90}
                    step={1}
                    onValueChange={(v) =>
                      patchFrame({
                        camera: {
                          ...frame.camera,
                          w: v[0] / 100,
                          h: (v[0] / 100) * (frame.camera.h / frame.camera.w),
                        },
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px]">Zoom do slide</Label>
                    <span className="text-[10px] text-muted-foreground">
                      {frame.slide.zoom.toFixed(2)}×
                    </span>
                  </div>
                  <Slider
                    value={[frame.slide.zoom * 100]}
                    min={80}
                    max={200}
                    step={5}
                    onValueChange={(v) =>
                      patchFrame({ slide: { ...frame.slide, zoom: v[0] / 100 } })
                    }
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-[11px]">Teleprompter na gravação</Label>
                  <Switch
                    checked={frame.prompt.visible}
                    onCheckedChange={(v) => patchFrame({ prompt: { ...frame.prompt, visible: v } })}
                  />
                </div>
                <p className="rounded-md bg-secondary/60 p-2 text-[10px] leading-relaxed text-muted-foreground">
                  Arraste a câmera na prévia para reposicionar; puxe o canto para redimensionar. Os
                  ajustes valem só para o formato {activeAspect}.
                </p>
              </TabsContent>

              <TabsContent value="grava" className="m-0 space-y-4 p-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px]">Qualidade</Label>
                  <Select
                    value={config.quality}
                    disabled={locked}
                    onValueChange={(value) =>
                      updateConfig({ ...config, quality: value as 'fhd' | 'hd' })
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fhd">Full HD (1920 × 1080)</SelectItem>
                      <SelectItem value="hd">HD (1280 × 720)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px]">Contagem regressiva</Label>
                  <Select
                    value={String(config.countdown)}
                    disabled={locked}
                    onValueChange={(value) =>
                      updateConfig({ ...config, countdown: Number(value) as 0 | 3 | 5 })
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">Sem contagem</SelectItem>
                      <SelectItem value="3">3 segundos</SelectItem>
                      <SelectItem value="5">5 segundos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-[11px]">Marca d'água</Label>
                  <Switch
                    checked={config.showWatermark}
                    onCheckedChange={(v) => updateConfig({ ...config, showWatermark: v })}
                  />
                </div>
                <div className="rounded-md border p-2.5 text-[10px] leading-relaxed text-muted-foreground">
                  <p className="flex items-center gap-1.5 font-medium text-foreground">
                    <Save className="h-3 w-3 text-brand-gold" /> Contêiner
                  </p>
                  <p className="mt-1">
                    {pickMimeType().includes('mp4') ? 'MP4 (H.264) disponível' : 'WebM (VP9/VP8)'}{' '}
                    neste navegador.
                  </p>
                  <p className="mt-1">
                    Apenas as saídas selecionadas são gravadas. Máximo recomendado: 30 min por tomada.
                  </p>
                </div>
              </TabsContent>
            </Tabs>
          </section>

          {project?.thumbnail ? (
            <div className="rv-card overflow-hidden">
              <img
                src={projectThumbUrl(project)}
                alt="Capa do projeto"
                className="aspect-video w-full object-cover"
              />
              <p className="px-3 py-2 text-[10px] text-muted-foreground">
                Capa gerada na última gravação
              </p>
            </div>
          ) : null}
        </aside>
      </div>

      {exitDialogOpen ? (
        <ExitConfirmDialog
          open
          mode={
            finalization.phase === 'finalizing' ||
            finalization.phase === 'saving' ||
            finalization.phase === 'partial' ||
            finalization.phase === 'save-failed'
              ? 'finalizing'
              : 'recording'
          }
          onConfirmExit={forceExit}
          onCancel={guard.cancel}
        />
      ) : null}
    </div>
  )
}

export default Estudio
