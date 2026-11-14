import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Lock, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import pb from '@/lib/pocketbase/client'
import { BrandMark } from '@/components/studio/AppShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { describeAuthError } from '@/lib/studio/authErrors'

const ConfirmPasswordReset = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token')?.trim() ?? ''
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!token) {
      toast.error('Link de redefinição inválido. Solicite um novo link na tela de entrada.')
      return
    }
    if (password.length < 8) {
      toast.error('A nova senha precisa ter ao menos 8 caracteres.')
      return
    }
    if (password !== passwordConfirm) {
      toast.error('As senhas não coincidem. Digite a mesma senha nos dois campos.')
      return
    }
    setBusy(true)
    try {
      await pb.collection('users').confirmPasswordReset(token, password, passwordConfirm)
      toast.success('Senha redefinida com sucesso. Entre com sua nova senha.')
      navigate('/entrar', { replace: true })
    } catch (error) {
      toast.error(describeAuthError(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8">
          <BrandMark />
        </div>
        <h1 className="font-display text-2xl font-semibold">Definir nova senha</h1>

        {token ? (
          <>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Escolha uma nova senha para acessar o estúdio.
            </p>
            <form onSubmit={submit} className="mt-7 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="new-password">Nova senha</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="new-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo de 8 caracteres"
                    className="pl-9"
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Confirmar senha</Label>
                <div className="relative">
                  <ShieldCheck className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="confirm-password"
                    type="password"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    placeholder="Repita a nova senha"
                    className="pl-9"
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? 'Aguarde…' : 'Redefinir senha'}
              </Button>
            </form>
          </>
        ) : (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-muted-foreground">
              Este link de redefinição de senha é inválido ou está incompleto. Solicite um novo link
              na tela de entrada e use o botão mais recente enviado para o seu e-mail.
            </p>
            <Button asChild className="w-full">
              <Link to="/entrar">Voltar para a entrada</Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

export default ConfirmPasswordReset
