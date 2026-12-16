import { describe, expect, it } from 'vitest'
import { canHandlePresenterKey, bindPresenterKey, normalizePresenterMapping, commandForKey, defaultPresenterMapping, initialPresenterState, isEditableTarget, reducePresenter } from '@/lib/presentations/presenterControl'

describe('RV Presenter Control', () => {
  it('maps passers and protects editable controls', () => {
    expect(commandForKey('ArrowRight')).toBe('next')
    expect(commandForKey('Enter')).toBe('reveal')
    expect(commandForKey('KeyA', {...defaultPresenterMapping, previous:['KeyA']})).toBe('previous')
    const input = document.createElement('input')
    expect(isEditableTarget(input)).toBe(true)
  })
  it('advances progressive steps before moving to the next slide',()=>{
    const a=initialPresenterState()
    const b=reducePresenter(a,'advance',2,4)
    const c=reducePresenter(b,'advance',2,4)
    expect(c).toMatchObject({sceneIndex:0,revealStep:2})
    expect(reducePresenter(c,'advance',2,4)).toMatchObject({sceneIndex:1,revealStep:0})
  })
  it('handles page keys on focused controls and ignores repeats, composition and typing',()=>{
    const button=document.createElement('button')
    const input=document.createElement('input')
    const base={key:'PageDown',target:button,repeat:false,ctrlKey:false,altKey:false,metaKey:false,isComposing:false}
    expect(canHandlePresenterKey(base)).toBe(true)
    expect(canHandlePresenterKey({...base,key:' '})).toBe(false)
    expect(canHandlePresenterKey({...base,target:input})).toBe(false)
    expect(canHandlePresenterKey({...base,repeat:true})).toBe(false)
    expect(canHandlePresenterKey({...base,ctrlKey:true})).toBe(false)
    const next=bindPresenterKey(defaultPresenterMapping,'previous','PageDown')
    expect(commandForKey('PageDown',next)).toBe('previous')
    expect(normalizePresenterMapping({next:5}).next).toEqual(defaultPresenterMapping.next)
  })
  it('keeps temporary overlays out of document state and handles reveal fallback', () => {
    const state = {...initialPresenterState(1), overlay:{type:'spotlight' as const,x:.5,y:.5}}
    expect(reducePresenter(state, 'reveal', 2, 3).revealStep).toBe(1)
    expect(reducePresenter({...state,revealStep:2}, 'next', 2, 3)).toMatchObject({sceneIndex:2,revealStep:0,overlay:state.overlay})
    expect(reducePresenter(state, 'hide', 0, 3).hidden).toBe(true)
  })
})
