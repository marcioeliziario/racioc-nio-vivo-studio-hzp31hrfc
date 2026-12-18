import type { PresentationScene } from './document'

export function moveScene(scenes: PresentationScene[], id: string, destination: number): PresentationScene[] {
  const origin = scenes.findIndex(scene => scene.id === id)
  if (origin < 0 || !Number.isInteger(destination) || destination < 0 || destination >= scenes.length || origin === destination) return scenes
  const next = [...scenes]
  const [scene] = next.splice(origin, 1)
  next.splice(destination, 0, scene)
  return next
}

export function insertScene(scenes: PresentationScene[], afterId: string | undefined, scene: PresentationScene): PresentationScene[] {
  const index = scenes.findIndex(item => item.id === afterId)
  const next = [...scenes]
  next.splice(index < 0 ? next.length : index + 1, 0, scene)
  return next
}

export function duplicateScene(scene: PresentationScene, createId = () => crypto.randomUUID()): PresentationScene {
  const next = structuredClone(scene)
  next.id = createId()
  next.title = scene.title + ' (cópia)'
  for (const object of next.objects) {
    object.id = createId()
    if (object.interactiveResource) object.interactiveResource.resourceId = createId()
  }
  return next
}

export function removeScene(scenes: PresentationScene[], id: string): PresentationScene[] {
  return scenes.length <= 1 ? scenes : scenes.filter(scene => scene.id !== id)
}
