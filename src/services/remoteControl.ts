/** Controle remoto por iPad: sessões de pareamento e comandos via PocketBase. */
import pb from '@/lib/pocketbase/client'

export interface RemoteSession {
  id: string
  owner: string
  controller: string
  project: string
  pairing_code: string
  session_key: string
  status: 'aguardando' | 'aprovada' | 'revogada' | 'expirada'
  device_label: string
  expires_at: string
  created: string
  updated: string
}

export interface RemoteCommand {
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

export const pairingCodeUrl = (sessionKey: string) =>
  `${window.location.origin}/controle?sessao=${encodeURIComponent(sessionKey)}`

export const remoteService = {
  /** Cria uma sessão no Mac: gera o código temporário de 6 dígitos e a chave do QR. */
  async createSession(projectId: string): Promise<RemoteSession> {
    const expires = new Date(Date.now() + PAIRING_TTL_MINUTES * 60_000)
    // Revoga sessões pendentes anteriores para o código antigo parar de valer.
    const previous = await sessions().getFullList<RemoteSession>({
      filter: pb.filter("owner = {:o} && status = 'aguardando'", { o: ownerId() }),
    })
    for (const old of previous) {
      await sessions()
        .update<RemoteSession>(old.id, { status: 'expirada' })
        .catch(() => undefined)
    }
    return sessions().create<RemoteSession>({
      owner: ownerId(),
      project: projectId,
      pairing_code: String(Math.floor(100000 + Math.random() * 900000)),
      session_key: randomKey(),
      status: 'aguardando',
      expires_at: expires.toISOString(),
    })
  },

  /** Lista as sessões deste usuário (dono ou controlador aprovado). */
  async listSessions(): Promise<RemoteSession[]> {
    return sessions().getFullList<RemoteSession>({ sort: '-created' })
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

  /** iPad: solicita o pareamento (marca o controlador e informa o aparelho). */
  async requestPairing(sessionId: string, deviceLabel: string): Promise<RemoteSession> {
    return sessions().update<RemoteSession>(sessionId, {
      controller: ownerId(),
      device_label: deviceLabel.slice(0, 120),
      status: 'aprovada',
    })
  },

  /** iPad: recusa/cancela o pareamento antes da aprovação do Mac. */
  async cancelPairing(sessionId: string): Promise<RemoteSession> {
    return sessions().update<RemoteSession>(sessionId, {
      controller: '',
      device_label: '',
      status: 'expirada',
    })
  },

  /** Mac: aprova a solicitação que chegou. */
  async approve(sessionId: string): Promise<RemoteSession> {
    return sessions().update<RemoteSession>(sessionId, { status: 'aprovada' })
  },

  /** Mac: encerra o pareamento (botão Desconectar). */
  async revoke(sessionId: string): Promise<RemoteSession> {
    return sessions().update<RemoteSession>(sessionId, { status: 'revogada' })
  },

  /** iPad: envia um comando (avançar/voltar slide) com idempotência. */
  async sendCommand(
    session: RemoteSession,
    type: RemoteCommand['type'],
    seq: number,
    payload: Record<string, unknown> = {},
  ): Promise<RemoteCommand> {
    return commands().create<RemoteCommand>({
      session: session.id,
      owner: session.owner,
      controller: session.controller,
      client_id: randomKey(),
      seq,
      type,
      payload,
      executed: false,
    })
  },

  /** Mac: marca o comando como executado (idempotência: só executa uma vez). */
  async markExecuted(command: RemoteCommand): Promise<void> {
    await commands().update(command.id, {
      executed: true,
      executed_at: new Date().toISOString(),
    })
  },
}
