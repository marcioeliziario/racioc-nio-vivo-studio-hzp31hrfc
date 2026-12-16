import { useCallback, useEffect, useRef, useState } from 'react'
import { classifyRemoteCommand, isLiveSession, type PresenterSession, type PresenterSnapshot, type RemotePresenterCommand } from '@/lib/presentations/remotePresenter'
import { presenterRemote, PRESENTER_COMMANDS, PRESENTER_SESSIONS } from '@/services/presenterRemote'
import { useRealtime } from '@/hooks/use-realtime'
import type { RecordModel } from 'pocketbase'

/** Host authorization and command tracking remain in memory: reload never replays an old session. */
export function usePresenterRemoteHost(enabled: boolean, snapshot: PresenterSnapshot | null, dispatch: (command: RemotePresenterCommand)=>void) {
  const [session,setSession] = useState<PresenterSession|null>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const sessionRef=useRef<PresenterSession|null>(null)
  const enabledRef=useRef(enabled)
  const latest=useRef({snapshot,dispatch})
  const approvedDevice=useRef('')
  const handled=useRef(new Set<string>())
  const generation=useRef(0)
  const acting=useRef(false)
  const wake=useRef<()=>void>(()=>{})
  enabledRef.current=enabled
  latest.current={snapshot,dispatch}

  const store = useCallback((value:PresenterSession|null) => {sessionRef.current=value;setSession(value)},[])
  const disconnect=useCallback(async()=>{
    const id=sessionRef.current?.id
    generation.current++
    approvedDevice.current=''
    store(null)
    handled.current.clear()
    if(id) {
      try { await presenterRemote.revoke(id) }
      catch {setError('Controle local encerrado. O servidor não confirmou a revogação; a sessão perde validade automaticamente.')}
    }
  },[store])

  useEffect(()=>{
    if(!enabled) void disconnect()
    return ()=>{ if(enabled) void disconnect() }
  },[enabled,disconnect])

  const begin=async()=>{
    if(!enabledRef.current||acting.current)return
    acting.current=true;setBusy(true);setError('')
    try{
      await disconnect()
      const ticket=generation.current
      const created=await presenterRemote.create()
      if(!enabledRef.current || ticket!==generation.current) {void presenterRemote.revoke(created.id).catch(()=>{});return}
      store(created)
    }catch{setError('Não foi possível criar a sessão. Confira a conexão, a sua conta e a configuração do RV Presenter.')}
    finally{acting.current=false;setBusy(false)}
  }

  const approve=async()=>{
    const current=sessionRef.current
    if(!current || current.status!=='requested'||acting.current||!enabledRef.current)return
    const ticket=generation.current
    acting.current=true;setBusy(true);setError('')
    try{
      const updated=await presenterRemote.approve(current)
      if(ticket!==generation.current||!enabledRef.current){void presenterRemote.revoke(updated.id).catch(()=>{});return}
      approvedDevice.current=updated.device_id
      store(updated)
      wake.current()
    }catch{setError('A solicitação expirou ou mudou. Gere um novo código.')}
    finally{acting.current=false;setBusy(false)}
  }

  const sessionId=session?.id
  useEffect(()=>{
    if(!enabled||!sessionId)return
    let stopped=false, running=false
    let timer:ReturnType<typeof setTimeout>|undefined
    let lastHeartbeat=0, lastSnapshot=''
    const ticket=generation.current
    const valid=()=>!stopped&&enabledRef.current&&ticket===generation.current&&sessionRef.current?.id===sessionId
    const tick=async()=>{
      if(running||!valid())return
      running=true
      clearTimeout(timer)
      try {
        const fresh=await presenterRemote.get(sessionId)
        if(!valid())return
        store(fresh)
        if(!isLiveSession(fresh))return
        if(fresh.status==='approved' && fresh.device_id===approvedDevice.current && approvedDevice.current) {
          const pending=await presenterRemote.pending(fresh)
          for(const command of pending){
            if(!valid() || approvedDevice.current!==fresh.device_id || !isLiveSession(fresh))return
            const decision=classifyRemoteCommand(command,fresh)
            if(decision==='ignore')continue
            if(!handled.current.has(command.id)){
              handled.current.add(command.id)
              if(decision==='apply')latest.current.dispatch(command.type)
            }
            // An acknowledgement retry never executes the same ID twice.
            await presenterRemote.acknowledge(command.id)
            if(!valid())return
          }
          const snap=latest.current.snapshot
          const encoded=JSON.stringify(snap)
          if(snap&&(encoded!==lastSnapshot||Date.now()-lastHeartbeat>=5_000)){
            await presenterRemote.heartbeat(fresh.id,snap)
            if(!valid())return
            lastSnapshot=encoded;lastHeartbeat=Date.now()
          }
        }
        if(valid())setError('')
      }catch{if(valid())setError('Conexão remota instável. O controle local continua disponível.')}
      finally{running=false;if(valid()&&isLiveSession(sessionRef.current!))timer=setTimeout(tick,1000)}
    }
    wake.current=()=>{if(!running&&valid()){clearTimeout(timer);void tick()}}
    void tick()
    return()=>{stopped=true;clearTimeout(timer);wake.current=()=>{}}
  },[sessionId,enabled,store])
  useRealtime<RecordModel & PresenterSession>(PRESENTER_SESSIONS,event=>{
    if(event.record.id!==sessionRef.current?.id)return
    if(event.record.status==='revoked'){
      generation.current++;approvedDevice.current='';store(event.record)
    }else wake.current()
  },enabled&&Boolean(sessionId))
  useRealtime<RecordModel & {session:string;executed:boolean}>(PRESENTER_COMMANDS,event=>{
    if(event.action==='create' && event.record.session===sessionRef.current?.id)wake.current()
  },enabled&&Boolean(sessionId))
  return {session,busy,error,begin,approve,disconnect}
}
