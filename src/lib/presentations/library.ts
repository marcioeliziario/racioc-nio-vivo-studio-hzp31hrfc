import type { PresentationDocument } from './document'

export type LibraryAssetKind = 'image' | 'audio'
export type ScientificReviewStatus = 'pendente' | 'em_revisao' | 'revisado'
export type ReproductionPermission = 'desconhecida' | 'nao_autorizada' | 'autorizada'
export type AssetOriginType = 'propria' | 'figura_original' | 'adaptada' | 'gerada_por_ia' | 'outra'

export interface ScientificMetadata {
  author?: string
  source?: string
  article?: string
  journal?: string
  year?: number
  doi?: string
  pmid?: string
  url?: string
  figureNumber?: string
  originalCaption?: string
  license?: string
  reproductionPermission: ReproductionPermission
  useType?: 'privado' | 'presencial' | 'comercial'
}

export interface LibraryAsset {
  schemaVersion: 1
  id: string
  ownerId: string
  sha256: string
  kind: LibraryAssetKind
  mimeType: string
  sizeBytes: number
  title: string
  description: string
  category: string
  tags: string[]
  course: string
  theme: string
  favorite: boolean
  originType: AssetOriginType
  scientificReview: ScientificReviewStatus
  scientific: ScientificMetadata
  original: Blob
  createdAt: number
  updatedAt: number
}

export type LibraryAssetMeta = Omit<LibraryAsset, 'original'>

const DB_NAME = 'rv-studio-library'
const DB_VERSION = 1
const ASSETS_STORE = 'assets'
const PRESENTATIONS_STORE = 'presentations'
const MAX_ASSET_BYTES = 25 * 1024 * 1024
const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
const AUDIO_TYPES = new Set(['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/mp4', 'audio/webm'])

let dbPromise: Promise<IDBDatabase> | undefined

const id = () => crypto.randomUUID()
const now = () => Date.now()

const requestResult = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error ?? new Error('Operação IndexedDB falhou'))
})

const openDb = (): Promise<IDBDatabase> => {
  if (dbPromise) return dbPromise
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB indisponível neste navegador'))
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(ASSETS_STORE)) {
        const store = db.createObjectStore(ASSETS_STORE, { keyPath: 'id' })
        store.createIndex('by_owner', 'ownerId', { unique: false })
        store.createIndex('by_owner_hash', ['ownerId', 'sha256'], { unique: true })
      }
      if (!db.objectStoreNames.contains(PRESENTATIONS_STORE)) {
        const store = db.createObjectStore(PRESENTATIONS_STORE, { keyPath: 'id' })
        store.createIndex('by_owner', 'ownerId', { unique: false })
      }
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => db.close()
      resolve(db)
    }
    request.onerror = () => { dbPromise = undefined; reject(request.error ?? new Error('Falha ao abrir biblioteca local')) }
  })
  return dbPromise
}

const sha256 = async (blob: Blob) => {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, '0')).join('')
}

const sniffType = async (blob: Blob, kind: LibraryAssetKind): Promise<boolean> => {
  const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer())
  if (kind === 'image') {
    const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    const gif = bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46
    const webp = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    return png || jpeg || gif || webp
  }
  const riff = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
  const wave = riff && bytes[8] === 0x57 && bytes[9] === 0x41 && bytes[10] === 0x56 && bytes[11] === 0x45
  const ogg = bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53
  const id3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33
  const ftyp = bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70
  return wave || ogg || id3 || ftyp
}

export const validateAssetFile = async (file: Blob, kind: LibraryAssetKind) => {
  const types = kind === 'image' ? IMAGE_TYPES : AUDIO_TYPES
  if (!types.has(file.type.toLowerCase())) throw new Error('Tipo de arquivo não suportado')
  if (!file.size || file.size > MAX_ASSET_BYTES) throw new Error('Arquivo vazio ou maior que 25 MB')
  if (!(await sniffType(file, kind))) throw new Error('O conteúdo não corresponde ao tipo declarado')
}

export const defaultScientificMetadata = (): ScientificMetadata => ({ reproductionPermission: 'desconhecida' })

export const toAssetMeta = ({ original: _original, ...meta }: LibraryAsset): LibraryAssetMeta => meta

export const createLibrary = () => ({
  async add(ownerId: string, file: Blob, input: Partial<LibraryAsset> & Pick<LibraryAsset, 'kind' | 'title'>): Promise<LibraryAssetMeta> {
    await validateAssetFile(file, input.kind)
    const digest = await sha256(file)
    const db = await openDb()
    const store = db.transaction(ASSETS_STORE, 'readwrite').objectStore(ASSETS_STORE)
    const duplicate = await requestResult<LibraryAsset | undefined>(store.index('by_owner_hash').get([ownerId, digest]))
    if (duplicate) return toAssetMeta(duplicate)
    const timestamp = now()
    const asset: LibraryAsset = {
      schemaVersion: 1, id: id(), ownerId, sha256: digest, kind: input.kind, mimeType: file.type,
      sizeBytes: file.size, title: input.title, description: input.description ?? '', category: input.category ?? 'Sem categoria',
      tags: input.tags ?? [], course: input.course ?? '', theme: input.theme ?? '', favorite: input.favorite ?? false,
      originType: input.originType ?? 'outra', scientificReview: input.scientificReview ?? 'pendente',
      scientific: input.scientific ?? defaultScientificMetadata(), original: file, createdAt: timestamp, updatedAt: timestamp,
    }
    await requestResult(store.add(asset))
    return toAssetMeta(asset)
  },
  async addMany(ownerId: string, entries: Array<{ file: Blob; input: Partial<LibraryAsset> & Pick<LibraryAsset, 'kind' | 'title'> }>, beforeCommit?: (assets: LibraryAssetMeta[]) => () => void): Promise<LibraryAssetMeta[]> {
    const prepared = []
    for (const entry of entries) { await validateAssetFile(entry.file, entry.input.kind); prepared.push({ ...entry, digest: await sha256(entry.file) }) }
    const db = await openDb()
    const transaction = db.transaction(ASSETS_STORE, 'readwrite')
    const store = transaction.objectStore(ASSETS_STORE)
    const results: LibraryAssetMeta[] = []
    for (const { file, input, digest } of prepared) {
      const duplicate = await requestResult<LibraryAsset | undefined>(store.index('by_owner_hash').get([ownerId, digest]))
      if (duplicate) { results.push(toAssetMeta(duplicate)); continue }
      const timestamp = now()
      const asset: LibraryAsset = { schemaVersion: 1, id: id(), ownerId, sha256: digest, kind: input.kind, mimeType: file.type, sizeBytes: file.size, title: input.title, description: input.description ?? '', category: input.category ?? 'Sem categoria', tags: input.tags ?? [], course: input.course ?? '', theme: input.theme ?? '', favorite: input.favorite ?? false, originType: input.originType ?? 'outra', scientificReview: input.scientificReview ?? 'pendente', scientific: input.scientific ?? defaultScientificMetadata(), original: file, createdAt: timestamp, updatedAt: timestamp }
      results.push(toAssetMeta(await requestResult(store.add(asset)).then(() => asset)))
    }
    // Keep IndexedDB abortable until the synchronous document write succeeds.
    let restore: (() => void) | undefined
    try {
      restore = beforeCommit?.(results)
    } catch (error) {
      transaction.abort()
      throw error
    }
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error ?? new Error('Importação cancelada'))
    }).catch(error => {
      restore?.()
      throw error
    })
    return results
  },
  async list(ownerId: string): Promise<LibraryAssetMeta[]> {
    const db = await openDb()
    const items = await requestResult<LibraryAsset[]>(db.transaction(ASSETS_STORE).objectStore(ASSETS_STORE).index('by_owner').getAll(ownerId))
    return items.map(toAssetMeta).sort((a, b) => b.updatedAt - a.updatedAt)
  },
  async get(ownerId: string, assetId: string): Promise<LibraryAsset | null> {
    const db = await openDb()
    const item = await requestResult<LibraryAsset | undefined>(db.transaction(ASSETS_STORE).objectStore(ASSETS_STORE).get(assetId))
    return item?.ownerId === ownerId ? item : null
  },
  async update(ownerId: string, assetId: string, patch: Partial<Pick<LibraryAsset, 'title' | 'description' | 'category' | 'tags' | 'course' | 'theme' | 'favorite' | 'originType' | 'scientificReview' | 'scientific'>>): Promise<LibraryAssetMeta> {
    const db = await openDb()
    const store = db.transaction(ASSETS_STORE, 'readwrite').objectStore(ASSETS_STORE)
    const current = await requestResult<LibraryAsset | undefined>(store.get(assetId))
    if (!current || current.ownerId !== ownerId) throw new Error('Recurso não encontrado')
    const next = { ...current, ...patch, updatedAt: now() }
    await requestResult(store.put(next))
    return toAssetMeta(next)
  },
  async originalUrl(ownerId: string, assetId: string): Promise<string | null> {
    const asset = await this.get(ownerId, assetId)
    return asset ? URL.createObjectURL(asset.original) : null
  },
  async savePresentation(ownerId: string, presentation: PresentationDocument) {
    const db = await openDb()
    await requestResult(db.transaction(PRESENTATIONS_STORE, 'readwrite').objectStore(PRESENTATIONS_STORE).put({ id: presentation.id, ownerId, document: structuredClone(presentation), updatedAt: now() }))
  },
  async listPresentations(ownerId: string): Promise<PresentationDocument[]> {
    const db = await openDb()
    const rows = await requestResult<{ document: PresentationDocument }[]>(db.transaction(PRESENTATIONS_STORE).objectStore(PRESENTATIONS_STORE).index('by_owner').getAll(ownerId))
    return rows.map(row => row.document)
  },
  async isReferenced(ownerId: string, assetId: string, extra: PresentationDocument[] = []) {
    const documents = [...await this.listPresentations(ownerId), ...extra]
    return documents.some(document => document.scenes.some(scene => scene.objects.some(object => object.assetId === assetId)))
  },
  async remove(ownerId: string, assetId: string, extra: PresentationDocument[] = []) {
    if (await this.isReferenced(ownerId, assetId, extra)) throw new Error('Recurso referenciado por uma apresentação')
    const db = await openDb()
    const store = db.transaction(ASSETS_STORE, 'readwrite').objectStore(ASSETS_STORE)
    const item = await requestResult<LibraryAsset | undefined>(store.get(assetId))
    if (item?.ownerId === ownerId) await requestResult(store.delete(assetId))
  },
  async clearForTests() {
    dbPromise = undefined
    if (typeof indexedDB !== 'undefined') indexedDB.deleteDatabase(DB_NAME)
  },
})

export const libraryLimits = { maxBytes: MAX_ASSET_BYTES, imageTypes: [...IMAGE_TYPES], audioTypes: [...AUDIO_TYPES] }
export const vancouverReference = (scientific: ScientificMetadata): string => {
  const authors = scientific.author?.trim()
  const title = scientific.article?.trim()
  const journal = scientific.journal?.trim()
  const year = scientific.year
  const parts = [authors, title, journal, year ? String(year) : undefined].filter(Boolean)
  const suffix = scientific.doi ? ` doi:${scientific.doi}` : scientific.pmid ? ` PMID:${scientific.pmid}` : ''
  return parts.length ? `${parts.join('. ')}.${suffix}`.trim() : ''
}
export { sha256 as hashAsset }
