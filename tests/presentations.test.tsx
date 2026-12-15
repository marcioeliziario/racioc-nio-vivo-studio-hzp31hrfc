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

  it('não sobrescreve dados ilegíveis', () => {
    localStorage.setItem('rv-studio-presentations-v1:isolated-test-user', '{dados incompletos')
    render(<Apresentacoes />)
    expect(screen.getByRole('alert').textContent).toContain('Nenhum dado foi substituído')
    expect(localStorage.getItem('rv-studio-presentations-v1:isolated-test-user')).toBe('{dados incompletos')
  })
})
