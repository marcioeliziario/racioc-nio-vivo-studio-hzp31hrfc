// @vitest-environment node
import { zipSync, unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { createPilotPresentation } from '@/lib/presentations/document'
import { exportRvDeck, importRvDeck } from '@/lib/presentations/rvdeck'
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
})
