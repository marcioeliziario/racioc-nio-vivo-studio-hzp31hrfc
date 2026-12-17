// @vitest-environment node
import { zipSync, unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { createPilotPresentation } from '@/lib/presentations/document'
import { buildRecordingFrames } from '@/lib/presentations/recordingBridge'
import { exportRvDeck, importRvDeck, RVDECK_LIMITS } from '@/lib/presentations/rvdeck'
import { hashAsset, type LibraryAsset } from '@/lib/presentations/library'

const asset = (): LibraryAsset => ({
  schemaVersion: 1, id: 'asset-1', ownerId: 'user-a', sha256: '', kind: 'image', mimeType: 'image/png', sizeBytes: 12,
  title: 'Figura', description: '', category: 'científica', tags: [], course: 'IC', theme: 'Núcleo V', favorite: false,
  originType: 'figura_original', scientificReview: 'em_revisao', scientific: { reproductionPermission: 'autorizada' },
  original: new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])], { type: 'image/png' }), createdAt: 1, updatedAt: 1,
})

describe('RVDeck', () => {
  it('roundtrips document and referenced original bytes', async () => {
    const document = createPilotPresentation()
    document.scenes[0].objects[0].assetId = 'asset-1'
    const original = asset()
    original.sha256 = await hashAsset(original.original)
    const deck = await exportRvDeck(document, [original])
    const recovered = await importRvDeck(deck)
    expect(recovered.document.scenes[0].objects[0].assetId).toBe('asset-1')
    expect(new Uint8Array(await recovered.assets[0].original.arrayBuffer())).toEqual(new Uint8Array(await original.original.arrayBuffer()))
  })

  it('fails when a referenced asset is missing or duplicated', async () => {
    const document = createPilotPresentation()
    document.scenes[0].objects[0].assetId = 'missing'
    await expect(exportRvDeck(document, [])).rejects.toThrow('ausentes')
    const original = asset()
    original.sha256 = await hashAsset(original.original)
    document.scenes[0].objects[0].assetId = original.id
    const deck = await exportRvDeck(document, [original])
    const parsed = unzipSync(new Uint8Array(await deck.arrayBuffer()))
    const manifest = JSON.parse(new TextDecoder().decode(parsed['manifest.json']))
    manifest.assets.push(manifest.assets[0])
    const malformed = zipSync({ ...parsed, 'manifest.json': new TextEncoder().encode(JSON.stringify(manifest)) })
    await expect(importRvDeck(new Blob([malformed], { type: 'application/vnd.raciocinio-vivo.rvdeck+zip' }))).rejects.toThrow('Hash do manifesto')
  })

  it('roundtrips the public composition and keeps teacher-only data out of recording frames', async () => {
    const document = createPilotPresentation()
    const original = asset()
    original.sha256 = await hashAsset(original.original)
    const object = document.scenes[0].objects[0]
    Object.assign(object, {
      assetId: original.id, assetCaption: 'Figura clínica', assetOpacity: 0.7,
      assetRotation: 15, assetScale: 1.2, assetLayer: 2,
      layout: { x: 10, y: 20, width: 40, height: 30 },
      annotation: { type: 'arrow', x: 12, y: 15 },
      motion: { enter: 'fade', durationMs: 200 },
      references: ['PRIVATE_REFERENCE'],
    })
    document.scenes[0].teacherNotes = 'PRIVATE_TEACHER_NOTE'
    const recovered = await importRvDeck(await exportRvDeck(document, [original]))
    expect(recovered.document.scenes[0].teacherNotes).toBe('PRIVATE_TEACHER_NOTE')
    const frames = buildRecordingFrames(recovered.document)
    expect(frames).toEqual(buildRecordingFrames(document))
    expect(frames[0].objects[0]).toMatchObject({
      assetId: original.id, assetOpacity: 0.7, assetRotation: 15, assetLayer: 2,
      layout: object.layout, annotation: object.annotation, motion: object.motion,
    })
    expect(JSON.stringify(frames)).not.toContain('PRIVATE_TEACHER_NOTE')
    expect(JSON.stringify(frames)).not.toContain('PRIVATE_REFERENCE')
    expect(frames.filter(frame => frame.sceneId === 'abertura').map(frame => frame.revealStep)).toEqual([0, 1, 2])
    frames[0].objects[0].layout!.x = 99
    expect(recovered.document.scenes[0].objects[0].layout!.x).toBe(10)
  })

  it('rejects a modified document even when the manifest is unchanged', async () => {
    const deck = await exportRvDeck(createPilotPresentation(), [])
    const files = unzipSync(new Uint8Array(await deck.arrayBuffer()))
    const doc = JSON.parse(new TextDecoder().decode(files['document.json']))
    doc.title = 'Título adulterado'
    files['document.json'] = new TextEncoder().encode(JSON.stringify(doc))
    await expect(importRvDeck(new Blob([zipSync(files)]))).rejects.toThrow('Hash do documento')
  })

  it('rejects oversized declared entries before inflating them', async () => {
    const archive = zipSync({ 'document.json': new Uint8Array(RVDECK_LIMITS.maxDocumentBytes + 1) })
    await expect(importRvDeck(new Blob([archive]))).rejects.toThrow('limites de descompactação')
  })

  it('rejects unexpected entries and excessive entry counts', async () => {
    const deck = await exportRvDeck(createPilotPresentation(), [])
    const files = unzipSync(new Uint8Array(await deck.arrayBuffer()))
    await expect(importRvDeck(new Blob([zipSync({ ...files, extra: new Uint8Array([1]) })]))).rejects.toThrow('entradas inesperadas')
    const extra = Object.fromEntries(Array.from({length: RVDECK_LIMITS.maxEntries}, (_, i) => ['extra-' + i, new Uint8Array([1])]))
    await expect(importRvDeck(new Blob([zipSync({ ...files, ...extra })]))).rejects.toThrow('excesso')
  })

  it('still opens earlier v2 packages without a document hash', async () => {
    const document = createPilotPresentation()
    const deck = await exportRvDeck(document, [])
    const files = unzipSync(new Uint8Array(await deck.arrayBuffer()))
    const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']))
    delete manifest.documentSha256
    delete manifest.manifestSha256
    manifest.manifestSha256 = await hashAsset(new Blob([JSON.stringify(manifest)]))
    files['manifest.json'] = new TextEncoder().encode(JSON.stringify(manifest))
    expect((await importRvDeck(new Blob([zipSync(files)]))).document).toEqual(document)
  })

})

it('preserva licença, referência, notas e autoria científica no v2', async () => {
  const doc = createPilotPresentation()
  const figure = asset()
  figure.sha256 = await hashAsset(figure.original)
  figure.scientific = { author:'QA', license:'Teste local', reproductionPermission:'desconhecida' }
  const object = doc.scenes[0].objects[0]
  object.assetId = figure.id
  object.references = ['Referência de teste']
  const result = await importRvDeck(await exportRvDeck(doc, [figure]))
  expect(result.document).toEqual(doc)
  expect(result.assets[0].metadata?.scientific).toEqual(figure.scientific)
})

it('recupera um RVDeck v1 JSON com o binário original', async () => {
  const document = createPilotPresentation()
  const image = asset()
  document.scenes[0].objects[0].assetId = image.id
  const bytes = Buffer.from(await image.original.arrayBuffer())
  const legacy = { format:'rvdeck', version:1, document, assets:[{
    id:image.id, kind:image.kind, mimeType:image.mimeType, filename:image.title,
    sha256:await hashAsset(image.original), dataBase64:bytes.toString('base64'),
  }] }
  const result = await importRvDeck(new Blob([JSON.stringify(legacy)]))
  expect(result.document).toEqual(document)
  expect(Buffer.from(await result.assets[0].original.arrayBuffer())).toEqual(bytes)
})
