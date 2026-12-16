import { describe, expect, it } from 'vitest'
import { clampSlideRect, getSlideLayout } from '../src/lib/presentations/slideLayout'
import { createPilotPresentation, visibleObjects } from '../src/lib/presentations/document'

describe('RV slide layout', () => {
  const pilot = createPilotPresentation()
  it('reserves stable slots before and after a progressive reveal', () => {
    const scene = pilot.scenes[0]
    const layout = getSlideLayout(scene)
    expect(visibleObjects(scene, 0)).toHaveLength(1)
    expect(visibleObjects(scene, 2)).toHaveLength(3)
    expect(layout.size).toBe(3)
    expect(layout.get(scene.objects[0].id)).toEqual(getSlideLayout(scene).get(scene.objects[0].id))
    const [first, second] = scene.objects.map(object => layout.get(object.id)!)
    expect(first.y + first.height).toBeLessThan(second.y)
  })
  it('keeps all automatic cards inside the content region', () => {
    for (const scene of pilot.scenes) {
      for (const rect of getSlideLayout(scene).values()) {
        expect(rect.x).toBeGreaterThanOrEqual(0)
        expect(rect.y).toBeGreaterThanOrEqual(0)
        expect(rect.x + rect.width).toBeLessThanOrEqual(1.000000001)
        expect(rect.y + rect.height).toBeLessThanOrEqual(1.000000001)
      }
    }
  })
  it('uses explicit coordinates without changing the document', () => {
    const scene = structuredClone(pilot.scenes[0])
    scene.objects[0].layout = {x:0.8,y:0.8,width:0.5,height:0.5}
    const before = structuredClone(scene)
    expect(getSlideLayout(scene).get(scene.objects[0].id)).toEqual(clampSlideRect(scene.objects[0].layout))
    expect(scene).toEqual(before)
    const rect = getSlideLayout(scene).get(scene.objects[0].id)!
    expect(rect.x + rect.width).toBeCloseTo(1)
    expect(rect.y + rect.height).toBeCloseTo(1)
  })
  it('reserves a full-height primary visual for three automatic cards', () => {
    const scene = structuredClone(pilot.scenes[2])
    scene.objects.push({...scene.objects[1],id:'image',assetId:'image-test'})
    const layout=getSlideLayout(scene)
    expect(layout.get(scene.objects[0].id)?.height).toBe(1)
    expect(layout.get('image')?.x).toBeGreaterThan(layout.get(scene.objects[0].id)!.width)
  })
  it('puts a diagram and discussion in separate columns', () => {
    const scene = pilot.scenes[2]
    const [first, second] = scene.objects.map(object => getSlideLayout(scene).get(object.id)!)
    expect(first.x + first.width).toBeLessThan(second.x)
    expect(first.height).toBe(second.height)
  })
})
