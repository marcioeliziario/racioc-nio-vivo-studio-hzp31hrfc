/** Controle remoto por iPad (v0.0.10): pareamento, comandos e estado da sessão. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { remoteService, isSessionExpired } from '@/services/remoteControl'
import type { RemoteCommand, RemoteSession } from '@/services/remoteControl'

export type RemotePhase =
  | 'off'
  | 'aguardando'
  | 'solicitado'
  | 'conectado'
  | 'revogada'
  | 'expirada'

export interface StudioState {
  projectTitle: string
  slideIndex: number
  slideCount: number
}

export interface RemoteControllerState {
  session: RemoteSession | null
  phase: RemotePhase
  /** true quando a sessão atual ainda está dentro do prazo de validade. */
  ready: boolean
  pendingApproval: boolean
  lastCommand: RemoteCommand | null
  execCount: number
  studioState: StudioState | null
  createSession: (projectId: string | null) => Promise<void>
  approve: () => Promise<void>
  reject: () => Promise<void>
  revoke: () => Promise<void>
  requestPairing: (codeOrKey: string, byCode: boolean, deviceLabel: string) => Promise<void>
  sendAdvance: () => Promise<void>
  /** iPad: encerra só a sessão local (as regras do PocketBase não deixam o iPad alterar o status). */
  forgetLocal: () => void
}

const phaseOf = (session: RemoteSession | null): RemotePhase => {
  if (!session) return 'off'
  if (isSessionExpired(session) && session.status === 'aguardando') return 'expirada'
  if (session.status === 'aprovada') return 'conectado'
  if (session.status === 'revogada') return 'revogada'
  if (session.status === 'expirada') return 'expirada'
  if (session.controller) return 'solicitado'
  return 'aguardando'
}

export const useRemoteControl = (role: 'mac' | 'ipad'): RemoteControllerState => {
  const [session, setSession] = useState<RemoteSession | null>(null)
  const [lastCommand, setLastCommand] = useState<RemoteCommand | null>(null)
  const [execCount, setExecCount] = useState(0)
  const sessionRef = useRef<RemoteSession | null>(null)
  const appliedSeq = useRef(-1)
  const executedIds = useRef<Set<string>>(new Set())

  sessionRef.current = session
  const isMac = role === 'mac'
  const active = Boolean(session)

  const resetTracking = () => {
    appliedSeq.current = -1
    executedIds.current = new Set()
  }

  /* ---------- Mac: retoma a sessão aberta mais recente ---------- */
  useEffect(() => {
    if (!isMac) return
    let cancelled = false
    remoteService
      .latestSession()
      .then((found) => {
        if (cancelled) return
        setSession(found)
        resetTracking()
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [isMac])

  /* ---------- iPad: retoma a sessão guardada (QR ou código já aprovado) ---------- */
  useEffect(() => {
    if (isMac) return
    const stored = window.localStorage.getItem('rv_remote_session_key')
    if (!stored) return
    let cancelled = false
    remoteService
      .findByKey(stored)
      .then((found) => {
        if (cancelled) return
        if (found) setSession(found)
        else window.localStorage.removeItem('rv_remote_session_key')
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [isMac])

  /* ---------- Realtime: mudanças na sessão ---------- */
  useRealtime<RemoteSession>(
    'remote_sessions',
    (event) => {
      const record = event.record
      const myId = pb.authStore.record?.id
      const mine = role === 'mac' ? record.owner === myId : record.controller === myId
      if (!mine) return
      setSession((current) => {
        if (current && record.id !== current.id) return current
        return record
      })
      // Ao aprovar, o iPad guarda a chave da sessão para retomar depois.
      if (role === 'ipad' && record.status === 'aprovada' && record.session_key) {
        window.localStorage.setItem('rv_remote_session_key', record.session_key)
      }
      if (role === 'ipad' && record.status === 'revogada') {
        window.localStorage.removeItem('rv_remote_session_key')
      }
    },
    active,
  )

  /* ---------- Realtime: comandos (só o Mac consome) ---------- */
  useRealtime<RemoteCommand>(
    'remote_commands',
    (event) => {
      const cmd = event.record
      if (role !== 'mac') return
      const current = sessionRef.current
      if (!current || cmd.session !== current.id) return
      if (current.status !== 'aprovada') return
      if (cmd.executed) return
      if (executedIds.current.has(cmd.client_id)) return
      if (cmd.seq <= appliedSeq.current) return
      executedIds.current.add(cmd.client_id)
      if (cmd.seq > appliedSeq.current) appliedSeq.current = cmd.seq
      setLastCommand(cmd)
      remoteService
        .markExecuted(cmd)
        .catch(() => undefined)
        .finally(() => setExecCount((c) => c + 1))
    },
    active && isMac,
  )

  /* ---------- Mac: recupera comandos perdidos (aba em segundo plano/reconnect) ---------- */
  const sessionId = session?.id ?? ''
  const sessionStatus = session?.status ?? ''
  useEffect(() => {
    if (!isMac || sessionStatus !== 'aprovada' || !sessionId) return
    let cancelled = false
    remoteService
      .pendingCommands(sessionId)
      .then((pending) => {
        if (cancelled) return
        for (const cmd of pending) {
          if (executedIds.current.has(cmd.client_id)) continue
          if (cmd.seq <= appliedSeq.current) continue
          executedIds.current.add(cmd.client_id)
          if (cmd.seq > appliedSeq.current) appliedSeq.current = cmd.seq
          setLastCommand(cmd)
          setExecCount((c) => c + 1)
        }
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [isMac, sessionId, sessionStatus])

  const createSession = useCallback(async (projectId: string | null) => {
    const created = await remoteService.createSession(projectId)
    setSession(created)
    resetTracking()
    setLastCommand(null)
    setExecCount(0)
  }, [])

  const approve = useCallback(async () => {
    const current = sessionRef.current
    if (!current) return
    setSession(await remoteService.approveSession(current.id))
  }, [])

  const reject = useCallback(async () => {
    const current = sessionRef.current
    if (!current) return
    setSession(await remoteService.rejectSession(current.id))
    window.localStorage.removeItem('rv_remote_session_key')
  }, [])

  const revoke = useCallback(async () => {
    const current = sessionRef.current
    if (!current) return
    setSession(await remoteService.revokeSession(current.id))
    window.localStorage.removeItem('rv_remote_session_key')
  }, [])

  const requestPairing = useCallback(
    async (codeOrKey: string, byCode: boolean, deviceLabel: string) => {
      const found = byCode
        ? await remoteService.findByCode(codeOrKey)
        : await remoteService.findByKey(codeOrKey)
      if (!found) throw new Error('Código não encontrado. Confira o número exibido no Mac.')
      const device = navigator.userAgent.match(/iPad|iPhone/)
        ? 'iPad (Safari)'
        : deviceLabel || 'Navegador do iPad'
      const paired = await remoteService.requestPairing(found.id, device)
      setSession(paired)
      if (paired.session_key) {
        window.localStorage.setItem('rv_remote_session_key', paired.session_key)
      }
    },
    [],
  )

  const sendAdvance = useCallback(async () => {
    const current = sessionRef.current
    if (!current || current.status !== 'aprovada') return
    const seq = Date.now() - 1700000000000 // sequência crescente por dispositivo
    await remoteService.sendCommand(current, 'avancar_slide', seq, {})
  }, [])

  const forgetLocal = useCallback(() => {
    window.localStorage.removeItem('rv_remote_session_key')
    appliedSeq.current = -1
    executedIds.current = new Set()
    setSession(null)
    setLastCommand(null)
    setExecCount(0)
  }, [])

  const stateJson = session?.current_state_json ?? ''
  const studioState = useMemo<StudioState | null>(() => {
    if (!stateJson) return null
    try {
      const parsed = JSON.parse(stateJson) as StudioState
      if (typeof parsed !== 'object' || parsed === null) return null
      return parsed
    } catch {
      return null
    }
  }, [stateJson])

  const ready = Boolean(session) && !isSessionExpired(session as RemoteSession)

  return {
    session,
    phase: phaseOf(session),
    ready,
    pendingApproval: phaseOf(session) === 'solicitado',
    lastCommand,
    execCount,
    studioState,
    createSession,
    approve,
    reject,
    revoke,
    requestPairing,
    sendAdvance,
    forgetLocal,
  }
}

export default useRemoteControl
