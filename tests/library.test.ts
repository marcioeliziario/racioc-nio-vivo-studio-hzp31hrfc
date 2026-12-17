import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createLibrary, hashAsset, validateAssetFile } from '@/lib/presentations/library'
import { createPilotPresentation } from '@/lib/presentations/document'

const png = () => new Blob([new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0,0,0,0])], {type:'image/png'})
const audio = () => new Blob([new Uint8Array([0x4f,0x67,0x67,0x53,0,0,0,0])], {type:'audio/ogg'})

const library = createLibrary()
beforeEach(async () => { await library.clearForTests(); await new Promise(resolve => setTimeout(resolve, 0)) })
afterEach(async () => { await library.clearForTests(); await new Promise(resolve => setTimeout(resolve, 0)) })

describe('RV Library IndexedDB', () => {
  it('hashes, deduplicates within owner and preserves separate owners', async () => {
    const first = await library.add('user-a', png(), {kind:'image', title:'Figura científica'})
    const duplicate = await library.add('user-a', png(), {kind:'image', title:'Outra etiqueta'})
    const other = await library.add('user-b', png(), {kind:'image', title:'Mesmo arquivo'})
    expect(duplicate.id).toBe(first.id)
    expect(other.id).not.toBe(first.id)
    expect(first.sha256).toBe(await hashAsset(png()))
    expect((await library.list('user-a')).length).toBe(1)
    expect((await library.list('user-b')).length).toBe(1)
  })
  it('persists audio metadata and blocks deletion when referenced anywhere', async () => {
    const asset = await library.add('user-a', audio(), {kind:'audio', title:'Bulhas fictícias'})
    const document = createPilotPresentation()
    document.scenes[0].objects[0].assetId = asset.id
    await library.savePresentation('user-a', document)
    await expect(library.remove('user-a', asset.id)).rejects.toThrow('referenciado')
    expect((await library.get('user-a', asset.id))?.mimeType).toBe('audio/ogg')
  })
  it('rejects declared MIME whose content does not match', async () => {
    await expect(validateAssetFile(new Blob(['script'], {type:'image/png'}), 'image')).rejects.toThrow('conteúdo')
  })
})

it('aborta apenas recursos novos se o documento não couber no armazenamento', async () => {
  const prior = await library.add('qa', png(), {kind:'image', title:'Anterior'})
  await expect(library.addMany('qa', [
    {file:png(), input:{kind:'image', title:'Duplicado'}},
    {file:audio(), input:{kind:'audio', title:'Novo'}},
  ], () => { throw new Error('quota') })).rejects.toThrow('quota')
  expect(await library.list('qa')).toEqual([prior])
})
