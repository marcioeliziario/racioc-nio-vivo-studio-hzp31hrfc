import { createContext, useContext, useEffect, useState } from 'react'

export type EdemaState = { edema: boolean; pressed: boolean }
export const EdemaControlContext = createContext<{ states: Record<string, EdemaState>; update: (id: string, state: EdemaState) => void; publicView: boolean } | null>(null)
export function EdemaSimulation({objectId}:{objectId:string}) {
  const shared=useContext(EdemaControlContext)
  const [local,setLocal]=useState<EdemaState>({edema:true,pressed:false})
  const {edema,pressed}=shared?.states[objectId]??local
  const update=(state:EdemaState)=>shared?shared.update(objectId,state):setLocal(state)
  const [depth,setDepth]=useState(0)
  useEffect(()=>{
    if(pressed){setDepth(edema?32:8);return}
    if(!edema){setDepth(0);return}
    const timer=window.setInterval(()=>setDepth(d=>Math.max(0,d-2)),100)
    return ()=>window.clearInterval(timer)
  },[pressed,edema])
  const skin=`M15 80 H95 C125 80 130 ${80+depth} 160 ${80+depth} S195 80 225 80 H305`
  return <figure className="my-3 rounded border border-[#B5A17B] bg-[#F4EFE5] p-3 text-[#344E43]">
    <svg viewBox="0 0 320 170" className="mx-auto w-full max-w-lg" role="img" aria-label={pressed?'Tecido comprimido':depth>0?'Depressão residual':'Tecido em repouso'}>
      <path d={skin+' V145 H15Z'} fill="#E5C9A2"/>
      {edema&&Array.from({length:18},(_,i)=><circle key={i} cx={25+i%9*33} cy={120+Math.floor(i/9)*17} r="4" fill="#7297B4" opacity=".65"/>)}
      <path d={skin} fill="none" stroke="#B47B65" strokeWidth="7"/>
      <path d="M143 4 H177 V48 Q177 72 160 72 Q143 72 143 48Z" fill="#DDB39C" stroke="#B47B65" transform={`translate(0 ${pressed?depth:0})`}/>
      <text x="160" y="163" textAnchor="middle" fontSize="11" fill="#344E43">Representação do tecido subcutâneo</text>
    </svg>
    {!shared?.publicView&&<div className="flex flex-wrap gap-2">
      <button type="button" aria-pressed={edema} className="rounded border px-3 py-2" onClick={()=>{update({edema:true,pressed:false});setDepth(0)}}>Com edema</button>
      <button type="button" aria-pressed={!edema} className="rounded border px-3 py-2" onClick={()=>{update({edema:false,pressed:false});setDepth(0)}}>Sem edema</button>
      <button type="button" className="rounded bg-[#344E43] px-3 py-2 text-white" onClick={()=>update({edema,pressed:!pressed})}>{pressed?'Retirar o dedo':'Comprimir tecido'}</button>
    </div>}
    <p className="mt-2 text-sm" role="status">{pressed?'Compressão':depth>0?'Depressão residual':'Repouso'}</p>
    <figcaption className="text-xs">Modelo qualitativo. Profundidade e tempo ilustrativos, sem graduação clínica ou reprodução física do tato.</figcaption>
  </figure>
}
