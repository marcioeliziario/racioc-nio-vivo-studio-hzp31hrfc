import type { AspectKey } from '@/types/studio'

export type RecordingOutputMode = 'both' | 'horizontal' | 'vertical'

/** Each take snapshots its requested outputs; finalization must never expect an unrequested format. */
export function recordingOutputs(mode: RecordingOutputMode): AspectKey[] {
  if (mode === 'horizontal') return ['16:9']
  if (mode === 'vertical') return ['9:16']
  return ['16:9', '9:16']
}
