// @vitest-environment node
import { describe,expect,it } from 'vitest'
import { defaultEcgConfig } from '../src/lib/ecg/engine'
import { exportRvDeck,importRvDeck } from '../src/lib/presentations/rvdeck'
import { createPilotPresentation } from '../src/lib/presentations/document'
describe('ECG in RVDeck v2',()=>{
  it('round-trips the scientific visual without assets',async()=>{
    const doc=createPilotPresentation()
    const o=doc.scenes[1].objects[0]
    o.visual={type:'ecg',engineVersion:1,config:{...defaultEcgConfig,speed:50}}
    const recovered=await importRvDeck(await exportRvDeck(doc,[]))
    expect(recovered.document.scenes[1].objects[0].visual).toEqual(o.visual)
    expect(recovered.assets).toEqual([])
  })
  it('rejects an invalid ECG visual before export',async()=>{
    const doc=createPilotPresentation()
    doc.scenes[1].objects[0].visual={type:'ecg',engineVersion:1,config:{...defaultEcgConfig,bpm:10000}}
    await expect(exportRvDeck(doc,[])).rejects.toThrow('Objeto ECG inválido')
  })
})
