import { CheckCircle2, Loader2, Save, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AspectKey } from '@/types/studio'
import type { AspectProgress, FailureStage, FinalizationPhase } from '@/lib/studio/recordingFlow'

const stageMessage = (stage?: FailureStage): string => {
  switch (stage) {
    case 'recording':
      return 'A gravação deste formato foi interrompida — nenhum vídeo foi produzido.'
    case 'finalizing':
      return 'Não foi possível finalizar este formato — o vídeo pode estar incompleto.'
    case 'storage':
      return 'O vídeo foi gerado, mas não foi possível salvar no armazenamento do navegador.'
    default:
      return 'Falha ao salvar este formato.'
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
    case 'failed':
      return 'Falha ao salvar'
    default:
      return ''
  }
}

const AspectRow = ({ progress }: { progress: AspectProgress }) => (
  <li className="flex items-start gap-2 py-1">
    {progress.phase === 'saved' ? (
      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
    ) : progress.phase === 'failed' ? (
      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
    ) : (
      <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-brand-gold" />
    )}
    <div className="min-w-0">
      <p className="text-xs font-medium">
        {progress.aspect === '16:9' ? 'Horizontal 16:9' : 'Vertical 9:16'}:{' '}
        {phaseLabel(progress.phase) || 'Em andamento'}
      </p>
      {progress.error ? (
        <p className="text-[11px] leading-relaxed text-destructive">{progress.error}</p>
      ) : null}
    </div>
  </li>
)

interface RecordingStatusBadgeProps {
  phase: FinalizationPhase
  aspects: Record<AspectKey, AspectProgress>
  elapsed?: number
  className?: string
}

/**
 * Indicador discreto de estado da gravação (P-15.1, requisito 4).
 * Estados: Gravando, Finalizando, Salvando, Salvo localmente, Falha ao salvar.
 */
export const RecordingStatusBadge = ({
  phase,
  aspects,
  elapsed,
  className,
}: RecordingStatusBadgeProps) => {
  if (phase === 'idle') return null
  const showAspects = phase === 'saving' || phase === 'saved' || phase === 'failed'
  return (
    <div
      className={cn(
        'rounded-lg border px-3 py-2',
        phase === 'failed'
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
        ) : phase === 'failed' ? (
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
      {showAspects && Object.keys(aspects).length ? (
        <ul className="mt-1.5 border-t border-border/60 pt-1.5">
          {Object.values(aspects).map((progress) => (
            <AspectRow key={progress.aspect} progress={progress} />
          ))}
        </ul>
      ) : null}
      {phase === 'failed' ? (
        <p className="mt-1.5 border-t border-border/60 pt-1.5 text-[11px] leading-relaxed text-muted-foreground">
          {Object.values(aspects).filter((a) => a.phase === 'saved').length
            ? 'Os formatos salvos continuam disponíveis neste navegador.'
            : ''}{' '}
          Você pode tentar novamente ou sair — o que foi salvo não será apagado.
        </p>
      ) : null}
    </div>
  )
}

export { stageMessage }
