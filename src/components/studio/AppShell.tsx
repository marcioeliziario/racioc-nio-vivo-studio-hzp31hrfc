import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { ExternalLink, FilmIcon, LayoutGrid, LogOut, Settings, Smartphone, Tablet } from 'lucide-react'
import { useStudioAuth } from '@/context/StudioAuth'
import { Button } from '@/components/ui/button'
import ConnectIpadDialog from '@/components/studio/ConnectIpadDialog'
import { cn } from '@/lib/utils'

const clubUrl = (() => {
  const raw = (import.meta.env.VITE_RV_CLUB_URL as string | undefined)?.trim()
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null
    return new URL('/painel', url.origin).toString()
  } catch {
    return null
  }
})()

const navItems = [
  { to: '/biblioteca', label: 'Biblioteca', icon: LayoutGrid },
  { to: '/configuracoes', label: 'Identidade visual', icon: Settings },
  { to: '/controle', label: 'Controle remoto', icon: Smartphone },
]

export const BrandMark = ({ compact = false }: { compact?: boolean }) => (
  <div className="flex items-center gap-2.5">
    <span className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-brand-ink">
      <span className="h-4 w-4 rounded-full border-2 border-brand-gold" />
      <span className="absolute h-1.5 w-1.5 rounded-full bg-brand-gold" />
    </span>
    {!compact ? (
      <span className="leading-none">
        <span className="block font-display text-[15px] font-semibold tracking-tight text-foreground">
          Raciocínio Vivo
        </span>
        <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.22em] text-brand-gold">
          Studio
        </span>
      </span>
    ) : null}
  </div>
)

const AppShell = () => {
  const { user, logout } = useStudioAuth()
  const navigate = useNavigate()
  const [ipadDialogOpen, setIpadDialogOpen] = useState(false)

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-6 px-5">
          <div className="flex items-center gap-8">
            <NavLink to="/biblioteca" aria-label="Raciocínio Vivo Studio">
              <BrandMark />
            </NavLink>
            <nav className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-secondary text-foreground'
                        : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                    )
                  }
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              ))}
              {clubUrl && (
                <a
                  href={clubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                >
                  Club <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-right text-xs leading-tight text-muted-foreground sm:block">
              <span className="block font-medium text-foreground">
                {user?.name || 'Professor(a)'}
              </span>
              {user?.email}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="gap-2"
              onClick={() => setIpadDialogOpen(true)}
            >
              <Tablet className="h-4 w-4" />
              <span className="hidden sm:inline">Conectar iPad</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-2 text-muted-foreground"
              onClick={() => {
                logout()
                navigate('/entrar')
              }}
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </div>
      </header>

      <ConnectIpadDialog
        open={ipadDialogOpen}
        onOpenChange={setIpadDialogOpen}
        projectId={null}
        projectTitle={null}
      />

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-border/70 bg-white/60">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-1 px-5 py-4 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-1.5">
            <FilmIcon className="h-3.5 w-3.5 text-brand-gold" />
            Gravação local: vídeos e áudios não saem deste computador.
          </span>
          <span>Raciocínio Vivo Studio · v0.2</span>
        </div>
      </footer>
    </div>
  )
}

export default AppShell
