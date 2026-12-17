import {
  Navigate,
  useLocation,
  Route,
  RouterProvider,
  createBrowserRouter,
  createRoutesFromElements,
} from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider, useStudioAuth } from '@/context/StudioAuth'
import AppShell from '@/components/studio/AppShell'
import Login from './pages/Login'
import ConfirmPasswordReset from './pages/ConfirmPasswordReset'
import Biblioteca from './pages/Biblioteca'
import Apresentacoes from './pages/Apresentacoes'
import Estudio from './pages/Estudio'
import Configuracoes from './pages/Configuracoes'
import Controle from './pages/Controle'
import PresenterRemote from './pages/PresenterRemote'
import NotFound from './pages/NotFound'
import EcgLab from './pages/EcgLab'
import CardioLab from './pages/CardioLab'

const RequireAuth = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoading } = useStudioAuth()
  const location=useLocation()
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span className="h-2 w-2 animate-pulse-rec rounded-full bg-brand-gold" />
          Carregando o estúdio…
        </div>
      </div>
    )
  }
  if (!user) return <Navigate to="/entrar" replace state={{returnTo:location.pathname==='/controle-apresentacao'?location.pathname+location.hash:undefined}} />
  return <>{children}</>
}

/**
 * Data router (createBrowserRouter) — necessário para o useBlocker do Estúdio
 * (guarda de navegação durante a gravação, P-15.1).
 * Os Toaster/Sonner ficam fora das rotas para que os toasts do Login (sonner)
 * e do Estúdio continuem funcionando em qualquer tela.
 */
const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route path="/entrar" element={<Login />} />
      <Route path="/confirm-password-reset" element={<ConfirmPasswordReset />} />
      <Route path="/controle-apresentacao" element={<RequireAuth><PresenterRemote/></RequireAuth>} />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Navigate to="/biblioteca" replace />} />
        <Route path="/biblioteca" element={<Biblioteca />} />
        <Route path="/apresentacoes" element={<Apresentacoes />} />
        <Route path="/laboratorio/ecg" element={<EcgLab />} />
        <Route path="/laboratorio/cardio" element={<CardioLab />} />
        <Route path="/estudio/:projectId" element={<Estudio />} />
        <Route path="/configuracoes" element={<Configuracoes />} />
        <Route path="/controle" element={<Controle />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </>,
  ),
)

const App = () => (
  <TooltipProvider>
    <Toaster />
    <Sonner />
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </TooltipProvider>
)

export default App
