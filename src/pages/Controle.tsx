import { useState } from 'react'
import { Link2, LogOut, MonitorSmartphone, SkipForward } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useRemoteControl, type RemotePhase } from '@/hooks/useRemoteControl'
import { describeAuthError } from '@/lib/studio/authErrors'
import { cn } from '@/lib/utils'

const phaseInfo: Record<RemotePhase, { label: string; hint: string; tone: string }> = {
  off: {
    label: 'Sem sessão',
    hint: 'Digite o código de 6 dígitos exibido no Mac para solicitar a conexão.',
    tone: 'bg-muted text-muted-foreground',
  },
  aguardando: {
    label: 'Aguardando solicitação',
    hint: 'Aguardando o pedido de conexão deste iPad.',
    tone: 'bg-brand-gold/15 text-brand-gold',
  },
  solicitado: {
    label: 'Aguardando aprovação',
    hint: 'Aprove a conexão na tela do Mac para liberar os comandos.',
    tone: 'bg-brand-gold/15 text-brand-gold',
  },
  conectado: {
    label: 'Conectado',
    hint: 'Controle liberado. Use o botão abaixo para avançar o slide.',
    tone: 'bg-emerald-100 text-emerald-800',
  },
  revogada: {
    label: 'Desconectado',
    hint: 'O pareamento foi encerrado. Digite um novo código para conectar de novo.',
    tone: 'bg-muted text-muted-foreground',
  },
  expirada: {
    label: 'Código expirado ou recusado',
    hint: 'Gere um novo código no Mac e digite-o aqui.',
    tone: 'bg-destructive/10 text-destructive',
  },
}

const Controle = () => {
  const remote = useRemoteControl('ipad')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const { phase, session, studioState } = remote
  const info = phaseInfo[phase]
  const approved = phase === 'conectado'
  const hasSession = phase !== 'off'

  const requestConnection = async () => {
    if (code.replace(/\D/g, '').length !== 6) {
      toast.error('Digite o código de 6 dígitos exibido no Mac.')
      return
    }
    setBusy(true)
    try {
      await remote.requestPairing(code, true, '')
      setCode('')
      toast.success('Conexão solicitada. Aprove no Mac.')
    } catch (error) {
      toast.error(describeAuthError(error))
    } finally {
      setBusy(false)
    }
  }

  const nextSlide = async () => {
    setBusy(true)
    try {
      await remote.sendAdvance()
    } catch (error) {
      toast.error(describeAuthError(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-xl px-5 py-8">
      <p className="rv-label">Controle remoto</p>
      <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
        Raciocínio Vivo Studio
      </h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Use este iPad como controle do slide durante a aula.
      </p>

      <section className="rv-card mt-6 space-y-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-sm font-semibold">
            <MonitorSmartphone className="h-4 w-4 text-brand-gold" /> Conexão
          </h2>
          <span
            className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', info.tone)}
            aria-live="polite"
          >
            {info.label}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">{info.hint}</p>

        {!hasSession || phase === 'revogada' || phase === 'expirada' ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="pairing-code">Código de pareamento</Label>
              <Input
                id="pairing-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
                className="text-center font-mono text-lg tracking-[0.3em]"
              />
            </div>
            <Button
              className="w-full gap-2"
              onClick={requestConnection}
              disabled={busy || code.length !== 6}
            >
              <Link2 className="h-4 w-4" />
              Solicitar conexão
            </Button>
          </div>
        ) : null}

        {approved ? (
          <div className="space-y-4 rounded-lg border border-border/80 bg-white/70 p-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-gold">
                Projeto
              </p>
              <p className="mt-0.5 font-display text-lg font-semibold">
                {studioState?.projectTitle || session?.device_label || 'Projeto atual'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-gold">
                Slide atual
              </p>
              <p className="mt-0.5 text-2xl font-semibold tabular-nums" aria-live="polite">
                {studioState
                  ? `Slide ${studioState.slideIndex + 1} de ${studioState.slideCount}`
                  : 'Aguardando o Mac'}
              </p>
            </div>
          </div>
        ) : null}

        {hasSession ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Button
              className="h-14 gap-2 text-base"
              onClick={nextSlide}
              disabled={!approved || busy}
            >
              <SkipForward className="h-5 w-5" />
              Próximo slide
            </Button>
            <Button
              variant="outline"
              className="h-14 gap-2 text-base"
              onClick={remote.forgetLocal}
              disabled={busy}
            >
              <LogOut className="h-5 w-5" />
              Desconectar
            </Button>
          </div>
        ) : null}

        {!approved ? (
          <p className="text-xs text-muted-foreground">
            O botão Próximo slide só libera depois que o Mac aprovar o pareamento.
          </p>
        ) : null}
      </section>
    </div>
  )
}

export default Controle
