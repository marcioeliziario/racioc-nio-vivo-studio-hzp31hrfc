/** Controle remoto por iPad: sessões de pareamento e comandos via PocketBase. */
import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface RemoteSession extends RecordModel {
  id: string
  owner: string
  controller: string
  project: string
  pairing_code: string
  session_key: string
  status: 'aguardando' | 'aprovada' | 'revogada' | 'expirada'
  device_label: string
  current_state_json: string
  expires_at: string
  created: string
  updated: string
}

export interface RemoteCommand extends RecordModel {
  id: string
  session: string
  owner: string
  controller: string
  client_id: string
  seq: number
  type: 'avancar_slide' | 'voltar_slide'
  payload: Record<string, unknown> | null
  executed: boolean
  executed_at: string
  created: string
  updated: string
}

/** Apelidos usados pelo hook de controle remoto. */
export type RemoteSessionDoc = RemoteSession
export type RemoteCommandDoc = RemoteCommand

/** Prazo de uso do código de pareamento (minutos). */
export const PAIRING_TTL_MINUTES = 15

const sessions = () => pb.collection('remote_sessions')
const commands = () => pb.collection('remote_commands')

const ownerId = () => (pb.authStore.record as { id?: string } | null)?.id ?? ''

const randomKey = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  bytes.forEach((b) => {
    out += alphabet[b % alphabet.length]
  })
  return out
}

const randomPairingCode = () => String(Math.floor(100000 + Math.random() * 900000))

export const isSessionExpired = (session: Pick<RemoteSession, 'expires_at'>) =>
  Boolean(session?.expires_at) && new Date(session.expires_at).getTime() < Date.now()

export const pairingCodeUrl = (sessionKey: string) =>
  `${window.location.origin}/controle?sessao=${encodeURIComponent(sessionKey)}`

export const remoteService = {
  /** Mac: cria uma sessão — gera o código temporário de 6 dígitos e a chave do QR. */
  async createSession(projectId: string | null): Promise<RemoteSession> {
    const expires = new Date(Date.now() + PAIRING_TTL_MINUTES * 60_000)
    // Expira sessões pendentes anteriores para o código antigo parar de valer.
    const previous = await sessions().getFullList<RemoteSession>({
      filter: pb.filter("owner = {:o} && status = 'aguardando'", { o: ownerId() }),
    })
    for (const old of previous) {
      await sessions()
        .update<RemoteSession>(old.id, { status: 'expirada' })
        .catch(() => undefined)
    }
    const body: Record<string, unknown> = {
      owner: ownerId(),
      pairing_code: randomPairingCode(),
      session_key: randomKey(),
      status: 'aguardando',
      expires_at: expires.toISOString(),
    }
    if (projectId) body.project = projectId
    // O código tem índice único: repete até achar um código livre.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await sessions().create<RemoteSession>(body)
      } catch (error) {
        if (attempt === 2) throw error
        body.pairing_code = randomPairingCode()
      }
    }
    throw new Error('Não foi possível gerar o código de pareamento.')
  },

  /** Mac: sessão mais recente do usuário (dono). */
  async latestSession(): Promise<RemoteSession | null> {
    const list = await sessions().getList<RemoteSession>(1, 1, {
      filter: pb.filter('owner = {:o}', { o: ownerId() }),
      sort: '-created',
    })
    return list.items[0] ?? null
  },

  /** iPad: procura uma sessão pelo código informado. */
  async findByCode(code: string): Promise<RemoteSession> {
    const clean = code.replace(/\D/g, '')
    const list = await sessions().getList<RemoteSession>(1, 1, {
      filter: pb.filter('pairing_code = {:c}', { c: clean }),
    })
    if (!list.items.length) {
      throw new Error('Código não encontrado. Confira o número exibido no Mac.')
    }
    return list.items[0]
  },

  /** iPad: procura a sessão direto pela chave do QR Code. */
  async findByKey(key: string): Promise<RemoteSession | null> {
    const list = await sessions().getList<RemoteSession>(1, 1, {
      filter: pb.filter('session_key = {:k}', { k: key }),
    })
    return list.items[0] ?? null
  },

  /** iPad: solicita o pareamento — vincula o controlador num pedido ainda pendente. */
  async requestPairing(sessionId: string, deviceLabel: string): Promise<RemoteSession> {
    return sessions().update<RemoteSession>(sessionId, {
      controller: ownerId(),
      device_label: deviceLabel.slice(0, 120),
      status: 'aguardando',
    })
  },

  /** Mac: aprova a solicitação que chegou. */
  async approveSession(sessionId: string): Promise<RemoteSession> {
    return sessions().update<RemoteSession>(sessionId, { status: 'aprovada' })
  },

  /**
   * Mac: rejeita a solicitação — encerra a sessão na hora (status e validade).
   * O controlador é mantido para que a regra de view continue autorizando o
   * iPad a receber o evento e voltar a bloquear os comandos imediatamente.
   */
  async rejectSession(sessionId: string): Promise<RemoteSession> {
    return sessions().update<RemoteSession>(sessionId, {
      status: 'expirada',
      expires_at: new Date().toISOString(),
    })
  },

  /** Mac: encerra o pareamento (botão Desconectar). */
  async revokeSession(sessionId: string): Promise<RemoteSession> {
    return sessions().update<RemoteSession>(sessionId, { status: 'revogada' })
  },

  /** iPad: envia um comando (avançar/voltar slide) com identificador único. */
  async sendCommand(
    session: RemoteSession,
    type: RemoteCommand['type'],
    seq: number,
    payload: Record<string, unknown> = {},
  ): Promise<RemoteCommand> {
    return commands().create<RemoteCommand>({
      session: session.id,
      owner: session.owner,
      controller: ownerId(),
      client_id: randomKey(),
      seq,
      type,
      payload,
      executed: false,
    })
  },

  /** Mac: comandos desta sessão que ainda não foram confirmados como executados. */
  async pendingCommands(sessionId: string): Promise<RemoteCommand[]> {
    return commands().getFullList<RemoteCommand>({
      filter: pb.filter('session = {:s} && executed = false', { s: sessionId }),
      sort: 'seq',
    })
  },

  /** Mac: marca o comando como executado (confirmação de execução). */
  async markExecuted(command: RemoteCommand): Promise<void> {
    await commands().update(command.id, {
      executed: true,
      executed_at: new Date().toISOString(),
    })
  },

  /** Mac: publica o estado atual do estúdio (slide ativo) para o iPad. */
  async pushState(session: RemoteSession, state: Record<string, unknown>): Promise<void> {
    await sessions().update(session.id, { current_state_json: JSON.stringify(state) })
  },
}
