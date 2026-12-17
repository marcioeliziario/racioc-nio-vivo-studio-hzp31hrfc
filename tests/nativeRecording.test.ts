import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPilotPresentation } from '@/lib/presentations/document'
import { planNativeFrames, prepareNativeRecording, wrapNativeText, MAX_NATIVE_FRAMES } from '@/lib/presentations/nativeRecording'
import { getSlideLayout } from '@/lib/presentations/slideLayout'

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
  it('rejects unsupported interactive, animated and cropped content rather than omitting it',()=>{
    expect(()=>planNativeFrames(createPilotPresentation())).toThrow('simulação interativa')
    const doc=simple();doc.scenes[0].objects[0].motion={enter:'fade'}
    expect(()=>planNativeFrames(doc)).toThrow('animações')
    delete doc.scenes[0].objects[0].motion
    doc.scenes[0].objects[0].layout={x:0,y:0,width:1,height:1,cropX:0}
    expect(()=>planNativeFrames(doc)).toThrow('recortes')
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
  it('rejects embedded audio before attempting image decoding',async()=>{
    const doc=simple();doc.scenes[0].objects[0].assetId='audio'
    await expect(prepareNativeRecording(doc,async()=>({kind:'audio'} as never))).rejects.toThrow('Áudio incorporado')
  })
})

describe('native render lifecycle (simulated browser)',()=>{
  afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})
  const setup=()=>{
    const fillText=vi.fn(), revoke=vi.fn(), create=vi.fn().mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second').mockReturnValueOnce('blob:third')
    const ctx={scale:vi.fn(),fillRect:vi.fn(),strokeRect:vi.fn(),measureText:(s:string)=>({width:s.length*8}),fillText}
    vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(ctx as never)
    vi.spyOn(HTMLCanvasElement.prototype,'toBlob').mockImplementation(cb=>cb(new Blob(['frame'],{type:'image/png'})))
    vi.stubGlobal('URL',{createObjectURL:create,revokeObjectURL:revoke})
    vi.stubGlobal('Image',class{src='';decode=vi.fn().mockResolvedValue(undefined)})
    return {fillText,revoke,create}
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
})
