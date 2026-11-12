/** Controle remoto por iPad (v0.0.6A.1): pareamento, comandos e estado da sessão. */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { RecordModel } from 'pocketbase'
import pb from '@/lib/pocketbase/client'
import { useRealtime } from '@/hooks/use-realtime'
import { remoteService } from '@/services/remoteControl'
import type { RemoteCommandDoc, RemoteSessionDoc } from '@/services/remoteControl'

export type RemotePhase =
  | 'off'
  | 'aguardando'
  | 'solicitado'
  | 'conectado'
  | 'revogada'
  | 'expirada'

export interface RemoteControllerState {
  session: (RemoteSessionDoc & RecordModel) | null
  phase: RemotePhase
  pendingApproval: boolean
  lastCommand: RemoteCommandDoc | null
  createSession: (projectId: string | null) => Promise<void>
  approve: () => Promise<void>
  revoke: () => Promise<void>
  requestPairing: (code: string, deviceLabel: string) => Promise<void>
  sendAdvance: () => Promise<void>
}

const phaseOf = (session: (RemoteSessionDoc & RecordModel) | null): RemotePhase => {
  if (!session) return 'off'
  if (session.status === 'aprovada') return 'conectado'
  if (session.status === 'revogada') return 'revogada'
  if (session.status === 'expirada') return 'expirada'
  if (session.controller) return 'solicitado'
  return 'aguardando'
}

export const useRemoteControl = (role: 'mac' | 'ipad'): RemoteControllerState => {
  const [session, setSession] = useState<(RemoteSessionDoc & RecordModel) | null>(null)
  const [lastCommand, setLastCommand] = useState<RemoteCommandDoc | null>(null)
  const sessionRef = useRef<(RemoteSessionDoc & RecordModel) | null>(null)
  const executedIds = useRef<Set<string>>(new Set())
  const appliedSeq = useRef(-1)

  sessionRef.current = session
  const isMac = role === 'mac'
  const active = Boolean(session)

  /* ---------- Mac: retoma a sessão aberta mais recente ---------- */
  useEffect(() => {
    if (!isMac) return
    remoteService
      .latestSession()
      .then(setSession)
      .catch(() => undefined)
  }, [isMac])

  /* ---------- iPad: carrega a sessão do identificador guardado ---------- */
  useEffect(() => {
    if (isMac) return
    const stored = window.localStorage.getItem('rv_remote_session_key')
    if (!stored)
      return remoteService
        .bySessionKey(stored)
        .then((found) => {
          if (found) setSession(found)
          else window.localStorage.removeItem('rv_remote_session_key')
        })
        .catch(() => undefined)
  }, [isMac])

  /* ---------- Realtime: mudanças na sessão ---------- */
  useRealtime<RemoteSessionDoc & RecordModel>(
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
      // Ao aprovar, o iPad guarda o identificador da sessão para retomar.
      if (role === 'ipad' && record.status === 'aprovada' && record.session_key) {
        window.localStorage.setItem('rv_remote_session_key', record.session_key)
      }
    },
    active,
  )

  /* ---------- Realtime: comandos (só o Mac consome) ---------- */
  useRealtime<RemoteCommandDoc & RecordModel>(
    'remote_commands',
    (event) => {
      const cmd = event.record
      if (role !== 'mac') return
      const current = sessionRef.current
      if (!current || cmd.session !== current.id) return
      if (cmd.owner !== pb.authStore.record?.id) return
      if (executedIds.current.has(cmd.client_id)) return
      if (cmd.seq <= appliedSeq.current) return
      if (cmd.executed) return
      executedIds.current.add(cmd.client_id)
      if (cmd.seq > appliedSeq.current) appliedSeq.current = cmd.seq
      setLastCommand(cmd)
      remoteService
        .markExecuted(cmd.id)
        .catch(() => undefined)
        .finally(() => setExecutedCount((c) => c + 1))
    },
    active && isMac,
  )

  const createSession = useCallback(async (projectId: string | null) => {
    const created = await remoteService.createSession(projectId)
    setSession(created)
    appliedSeq.current = -1
    executedIds.current = new Set()
    setLastCommand(null)
  }, [])

  const approve = useCallback(async () => {
    const current = sessionRef.current
    if (!current) return
    setSession(await remoteService.approveSession(current.id))
  }, [])

  const revoke = useCallback(async () => {
    const current = sessionRef.current
    if (!current) return
    setSession(await remoteService.revokeSession(current.id))
  }, [])

  const requestPairing = useCallback(async (code: string, deviceLabel: string) => {
    const paired = await remoteService.pairByCode(code.trim(), deviceLabel)
    setSession(paired)
    if (paired.session_key) {
      window.localStorage.setItem('rv_remote_session_key', paired.session_key)
    }
  }, [])

  const sendAdvance = useCallback(async () => {
    const current = sessionRef.current
    if (!current || current.status !== 'aprovada') return
    await remoteService.sendCommand(current, 'avancar_slide', null)
  }, [])

  return {
    session,
    phase: phaseOf(session),
    pendingApproval: phaseOf(session) === 'solicitado',
    lastCommand,
    createSession,
    approve,
    revoke,
    requestPairing,
    sendAdvance,
  }
}

export default useRemoteControl
