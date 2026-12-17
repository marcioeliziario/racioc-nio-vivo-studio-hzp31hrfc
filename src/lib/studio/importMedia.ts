/** Importação de imagens e PDFs para a apresentação, renderizando páginas em imagem. */
import { BRAND } from '@/lib/studio/presets'

export interface ImportedSlide {
  title: string
  dataUrl: string
  kind: 'imagem' | 'pdf'
  /** blob pronto para envio ao PocketBase */
  blob: Blob
  width: number
  height: number
}

const PDFJS_VERSION = '4.8.69'
const PDFJS_BASE = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VERSION}/build`

type PdfModule = {
  GlobalWorkerOptions: { workerSrc: string }
  getDocument: (src: { url?: string; data?: ArrayBuffer }) => { promise: Promise<PdfDocument> }
}

interface PdfDocument {
  numPages: number
  getPage: (n: number) => Promise<PdfPage>
}

interface PdfPage {
  getViewport: (opts: { scale: number }) => { width: number; height: number }
  render: (opts: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => {
    promise: Promise<void>
  }
}

let pdfjsPromise: Promise<PdfModule> | null = null

const loadPdfJs = async (): Promise<PdfModule> => {
  if (pdfjsPromise) return pdfjsPromise
  pdfjsPromise = (async () => {
    const url = `${PDFJS_BASE}/pdf.min.mjs`
    const mod = (await import(/* @vite-ignore */ url)) as unknown as PdfModule
    mod.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}/pdf.worker.min.mjs`
    return mod
  })()
  return pdfjsPromise
}

const canvasToBlob = (canvas: HTMLCanvasElement, type = 'image/jpeg', quality = 0.86) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Falha ao converter a imagem'))
      },
      type,
      quality,
    )
  })

const blobToDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

/** Comprime uma imagem grande para caber no campo de arquivo do slide. */
const normalizeImage = async (file: File): Promise<ImportedSlide> => {
  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Não foi possível ler a imagem'))
      img.src = url
    })
    const maxW = 2560
    const scale = Math.min(1, maxW / image.naturalWidth)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.naturalWidth * scale)
    canvas.height = Math.round(image.naturalHeight * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas indisponível')
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.9)
    return {
      title: file.name.replace(/\.[^.]+$/, ''),
      dataUrl: await blobToDataUrl(blob),
      kind: 'imagem',
      blob,
      width: canvas.width,
      height: canvas.height,
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export const importFile = async (
  file: File,
  onProgress?: (message: string) => void,
): Promise<ImportedSlide[]> => {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!isPdf) {
    if (!file.type.startsWith('image/')) {
      throw new Error(`Formato não suportado: ${file.name}. Use imagens (JPG/PNG/WebP) ou PDF.`)
    }
    onProgress?.('Preparando imagem…')
    return [await normalizeImage(file)]
  }

  if (import.meta.env.MODE === 'desktop') throw new Error('PDF offline ainda não incluído neste piloto. Importe imagens ou uma apresentação RVDeck.')
  onProgress?.('Carregando leitor de PDF…')
  const pdfjs = await loadPdfJs()
  const buffer = await file.arrayBuffer()
  const doc = await pdfjs.getDocument({ data: buffer }).promise
  const baseName = file.name.replace(/\.pdf$/i, '')
  const slides: ImportedSlide[] = []

  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    onProgress?.(`Convertendo página ${pageNumber} de ${doc.numPages}…`)
    const page = await doc.getPage(pageNumber)
    const baseViewport = page.getViewport({ scale: 1 })
    const targetWidth = 1920
    const scale = Math.min(2.6, targetWidth / baseViewport.width)
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas indisponível')
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvasContext: ctx, viewport }).promise
    const blob = await canvasToBlob(canvas, 'image/jpeg', 0.85)
    slides.push({
      title: `${baseName} · p. ${pageNumber}`,
      dataUrl: await blobToDataUrl(blob),
      kind: 'pdf',
      blob,
      width: canvas.width,
      height: canvas.height,
    })
  }
  onProgress?.(`${slides.length} página(s) importada(s).`)
  return slides
}

/** Imagem de capa/marca d'água padrão em SVG data URL. */
export const brandPlaceholder = (text = BRAND.name) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#1B1E22"/><circle cx="320" cy="150" r="46" fill="none" stroke="#C69A3B" stroke-width="6"/><circle cx="320" cy="150" r="14" fill="#C69A3B"/><text x="320" y="262" font-family="Montserrat, sans-serif" font-size="30" font-weight="600" fill="#F7F3E8" text-anchor="middle">${text.toUpperCase()}</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}
