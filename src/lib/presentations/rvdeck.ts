import type { PresentationDocument } from './document'
import type { LibraryAsset } from './library'
import { hashAsset } from './library'

export const RVDECK_VERSION = 1 as const
export interface RvDeckAsset { id: string; sha256: string; kind: LibraryAsset['kind']; mimeType: string; filename: string; dataBase64: string }
export interface RvDeck { format: 'rvdeck'; version: 1; exportedAt: string; document: PresentationDocument; assets: RvDeckAsset[] }

const toBase64 = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}
const fromBase64 = (value: string, mimeType: string) => {
  const binary = atob(value)
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
  return new Blob([bytes], { type: mimeType })
}

export const exportRvDeck = async (document: PresentationDocument, assets: LibraryAsset[]): Promise<Blob> => {
  const referenced = new Set(document.scenes.flatMap(scene => scene.objects.flatMap(object => object.assetId ? [object.assetId] : [])))
  const deckAssets: RvDeckAsset[] = []
  for (const asset of assets.filter(asset => referenced.has(asset.id))) {
    const hash = await hashAsset(asset.original)
    if (hash !== asset.sha256) throw new Error(`Integridade inválida para ${asset.id}`)
    deckAssets.push({ id: asset.id, sha256: hash, kind: asset.kind, mimeType: asset.mimeType, filename: asset.title, dataBase64: await toBase64(asset.original) })
  }
  const deck: RvDeck = { format: 'rvdeck', version: RVDECK_VERSION, exportedAt: new Date().toISOString(), document: structuredClone(document), assets: deckAssets }
  return new Blob([JSON.stringify(deck)], { type: 'application/vnd.raciocinio-vivo.rvdeck+json' })
}

export const importRvDeck = async (input: Blob): Promise<{ document: PresentationDocument; assets: Array<{ id: string; kind: LibraryAsset['kind']; mimeType: string; original: Blob; sha256: string; title: string }> }> => {
  const parsed = JSON.parse(await input.text()) as RvDeck
  if (parsed.format !== 'rvdeck' || parsed.version !== RVDECK_VERSION) throw new Error('Pacote RVDeck incompatível')
  const assets = []
  for (const asset of parsed.assets) {
    const original = fromBase64(asset.dataBase64, asset.mimeType)
    const sha256 = await hashAsset(original)
    if (sha256 !== asset.sha256) throw new Error(`Falha de integridade no recurso ${asset.id}`)
    assets.push({ id: asset.id, kind: asset.kind, mimeType: asset.mimeType, original, sha256, title: asset.filename })
  }
  return { document: parsed.document, assets }
}
