import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { isLiveSession } from '@/lib/presentations/remotePresenter'
import type { usePresenterRemoteHost } from '@/hooks/usePresenterRemoteHost'

export function PresenterPairing({remote}:{remote:ReturnType<typeof usePresenterRemoteHost>}) {
  const {session,busy,error}=remote
  const [qr,setQr]=useState('')
  const link=session ? `${window.location.origin}/controle-apresentacao#chave=${encodeURIComponent(session.session_key)}` : ''
  useEffect(()=>{
    let alive=true;setQr('')
    if(link && session?.status==='waiting')void QRCode.toDataURL(link,{width:256,margin:2,errorCorrectionLevel:'M'}).then(url=>{if(alive)setQr(url)}).catch(()=>{})
    return()=>{alive=false}
  },[link,session?.status])
  const live=session&&isLiveSession(session)
  return <section aria-label="Pareamento de controle remoto" className="mb-4 rounded-lg bg-white p-4 text-[#344E43]">
    <h2 className="font-display text-xl font-semibold">Conectar iPad ou celular</h2>
    <p className="mt-1 text-sm">Abra o controle em outro dispositivo com a mesma conta do Studio e aprove a conexão aqui. Necessita conexão com o servidor.</p>
    {(!live || !session) && <button className="mt-3 rounded bg-[#344E43] px-4 py-3 text-white" disabled={busy} onClick={()=>void remote.begin()}>Gerar código de conexão</button>}
    {live&&session.status==='waiting'&&<div className="mt-3 flex flex-wrap items-center gap-5">
      {qr && <img src={qr} width={160} height={160} alt="QR Code de pareamento RV Presenter"/>}
      <div><p className="text-sm">Código válido por 5 minutos</p><p className="my-1 font-mono text-3xl tracking-widest" aria-label="Código de pareamento">{session.pairing_code}</p><p className="text-sm">Escaneie o QR ou abra <a className="underline" href="/controle-apresentacao" target="_blank" rel="noreferrer">o controle remoto</a> e digite o código.</p></div>
    </div>}
    {live&&session.status==='requested'&&<div className="mt-3 space-y-2 rounded border p-3"><p role="status">Solicitação: {session.device_label || 'Outro dispositivo'}</p><div className="flex flex-wrap gap-2"><button className="rounded bg-[#344E43] px-4 py-3 text-white" disabled={busy} onClick={()=>void remote.approve()}>Aprovar dispositivo</button><button className="rounded border px-4 py-3" disabled={busy} onClick={()=>void remote.disconnect()}>Recusar</button></div></div>}
    {live&&session.status==='approved'&&<p role="status" className="my-3 rounded border border-[#527866] bg-[#e8efe9] p-2">Conectado: {session.device_label || 'Controle remoto'}.</p>}
    {live&&session.status!=='requested'&&<button className="mt-3 rounded border px-4 py-2" disabled={busy} onClick={()=>void remote.disconnect()}>Encerrar conexão</button>}
    {error&&<p className="mt-2 text-sm text-red-700" role="alert">{error}</p>}
    {busy&&<p className="mt-2 text-sm" role="status">Aguarde…</p>}
  </section>
}
