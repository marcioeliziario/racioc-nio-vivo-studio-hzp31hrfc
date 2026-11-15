/**
 * Indicadores de estado da gravação.
 * - RecordingStatusBadge: estado global da finalização (uma linha).
 * - AspectStatusBadges: estado INDEPENDENTE de cada gravador (P-6.1) —
 *   16:9 e 9:16 com fase e mensagem de erro próprias, em pt-BR.
 */
import { Camera, CircleAlert, Check, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AspectKey, AspectStatusMap, RecordingResult } from '@/types/studio'
import { aspectStatusLabel, uiLabelFor, type FinalizationState } from '@/lib/studio/recordingFlow'

interface RecordingStatusBadgeProps {
  state: FinalizationState
  /** tempo decorrido da gravação em ms */
  elapsed?: number
}

const formatElapsed = (ms: number): string => {
  const total = Math.floor(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

const PHASE_STYLES: Record<string, string> = {
  recording: 'bg-red-500/15 text-red-600 border-red-500/30',
  finalizing: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  saving: 'bg-blue-500/15 text-blue-600 border-blue-500/30',
  saved: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
  'save-failed': 'bg-red-500/15 text-red-600 border-red-500/30',
  partial: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
  idle: 'bg-muted text-muted-foreground border-border',
}

const PHASE_ICONS: Record<string, typeof Check> = {
  recording: Camera,
  finalizing: Loader2,
  saving: Loader2,
  saved: Check,
  'save-failed': CircleAlert,
  partial: CircleAlert,
}

/** Badge do estado global (finalização) */
const RecordingStatusBadge = ({ state, elapsed = 0 }: RecordingStatusBadgeProps) => {
  const Icon = PHASE_ICONS[state.phase] ?? CircleAlert
  const busy = state.phase === 'finalizing' || state.phase === 'saving'
  return (
    <div className="flex items-center gap-2">
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
          PHASE_STYLES[state.phase] ?? PHASE_STYLES.idle,
        )}
      >
        <Icon className={cn('h-3.5 w-3.5', busy && 'animate-spin')} />
        {uiLabelFor(state.phase)}
        {state.phase === 'recording' && elapsed > 0 ? (
          <span className="tabular-nums">· {formatElapsed(elapsed)}</span>
        ) : null}
      </span>
    </div>
  )
}

/**
 * P-6.1 — Estado visível de cada gravador, separadamente.
 * Mostra 16:9 e 9:16 com a fase real de cada MediaRecorder; quando um formato
 * falhou, exibe a mensagem de erro específica daquele formato.
 */
interface AspectStatusBadgesProps {
  status: AspectStatusMap
  /** resultados já persistidos e confirmados no IndexedDB */
  persisted?: Partial<Record<AspectKey, boolean>>
}

const ASPECT_ORDER: AspectKey[] = ['16:9', '9:16']

const ASPECT_LABEL: Record<AspectKey, string> = {
  '16:9': 'Horizontal 16:9',
  '9:16': 'Vertical 9:16',
}

export const AspectStatusBadges = ({ status, persisted }: AspectStatusBadgesProps) => (
  <div className="flex flex-wrap items-center gap-2">
    {ASPECT_ORDER.map((aspect) => {
      const st = status[aspect]
      const isPersisted = Boolean(persisted?.[aspect])
      // fase efetiva: persistência confirmada tem precedência visual
      const phase = isPersisted ? 'done' : (st?.phase ?? 'idle')
      const message = st?.message
      const tone =
        phase === 'done'
          ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
          : phase === 'failed'
            ? 'bg-red-500/15 text-red-600 border-red-500/30'
            : phase === 'recording' || phase === 'paused'
              ? 'bg-red-500/15 text-red-600 border-red-500/30'
              : phase === 'finalizing' || phase === 'saving'
                ? 'bg-amber-500/15 text-amber-600 border-amber-500/30'
                : 'bg-muted text-muted-foreground border-border'
      const Icon =
        phase === 'done'
          ? Check
          : phase === 'failed'
            ? CircleAlert
            : phase === 'recording' || phase === 'paused'
              ? Camera
              : phase === 'idle'
                ? CircleAlert
                : Loader2
      const label =
        phase === 'done'
          ? 'Salvo localmente'
          : phase === 'idle'
            ? 'Não gravando'
            : aspectStatusLabel(phase)
      return (
        <span
          key={aspect}
          className={cn(
            'inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
            tone,
          )}
          title={message}
        >
          <Icon className={cn('h-3.5 w-3.5', phase === 'finalizing' && 'animate-spin')} />
          <span className="font-semibold">{ASPECT_LABEL[aspect]}</span>
          <span>·</span>
          <span>{label}</span>
          {message ? <span className="hidden xl:inline">· {message}</span> : null}
        </span>
      )
    })}
  </div>
)

export default RecordingStatusBadge
