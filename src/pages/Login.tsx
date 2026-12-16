import { useState } from 'react'
import { Navigate, useNavigate, useLocation } from 'react-router-dom'
import { Lock, Mail, ShieldCheck, User } from 'lucide-react'
import { toast } from 'sonner'
import { useStudioAuth } from '@/context/StudioAuth'
import { BrandMark } from '@/components/studio/AppShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { describeAuthError } from '@/lib/studio/authErrors'

const Login = () => {
  const { user, login, register, requestPasswordReset } = useStudioAuth()
  const navigate = useNavigate()
  const location=useLocation()
  const requested=location.state?.returnTo
  // Do not accept arbitrary redirects or external destinations.
  const destination=typeof requested==='string'&&/^\/controle-apresentacao(?:#chave=[0-9a-f-]{36})?$/i.test(requested)?requested:'/biblioteca'
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={destination} replace />

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      if (mode === 'entrar') {
        await login(email, password)
        toast.success('Bem-vindo de volta ao estúdio.')
        navigate(destination,{replace:true})
      } else {
        if (password.length < 8) {
          toast.error('A senha precisa ter ao menos 8 caracteres.')
          return
        }
        await register(email, password, name)
        toast.success('Conta criada. Seus projetos ficam privados.')
        navigate(destination,{replace:true})
      }
    } catch (error) {
      toast.error(describeAuthError(error))
    } finally {
      setBusy(false)
    }
  }

  const recover = async () => {
    if (!email.trim()) {
      toast.error('Informe o e-mail para receber o link de redefinição.')
      return
    }
    try {
      await requestPasswordReset(email)
      toast.success(
        'Se este e-mail estiver cadastrado, você receberá um link para redefinir sua senha em instantes.',
        { id: 'password-reset', duration: 8000 },
      )
    } catch (error) {
      toast.error(describeAuthError(error), { id: 'password-reset', duration: 8000 })
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-brand-ink p-12 text-white lg:flex">
        <div className="absolute inset-x-0 top-0 h-1 bg-brand-gold" />
        <div className="relative">
          <span className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
              <span className="h-4 w-4 rounded-full border-2 border-brand-gold" />
              <span className="absolute h-1.5 w-1.5 rounded-full bg-brand-gold" />
            </span>
            <span className="leading-none">
              <span className="block font-display text-[15px] font-semibold">Raciocínio Vivo</span>
              <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.22em] text-brand-gold">
                Studio
              </span>
            </span>
          </span>
        </div>

        <div className="relative max-w-md">
          <h1 className="font-display text-4xl font-semibold leading-tight">
            Grave videoaulas com a clareza que o seu raciocínio já tem.
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-white/70">
            Webcam, microfone, tela e apresentações em um só lugar. Horizontal 16:9 e vertical 9:16
            ao mesmo tempo, anotações sobre os slides e teleprompter — tudo gravado localmente.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-white/75">
            {[
              'Vídeo e áudio nunca saem do seu computador',
              'Dois enquadramentos independentes gravados juntos',
              'Importe PDFs e imagens direto para a aula',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-[11px] uppercase tracking-[0.2em] text-white/35">
          Conteúdo clínico e educacional de alto padrão
        </p>
      </div>

      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <BrandMark />
          </div>
          <h2 className="font-display text-2xl font-semibold">Acessar o estúdio</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Seus projetos são privados e ficam vinculados apenas à sua conta.
          </p>

          <Tabs
            value={mode}
            onValueChange={(value) => setMode(value as 'entrar' | 'criar')}
            className="mt-7"
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="entrar">Entrar</TabsTrigger>
              <TabsTrigger value="criar">Criar conta</TabsTrigger>
            </TabsList>

            <TabsContent value={mode} forceMount>
              <form onSubmit={submit} className="mt-5 space-y-4">
                {mode === 'criar' ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Como devemos chamar você</Label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Seu nome"
                        className="pl-9"
                        autoComplete="name"
                      />
                    </div>
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  <Label htmlFor="email">E-mail</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@exemplo.com"
                      className="pl-9"
                      autoComplete="email"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">Senha</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'criar' ? 'Mínimo de 8 caracteres' : 'Sua senha'}
                      className="pl-9"
                      autoComplete={mode === 'criar' ? 'new-password' : 'current-password'}
                      required
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={busy}>
                  {busy
                    ? 'Aguarde…'
                    : mode === 'entrar'
                      ? 'Entrar no estúdio'
                      : 'Criar minha conta'}
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          <button
            type="button"
            onClick={recover}
            className="mt-4 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Esqueci minha senha
          </button>

          <div className="mt-8 rounded-lg border border-border/80 bg-white p-3.5 text-[11px] leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground">Privacidade por padrão.</span> O estúdio
            só guarda o projeto, os slides e os ajustes de enquadramento. As gravações permanecem no
            seu navegador e você decide onde salvar.
          </div>
        </div>
      </div>
    </div>
  )
}

export default Login
