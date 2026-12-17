import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import Apresentacoes from '@/pages/Apresentacoes'

vi.mock('@/context/StudioAuth', () => ({useStudioAuth: () => ({user: {id: 'isolated-test-user'}})}))

beforeEach(() => localStorage.clear())

describe('editor de apresentações', () => {
  it('salva, recupera e revela conteúdo em etapas', () => {
    const view = render(<Apresentacoes />)
    fireEvent.click(screen.getByText('Criar apresentação'))
    fireEvent.change(screen.getByLabelText('Título da apresentação'), {target:{value:'Aula de teste'}})
    fireEvent.click(screen.getByText('+ pergunta'))
    fireEvent.change(screen.getByLabelText('Conteúdo'), {target:{value:'Qual hipótese?'}})
    fireEvent.change(screen.getByLabelText('Etapa de revelação'), {target:{value:'1'}})
    fireEvent.change(screen.getByLabelText('Notas do professor'), {target:{value:'Nota privada'}})
    view.unmount()
    render(<Apresentacoes />)
    fireEvent.click(screen.getByText(/Aula de teste/))
    expect((screen.getByLabelText('Notas do professor') as HTMLTextAreaElement).value).toBe('Nota privada')
    fireEvent.click(screen.getByText('Apresentar'))
    expect(screen.queryByText('Qual hipótese?')).toBeNull()
    fireEvent.click(screen.getByText('Próximo / revelar'))
    expect(screen.getByText('Qual hipótese?')).toBeTruthy()
  })
  it('renderiza diagrama e curva editável do piloto com tabela acessível', () => {
    render(<Apresentacoes />)
    fireEvent.click(screen.getByText('Criar demonstração clínica'))
    fireEvent.click(screen.getByRole('button', {name:/^3\. A circulação como sistema$/}))
    expect(screen.getByRole('img', {name:/Retorno venoso/})).toBeTruthy()
    fireEvent.click(screen.getByRole('button', {name:/^4\. Frank-Starling: representação conceitual$/}))
    expect(screen.getByRole('img', {name:'Enchimento e desempenho'})).toBeTruthy()
    expect(screen.getByText('Tabela acessível dos dados ilustrativos')).toBeTruthy()
  })

  it('alternates fixed canvas and portrait study without changing reveal or saved document', () => {
    const { container } = render(<Apresentacoes />)
    fireEvent.click(screen.getByText('Criar demonstração clínica'))
    expect(container.querySelector('[data-rv-canvas="16:9"]')).toBeTruthy()
    const before = localStorage.getItem('rv-studio-presentations-v1:isolated-test-user')
    fireEvent.click(screen.getByText('Apresentar'))
    const stage = screen.getByLabelText('Área de apresentação')
    fireEvent.click(screen.getByText('Slide 16:9'))
    expect(stage.querySelector('[data-rv-canvas="16:9"]')).toBeTruthy()
    expect(within(stage).queryByText('Discussão')).toBeNull()
    expect(screen.getByText('Próximo slide').closest('aside')?.querySelector('[data-rv-canvas="16:9"]')).toBeTruthy()
    fireEvent.click(screen.getByText('Leitura vertical'))
    expect(stage.querySelector('[data-rv-canvas]')).toBeNull()
    expect(screen.queryByText('Próximo slide')).toBeNull()
    expect(within(stage).queryByText('Discussão')).toBeNull()
    fireEvent.click(screen.getByText('Próximo / revelar'))
    expect(within(stage).getByText('Discussão')).toBeTruthy()
    fireEvent.click(screen.getByText('Slide 16:9'))
    expect(stage.querySelector('[data-rv-canvas="16:9"]')).toBeTruthy()
    expect(within(stage).getByText('Discussão')).toBeTruthy()
    expect(localStorage.getItem('rv-studio-presentations-v1:isolated-test-user')).toBe(before)
  })

  it('starts presenting at the currently selected slide', () => {
    render(<Apresentacoes />)
    fireEvent.click(screen.getByText('Criar demonstração clínica'))
    fireEvent.click(screen.getByRole('button', {name:/^3\. A circulação como sistema$/}))
    fireEvent.click(screen.getByText('Apresentar'))
    expect(screen.getByText('Cena 3/5 · Etapa 0')).toBeTruthy()
  })

  it('uses PageDown for progressive reveal and ignores repeated key events', () => {
    render(<Apresentacoes />)
    fireEvent.click(screen.getByText('Criar demonstração clínica'))
    fireEvent.click(screen.getByText('Apresentar'))
    fireEvent.keyDown(window,{key:'PageDown',repeat:false})
    expect(screen.getByText('Cena 1/5 · Etapa 1')).toBeTruthy()
    fireEvent.keyDown(window,{key:'PageDown',repeat:true})
    expect(screen.getByText('Cena 1/5 · Etapa 1')).toBeTruthy()
    fireEvent.keyDown(window,{key:'PageDown',repeat:false})
    expect(screen.getByText('Cena 1/5 · Etapa 2')).toBeTruthy()
    fireEvent.keyDown(window,{key:'PageDown',repeat:false})
    expect(screen.getByText('Cena 2/5 · Etapa 0')).toBeTruthy()
  })

  it('mantém a apresentação local disponível sem iniciar pareamento quando o remoto está desabilitado', () => {
    render(<Apresentacoes />)
    fireEvent.click(screen.getByText('Criar demonstração clínica'))
    fireEvent.click(screen.getByText('Apresentar'))
    expect(screen.queryByRole('button', {name:'Conectar celular/tablet'})).toBeNull()
    expect(screen.getByText(/Controle remoto entre dispositivos: aguardando/)).toBeTruthy()
    expect(screen.getByRole('button', {name:'Configurar passador'})).toBeTruthy()
    fireEvent.keyDown(window,{key:'PageDown'})
    expect(screen.getByText('Cena 1/5 · Etapa 1')).toBeTruthy()
  })

  it('não sobrescreve dados ilegíveis', () => {
    localStorage.setItem('rv-studio-presentations-v1:isolated-test-user', '{dados incompletos')
    render(<Apresentacoes />)
    expect(screen.getByRole('alert').textContent).toContain('Nenhum dado foi substituído')
    expect(localStorage.getItem('rv-studio-presentations-v1:isolated-test-user')).toBe('{dados incompletos')
  })
})
