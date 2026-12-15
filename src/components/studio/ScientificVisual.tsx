import type { EducationalObject } from '@/lib/presentations/document'

export function ScientificVisual({ object }: { object: EducationalObject }) {
  if (object.kind === 'diagrama') {
    const nodes = object.visual?.type === 'flow' ? object.visual.nodes : object.content.split('→').map(s=>s.trim()).filter(Boolean)
    if (!nodes.length) return null
    return <div className="my-3 flex flex-wrap items-center justify-center gap-2" role="img" aria-label={nodes.join(' → ')}>
      {nodes.map((node,i)=><div key={i} className="flex items-center gap-2">{i>0&&<span aria-hidden="true">→</span>}<span className="rounded border border-[#527866] bg-[#e5e9df] px-3 py-2">{node}</span></div>)}
    </div>
  }
  if(object.kind !== 'grafico') return null
  const v = object.visual?.type === 'curve' ? object.visual : undefined
  if(!v) return <p className="text-sm">Configure os dados do gráfico nas propriedades.</p>
  const valid = v.series.filter(s=>s.values.length>=2 && s.values.every(n=>Number.isFinite(n)&&n>=0&&n<=100))
  return <figure className="my-3">
    <svg viewBox="0 0 400 240" className="mx-auto w-full max-w-xl" role="img" aria-label={object.title}>
      <path d="M55 20 V190 H380" fill="none" stroke="#344E43" strokeWidth="2"/>
      {valid.map((s,i)=><polyline key={i} points={s.values.map((n,j)=>[55+325*j/(s.values.length-1),190-170*n/100].join(',')).join(' ')} fill="none" stroke={i%2===0?'#527866':'#B47B65'} strokeWidth="3"/>)}
      <text x="215" y="220" textAnchor="middle" fontSize="12" fill="#344E43">{v.xLabel}</text>
      <text transform="translate(15 105) rotate(-90)" textAnchor="middle" fontSize="12" fill="#344E43">{v.yLabel}</text>
    </svg>
    <div className="flex flex-wrap justify-center gap-4 text-sm">{valid.map((s,i)=><span key={i} style={{color:i%2===0?'#344E43':'#975943'}}>● {s.label}</span>)}</div>
    <figcaption className="mt-2 text-center text-xs">Representação didática qualitativa. Valores normalizados ilustrativos, sem validação clínica.</figcaption>
  </figure>
}
