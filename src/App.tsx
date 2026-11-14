import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider, useStudioAuth } from '@/context/StudioAuth'
import AppShell from '@/components/studio/AppShell'
import Login from './pages/Login'
import ConfirmPasswordReset from './pages/ConfirmPasswordReset'
import Biblioteca from './pages/Biblioteca'
import Estudio from './pages/Estudio'
import Configuracoes from './pages/Configuracoes'
import Controle from './pages/Controle'
import NotFound from './pages/NotFound'

const RequireAuth = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoading } = useStudioAuth()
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
  if (!user) return <Navigate to="/entrar" replace />
  return <>{children}</>
}

const App = () => (
  <BrowserRouter>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AuthProvider>
        <Routes>
          <Route path="/entrar" element={<Login />} />
          <Route path="/confirm-password-reset" element={<ConfirmPasswordReset />} />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route path="/" element={<Navigate to="/biblioteca" replace />} />
            <Route path="/biblioteca" element={<Biblioteca />} />
            <Route path="/estudio/:projectId" element={<Estudio />} />
            <Route path="/configuracoes" element={<Configuracoes />} />
            <Route path="/controle" element={<Controle />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </TooltipProvider>
  </BrowserRouter>
)

export default App
