import { visibleObjects, type PresentationDocument, type EducationalObject } from './document'

export interface RecordingFrame {
  sceneId: string
  title: string
  revealStep: number
  objects: Pick<EducationalObject, 'id' | 'kind' | 'title' | 'content' | 'visual' | 'interactiveResource' | 'assetId' | 'assetCaption' | 'assetOpacity' | 'assetRotation' | 'assetScale' | 'assetLayer' | 'layout' | 'annotation' | 'motion'>[]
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
        interactiveResource: o.interactiveResource ? structuredClone(o.interactiveResource) : undefined,
        assetId: o.assetId,
        assetCaption: o.assetCaption,
        assetOpacity: o.assetOpacity,
        assetRotation: o.assetRotation,
        assetScale: o.assetScale,
        assetLayer: o.assetLayer,
        layout: o.layout ? structuredClone(o.layout) : undefined,
        annotation: o.annotation ? structuredClone(o.annotation) : undefined,
        motion: o.motion ? structuredClone(o.motion) : undefined,
      })),
    }))
  })
}
