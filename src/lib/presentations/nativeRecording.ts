/** Static local source for the existing audiovisual recorder. No upload or screen sharing. */
import { buildRecordingFrames, type RecordingFrame } from './recordingBridge'
import { getSlideLayout } from './slideLayout'
import type { PresentationDocument } from './document'
import type { LibraryAsset } from './library'

export const MAX_NATIVE_FRAMES = 40
type FrameObject = RecordingFrame['objects'][number]
export interface NativeFrame extends RecordingFrame {
  objects: (FrameObject & { layout: NonNullable<FrameObject['layout']> })[]
}

export function planNativeFrames(doc: PresentationDocument): NativeFrame[] {
  for (const scene of doc.scenes) for (const object of scene.objects) {
    if (object.kind === 'simulacao' || object.visual?.type === 'edema')
      throw Error(`“${scene.title}” contém simulação interativa. Use a projeção e o compartilhamento de tela para gravá-la.`)
    if (object.kind === 'grafico' && object.visual?.type !== 'curve')
      throw Error(`“${scene.title}” contém gráfico sem dados configurados.`)
    if (object.annotation || (object.motion?.enter && object.motion.enter !== 'none') ||
        object.layout?.cropX !== undefined || object.layout?.cropY !== undefined ||
        object.layout?.cropWidth !== undefined || object.layout?.cropHeight !== undefined)
      throw Error(`“${scene.title}” contém anotações, recortes ou animações ainda não suportados nesta fonte estática.`)
  }
  const count = doc.scenes.reduce((n, scene) => n + new Set([0, ...scene.objects.map(o => o.revealAt)]).size, 0)
  if (count > MAX_NATIVE_FRAMES) throw Error(`Limite inicial de ${MAX_NATIVE_FRAMES} quadros, incluindo revelações. Divida a aula em partes.`)
  const layouts = new Map(doc.scenes.map(scene => [scene.id, getSlideLayout(scene)]))
  return buildRecordingFrames(doc).map(frame => ({
    ...frame,
    objects: frame.objects.map(object => ({ ...object, layout: layouts.get(frame.sceneId)!.get(object.id)! }))
      .sort((a, b) => (a.assetLayer ?? 0) - (b.assetLayer ?? 0)),
  }))
}

const W=960, H=540
const INK='#344E43'
const font=(size:number,bold=false)=>`${bold?'600':'400'} ${size}px Arial, sans-serif`

/** Wrap text without quietly truncating a word or a clinical unit. */
export function wrapNativeText(value:string, width:number, measure:(s:string)=>number):string[] {
  const lines:string[]=[]
  for (const paragraph of value.split('\n')) {
    let line=''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (measure(word)>width) throw Error('Palavra ou valor excede a largura do quadro.')
      if (line && measure(line+' '+word)>width) { lines.push(line); line=word }
      else line=line?line+' '+word:word
    }
    lines.push(line)
  }
  return lines
}
function text(ctx:CanvasRenderingContext2D,value:string,x:number,y:number,w:number,size:number,bold=false,draw=true) {
  if (!value) return 0
  ctx.font=font(size,bold); ctx.textBaseline='top'; ctx.fillStyle=INK
  const lines=wrapNativeText(value,w,s=>ctx.measureText(s).width)
  const lineHeight=size*1.22
  if(draw) lines.forEach((line,i)=>ctx.fillText(line,x,y+i*lineHeight))
  return lines.length*lineHeight
}
function curve(ctx:CanvasRenderingContext2D,visual:Extract<NonNullable<FrameObject['visual']>,{type:'curve'}>,x:number,y:number,w:number,h:number) {
  if(h<130 || w<180) throw Error('Gráfico sem espaço suficiente para eixos e legenda.')
  const legends=visual.series.map(s=>s.label)
  const legendH=legends.reduce((sum,label)=>sum+text(ctx,label,x,y,w-16,12,false,false)+3,0)
  const graphH=h-legendH-45
  if(graphH<58) throw Error('Gráfico sem espaço suficiente para a legenda.')
  const left=x+35,top=y+4,right=x+w-8,bottom=y+graphH
  ctx.strokeStyle=INK;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(left,top);ctx.lineTo(left,bottom);ctx.lineTo(right,bottom);ctx.stroke()
  const colors=['#527866','#B47B65','#406A92','#8569A0','#AD9260','#434343']
  visual.series.forEach((s,i)=>{
    ctx.strokeStyle=colors[i%colors.length];ctx.lineWidth=2.5;ctx.beginPath()
    s.values.forEach((v,j)=>{const px=left+(right-left)*j/(s.values.length-1),py=bottom-(bottom-top)*v/100;j?ctx.lineTo(px,py):ctx.moveTo(px,py)})
    ctx.stroke()
  })
  ctx.save();ctx.translate(x+2,(top+bottom)/2);ctx.rotate(-Math.PI/2);ctx.font=font(11);ctx.textAlign='center';ctx.textBaseline='top';ctx.fillStyle=INK
  if(ctx.measureText(visual.yLabel).width>graphH-4) {ctx.restore();throw Error('Rótulo vertical do gráfico excede o quadro.')}
  ctx.fillText(visual.yLabel,0,0);ctx.restore()
  let ly=bottom+4
  ly+=text(ctx,visual.xLabel,left,ly,right-left,11)+3
  for(let i=0;i<legends.length;i++){ctx.fillStyle=colors[i%colors.length];ctx.fillRect(x+2,ly+3,9,9);ly+=text(ctx,legends[i],x+16,ly,w-16,12)+3}
  if(ly+12>y+h)throw Error('Legenda do gráfico excede o quadro.')
  const disclaimer='Valores normalizados ilustrativos, sem validação clínica.'
  if(ly+text(ctx,disclaimer,x,ly,w,10,false,false)>y+h)throw Error('Legenda do gráfico excede o quadro.')
  text(ctx,disclaimer,x,ly,w,10)
}
function imageObject(ctx:CanvasRenderingContext2D,object:FrameObject,image:HTMLImageElement,x:number,y:number,w:number,h:number) {
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip()
  const scale=Math.min(w/image.naturalWidth,h/image.naturalHeight)*(object.assetScale??1)
  const dw=image.naturalWidth*scale,dh=image.naturalHeight*scale
  ctx.translate(x+w/2,y+h/2);ctx.rotate((object.assetRotation??0)*Math.PI/180);ctx.globalAlpha=object.assetOpacity??1
  ctx.drawImage(image,-dw/2,-dh/2,dw,dh);ctx.restore()
}
function drawFrame(ctx:CanvasRenderingContext2D,frame:NativeFrame,images:Map<string,HTMLImageElement>) {
  ctx.fillStyle='#F4EFE5';ctx.fillRect(0,0,W,H)
  if(text(ctx,frame.title,32,24,W-64,32,true,false)>76)throw Error('Título excede a altura do quadro.')
  text(ctx,frame.title,32,24,W-64,32,true)
  for(const object of frame.objects){
    const r=object.layout,x=32+r.x*(W-64),y=112+r.y*(H-136),w=r.width*(W-64),h=r.height*(H-136)
    ctx.fillStyle='#FFFFFF';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#d8e0d8';ctx.strokeRect(x,y,w,h)
    const px=x+12,pw=w-24,py=y+12,ph=h-24
    if(pw<20||ph<20)throw Error('Área do objeto muito pequena.')
    const titleH=text(ctx,object.title,px,py,pw,18,true,false)
    const contentH=text(ctx,object.content,px,py,pw,18,false,false)
    const flow=object.visual?.type==='flow'?object.visual.nodes.join(' → '):null
    const flowH=flow?text(ctx,flow,px,py,pw,16,true,false)+8:0
    const captionH=object.assetId&&object.assetCaption?text(ctx,object.assetCaption,px,py,pw,14,false,false)+4:0
    const hasImage=Boolean(object.assetId), hasCurve=object.visual?.type==='curve'
    if(hasImage&&hasCurve)throw Error('Imagem e gráfico na mesma caixa não suportados nesta etapa.')
    let cy=py
    const used=titleH+contentH+flowH+captionH+(titleH?4:0)+(contentH?4:0)
    if(used>ph || ((hasImage||hasCurve)&&ph-used<60))throw Error('Conteúdo excede a área; ajuste o layout antes de gravar.')
    cy+=text(ctx,object.title,px,cy,pw,18,true)+(titleH?4:0)
    cy+=text(ctx,object.content,px,cy,pw,18)+(contentH?4:0)
    if(flow)cy+=text(ctx,flow,px,cy,pw,16,true)+8
    if(hasImage){const img=images.get(object.assetId!)!;const ih=y+h-12-cy-captionH;imageObject(ctx,object,img,px,cy,pw,ih);cy+=ih+4;text(ctx,object.assetCaption??'',px,cy,pw,14)}
    if(object.visual?.type==='curve')curve(ctx,object.visual,px,cy,pw,y+h-12-cy)
  }
}
export interface NativeRecordingDeck {
  title:string
  frames:{title:string;sceneId:string;revealStep:number;image:HTMLImageElement;url:string}[]
  dispose:()=>void
}
async function loadImage(url:string):Promise<HTMLImageElement>{
  const image=new Image();image.src=url;await image.decode();return image
}
export async function prepareNativeRecording(doc:PresentationDocument, getAsset:(id:string)=>Promise<LibraryAsset|null>, progress:(done:number,total:number)=>void=()=>{}):Promise<NativeRecordingDeck>{
  const frames=planNativeFrames(doc),images=new Map<string,HTMLImageElement>(),assetUrls:string[]=[],urls:string[]=[]
  const dispose=()=>{urls.splice(0).forEach(url=>URL.revokeObjectURL(url))}
  try {
    let decodedPixels=0
    for(const id of new Set(frames.flatMap(f=>f.objects.flatMap(o=>o.assetId?[o.assetId]:[])))){
      const asset=await getAsset(id)
      if(!asset)throw Error('Recurso ausente na biblioteca local.')
      if(asset.kind!=='image')throw Error('Áudio incorporado ainda não é suportado nesta fonte. Use o compartilhamento de tela.')
      const url=URL.createObjectURL(asset.original);assetUrls.push(url)
      const image=await loadImage(url);decodedPixels+=image.naturalWidth*image.naturalHeight
      if(decodedPixels>50_000_000)throw Error('Imagens excedem o limite inicial de memória. Reduza a resolução ou divida a aula.')
      images.set(id,image)
    }
    const canvas=document.createElement('canvas');canvas.width=W*2;canvas.height=H*2
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas indisponível.')
    ctx.scale(2,2)
    const output:NativeRecordingDeck['frames']=[]
    for(const frame of frames){
      try {drawFrame(ctx,frame,images)}catch(error){throw Error(`“${frame.title}”: ${(error as Error).message}`)}
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Falha ao preparar quadro.')),'image/png'))
      const url=URL.createObjectURL(blob);urls.push(url)
      output.push({title:frame.title,sceneId:frame.sceneId,revealStep:frame.revealStep,url,image:await loadImage(url)})
      progress(output.length,frames.length)
    }
    return {title:doc.title,frames:output,dispose}
  }catch(error){dispose();throw error}
  finally{assetUrls.forEach(url=>URL.revokeObjectURL(url))}
}
