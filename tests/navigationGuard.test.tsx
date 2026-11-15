/**
 * P-15.1 — Testes de proteção de navegação (useNavigationGuard + ExitConfirmDialog).
 * Estes testes cobrem a lógica de bloqueio e o diálogo em jsdom —
 * o aviso nativo de beforeunload (cenário 2) e câmera/microfone reais exigem
 * validação manual em navegador (ver docs/TESTES-P15.1.md).
 *
 * O useNavigationGuard usa useBlocker, que exige um data router — por isso os
 * testes montam um createMemoryRouter (o mesmo desenho do App.tsx).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import {
  createMemoryRouter,
  RouterProvider,
  createRoutesFromElements,
  Route,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { useNavigationGuard } from '@/hooks/useNavigationGuard'
import ExitConfirmDialog from '@/components/studio/ExitConfirmDialog'

const probe = vi.fn()

function ProbePage() {
  const location = useLocation()
  probe(location.pathname)
  return <div data-testid="probe">página: {location.pathname}</div>
}

/** Página de teste que usa o guard e navega via useNavigate (como o Estudio) */
function GuardedPage({ blocked }: { blocked: boolean }) {
  const guard = useNavigationGuard(blocked)
  const navigate = useNavigate()
  return (
    <div>
      <div data-testid="guarded">estúdio</div>
      <button data-testid="go" onClick={() => navigate('/biblioteca')}>
        sair
      </button>
      <button data-testid="cancel" onClick={guard.cancel}>
        cancelar
      </button>
      <button data-testid="confirm" onClick={guard.confirm}>
        confirmar saída
      </button>
      <ExitConfirmDialog
        open={guard.pending}
        mode="recording"
        onConfirmExit={guard.confirm}
        onCancel={guard.cancel}
      />
    </div>
  )
}

const buildRouter = (blocked: boolean) =>
  createMemoryRouter(
    createRoutesFromElements(
      <>
        <Route path="/estudio" element={<GuardedPage blocked={blocked} />} />
        <Route path="/biblioteca" element={<ProbePage />} />
      </>,
    ),
    { initialEntries: ['/estudio'] },
  )

const renderApp = (blocked: boolean) => render(<RouterProvider router={buildRouter(blocked)} />)

beforeEach(() => {
  probe.mockClear()
})

describe('useNavigationGuard — lógica de bloqueio', () => {
  it('cenário 1 — tentativa de navegação durante gravação: intercepta e mostra o diálogo', () => {
    renderApp(true)
    fireEvent.click(screen.getByTestId('go'))
    // navegação NÃO aconteceu
    expect(screen.getByTestId('guarded')).toBeInTheDocument()
    expect(screen.queryByTestId('probe')).not.toBeInTheDocument()
    // diálogo de confirmação com explicação do risco
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/perder a gravação/i)).toBeInTheDocument()
  })

  it('cenário 2 — cancelar a saída mantém a gravação: continua na página, guard rearmado', () => {
    renderApp(true)
    fireEvent.click(screen.getByTestId('go'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('cancel'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('guarded')).toBeInTheDocument()
    // nova tentativa volta a bloquear (guard rearmou)
    fireEvent.click(screen.getByTestId('go'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('cenário 6 — navegação após salvamento (sem bloqueio): sai direto, sem diálogo', () => {
    renderApp(false)
    fireEvent.click(screen.getByTestId('go'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('probe')).toBeInTheDocument()
    expect(screen.queryByTestId('guarded')).not.toBeInTheDocument()
  })

  it('com bloqueio ativo, beforeunload é registrado e preventDefault é chamado', () => {
    renderApp(true)
    const event = new Event('beforeunload', { cancelable: true })
    const prevent = vi.spyOn(event, 'preventDefault')
    window.dispatchEvent(event)
    expect(prevent).toHaveBeenCalled()
  })

  it('sem bloqueio, beforeunload não interfere', () => {
    renderApp(false)
    const event = new Event('beforeunload', { cancelable: true })
    const prevent = vi.spyOn(event, 'preventDefault')
    window.dispatchEvent(event)
    expect(prevent).not.toHaveBeenCalled()
  })
})

describe('ExitConfirmDialog', () => {
  it('explica o risco de perda da gravação em português', () => {
    render(<ExitConfirmDialog open mode="recording" onConfirmExit={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/sair durante a gravação/i)).toBeInTheDocument()
    expect(screen.getByText(/perder a gravação/i)).toBeInTheDocument()
  })

  it('modo finalizing descreve o risco de interromper o salvamento', () => {
    render(
      <ExitConfirmDialog open mode="finalizing" onConfirmExit={() => {}} onCancel={() => {}} />,
    )
    expect(screen.getByText(/finaliza[cç]/i)).toBeInTheDocument()
    expect(screen.getByText(/salvamento/i)).toBeInTheDocument()
  })

  it('confirmar a saída chama onConfirmExit; ficar chama onCancel', () => {
    const onConfirmExit = vi.fn()
    const onCancel = vi.fn()
    render(
      <ExitConfirmDialog open mode="recording" onConfirmExit={onConfirmExit} onCancel={onCancel} />,
    )
    fireEvent.click(screen.getByRole('button', { name: /sair e perder/i }))
    expect(onConfirmExit).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /continuar gravando/i }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('aberta com open=false não renderiza nada', () => {
    render(
      <ExitConfirmDialog
        open={false}
        mode="recording"
        onConfirmExit={() => {}}
        onCancel={() => {}}
      />,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
