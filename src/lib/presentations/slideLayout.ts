import type { EducationalObject, PresentationScene } from './document'

export type SlideRect = { x: number; y: number; width: number; height: number }

// Normalized positions are relative to the content region below the scene title.
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export const clampSlideRect = (rect: SlideRect): SlideRect => {
  const x = clamp(rect.x, 0, 0.99)
  const y = clamp(rect.y, 0, 0.99)
  return { x, y, width: clamp(rect.width, 0.01, 1-x), height: clamp(rect.height, 0.01, 1-y) }
}

/** Calculate slots from the complete scene, never just its currently visible objects. */
export function getSlideLayout(scene: PresentationScene): Map<string, SlideRect> {
  const count = scene.objects.length
  const hasVisual = scene.objects.some(object => Boolean(object.assetId || object.visual || ['grafico','diagrama','simulacao'].includes(object.kind)))
  // Three cards with visual content: keep the first visual large and stack the other two.
  // This avoids forcing a diagram/graph into a half-height square when an image is added.
  if (count === 3 && hasVisual && scene.objects.every(object=>!object.layout)) {
    const lead = scene.objects.find(object=>isVisualObject(object))!
    const rest = scene.objects.filter(object=>object.id!==lead.id)
    return new Map([
      [lead.id,{x:0,y:0,width:0.56,height:1}],
      [rest[0].id,{x:0.585,y:0,width:0.415,height:0.4875}],
      [rest[1].id,{x:0.585,y:0.5125,width:0.415,height:0.4875}],
    ])
  }
  const columns = count >= 4 || (count >= 2 && hasVisual) ? 2 : 1
  const rows = Math.max(1, Math.ceil(count / columns))
  const gap = Math.min(0.025, 0.12 / rows)
  const width = (1 - (columns - 1) * gap) / columns
  const height = (1 - (rows - 1) * gap) / rows
  return new Map(scene.objects.map((object, index) => [object.id, object.layout ? clampSlideRect(object.layout) : {
    x: (index % columns) * (width + gap),
    y: Math.floor(index / columns) * (height + gap),
    width, height,
  }]))
}

export function isVisualObject(object: EducationalObject) {
  return Boolean(object.assetId || object.visual || ['grafico','diagrama','simulacao'].includes(object.kind))
}
