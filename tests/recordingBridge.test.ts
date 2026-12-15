import { describe, expect, it } from 'vitest'
import { createPilotPresentation } from '@/lib/presentations/document'
import { buildRecordingFrames } from '@/lib/presentations/recordingBridge'

describe('presentation recording bridge', () => {
  it('preserves scene order and progressive disclosure', () => {
    const doc = createPilotPresentation()
    const frames = buildRecordingFrames(doc)
    expect(frames.filter(f => f.sceneId === 'abertura').map(f => f.revealStep)).toEqual([0,1,2])
    expect(frames[0].objects.map(o => o.id)).toEqual(['caso'])
    expect(frames[2].objects.map(o => o.id)).toEqual(['caso','pergunta-inicial','exame'])
    expect(frames.at(-1)?.sceneId).toBe('perfis')
  })
  it('excludes private notes and references and detaches visual data', () => {
    const doc = createPilotPresentation()
    doc.scenes[0].teacherNotes = 'PRIVATE_TEACHER_NOTE'
    doc.scenes[0].objects[0].references = ['PRIVATE_REFERENCE']
    const frames = buildRecordingFrames(doc)
    expect(JSON.stringify(frames)).not.toContain('PRIVATE_TEACHER_NOTE')
    expect(JSON.stringify(frames)).not.toContain('PRIVATE_REFERENCE')
    const visual = frames.find(f => f.sceneId === 'frank-starling')?.objects[0].visual
    if (visual?.type !== 'curve') throw new Error('Missing curve')
    visual.series[0].values[0] = 99
    const sourceScene = doc.scenes.find(scene => scene.id === 'frank-starling')
    const source = sourceScene?.objects.find(object => object.id === 'curva')?.visual
    expect(source?.type === 'curve' && source.series[0].values[0]).toBe(8)
  })
})
