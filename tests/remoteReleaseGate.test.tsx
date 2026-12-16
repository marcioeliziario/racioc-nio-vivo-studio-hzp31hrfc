import { expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import PresenterRemote from '@/pages/PresenterRemote'

it('bloqueia a rota de pareamento quando o backend ainda não foi homologado', () => {
  render(<MemoryRouter><PresenterRemote/></MemoryRouter>)
  expect(screen.getByText(/ainda aguarda a configuração do servidor/)).toBeTruthy()
  expect(screen.queryByRole('button', {name:'Solicitar conexão'})).toBeNull()
  expect(screen.getByRole('link', {name:'Voltar às apresentações'}).getAttribute('href')).toBe('/apresentacoes')
})
