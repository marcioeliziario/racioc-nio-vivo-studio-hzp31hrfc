import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import { canControl, generatePairingCode, isLiveSession, PAIRING_TTL_MS, SESSION_TTL_MS, type PresenterSession, type PresenterSnapshot, type RemotePresenterCommand, type RemotePresenterRecord } from '@/lib/presentations/remotePresenter'

export const PRESENTER_SESSIONS = 'rv_presenter_sessions'
export const PRESENTER_COMMANDS = 'rv_presenter_commands'
type SessionRecord = RecordModel & PresenterSession
type CommandRecord = RecordModel & RemotePresenterRecord
const sessions = () => pb.collection<SessionRecord>(PRESENTER_SESSIONS)
const commands = () => pb.collection<CommandRecord>(PRESENTER_COMMANDS)
function owner() {
  const id = pb.authStore.record?.id
  if (!id || !pb.authStore.isValid) throw Error('Entre com a sua conta do Studio para conectar o controle.')
  return id
}
const nowISO = () => new Date().toISOString()

export const presenterRemote = {
  async create(): Promise<PresenterSession> {
    const user = owner()
    // New explicit session per presentation; never silently resume a previous host.
    return sessions().create({
      owner: user, pairing_code: generatePairingCode(), session_key: crypto.randomUUID(),
      status: 'waiting', expires_at: new Date(Date.now()+PAIRING_TTL_MS).toISOString(), heartbeat_at: nowISO(),
    })
  },
  async get(id: string): Promise<PresenterSession> {
    const user=owner()
    const session=await sessions().getOne(id)
    if(session.owner!==user) throw Error('Sessão indisponível.')
    return session
  },
  async request(codeOrKey: string, byKey: boolean, deviceId: string, label: string): Promise<PresenterSession> {
    const user = owner()
    const lookup = byKey ? 'session_key' : 'pairing_code'
    const found = await sessions().getList(1, 1, {
      filter: pb.filter(`owner = {:owner} && status = 'waiting' && ${lookup} = {:value} && expires_at > @now`, {owner:user,value:codeOrKey}),
    })
    const session=found.items[0]
    if(!session || !isLiveSession(session) || session.owner!==user || session.status!=='waiting') throw Error('Código não encontrado ou expirado. Entre com a mesma conta do computador.')
    return sessions().update(session.id,{status:'requested',device_id:deviceId,device_label:label.slice(0,80)})
  },
  async approve(session: PresenterSession): Promise<PresenterSession> {
    const fresh=await this.get(session.id)
    if(fresh.status!=='requested' || fresh.device_id!==session.device_id || !isLiveSession(fresh)) throw Error('A solicitação mudou ou expirou. Gere outro código.')
    return sessions().update(fresh.id,{status:'approved',expires_at:new Date(Date.now()+SESSION_TTL_MS).toISOString(),heartbeat_at:nowISO()})
  },
  async revoke(id: string) {
    owner()
    return sessions().update(id,{status:'revoked'})
  },
  async heartbeat(id: string, snapshot?: PresenterSnapshot): Promise<PresenterSession> {
    owner()
    return sessions().update(id,{heartbeat_at:nowISO(),...(snapshot?{presenter_state:snapshot}:{})})
  },
  async send(session: PresenterSession, deviceId: string, type: RemotePresenterCommand): Promise<RemotePresenterRecord> {
    // Refetch before every deliberate tap; don't queue work while disconnected.
    const fresh=await this.get(session.id)
    if(!canControl(fresh,deviceId)) throw Error('O computador não está conectado. Aguarde ou gere outro código.')
    return commands().create({owner:owner(),session:fresh.id,device_id:deviceId,nonce:crypto.randomUUID(),type,issued_at:nowISO(),executed:false})
  },
  async pending(session: PresenterSession): Promise<RemotePresenterRecord[]> {
    const user=owner()
    if(session.owner!==user) return []
    return commands().getFullList({filter:pb.filter('owner = {:owner} && session = {:session} && executed = false',{owner:user,session:session.id}),sort:'created,id'})
  },
  async acknowledge(id: string) {
    owner()
    return commands().update(id,{executed:true})
  },
}
