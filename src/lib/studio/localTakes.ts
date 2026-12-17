/**
 * Armazenamento local das gravações (IndexedDB).
 * O vídeo NUNCA é enviado ao servidor: o backend guarda apenas metadados leves.
 */

const DB_NAME = 'rv-studio'
const DB_VERSION = 1
const STORE_TAKES = 'takes'

export interface StoredTakeMeta {
  id: string
  projectId: string
  aspect: '16:9' | '9:16'
  filename: string
  mimeType: string
  bytes: number
  durationMs: number
  createdAt: number
}

interface StoredTake extends StoredTakeMeta {
  blob: Blob
}

let dbPromise: Promise<IDBDatabase> | null = null

const openDb = (): Promise<IDBDatabase> => {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_TAKES)) {
        const store = db.createObjectStore(STORE_TAKES, { keyPath: 'id' })
        store.createIndex('by_project', 'projectId', { unique: false })
        store.createIndex('by_created', 'createdAt', { unique: false })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Falha ao abrir armazenamento local'))
  })
  return dbPromise
}

const store = async (mode: IDBTransactionMode) => {
  const db = await openDb()
  return db.transaction(STORE_TAKES, mode).objectStore(STORE_TAKES)
}

export const saveTake = async (take: StoredTake): Promise<void> => {
  const s = await store('readwrite')
  await new Promise<void>((resolve, reject) => {
    const tx=s.transaction
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(tx.error??new Error('Gravação local cancelada.'))
    tx.onerror=()=>reject(tx.error??new Error('Falha ao salvar gravação local.'))
    s.put(take)
  })
}

export const listTakes = async (projectId?: string): Promise<StoredTakeMeta[]> => {
  const s = await store('readonly')
  const items = await new Promise<StoredTake[]>((resolve, reject) => {
    const req = s.getAll()
    req.onsuccess = () => resolve(req.result as StoredTake[])
    req.onerror = () => reject(req.error)
  })
  return items
    .filter((item) => (projectId ? item.projectId === projectId : true))
    .map(({ blob: _blob, ...meta }) => meta)
    .sort((a, b) => b.createdAt - a.createdAt)
}

export const getTakeBlob = async (id: string): Promise<Blob | null> => {
  const s = await store('readonly')
  const item = await new Promise<StoredTake | undefined>((resolve, reject) => {
    const req = s.get(id)
    req.onsuccess = () => resolve(req.result as StoredTake | undefined)
    req.onerror = () => reject(req.error)
  })
  return item?.blob ?? null
}

export const deleteTake = async (id: string): Promise<void> => {
  const s = await store('readwrite')
  await new Promise<void>((resolve, reject) => {
    const tx=s.transaction
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(tx.error??new Error('Exclusão local cancelada.'))
    tx.onerror=()=>reject(tx.error??new Error('Falha ao excluir gravação local.'))
    s.delete(id)
  })
}

export const takeFilename = (
  title: string,
  aspect: '16:9' | '9:16',
  mimeType: string,
  date = new Date(),
): string => {
  const slug =
    title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 48) || 'aula'
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(
    date.getDate(),
  ).padStart(
    2,
    '0',
  )}-${String(date.getHours()).padStart(2, '0')}${String(date.getMinutes()).padStart(2, '0')}`
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm'
  return `${slug}-${aspect.replace(':', 'x')}-${stamp}.${ext}`
}

export const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
