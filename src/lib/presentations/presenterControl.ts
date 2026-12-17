export type PresenterCommand = 'advance' | 'next' | 'previous' | 'reveal' | 'hide' | 'clear-overlay'
export type PresenterOverlay = { type: 'pointer' | 'spotlight' | 'zoom'; x: number; y: number; scale?: number } | null
export interface PresenterState { sceneIndex: number; revealStep: number; overlay: PresenterOverlay; hidden: boolean }
export interface PresenterMapping { next: string[]; previous: string[]; reveal: string[]; hide: string[] }
export const defaultPresenterMapping: PresenterMapping = { next: ['ArrowRight', 'PageDown', ' '], previous: ['ArrowLeft', 'PageUp'], reveal: ['Enter'], hide: ['Escape', 'b', 'B'] }
export const initialPresenterState = (sceneIndex = 0): PresenterState => ({ sceneIndex, revealStep: 0, overlay: null, hidden: false })
export const isEditableTarget = (target: EventTarget | null) => {
  const element = target && typeof (target as Element).closest === 'function' ? target as Element : null
  return Boolean(element?.closest('input, textarea, select, button, [contenteditable="true"], [role="textbox"]'))
}
// Accept keyboard-emulating Bluetooth/USB presenters in either same-origin window.
export function canHandlePresenterKey(event: Pick<KeyboardEvent, 'key'|'target'|'repeat'|'ctrlKey'|'altKey'|'metaKey'|'isComposing'>) {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.key==='Tab') return false
  const element = event.target && typeof (event.target as Element).closest==='function' ? event.target as Element : null
  if (element?.closest('input, textarea, select, [contenteditable="true"], [role="textbox"], [role="slider"]')) return false
  // Preserve normal activation of focused buttons/links, but allow PageUp/Down and arrows.
  if ((event.key===' ' || event.key==='Enter') && element?.closest('button, a, [role="button"]')) return false
  return true
}
export const normalizePresenterMapping = (value: unknown): PresenterMapping => {
  if (!value || typeof value !== 'object') return structuredClone(defaultPresenterMapping)
  const result = {} as PresenterMapping
  for (const key of ['next','previous','reveal','hide'] as const) {
    const keys=(value as Partial<PresenterMapping>)[key]
    result[key]=Array.isArray(keys) && keys.length<=12 && keys.every(k=>typeof k==='string'&&k.length>0&&k.length<=40) ? [...new Set(keys)] : [...defaultPresenterMapping[key]]
  }
  return result
}
export function bindPresenterKey(mapping: PresenterMapping, action: keyof PresenterMapping, key: string): PresenterMapping {
  if(!key || key.length>40 || ['Tab','Shift','Control','Alt','Meta','Unidentified'].includes(key)) return mapping
  const result=normalizePresenterMapping(mapping)
  for(const item of ['next','previous','reveal','hide'] as const) result[item]=result[item].filter(value=>value!==key)
  result[action]=[...result[action].slice(-11),key]
  return result
}
export const commandForKey = (key: string, mapping = defaultPresenterMapping): PresenterCommand | null => {
  if (mapping.next.includes(key)) return 'next'
  if (mapping.previous.includes(key)) return 'previous'
  if (mapping.reveal.includes(key)) return 'reveal'
  if (mapping.hide.includes(key)) return 'hide'
  return null
}
export const reducePresenter = (state: PresenterState, command: PresenterCommand, maxReveal: number, maxScene: number): PresenterState => {
  switch (command) {
    case 'advance': return reducePresenter(state, state.revealStep < maxReveal ? 'reveal' : 'next', maxReveal, maxScene)
    case 'next': return state.sceneIndex < maxScene ? { ...state, sceneIndex: state.sceneIndex + 1, revealStep: 0 } : state
    case 'previous': return state.revealStep > 0 ? { ...state, revealStep: state.revealStep - 1 } : state.sceneIndex > 0 ? { ...state, sceneIndex: state.sceneIndex - 1, revealStep: 0 } : state
    case 'reveal': return state.revealStep < maxReveal ? { ...state, revealStep: state.revealStep + 1 } : state
    case 'hide': return { ...state, hidden: !state.hidden }
    case 'clear-overlay': return { ...state, overlay: null }
  }
}


export function readPresenterMapping(): PresenterMapping {
  try {
    return normalizePresenterMapping(JSON.parse(localStorage.getItem('rv-presenter-keymap-v1') ?? 'null'))
  } catch {
    return structuredClone(defaultPresenterMapping)
  }
}
