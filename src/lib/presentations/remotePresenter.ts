import type { PresenterCommand } from './presenterControl'

export const PAIRING_TTL_MS = 5 * 60_000
export const SESSION_TTL_MS = 2 * 60 * 60_000
export const HOST_TIMEOUT_MS = 20_000
export const COMMAND_TTL_MS = 12_000
export const REMOTE_COMMANDS = ['advance', 'previous', 'next', 'reveal', 'hide'] as const satisfies readonly PresenterCommand[]
export type RemotePresenterCommand = typeof REMOTE_COMMANDS[number]
export type RemoteStatus = 'waiting' | 'requested' | 'approved' | 'revoked'

/** No document titles, notes, slide text, images or clinical information leave the host. */
export interface PresenterSnapshot {
  slideIndex: number
  slideCount: number
  revealStep: number
  maxReveal: number
  hidden: boolean
}

export interface PresenterSession {
  id: string
  owner: string
  pairing_code: string
  session_key: string
  status: RemoteStatus
  device_id: string
  device_label: string
  expires_at: string
  heartbeat_at: string
  presenter_state: PresenterSnapshot | null
}

export interface RemotePresenterRecord {
  id: string
  owner: string
  session: string
  device_id: string
  nonce: string
  type: RemotePresenterCommand
  executed: boolean
  issued_at: string
  created: string
}

export const isLiveSession = (session: PresenterSession, now = Date.now()) =>
  session.status !== 'revoked' && Date.parse(session.expires_at) > now

export const isHostOnline = (session: PresenterSession, now = Date.now()) => {
  const age = now - Date.parse(session.heartbeat_at)
  return Number.isFinite(age) && age >= -5_000 && age <= HOST_TIMEOUT_MS
}

export const canControl = (session: PresenterSession, deviceId: string, now = Date.now()) =>
  session.status === 'approved' && !!deviceId && session.device_id === deviceId &&
  isLiveSession(session, now) && isHostOnline(session, now)

/** The host never runs commands for another session, device, account, or expired request. */
export function classifyRemoteCommand(command: RemotePresenterRecord, session: PresenterSession, now = Date.now()): 'apply' | 'discard' | 'ignore' {
  if (command.session !== session.id || command.owner !== session.owner || command.device_id !== session.device_id || command.executed) return 'ignore'
  if (session.status !== 'approved' || !isLiveSession(session, now)) return 'ignore'
  const age = now - Date.parse(command.created)
  return REMOTE_COMMANDS.includes(command.type) && Number.isFinite(age) && age >= -5_000 && age <= COMMAND_TTL_MS ? 'apply' : 'discard'
}

export function sanitizeSnapshot(value: unknown): PresenterSnapshot | null {
  if (!value || typeof value !== 'object') return null
  const state = value as PresenterSnapshot
  if (![state.slideIndex,state.slideCount,state.revealStep,state.maxReveal].every(n=>Number.isSafeInteger(n)&&n>=0) ||
      state.slideCount < 1 || state.slideIndex >= state.slideCount || state.revealStep > state.maxReveal || typeof state.hidden !== 'boolean') return null
  return {slideIndex:state.slideIndex,slideCount:state.slideCount,revealStep:state.revealStep,maxReveal:state.maxReveal,hidden:state.hidden}
}

export function generatePairingCode() {
  // Rejection sampling avoids modulo bias. The code is scoped to the logged-in account.
  const data = new Uint32Array(1)
  do { crypto.getRandomValues(data) } while(data[0] >= 4_294_800_000)
  return String(data[0] % 900_000 + 100_000)
}
