import { strToU8, unzipSync, zipSync } from 'fflate'
import type { PresentationDocument } from './document'
import type { LibraryAsset, LibraryAssetKind, LibraryAssetMeta } from './library'
import { hashAsset } from './library'
import { validateInteractiveResource } from './interactiveResource'

export const RVDECK_VERSION = 2 as const
export const RVDECK_LEGACY_VERSION = 1 as const
export const RVDECK_LIMITS = {
  maxBytes: 50 * 1024 * 1024,
  maxAssets: 100,
  maxDocumentBytes: 5 * 1024 * 1024,
  maxEntryBytes: 25 * 1024 * 1024,
  maxEntries: 205,
  maxCompressionRatio: 100,
} as const

export interface RvDeckAsset {
  id: string
  sha256: string
  kind: LibraryAssetKind
  mimeType: string
  filename: string
  path: string
  sizeBytes: number
  metadata?: Omit<LibraryAssetMeta, 'id' | 'sha256' | 'kind' | 'mimeType' | 'sizeBytes'>
}

export interface RvDeckManifest {
  format: 'rvdeck'
  version: 2
  exportedAt: string
  documentId: string
  assetCount: number
  totalBytes: number
  assets: RvDeckAsset[]
  manifestSha256: string
  /** Optional for older v2 packages; mandatory on new exports. */
  documentSha256?: string
}

export interface ImportedRvDeckAsset {
  id: string
  kind: LibraryAssetKind
  mimeType: string
  original: Blob
  sha256: string
  title: string
  metadata?: RvDeckAsset['metadata']
}

export interface ImportedRvDeck {
  document: PresentationDocument
  assets: ImportedRvDeckAsset[]
}

const textBytes = (value: string) => strToU8(value)
const blobFromBytes = (bytes: Uint8Array, type: string) => new Blob([new Uint8Array(bytes)], { type })
const canonicalJson = (value: unknown): string => JSON.stringify(value)
const sha256Text = async (value: string) => hashAsset(blobFromBytes(textBytes(value), 'application/json'))
const safeName = (value: string) => value.normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'recurso'
const assetPath = (asset: Pick<LibraryAsset, 'kind' | 'id' | 'mimeType'>) => {
  const folder = asset.kind === 'image' ? 'images' : asset.kind === 'audio' ? 'audio' : 'other'
  const extension = asset.mimeType.split('/')[1]?.replace('jpeg', 'jpg') || 'bin'
  return `assets/${folder}/${safeName(asset.id)}.${extension}`
}
const decodeJson = <T>(bytes: Uint8Array): T => JSON.parse(new TextDecoder().decode(bytes)) as T
const assertSafePath = (path: string) => {
  if (!path || path.startsWith('/') || path.includes('\\') || path.split('/').some(part => part === '..' || part === '')) {
    throw new Error('Pacote RVDeck contém caminho inválido')
  }
}
const validateDocument = (document: PresentationDocument) => {
  if (!document || document.schemaVersion !== 1 || !document.id || !document.title || !Array.isArray(document.scenes) || !document.scenes.length) {
    throw new Error('Documento RVDeck inválido')
  }
  const ids = [document.id, ...document.scenes.flatMap(scene => [scene.id, ...scene.objects.map(object => object.id)])]
  if (new Set(ids).size !== ids.length) throw new Error('IDs duplicados no documento RVDeck')
  for (const scene of document.scenes) {
    for (const object of scene.objects) {
      if (!object.id || !object.kind || !object.reviewStatus || !Number.isInteger(object.revealAt) || object.revealAt < 0) {
        throw new Error('Objeto RVDeck inválido')
      }
    if (object.interactiveResource && !validateInteractiveResource(object.interactiveResource)) {
        throw new Error(`Recurso interativo inválido no objeto ${object.id}`)
      }
      if (object.interactiveResource) {
        const descriptorBytes = new TextEncoder().encode(JSON.stringify(object.interactiveResource)).byteLength
        if (descriptorBytes > 64 * 1024) throw new Error(`Recurso interativo excede o limite no objeto ${object.id}`)
      }
    }
  }
  return new Set(document.scenes.flatMap(scene => scene.objects.flatMap(object => object.assetId ? [object.assetId] : [])))
}
const isLegacyDeck = (value: unknown): value is { format: 'rvdeck'; version: 1; document: PresentationDocument; assets: Array<{ id: string; sha256: string; kind: LibraryAssetKind; mimeType: string; filename: string; dataBase64: string }> } => {
  const candidate = value as Record<string, unknown>
  return candidate?.format === 'rvdeck' && candidate?.version === RVDECK_LEGACY_VERSION && !!candidate.document && Array.isArray(candidate.assets)
}
const zipBlob = (bytes: Uint8Array) => new Blob([new Uint8Array(bytes)], { type: 'application/vnd.raciocinio-vivo.rvdeck+zip' })
const fromBase64 = (value: string, mimeType: string) => { const binary = atob(value); return blobFromBytes(Uint8Array.from(binary, char => char.charCodeAt(0)), mimeType) }

export const exportRvDeck = async (document: PresentationDocument, assets: LibraryAsset[]): Promise<Blob> => {
  const references = validateDocument(document)
  const rawDocument = JSON.stringify(document)
  if (textBytes(rawDocument).byteLength > RVDECK_LIMITS.maxDocumentBytes) throw new Error('Documento excede o limite RVDeck')
  if (references.size > RVDECK_LIMITS.maxAssets) throw new Error('Quantidade de recursos excede o limite RVDeck')
  const byId = new Map(assets.map(asset => [asset.id, asset]))
  const missing = [...references].filter(assetId => !byId.has(assetId))
  if (missing.length) throw new Error(`Recursos referenciados ausentes: ${missing.join(', ')}`)

  const files: Record<string, Uint8Array> = { 'document.json': strToU8(rawDocument) }
  const manifestAssets: RvDeckAsset[] = []
  let totalBytes = files['document.json'].byteLength
  const seenHashes = new Set<string>()
  for (const assetId of references) {
    const asset = byId.get(assetId)!
    const sha256 = await hashAsset(asset.original)
    if (sha256 !== asset.sha256) throw new Error(`Integridade inválida para ${asset.id}`)
    if (seenHashes.has(sha256)) throw new Error(`Recursos referenciados duplicados por hash: ${asset.id}`)
    if (asset.original.size > RVDECK_LIMITS.maxEntryBytes) throw new Error(`Recurso ${asset.id} excede o limite`)
    const path = assetPath(asset)
    assertSafePath(path)
    if (Object.hasOwn(files, path)) throw new Error('Caminhos de recursos RVDeck duplicados')
    const bytes = new Uint8Array(await asset.original.arrayBuffer())
    files[path] = bytes
    totalBytes += bytes.byteLength
    if (totalBytes > RVDECK_LIMITS.maxBytes) throw new Error('Pacote RVDeck excede 50 MB')
    const { original: _original, id: _id, sha256: _sha256, kind: _kind, mimeType: _mimeType, sizeBytes: _sizeBytes, ...metadata } = asset
    manifestAssets.push({ id: asset.id, sha256, kind: asset.kind, mimeType: asset.mimeType, filename: asset.title, path, sizeBytes: bytes.byteLength, metadata })
    seenHashes.add(sha256)
  }
  const unsignedManifest: Omit<RvDeckManifest, 'manifestSha256'> = {
    format: 'rvdeck', version: RVDECK_VERSION, exportedAt: new Date().toISOString(), documentId: document.id,
    assetCount: manifestAssets.length, totalBytes, assets: manifestAssets, documentSha256: await sha256Text(rawDocument),
  }
  const manifestSha256 = await sha256Text(canonicalJson(unsignedManifest))
  files['manifest.json'] = strToU8(JSON.stringify({ ...unsignedManifest, manifestSha256 }))
  let zipped = zipSync(files, { level: 6 })
  // Highly compressible legitimate data must still be importable under the ZIP limits.
  if (Object.values(files).some(bytes => bytes.byteLength > zipped.byteLength * RVDECK_LIMITS.maxCompressionRatio)) {
    zipped = zipSync(files, { level: 0 })
  }
  if (zipped.byteLength > RVDECK_LIMITS.maxBytes) throw new Error('Pacote RVDeck compactado excede 50 MB')
  return blobFromBytes(zipped, 'application/vnd.raciocinio-vivo.rvdeck+zip')
}

export const importRvDeck = async (input: Blob): Promise<ImportedRvDeck> => {
  if (input.size > RVDECK_LIMITS.maxBytes) throw new Error('Pacote RVDeck excede 50 MB')
  const raw = new Uint8Array(await input.arrayBuffer())
  if (raw[0] === 0x7b) {
    let parsed: unknown
    try { parsed = JSON.parse(await input.text()) } catch { throw new Error('Pacote RVDeck não é JSON válido') }
    if (!isLegacyDeck(parsed)) throw new Error('Pacote RVDeck incompatível')
    const references = validateDocument(parsed.document)
    const ids = new Set<string>(); const assets: ImportedRvDeckAsset[] = []
    for (const asset of parsed.assets) {
      if (!asset.id || ids.has(asset.id) || !references.has(asset.id) || !/^[a-f0-9]{64}$/.test(asset.sha256) || !asset.dataBase64 || (asset.kind !== 'image' && asset.kind !== 'audio')) throw new Error('Metadados RVDeck inválidos')
      const original = fromBase64(asset.dataBase64, asset.mimeType)
      const sha256 = await hashAsset(original)
      if (sha256 !== asset.sha256) throw new Error(`Falha de integridade no recurso ${asset.id}`)
      ids.add(asset.id); assets.push({ id: asset.id, kind: asset.kind, mimeType: asset.mimeType, original, sha256, title: asset.filename })
    }
    const missing = [...references].filter(assetId => !ids.has(assetId))
    if (missing.length) throw new Error(`Recursos referenciados ausentes: ${missing.join(', ')}`)
    return { document: parsed.document, assets }
  }
  if (raw[0] !== 0x50 || raw[1] !== 0x4b) throw new Error('Pacote RVDeck não é um ZIP válido')
  // Preflight the entire central directory without inflating any entry.
  const names = new Map<string, number>()
  let declaredBytes = 0
  unzipSync(raw, { filter: entry => {
    const path = entry.name
    assertSafePath(path)
    if (names.has(path) || names.size >= RVDECK_LIMITS.maxEntries) throw new Error('Entradas RVDeck duplicadas ou em excesso')
    names.set(path, entry.originalSize)
    const limit = path === 'document.json' ? RVDECK_LIMITS.maxDocumentBytes : RVDECK_LIMITS.maxEntryBytes
    declaredBytes += entry.originalSize
    if (!Number.isSafeInteger(entry.originalSize) || entry.originalSize < 0 ||
        entry.originalSize > limit || declaredBytes > RVDECK_LIMITS.maxBytes ||
        entry.originalSize > input.size * RVDECK_LIMITS.maxCompressionRatio ||
        entry.size > input.size || (entry.compression === 0 && entry.size !== entry.originalSize)) {
      throw new Error('Pacote RVDeck excede limites de descompactação')
    }
    return false
  } })
  const archive = unzipSync(raw)
  let extractedBytes = 0
  for (const [path, bytes] of Object.entries(archive)) {
    extractedBytes += bytes.byteLength
    const limit = path === 'document.json' ? RVDECK_LIMITS.maxDocumentBytes : RVDECK_LIMITS.maxEntryBytes
    if (bytes.byteLength !== names.get(path) || bytes.byteLength > limit || extractedBytes > RVDECK_LIMITS.maxBytes) throw new Error('Pacote RVDeck excede limites de descompactação')
  }
  const manifestBytes = archive['manifest.json']; const documentBytes = archive['document.json']
  if (!manifestBytes || !documentBytes) throw new Error('Pacote RVDeck não contém manifest.json e document.json')
  const manifest = decodeJson<RvDeckManifest>(manifestBytes); const document = decodeJson<PresentationDocument>(documentBytes)
  if (manifest.format !== 'rvdeck' || manifest.version !== RVDECK_VERSION || manifest.documentId !== document.id || !Array.isArray(manifest.assets)) throw new Error('Manifesto RVDeck incompatível')
  const { manifestSha256: supplied, ...unsigned } = manifest
  if (!supplied || supplied !== await sha256Text(canonicalJson(unsigned))) throw new Error('Hash do manifesto RVDeck inválido')
  if (manifest.documentSha256 !== undefined && manifest.documentSha256 !== await hashAsset(blobFromBytes(documentBytes, 'application/json'))) throw new Error('Hash do documento RVDeck inválido')
  if (manifest.assetCount !== manifest.assets.length) throw new Error('Contagem de recursos RVDeck inválida')
  const references = validateDocument(document)
  if (manifest.assets.length > RVDECK_LIMITS.maxAssets || manifest.assets.length !== references.size) throw new Error('Metadados RVDeck incompletos')
  const assets: ImportedRvDeckAsset[] = []; const ids = new Set<string>(); const hashes = new Set<string>(); const paths = new Set<string>()
  let totalBytes = documentBytes.byteLength
  for (const asset of manifest.assets) {
    if (!asset.id || ids.has(asset.id) || hashes.has(asset.sha256) || !references.has(asset.id) || !/^[a-f0-9]{64}$/.test(asset.sha256) || !asset.path) throw new Error('Metadados RVDeck inválidos')
    assertSafePath(asset.path)
    if ((asset.kind !== 'image' && asset.kind !== 'audio') || !asset.path.startsWith(asset.kind === 'image' ? 'assets/images/' : 'assets/audio/') || paths.has(asset.path)) throw new Error('Caminho ou tipo de recurso RVDeck inválido')
    paths.add(asset.path)
    const bytes = archive[asset.path]
    if (!bytes || bytes.byteLength !== asset.sizeBytes) throw new Error(`Recurso ausente ou tamanho inválido: ${asset.id}`)
    totalBytes += bytes.byteLength
    const original = blobFromBytes(bytes, asset.mimeType); const sha256 = await hashAsset(original)
    if (sha256 !== asset.sha256) throw new Error(`Falha de integridade no recurso ${asset.id}`)
    ids.add(asset.id); hashes.add(asset.sha256); assets.push({ id: asset.id, kind: asset.kind, mimeType: asset.mimeType, original, sha256, title: asset.filename, metadata: asset.metadata })
  }
  const missing = [...references].filter(assetId => !ids.has(assetId))
  if (missing.length) throw new Error(`Recursos referenciados ausentes: ${missing.join(', ')}`)
  if (manifest.totalBytes !== totalBytes || names.size !== paths.size + 2) throw new Error('Tamanho ou entradas inesperadas no RVDeck')
  return { document, assets }
}

export const remapRvDeckIds = (document: PresentationDocument, assetIds: string[]) => {
  const presentationId = crypto.randomUUID()
  const sceneIds = new Map(document.scenes.map(scene => [scene.id, crypto.randomUUID()]))
  const objectIds = new Map(document.scenes.flatMap(scene => scene.objects.map(object => [object.id, crypto.randomUUID()] as const)))
  const assetMap = new Map(assetIds.map(id => [id, crypto.randomUUID()]))
  return {
    document: { ...structuredClone(document), id: presentationId, scenes: document.scenes.map(scene => ({ ...scene, id: sceneIds.get(scene.id)!, objects: scene.objects.map(object => ({ ...object, id: objectIds.get(object.id)!, assetId: object.assetId ? assetMap.get(object.assetId) : undefined })) })) },
    assetMap,
  }
}
