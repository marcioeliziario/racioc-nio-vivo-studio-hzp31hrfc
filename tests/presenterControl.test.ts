import { describe, expect, it } from 'vitest'
import { commandForKey, defaultPresenterMapping, initialPresenterState, isEditableTarget, reducePresenter } from '@/lib/presentations/presenterControl'

describe('RV Presenter Control', () => {
  it('maps passers and protects editable controls', () => {
    expect(commandForKey('ArrowRight')).toBe('next')
    expect(commandForKey('Enter')).toBe('reveal')
    expect(commandForKey('KeyA', {...defaultPresenterMapping, previous:['KeyA']})).toBe('previous')
    const input = document.createElement('input')
    expect(isEditableTarget(input)).toBe(true)
  })
  it('keeps temporary overlays out of document state and handles reveal fallback', () => {
    const state = {...initialPresenterState(1), overlay:{type:'spotlight' as const,x:.5,y:.5}}
    expect(reducePresenter(state, 'reveal', 2, 3).revealStep).toBe(1)
    expect(reducePresenter({...state,revealStep:2}, 'next', 2, 3)).toMatchObject({sceneIndex:2,revealStep:0,overlay:state.overlay})
    expect(reducePresenter(state, 'hide', 0, 3).hidden).toBe(true)
  })
})
