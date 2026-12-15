import type { PresentationDocument } from './document'
import type { LibraryAsset } from './library'
import { hashAsset } from './library'

export const RVDECK_VERSION = 1 as const
export const RVDECK_LIMITS = { maxBytes: 50 * 1024 * 1024, maxAssets: 100, maxDocumentBytes: 5 * 1024 * 1024 } as const
export interface RvDeckAsset { id: string; sha256: string; kind: LibraryAsset['kind']; mimeType: string; filename: string; dataBase64: string }
export interface RvDeck { format: 'rvdeck'; version: 1; exportedAt: string; document: PresentationDocument; assets: RvDeckAsset[] }

const remapIds = (document: PresentationDocument) => {
  const presentationId = crypto.randomUUID()
  const sceneIds = new Map(document.scenes.map(scene => [scene.id, crypto.randomUUID()]))
  const objectIds = new Map(document.scenes.flatMap(scene => scene.objects.map(object => [object.id, crypto.randomUUID()] as const)))
  return { ...structuredClone(document), id: presentationId, scenes: document.scenes.map(scene => ({ ...scene, id: sceneIds.get(scene.id)!, objects: scene.objects.map(object => ({ ...object, id: objectIds.get(object.id)! })) })) }
}

export const validateRvDeckDocument = (document: PresentationDocument) => {
  if (document.schemaVersion !== 1 || !document.id || !document.title || !Array.isArray(document.scenes) || !document.scenes.length) throw new Error('Documento RVDeck inválido')
  const ids = [document.id, ...document.scenes.flatMap(scene => [scene.id, ...scene.objects.map(object => object.id)])]
  if (new Set(ids).size !== ids.length) throw new Error('IDs duplicados no documento RVDeck')
  for (const scene of document.scenes) for (const object of scene.objects) {
    if (!object.id || !object.kind || !object.reviewStatus || !Number.isInteger(object.revealAt) || object.revealAt < 0) throw new Error('Objeto RVDeck inválido')
  }
  return true
}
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
  validateRvDeckDocument(document)
  const rawDocument = JSON.stringify(document)
  if (rawDocument.length > RVDECK_LIMITS.maxDocumentBytes) throw new Error('Documento excede o limite RVDeck')
  const referenced = new Set(document.scenes.flatMap(scene => scene.objects.flatMap(object => object.assetId ? [object.assetId] : [])))
  const byId = new Map(assets.map(asset => [asset.id, asset]))
  const missing = [...referenced].filter(assetId => !byId.has(assetId))
  if (missing.length) throw new Error(`Recursos referenciados ausentes: ${missing.join(', ')}`)
  if (referenced.size > RVDECK_LIMITS.maxAssets) throw new Error('Quantidade de recursos excede o limite RVDeck')
  const deckAssets: RvDeckAsset[] = []
  let estimatedBytes = rawDocument.length
  for (const assetId of referenced) {
    const asset = byId.get(assetId)!
    const hash = await hashAsset(asset.original)
    if (hash !== asset.sha256) throw new Error(`Integridade inválida para ${asset.id}`)
    const dataBase64 = await toBase64(asset.original)
    estimatedBytes += dataBase64.length
    if (estimatedBytes > RVDECK_LIMITS.maxBytes) throw new Error('Pacote RVDeck excede 50 MB')
    deckAssets.push({ id: asset.id, sha256: hash, kind: asset.kind, mimeType: asset.mimeType, filename: asset.title, dataBase64 })
  }
  const deck: RvDeck = { format: 'rvdeck', version: RVDECK_VERSION, exportedAt: new Date().toISOString(), document: structuredClone(document), assets: deckAssets }
  return new Blob([JSON.stringify(deck)], { type: 'application/vnd.raciocinio-vivo.rvdeck+json' })
}

export const importRvDeck = async (input: Blob): Promise<{ document: PresentationDocument; assets: Array<{ id: string; kind: LibraryAsset['kind']; mimeType: string; original: Blob; sha256: string; title: string }> }> => {
  if (input.size > RVDECK_LIMITS.maxBytes) throw new Error('Pacote RVDeck excede 50 MB')
  let parsed: RvDeck
  try { parsed = JSON.parse(await input.text()) as RvDeck } catch { throw new Error('Pacote RVDeck não é JSON válido') }
  if (parsed.format !== 'rvdeck' || parsed.version !== RVDECK_VERSION || !parsed.document || !Array.isArray(parsed.assets)) throw new Error('Pacote RVDeck incompatível')
  validateRvDeckDocument(parsed.document)
  if (JSON.stringify(parsed.document).length > RVDECK_LIMITS.maxDocumentBytes || parsed.assets.length > RVDECK_LIMITS.maxAssets) throw new Error('Pacote RVDeck excede limites')
  const ids = new Set<string>()
  const referenced = new Set(parsed.document.scenes.flatMap(scene => scene.objects.flatMap(object => object.assetId ? [object.assetId] : [])))
  const assets = []
  for (const asset of parsed.assets) {
    if (!asset.id || ids.has(asset.id) || !referenced.has(asset.id) || !/^[a-f0-9]{64}$/.test(asset.sha256) || !asset.dataBase64 || (asset.kind !== 'image' && asset.kind !== 'audio')) throw new Error('Metadados RVDeck inválidos')
    ids.add(asset.id)
    let original: Blob
    try { original = fromBase64(asset.dataBase64, asset.mimeType) } catch { throw new Error(`Dados inválidos no recurso ${asset.id}`) }
    const sha256 = await hashAsset(original)
    if (sha256 !== asset.sha256) throw new Error(`Falha de integridade no recurso ${asset.id}`)
    assets.push({ id: asset.id, kind: asset.kind, mimeType: asset.mimeType, original, sha256, title: asset.filename })
  }
  const missing = [...referenced].filter(assetId => !ids.has(assetId))
  if (missing.length) throw new Error(`Recursos referenciados ausentes: ${missing.join(', ')}`)
  return { document: parsed.document, assets }
}
