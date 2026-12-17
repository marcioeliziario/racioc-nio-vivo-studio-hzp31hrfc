import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPilotPresentation } from '@/lib/presentations/document'
import { planNativeFrames, prepareNativeRecording, wrapNativeText, MAX_NATIVE_FRAMES } from '@/lib/presentations/nativeRecording'
import { getSlideLayout } from '@/lib/presentations/slideLayout'
import { drawPreview } from '@/lib/studio/scene'
import { defaultFrame } from '@/lib/studio/presets'

const simple=()=>{
  const d=createPilotPresentation()
  d.scenes=d.scenes.slice(0,1)
  d.scenes[0].teacherNotes='PRIVATE_NOTE'
  d.scenes[0].objects[0].references=['PRIVATE_REF']
  return d
}

describe('native presentation source',()=>{
  it('uses the complete scene layout so cards do not move between revelations',()=>{
    const doc=simple(),frames=planNativeFrames(doc)
    expect(frames.map(f=>f.revealStep)).toEqual([0,1,2])
    expect(frames[0].objects[0].layout).toEqual(getSlideLayout(doc.scenes[0]).get('caso'))
    expect(frames[0].objects[0].layout).toEqual(frames[2].objects.find(o=>o.id==='caso')?.layout)
    expect(JSON.stringify(frames)).not.toMatch(/PRIVATE_NOTE|PRIVATE_REF/)
  })
  it('accepts edema and entrance animations, rejects unsupported crops and notes drawn on the slide',()=>{
    expect(planNativeFrames(createPilotPresentation()).some(f=>f.objects.some(o=>o.kind==='simulacao'))).toBe(true)
    const doc=simple();doc.scenes[0].objects[0].motion={enter:'fade'}
    expect(planNativeFrames(doc)[0].objects[0].motion?.enter).toBe('fade')
    doc.scenes[0].objects[0].layout={x:0,y:0,width:1,height:1,cropX:0}
    expect(()=>planNativeFrames(doc)).toThrow('recortes')
    delete doc.scenes[0].objects[0].layout
    doc.scenes[0].objects[0].annotation={type:'arrow',x:0,y:0}
    expect(()=>planNativeFrames(doc)).toThrow('anotações')
  })
  it('limits the total count including revelations before generating any frames',()=>{
    const doc=simple()
    doc.scenes=Array.from({length:MAX_NATIVE_FRAMES},(_,i)=>({...doc.scenes[0],id:String(i)}))
    expect(()=>planNativeFrames(doc)).toThrow('Limite inicial')
  })
  it('wraps clinical text without dropping values or hiding an overlong token',()=>{
    expect(wrapNativeText('PA 120/80 mmHg\nFC 80 bpm',10,s=>s.length)).toEqual(['PA 120/80','mmHg','FC 80 bpm'])
    expect(()=>wrapNativeText('120/80mmHg',5,s=>s.length)).toThrow('excede')
  })
  it('fails before rendering when a referenced asset is missing',async()=>{
    const doc=simple();doc.scenes[0].objects[0].assetId='missing'
    const get=vi.fn().mockResolvedValue(null)
    await expect(prepareNativeRecording(doc,get)).rejects.toThrow('Recurso ausente')
    expect(get).toHaveBeenCalledOnce()
  })
  it('rejects empty embedded audio before attempting image decoding',async()=>{
    const doc=simple();doc.scenes[0].objects[0].assetId='audio'
    await expect(prepareNativeRecording(doc,async()=>({kind:'audio'} as never))).rejects.toThrow('Áudio incorporado')
  })
})

describe('native render lifecycle (simulated browser)',()=>{
  afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})
  const setup=()=>{
    const fillText=vi.fn(), revoke=vi.fn(), create=vi.fn().mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second').mockReturnValueOnce('blob:third')
    const ctx={globalAlpha:1,save:vi.fn(),restore:vi.fn(),scale:vi.fn(),translate:vi.fn(),rotate:vi.fn(),beginPath:vi.fn(),rect:vi.fn(),clip:vi.fn(),moveTo:vi.fn(),lineTo:vi.fn(),bezierCurveTo:vi.fn(),quadraticCurveTo:vi.fn(),closePath:vi.fn(),arc:vi.fn(),fill:vi.fn(),stroke:vi.fn(),drawImage:vi.fn(),clearRect:vi.fn(),fillRect:vi.fn(),strokeRect:vi.fn(),measureText:(s:string)=>({width:s.length*8}),fillText}
    vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(ctx as never)
    vi.spyOn(HTMLCanvasElement.prototype,'toBlob').mockImplementation(cb=>cb(new Blob(['frame'],{type:'image/png'})))
    vi.stubGlobal('URL',{createObjectURL:create,revokeObjectURL:revoke})
    vi.stubGlobal('Image',class{src='';decode=vi.fn().mockResolvedValue(undefined)})
    return {fillText,revoke,create,ctx}
  }
  it('prepares an image per reveal, excludes private fields, and releases all URLs',async()=>{
    const {fillText,revoke}=setup()
    const doc=simple()
    doc.scenes[0].objects=doc.scenes[0].objects.map((o,i)=>({...o,title:'Item '+i,content:'Texto '+i}))
    const progress=vi.fn()
    const native=await prepareNativeRecording(doc,vi.fn(),progress)
    expect(native.frames.map(f=>f.revealStep)).toEqual([0,1,2])
    expect(progress.mock.calls).toEqual([[1,3],[2,3],[3,3]])
    expect(JSON.stringify(fillText.mock.calls)).not.toMatch(/PRIVATE_NOTE|PRIVATE_REF/)
    expect(revoke).not.toHaveBeenCalled()
    native.dispose();native.dispose()
    expect(revoke.mock.calls).toEqual([['blob:first'],['blob:second'],['blob:third']])
  })
  it('releases frames already prepared when a subsequent reveal cannot fit',async()=>{
    const {revoke}=setup()
    const doc=simple()
    doc.scenes[0].objects=doc.scenes[0].objects.map((o,i)=>({...o,title:'Item '+i,content:i===1?'X'.repeat(1000):'Texto '+i}))
    await expect(prepareNativeRecording(doc,vi.fn())).rejects.toThrow('excede')
    expect(revoke.mock.calls).toEqual([['blob:first']])
  })
  it('renders the interactive frame into the same live canvas sampled by both aspect compositors',async()=>{
    const {ctx,fillText}=setup()
    const doc=simple()
    doc.scenes[0].objects=[{id:'edema',kind:'simulacao',title:'Edema',content:'',revealAt:0,references:['PRIVATE_REF'],reviewStatus:'em_revisao',visual:{type:'edema'},motion:{enter:'fade',durationMs:500}}]
    const deck=await prepareNativeRecording(doc,vi.fn())
    expect(deck.liveCanvas.width).toBe(1920)
    expect(deck.liveCanvas.height).toBe(1080)
    deck.playback.controlTissue('edema','press',100)
    expect(fillText.mock.calls.some(c=>String(c[0]).includes('Compressão'))).toBe(true)
    deck.playback.controlTissue('edema','release',200)
    deck.playback.render(1000)
    expect(fillText.mock.calls.some(c=>String(c[0]).includes('Depressão residual'))).toBe(true)
    for(const aspect of ['16:9','9:16'] as const){
      const dest=document.createElement('canvas');dest.width=aspect==='16:9'?1920:1080;dest.height=aspect==='16:9'?1080:1920
      drawPreview(dest,{aspect,frame:defaultFrame(aspect),sources:{camera:null,screen:null,slideImage:null,slideCanvas:deck.liveCanvas,slide:null},logo:null,watermark:false,brandName:'RV'})
    }
    expect(ctx.drawImage.mock.calls.filter(call=>call[0]===deck.liveCanvas)).toHaveLength(2)
    expect(JSON.stringify(fillText.mock.calls)).not.toMatch(/PRIVATE_NOTE|PRIVATE_REF/)
    deck.dispose()
    expect(deck.playback.render(2000)).toBe(false)
  })

  it('prepares every scene of the authored pilot including the edema demonstration',async()=>{
    const {create}=setup()
    let id=0;create.mockReset().mockImplementation(()=>`blob:pilot-${++id}`)
    const doc=createPilotPresentation()
    const native=await prepareNativeRecording(doc,vi.fn())
    expect(native.frames.length).toBe(planNativeFrames(doc).length)
    const idx=native.frames.findIndex(f=>f.sceneId==='palpacao')
    native.playback.select(idx,100)
    expect(native.playback.controls()[0].title).toBe('Palpação do edema')
    native.dispose()
  })

  it('retains authored audio locally and exposes it only after its reveal',async()=>{
    const {create}=setup();let n=0;create.mockReset().mockImplementation(()=>`blob:audio-${++n}`)
    const doc=simple()
    doc.scenes[0].objects[1].assetId='ausculta'
    doc.scenes[0].objects[1].assetCaption='Som didático'
    const blob=new Blob(['audio'],{type:'audio/wav'})
    const native=await prepareNativeRecording(doc,async()=>({kind:'audio',original:blob} as never))
    expect(native.visibleAudio(0)).toEqual([])
    expect(native.visibleAudio(1)).toEqual([{id:'ausculta',title:'Som didático'}])
    expect(native.audioClips.get('ausculta')).toBe(blob)
    native.dispose();expect(native.audioClips.size).toBe(0)
  })

})
