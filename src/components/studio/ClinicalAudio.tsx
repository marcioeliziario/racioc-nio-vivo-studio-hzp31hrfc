import { useEffect, useRef, useState } from 'react'

export function ClinicalAudio() {
  const [asset,setAsset]=useState<{url:string;name:string}|null>(null)
  const [origin,setOrigin]=useState('não revisada')
  const [source,setSource]=useState('')
  const [error,setError]=useState('')
  const audio=useRef<HTMLAudioElement>(null)
  useEffect(()=>()=>{if(asset)URL.revokeObjectURL(asset.url)},[asset])
  return <section className="rounded border border-[#B5A17B] bg-[#F4EFE5] p-4 text-[#344E43]">
    <h3 className="font-semibold">RV Audio · Prévia clínica local</h3>
    <p className="text-sm">Use apenas arquivos autorizados, sem identificação de pacientes.</p>
    <label className="block py-2">Arquivo de áudio
      <input type="file" accept="audio/mpeg,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/webm" onChange={e=>{
        const file=e.target.files?.[0]
        if(!file)return
        if(!['audio/mpeg','audio/wav','audio/x-wav','audio/ogg','audio/mp4','audio/webm'].includes(file.type)||file.size>25*1024*1024){setError('Selecione áudio compatível de até 25 MB.');return}
        audio.current?.pause()
        setAsset({url:URL.createObjectURL(file),name:file.name});setOrigin('não revisada');setSource('');setError('')
      }}/>
    </label>
    <label className="block py-2">Natureza do som
      <select value={origin} onChange={e=>setOrigin(e.target.value)} className="ml-2 rounded border">
        <option>não revisada</option><option>gravação clínica autorizada</option><option>som sintético didático</option><option>narração</option>
      </select>
    </label>
    <label className="block py-2">Origem e licença
      <input value={source} onChange={e=>setSource(e.target.value)} className="block w-full rounded border p-2"/>
    </label>
    {asset&&<><p>{asset.name}</p><audio key={asset.url} ref={audio} src={asset.url} controls preload="metadata" onError={()=>setError('Não foi possível decodificar o áudio neste navegador.')}/><button type="button" className="rounded border px-3 py-2" onClick={()=>{audio.current?.pause();setAsset(null)}}>Remover áudio</button></>}
    {error&&<p role="alert">{error}</p>}
    <p className="text-xs">Prévia temporária: arquivo e metadados não são persistidos nem enviados ao servidor. Revisão científica pendente.</p>
  </section>
}
