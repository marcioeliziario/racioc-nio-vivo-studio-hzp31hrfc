import type { EducationalObject } from './document'

export const duplicateEducationalObject = (objects: EducationalObject[], id: string, createId = () => crypto.randomUUID()) => {
  const index = objects.findIndex((object) => object.id === id)
  if (index < 0) return objects
  const source = objects[index]
  const duplicate = structuredClone(source)
  duplicate.id = createId()
  if (duplicate.interactiveResource) duplicate.interactiveResource.resourceId = createId()
  const next = [...objects]
  next.splice(index + 1, 0, duplicate)
  return next
}

export const moveEducationalObject = (objects: EducationalObject[], id: string, direction: -1 | 1) => {
  const index = objects.findIndex((object) => object.id === id)
  const target = index + direction
  if (index < 0 || target < 0 || target >= objects.length) return objects
  const next = [...objects]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

export const removeEducationalObject = (objects: EducationalObject[], id: string) => objects.filter((object) => object.id !== id)
