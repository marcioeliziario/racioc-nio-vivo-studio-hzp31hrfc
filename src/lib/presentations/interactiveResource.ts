import type { AspectKey } from '@/types/studio'

export const INTERACTIVE_RESOURCE_CONTRACT = 'rv.interactive-resource'
export const INTERACTIVE_RESOURCE_VERSION = 1 as const
export type InteractiveResourceKind = 'ecg' | 'cardio'
export type InteractiveResourceLifecycle = 'created' | 'mounted' | 'active' | 'paused' | 'disposed'
export type StaticFallback = { kind: 'message' | 'svg' | 'poster'; label: string; payload?: string }

export interface InteractiveResourceDescriptor<State = unknown> {
  contract: typeof INTERACTIVE_RESOURCE_CONTRACT
  version: typeof INTERACTIVE_RESOURCE_VERSION
  kind: InteractiveResourceKind
  resourceId: string
  title: string
  aspect: AspectKey
  state: State
  staticFallback: StaticFallback
  educationalOnly: true
  provenance: { source: 'synthetic' | 'licensed'; license?: string; reference?: string }
}

export interface InteractiveResourceRuntime {
  getState(): unknown
  mount(host: HTMLElement): void | Promise<void>
  pause(): void | Promise<void>
  resume(): void | Promise<void>
  serialize(): string
  dispose(): void | Promise<void>
}

export interface InteractiveAudioCoordinator {
  acquire(resourceId: string): boolean
  release(resourceId: string): void
  pauseAll(): void
}

export interface InteractiveResourceHost {
  onLifecycle(state: InteractiveResourceLifecycle): void
  onStateChange(state: unknown): void
  requestAudio(resourceId: string): boolean
  releaseAudio(resourceId: string): void
  recording: boolean
  fallback: StaticFallback
}

export const validateInteractiveResource = (value: unknown): value is InteractiveResourceDescriptor => {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<InteractiveResourceDescriptor>
  return item.contract === INTERACTIVE_RESOURCE_CONTRACT &&
    item.version === INTERACTIVE_RESOURCE_VERSION &&
    (item.kind === 'ecg' || item.kind === 'cardio') &&
    typeof item.resourceId === 'string' && item.resourceId.length > 0 &&
    typeof item.title === 'string' &&
    (item.aspect === '16:9' || item.aspect === '9:16') &&
    item.educationalOnly === true &&
    Boolean(item.staticFallback && item.provenance)
}

export class SingleAudioCoordinator implements InteractiveAudioCoordinator {
  private active: string | null = null
  acquire(resourceId: string) {
    if (this.active && this.active !== resourceId) return false
    this.active = resourceId
    return true
  }
  release(resourceId: string) {
    if (this.active === resourceId) this.active = null
  }
  pauseAll() { this.active = null }
  get activeResource() { return this.active }
}

export const lifecycleTransition = (current: InteractiveResourceLifecycle, event: 'mount' | 'play' | 'pause' | 'dispose'): InteractiveResourceLifecycle => {
  if (event === 'dispose') return 'disposed'
  if (current === 'disposed') return current
  if (event === 'mount') return 'mounted'
  if (event === 'play') return 'active'
  if (event === 'pause') return 'paused'
  return current
}

export const importInteractiveResource = <T>(value: unknown, decode: (descriptor: InteractiveResourceDescriptor) => T) => {
  if (!validateInteractiveResource(value)) return { ok: false as const, fallback: { kind: 'message' as const, label: 'Recurso interativo incompatível. Exibindo conteúdo alternativo.' } }
  try { return { ok: true as const, resource: decode(value) } }
  catch { return { ok: false as const, fallback: value.staticFallback } }
}
