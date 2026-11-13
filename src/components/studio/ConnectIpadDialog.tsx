/**
 * Diálogo "Conectar iPad" (v0.0.10, lado do Mac): gera a sessão de pareamento
 * do projeto ativo, exibe código temporário, QR Code para /controle, contagem
 * regressiva da validade e o fluxo aprovar/rejeitar/revogar via useRemoteControl.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Loader2, MonitorSmartphone, RefreshCw, ShieldX, X } from 'lucide-react'
import { toast } from 'sonner'
import QRCode from 'qrcode'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useRemoteControl } from '@/hooks/useRemoteControl'
import { describeAuthError } from '@/lib/studio/authErrors'
import { studioService } from '@/services/studio'
import { PAIRING_TTL_MINUTES, isSessionExpired, pairingCodeUrl } from '@/services/remoteControl'
import type { RemoteSession } from '@/services/remoteControl'
import { cn } from '@/lib/utils'

const pad = (n: number) => String(n).padStart(2, '0')

const ConnectIpadDialog = ({
  open,
  onOpenChange,
  projectId,
  projectTitle,
}: {
  open: boolean
  onOpenChange: (next: boolean) => void
  projectId: string | null
  projectTitle: string | null
}) => {
  const remote = useRemoteControl('mac')
  const { session, phase, ready, pendingApproval } = remote
  const [busy, setBusy] = useState(false)
  const [fallbackProject, setFallbackProject] = useState<{ id: string; title: string } | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [now, setNow] = useState(() => Date.now())

  const activeProjectId = projectId ?? fallbackProject?.id ?? null
  const activeProjectTitle = projectTitle ?? fallbackProject?.title ?? null

  /* Projeto ativo: o aberto mais recentemente (dono autenticado). */
  useEffect(() => {
    if (!open || projectId || fallbackProject) return
    let cancelled = false
    studioService
      .listProjects()
      .then((projects) => {
        if (cancelled) return
        const first = projects[0]
        if (first) setFallbackProject({ id: first.id, title: first.title })
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [open, projectId, fallbackProject])

  /* Contagem regressiva da validade. */
  useEffect(() => {
    if (!open || !session) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [open, session])

  /* QR Code: só a URL pública de /controle — nenhum token no conteúdo. */
  useEffect(() => {
    if (!open || !session?.session_key) {
      setQrDataUrl('')
      return
    }
    let cancelled = false
    QRCode.toDataURL(pairingCodeUrl(session.session_key), {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url)
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('')
      })
    return () => {
      cancelled = true
    }
  }, [open, session?.session_key])

  const startPairing = useCallback(async () => {
    setBusy(true)
    try {
      await remote.createSession(activeProjectId)
      setNow(Date.now())
    } catch (error) {
      toast.error(describeAuthError(error))
    } finally {
      setBusy(false)
    }
  }, [remote.createSession, activeProjectId])

  /* Ao abrir sem sessão válida (vencida/revogada/inexistente), gera o código na hora. */
  const autoStartedRef = useRef(false)
  useEffect(() => {
    if (!open) {
      autoStartedRef.current = false
      return
    }
    if (autoStartedRef.current) return
    autoStartedRef.current = true
    const current = session
    if (
      !current ||
      isSessionExpired(current) ||
      current.status === 'revogada' ||
      current.status === 'expirada'
    ) {
      void startPairing()
    }
  }, [open, session, startPairing])

  const secondsLeft = useMemo(() => {
    if (!session?.expires_at) return 0
    return Math.max(0, Math.floor((new Date(session.expires_at).getTime() - now) / 1000))
  }, [session?.expires_at, now])

  const expiryLabel = useMemo(() => {
    if (!session || phase === 'conectado') return ''
    if (secondsLeft <= 0) return 'Código expirado'
    const m = Math.floor(secondsLeft / 60)
    const s = secondsLeft % 60
    return `Expira em ${m}:${pad(s)}`
  }, [session, phase, secondsLeft])

  const deviceLabel = session?.device_label?.trim()
  const canApprove = pendingApproval && Boolean(deviceLabel)

  const handleApprove = async () => {
    if (!session) return
    setBusy(true)
    try {
      await remote.approve()
      toast.success('iPad conectado.')
    } catch (error) {
      toast.error(describeAuthError(error))
    } finally {
      setBusy(false)
    }
  }

  const handleReject = async () => {
    if (!session) return
    setBusy(true)
    try {
      await remote.reject()
      toast('Solicitação recusada.')
    } catch (error) {
      toast.error(describeAuthError(error))
    } finally {
      setBusy(false)
    }
  }

  const handleRevoke = async () => {
    if (!session) return
    setBusy(true)
    try {
      await remote.revoke()
      toast('Pareamento encerrado. O iPad perde o acesso imediatamente.')
    } catch (error) {
      toast.error(describeAuthError(error))
    } finally {
      setBusy(false)
    }
  }

  const handleNewCode = startPairing

  const statusLabel: Record<string, string> = {
    aguardando: session?.controller
      ? 'Solicitação recebida — aprove ou recuse'
      : 'Aguardando o iPad escanear o QR ou digitar o código',
    aprovada: 'iPad conectado',
    revogada: 'Pareamento revogado',
    expirada: 'Código expirado ou recusado',
  }

  const sessionIsLive = Boolean(session) && !isSessionExpired(session as RemoteSession)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md gap-0 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-xl">
            <MonitorSmartphone className="h-5 w-5 text-brand-gold" />
            Conectar iPad
          </DialogTitle>
          <DialogDescription>
            Gere o código temporário e aprove a conexão deste projeto
            {activeProjectTitle ? ` (${activeProjectTitle})` : ''}. O código vale{' '}
            {PAIRING_TTL_MINUTES} minutos.
          </DialogDescription>
        </DialogHeader>

        {!session || (!ready && phase !== 'conectado') ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-muted-foreground">
              {session && !ready
                ? 'O código desta sessão venceu. Gere um novo para parear o iPad.'
                : 'Crie um código de pareamento para abrir o controle no iPad.'}
            </p>
            <Button className="w-full gap-2" onClick={handleNewCode} disabled={busy}>
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Gerar novo código
            </Button>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="flex flex-col items-center gap-3 rounded-xl border border-border/80 bg-white/70 p-5 sm:flex-row sm:items-start">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR Code para abrir o controle remoto no iPad"
                  className="h-40 w-40 shrink-0 rounded-lg border border-border/60 bg-white"
                />
              ) : (
                <div className="flex h-40 w-40 shrink-0 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
                  Gerando QR…
                </div>
              )}
              <div className="space-y-1.5 text-center sm:text-left">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-gold">
                  Código de pareamento
                </p>
                <p className="font-mono text-3xl font-semibold tracking-[0.3em]" aria-live="polite">
                  {session?.pairing_code}
                </p>
                <p
                  className={cn(
                    'text-xs',
                    secondsLeft > 0 ? 'text-muted-foreground' : 'text-destructive',
                  )}
                >
                  {expiryLabel || '—'}
                </p>
                <p className="text-xs text-muted-foreground">
                  No iPad, abra o Raciocínio Vivo Studio em{' '}
                  <span className="font-medium text-foreground">/controle</span>, escaneie o QR ou
                  digite o código.
                </p>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border/80 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">
                  {statusLabel[session?.status ?? 'aguardando'] ?? 'Aguardando'}
                </p>
                <span
                  className={cn(
                    'rounded-full px-2.5 py-1 text-xs font-semibold',
                    phase === 'conectado'
                      ? 'bg-emerald-100 text-emerald-800'
                      : phase === 'solicitado'
                        ? 'bg-brand-gold/15 text-brand-gold'
                        : 'bg-muted text-muted-foreground',
                  )}
                  aria-live="polite"
                >
                  {phase === 'conectado'
                    ? 'Conectado'
                    : phase === 'solicitado'
                      ? 'Solicitado'
                      : 'Aguardando'}
                </span>
              </div>

              {sessionIsLive && deviceLabel ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Dispositivo solicitante:{' '}
                    <span className="font-medium text-foreground">{deviceLabel}</span>
                  </p>
                  {canApprove ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Button className="gap-2" onClick={handleApprove} disabled={busy}>
                        <Check className="h-4 w-4" />
                        Aprovar
                      </Button>
                      <Button
                        variant="outline"
                        className="gap-2"
                        onClick={handleReject}
                        disabled={busy}
                      >
                        <X className="h-4 w-4" />
                        Rejeitar
                      </Button>
                    </div>
                  ) : null}
                  {phase === 'conectado' ? (
                    <Button
                      variant="destructive"
                      className="w-full gap-2"
                      onClick={handleRevoke}
                      disabled={busy}
                    >
                      <ShieldX className="h-4 w-4" />
                      Revogar acesso
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default ConnectIpadDialog
