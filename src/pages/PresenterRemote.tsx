import { remotePresenterEnabled } from '@/lib/presentations/releaseFlags'
import { Link } from 'react-router-dom'
import { useEffect,useRef,useState } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, ListRestart, LogOut, MonitorSmartphone, SkipForward } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { type PresenterSession,type RemotePresenterCommand,canControl,isHostOnline,isLiveSession,sanitizeSnapshot } from '@/lib/presentations/remotePresenter'
import { presenterRemote,PRESENTER_SESSIONS } from '@/services/presenterRemote'
import { useRealtime } from '@/hooks/use-realtime'
import type { RecordModel } from 'pocketbase'

const validKey=(hash:string)=> {
  const key=new URLSearchParams(hash.replace(/^#/, '')).get('chave')??''
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)?key:''
}
const deviceName=()=>/iPad/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)?'iPad':/iPhone/.test(navigator.userAgent)?'iPhone':/Android/i.test(navigator.userAgent)?'Android':'Navegador web'

export default function PresenterRemote(){
  if(!remotePresenterEnabled) return <main className="mx-auto max-w-lg px-4 py-10 text-[#344E43]"><h1 className="font-display text-2xl font-semibold">RV Presenter</h1><p className="my-4">O controle remoto entre dispositivos ainda aguarda a configuração do servidor. Você pode apresentar e usar um passador Bluetooth ou USB no dispositivo que executa a apresentação.</p><Link className="underline" to="/apresentacoes">Voltar às apresentações</Link></main>
  return <RemotePresenterControls/>
}

function RemotePresenterControls(){
  const location=useLocation()
  const navigate=useNavigate()
  const [key,setKey]=useState(()=>validKey(location.hash))
  const [code,setCode]=useState('')
  const [session,setSession]=useState<PresenterSession|null>(null)
  const current=useRef<PresenterSession|null>(null)
  const [deviceId]=useState(()=>crypto.randomUUID())
  const [busy,setBusy]=useState(false)
  const busyRef=useRef(false)
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [online,setOnline]=useState(true)
  const wake=useRef<()=>void>(()=>{})
  const generation=useRef(0)
  const snapshot=sanitizeSnapshot(session?.presenter_state)
  const live=Boolean(session&&isLiveSession(session))
  const active=Boolean(online&&session&&canControl(session,deviceId))
  const store=(value:PresenterSession|null)=>{current.current=value;setSession(value)}

  // QR fragment is not sent to the server or retained in the address bar.
  useEffect(()=>{
    if(location.hash){const candidate=validKey(location.hash);if(candidate)setKey(candidate);navigate(location.pathname,{replace:true})}
  },[location.hash,location.pathname,navigate])

  const sessionId=session?.id
  useEffect(()=>{
    if(!sessionId)return
    let alive=true,running=false
    let timer:ReturnType<typeof setTimeout>|undefined
    const tick=async()=>{
      if(running||!alive)return
      running=true;clearTimeout(timer)
      try{
        const fresh=await presenterRemote.get(sessionId)
        if(!alive||current.current?.id!==sessionId)return
        store(fresh);setOnline(true);setError(previous=>previous==='Sem conexão com o servidor. Os botões foram bloqueados.'?'':previous)
      }catch{if(alive){setOnline(false);setError('Sem conexão com o servidor. Os botões foram bloqueados.')}}finally{
        running=false
        if(alive)timer=setTimeout(tick,1000)
      }
    }
    wake.current=()=>{if(alive&&!running){clearTimeout(timer);void tick()}}
    void tick()
    return()=>{alive=false;clearTimeout(timer);wake.current=()=>{}}
  },[sessionId])
  useRealtime<RecordModel & PresenterSession>(PRESENTER_SESSIONS,event=>{
    if(event.record.id===current.current?.id)wake.current()
  },Boolean(sessionId))

  const pair=async()=>{
    if(busyRef.current||(!key&&code.length!==6))return
    const ticket=++generation.current
    busyRef.current=true;setBusy(true);setError('');setMessage('')
    try{
      const found=await presenterRemote.request(key||code,Boolean(key),deviceId,deviceName())
      if(ticket!==generation.current)return
      store(found);setKey('');setCode('');setOnline(true)
    }catch{setError('Código inválido, vencido ou indisponível. Confira se entrou com a mesma conta do computador.')}
    finally{busyRef.current=false;setBusy(false)}
  }
  const send=async(type:RemotePresenterCommand)=>{
    const connected=current.current
    if(!connected||!active||busyRef.current)return
    busyRef.current=true;setBusy(true);setError('');setMessage('')
    try{
      await presenterRemote.send(connected,deviceId,type)
      setMessage('Comando enviado.')
    }catch{setError('Não foi possível confirmar o envio. Confira o slide atual antes de tentar novamente.');wake.current()}
    finally{busyRef.current=false;setBusy(false)}
  }
  const disconnect=async()=>{
    const id=current.current?.id
    generation.current++;store(null);setKey('');setCode('');setMessage('Controle desconectado neste dispositivo.');setError('')
    if(id){try{await presenterRemote.revoke(id)}catch{setError('O controle local foi encerrado; o computador deve encerrar a sessão também.')}} 
  }
  const label=!session?'Não conectado':!live?'Conexão encerrada ou expirada':!online?'Sem conexão':session.device_id!==deviceId?'Outro dispositivo foi selecionado':session.status==='requested'?'Aguardando aprovação no computador':active?'Conectado':session.status==='approved'&&!isHostOnline(session)?'Computador desconectado':'Aguardando conexão'
  const enabled=active&&!busy
  const actionClass='flex min-h-[76px] touch-manipulation flex-col items-center justify-center gap-2 rounded-xl border p-4 text-lg font-semibold disabled:opacity-45'
  return <main className="min-h-[100dvh] bg-[#F4EFE5] px-4 py-6 text-[#344E43] sm:py-10">
    <div className="mx-auto max-w-2xl">
      <header className="mb-5 flex items-center gap-3"><MonitorSmartphone className="h-8 w-8"/><div><p className="text-xs font-semibold uppercase tracking-widest">Raciocínio Vivo Studio</p><h1 className="font-display text-2xl font-semibold">RV Presenter</h1></div></header>
      <section className="rounded-xl border border-[#c4cfc7] bg-white p-4 sm:p-6" aria-label="Conexão">
        <p className="text-sm font-semibold" aria-live="polite">{label}</p>
        {(!session||!live)&&<div className="mt-4 space-y-3">
          <p className="text-sm">Abra a apresentação no computador, selecione Conectar celular/tablet e use o código exibido. É necessário estar com a mesma conta.</p>
          {!key&&<label className="block text-sm font-medium">Código de seis dígitos<input className="mt-1 block w-full rounded-lg border p-3 text-center font-mono text-2xl tracking-widest" autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/></label>}
          {key&&<p className="rounded bg-[#e8efe9] p-3">QR Code reconhecido.</p>}
          <button type="button" className="min-h-12 w-full rounded-lg bg-[#344E43] px-4 text-white disabled:opacity-40" disabled={busy||(!key&&code.length!==6)} onClick={()=>void pair()}>Solicitar conexão</button>
          {key&&<button className="text-sm underline" onClick={()=>setKey('')}>Digitar código em vez do QR</button>}
        </div>}
        {session&&live&&session.status==='approved'&&snapshot&&<div className="mt-4">
          <p className="text-sm">Slide atual</p><p className="text-4xl font-semibold tabular-nums" aria-live="polite">{snapshot.slideIndex+1} <span className="text-2xl text-[#527866]">/ {snapshot.slideCount}</span></p>
          <p className="mt-2 text-sm">Revelação {snapshot.revealStep} de {snapshot.maxReveal}{snapshot.hidden?' · Projeção oculta':''}</p>
          <div className="mt-3 h-2 overflow-hidden rounded bg-[#e8efe9]"><div className="h-full bg-[#527866]" style={{width:`${100*(snapshot.slideIndex+1)/snapshot.slideCount}%`}}/></div>
        </div>}
        {session&&live&&session.status==='approved'&&!snapshot&&<p className="mt-3 text-sm">Aguardando o estado da apresentação.</p>}
      </section>
      {session&&live&&<section aria-label="Controles de apresentação" className="mt-4 grid grid-cols-2 gap-3">
        <button className={actionClass+' border-[#c4cfc7] bg-white text-[#344E43]'} disabled={!enabled} onClick={()=>void send('previous')}><ArrowLeft/>Anterior</button>
        <button className={actionClass+' border-transparent bg-[#344E43] text-white'} disabled={!enabled} onClick={()=>void send('advance')}><ArrowRight/>Avançar / revelar</button>
        <button className={actionClass+' border-[#c4cfc7] bg-white text-[#344E43]'} disabled={!enabled} onClick={()=>void send('reveal')}><ListRestart/>Revelar etapa</button>
        <button className={actionClass+' border-[#c4cfc7] bg-white text-[#344E43]'} disabled={!enabled} onClick={()=>void send('next')}><SkipForward/>Próximo slide</button>
        <button className={actionClass+' col-span-2 border-[#c4cfc7] bg-white text-[#344E43]'} disabled={!enabled} onClick={()=>void send('hide')}>{snapshot?.hidden?<Eye/>:<EyeOff/>}{snapshot?.hidden?'Mostrar projeção':'Ocultar projeção'}</button>
        <button className="col-span-2 flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[#c4cfc7] disabled:opacity-40" disabled={busy} onClick={()=>void disconnect()}><LogOut size={18}/> Encerrar conexão</button>
      </section>}
      {message&&<p className="mt-3 text-sm" role="status">{message}</p>}
      {error&&<p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
      <p className="mt-5 text-center text-xs text-[#527866]">O conteúdo e as notas da aula permanecem no computador.</p>
      <button type="button" className="mt-4 block w-full text-center text-sm underline" disabled={busy} onClick={async()=>{if(current.current)await disconnect();navigate('/biblioteca')}}>Voltar ao Studio</button>
    </div>
  </main>
}
