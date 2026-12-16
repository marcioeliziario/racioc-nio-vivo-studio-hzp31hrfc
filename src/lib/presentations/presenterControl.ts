export type PresenterCommand = 'next' | 'previous' | 'reveal' | 'hide' | 'clear-overlay'
export type PresenterOverlay = { type: 'pointer' | 'spotlight' | 'zoom'; x: number; y: number; scale?: number } | null
export interface PresenterState { sceneIndex: number; revealStep: number; overlay: PresenterOverlay; hidden: boolean }
export interface PresenterMapping { next: string[]; previous: string[]; reveal: string[]; hide: string[] }
export const defaultPresenterMapping: PresenterMapping = { next: ['ArrowRight', 'PageDown', ' '], previous: ['ArrowLeft', 'PageUp'], reveal: ['Enter'], hide: ['Escape'] }
export const initialPresenterState = (sceneIndex = 0): PresenterState => ({ sceneIndex, revealStep: 0, overlay: null, hidden: false })
export const isEditableTarget = (target: EventTarget | null) => {
  const element = target instanceof Element ? target : null
  return Boolean(element?.closest('input, textarea, select, button, [contenteditable="true"], [role="textbox"]'))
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
    case 'next': return state.sceneIndex < maxScene ? { ...state, sceneIndex: state.sceneIndex + 1, revealStep: 0 } : state
    case 'previous': return state.revealStep > 0 ? { ...state, revealStep: state.revealStep - 1 } : state.sceneIndex > 0 ? { ...state, sceneIndex: state.sceneIndex - 1, revealStep: 0 } : state
    case 'reveal': return state.revealStep < maxReveal ? { ...state, revealStep: state.revealStep + 1 } : state
    case 'hide': return { ...state, hidden: !state.hidden }
    case 'clear-overlay': return { ...state, overlay: null }
  }
}
