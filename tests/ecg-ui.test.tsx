import { render, screen, fireEvent } from '@testing-library/react'
import { describe,it,expect,vi } from 'vitest'
import { EcgSimulation, EcgControlContext } from '../src/components/studio/EcgSimulation'
import { defaultEcgConfig } from '../src/lib/ecg/engine'
import { ScientificVisual } from '../src/components/studio/ScientificVisual'
import { createPilotPresentation } from '../src/lib/presentations/document'
const mockCanvas=()=>vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(null)
describe('ECG lab controls',()=>{
  it('can freeze and restart a standalone signal',()=>{
    const spy=mockCanvas()
    const view=render(<EcgSimulation config={defaultEcgConfig}/>)
    fireEvent.click(screen.getByRole('button',{name:'Congelar'}))
    expect(screen.getByRole('button',{name:'Reproduzir'})).toBeTruthy()
    fireEvent.click(screen.getByRole('button',{name:'Reiniciar'}))
    expect(screen.getByRole('button',{name:'Congelar'})).toBeTruthy()
    view.unmount();spy.mockRestore()
  })
  it('renders an ECG object rather than edema and suppresses public controls',()=>{
    const spy=mockCanvas(), obj=createPilotPresentation().scenes[1].objects[0]
    obj.visual={type:'ecg',engineVersion:1,config:defaultEcgConfig}
    const view=render(<EcgControlContext.Provider value={{epochMs:Date.now(),states:{},update:vi.fn(),publicView:true}}><ScientificVisual object={obj}/></EcgControlContext.Provider>)
    expect(screen.getByRole('img',{name:/Traçado eletrocardiográfico sintético/})).toBeTruthy()
    expect(screen.queryByRole('button',{name:'Congelar'})).toBeNull()
    view.unmount();spy.mockRestore()
  })
})
