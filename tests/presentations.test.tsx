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

describe('organização e salvamento explícito', () => {
  it('insere após a seleção, move, duplica, exclui e mantém a ordem após reabrir', () => {
    const view = render(<Apresentacoes />)
    fireEvent.click(screen.getByText('Criar demonstração clínica'))
    fireEvent.click(screen.getByRole('button', {name:/^3\. A circulação como sistema$/}))
    fireEvent.click(screen.getByText('Adicionar slide'))
    const key = 'rv-studio-presentations-v1:isolated-test-user'
    const read = () => JSON.parse(localStorage.getItem(key)!)[0].scenes
    const inserted = read()[3].id
    expect(read()[3].title).toBe('Novo slide')
    fireEvent.click(screen.getByRole('button', {name:'Mover slide para cima'}))
    expect(read()[2].id).toBe(inserted)
    fireEvent.click(screen.getByText('Desfazer'))
    expect(read()[3].id).toBe(inserted)
    fireEvent.click(screen.getByText('Refazer'))
    expect(read()[2].id).toBe(inserted)
    fireEvent.click(screen.getByRole('button', {name:'Duplicar', exact:true}))
    expect(read()[3].id).not.toBe(inserted)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    try {
      fireEvent.click(screen.getByRole('button', {name:'Excluir slide'}))
      expect(read()).toHaveLength(6)
    } finally { confirm.mockRestore() }
    const order = read().map((s: {id:string})=>s.id)
    fireEvent.click(screen.getByRole('button', {name:'Salvar',exact:true}))
    expect(screen.getByRole('status').textContent).toContain('Salvo neste navegador')
    view.unmount()
    render(<Apresentacoes />)
    fireEvent.click(screen.getByText(/Congestão e perfusão/))
    expect(read().map((s: {id:string})=>s.id)).toEqual(order)
  })

  it('arrasta para a posição de destino sem trocar o slide selecionado', () => {
    render(<Apresentacoes />)
    fireEvent.click(screen.getByText('Criar demonstração clínica'))
    const first = screen.getByRole('button',{name:/^1\. /})
    const last = screen.getByRole('button',{name:/^5\. /})
    const destination = last.closest('[data-slide-id]')!
    const dataTransfer = {effectAllowed:'',dropEffect:'',setData:vi.fn()}
    fireEvent.dragStart(first,{dataTransfer})
    fireEvent.dragOver(destination,{dataTransfer})
    fireEvent.drop(destination,{dataTransfer})
    const moved = screen.getByRole('button',{name:/^5\. O que o paciente nos mostra\?$/})
    expect(moved.getAttribute('aria-pressed')).toBe('true')
  })

  it('mostra falha de escrita sem descartar a edição e permite tentar novamente com Ctrl+S', () => {
    render(<Apresentacoes />)
    fireEvent.click(screen.getByText('Criar apresentação'))
    const spy = vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('quota')})
    try {
      fireEvent.change(screen.getByLabelText('Título da apresentação'), {target:{value:'Aula recuperável'}})
      expect(screen.getByRole('status').textContent).toContain('Falha ao salvar')
      expect((screen.getByLabelText('Título da apresentação') as HTMLInputElement).value).toBe('Aula recuperável')
    } finally { spy.mockRestore() }
    fireEvent.keyDown(window,{key:'s',ctrlKey:true})
    expect(screen.getByRole('status').textContent).toContain('Salvo neste navegador')
    expect(localStorage.getItem('rv-studio-presentations-v1:isolated-test-user')).toContain('Aula recuperável')
  })
})
