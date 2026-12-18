import { visibleObjects, type PresentationDocument, type EducationalObject } from './document'

export interface RecordingFrame {
  sceneId: string
  title: string
  revealStep: number
  objects: Pick<EducationalObject, 'id' | 'kind' | 'title' | 'content' | 'visual'>[]
}

/** Public-only snapshot. Notes and references never enter the recording frame. */
export function buildRecordingFrames(doc: PresentationDocument): RecordingFrame[] {
  return doc.scenes.flatMap(scene => {
    const steps = [...new Set([0, ...scene.objects.map(o => o.revealAt)])].sort((a,b) => a-b)
    return steps.map(revealStep => ({
      sceneId: scene.id,
      title: scene.title,
      revealStep,
      objects: visibleObjects(scene, revealStep).map(o => ({
        id: o.id,
        kind: o.kind,
        title: o.title,
        content: o.content,
        visual: o.visual ? structuredClone(o.visual) : undefined,
      })),
    }))
  })
}
