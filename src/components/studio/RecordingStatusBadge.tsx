import { CheckCircle2, Loader2, Save, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AspectKey } from '@/types/studio'
import type { AspectFailure, FailureStage, FinalizationPhase } from '@/lib/studio/recordingFlow'

const stageMessage = (stage: FailureStage): string => {
  switch (stage) {
    case 'recording':
      return 'A gravação deste formato foi interrompida — nenhum vídeo foi produzido.'
    case 'finalizing':
      return 'Não foi possível finalizar este formato — o vídeo pode estar incompleto.'
    case 'storage':
      return 'O vídeo foi gerado, mas não foi possível salvar no armazenamento do navegador.'
  }
}

const phaseLabel = (phase: FinalizationPhase): string => {
  switch (phase) {
    case 'recording':
      return 'Gravando'
    case 'finalizing':
      return 'Finalizando'
    case 'saving':
      return 'Salvando'
    case 'saved':
      return 'Salvo localmente'
    case 'save-failed':
      return 'Falha ao salvar'
    default:
      return 'Pronto para gravar'
  }
}

const aspectLabel = (aspect: AspectKey): string =>
  aspect === '16:9' ? 'Horizontal 16:9' : 'Vertical 9:16'

const AspectRow = ({ aspect, failure }: { aspect: AspectKey; failure?: AspectFailure }) => (
  <li className="flex items-start gap-2 py-1">
    {failure ? (
      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
    ) : (
      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
    )}
    <div className="min-w-0">
      <p className="text-xs font-medium">
        {aspectLabel(aspect)}: {failure ? 'Falha ao salvar' : 'Salvo localmente'}
      </p>
      {failure ? (
        <p className="text-[11px] leading-relaxed text-destructive">{failure.message}</p>
      ) : null}
    </div>
  </li>
)

interface RecordingStatusBadgeProps {
  phase: FinalizationPhase
  saved: AspectKey[]
  failed: AspectFailure[]
  elapsed?: number
  className?: string
  /** descarta o estado de falha e volta ao repouso (decisão do usuário) */
  onDiscardFailure?: () => void
  /** tenta finalizar/salvar novamente */
  onRetry?: () => void
}

/**
 * Indicador discreto de estado da gravação (P-15.1, requisito 4).
 * Estados: Gravando, Finalizando, Salvando, Salvo localmente, Falha ao salvar.
 */
export const RecordingStatusBadge = ({
  phase,
  saved,
  failed,
  elapsed,
  className,
  onDiscardFailure,
  onRetry,
}: RecordingStatusBadgeProps) => {
  if (phase === 'idle') return null
  const showAspects = phase === 'saving' || phase === 'saved' || phase === 'save-failed'
  return (
    <div
      className={cn(
        'rounded-lg border px-3 py-2',
        phase === 'save-failed'
          ? 'border-destructive/40 bg-destructive/5'
          : phase === 'saved'
            ? 'border-emerald-500/40 bg-emerald-50'
            : 'border-brand-gold/50 bg-brand-gold/10',
        className,
      )}
    >
      <div className="flex items-center gap-2">
        {phase === 'saved' ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        ) : phase === 'save-failed' ? (
          <XCircle className="h-4 w-4 text-destructive" />
        ) : phase === 'saving' ? (
          <Save className="h-4 w-4 animate-pulse text-brand-gold" />
        ) : (
          <Loader2 className="h-4 w-4 animate-spin text-brand-gold" />
        )}
        <span className="text-xs font-semibold">{phaseLabel(phase)}</span>
        {typeof elapsed === 'number' && phase === 'recording' ? (
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {Math.floor(elapsed / 1000)}s
          </span>
        ) : null}
      </div>
      {showAspects && (saved.length || failed.length) ? (
        <ul className="mt-1.5 border-t border-border/60 pt-1.5">
          {saved.map((aspect) => (
            <AspectRow key={`saved-${aspect}`} aspect={aspect} />
          ))}
          {failed.map((failure) => (
            <AspectRow key={`failed-${failure.aspect}`} aspect={failure.aspect} failure={failure} />
          ))}
        </ul>
      ) : null}
      {phase === 'save-failed' ? (
        <div className="mt-1.5 border-t border-border/60 pt-1.5 text-[11px] leading-relaxed text-muted-foreground">
          <p>
            {saved.length ? 'Os formatos salvos continuam disponíveis neste navegador. ' : ''}
            Você pode tentar novamente ou sair — o que foi salvo não será apagado.
          </p>
          {onRetry || onDiscardFailure ? (
            <div className="mt-1.5 flex gap-2">
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="rounded-md border px-2 py-1 text-[11px] font-medium hover:bg-secondary"
                >
                  Tentar salvar novamente
                </button>
              ) : null}
              {onDiscardFailure ? (
                <button
                  type="button"
                  onClick={onDiscardFailure}
                  className="text-[11px] text-muted-foreground underline-offset-2 hover:underline"
                >
                  Descartar aviso
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export { stageMessage }
