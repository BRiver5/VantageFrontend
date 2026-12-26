/**
 * Рисунки и карты из PDF книги, который уже лежит на сайте: сами картинки в репозиторий не попадают,
 * а видит их только тот, кому открыта книга. Рисунок ищется на странице по размеру в пикселях.
 */
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { getBookPdfLinks, resolvePdfUrl } from '../../api'
import type { BookArt } from '../../api/quests'
import { readCachedPdf } from '../../reader/pdfCache'
import { loadPdfJs } from '../../reader/pdfKit'

type PdfImage = { bitmap?: ImageBitmap; data?: Uint8Array | Uint8ClampedArray; width: number; height: number }

const books = new Map<string, Promise<{ doc: PDFDocumentProxy; paintImage: number }>>()
const ready = new Map<string, Promise<string>>()
let queue: Promise<unknown> = Promise.resolve()

async function open(book: string) {
  const links = await getBookPdfLinks(book)
  const [{ lib }, cached] = await Promise.all([loadPdfJs(), readCachedPdf(book, links.version || `size-${links.size}`)])
  const doc = await lib.getDocument(
    cached ? { data: new Uint8Array(cached) } : { url: resolvePdfUrl(links.read_url), disableAutoFetch: true, disableStream: true, rangeChunkSize: 256 * 1024 },
  ).promise
  return { doc, paintImage: lib.OPS.paintImageXObject }
}

/** PDF.js отдаёт точки как RGBA, если у рисунка есть прозрачность, иначе как RGB */
function toImageData({ data, width, height }: PdfImage): ImageData {
  const out = new ImageData(width, height)
  if (data!.length === out.data.length) out.data.set(data!)
  else
    for (let i = 0, j = 0; i < out.data.length; i += 4, j += 3) {
      out.data.set(data!.subarray(j, j + 3), i)
      out.data[i + 3] = 255
    }
  return out
}

async function cut(book: string, { page, w, h }: BookArt): Promise<string> {
  if (!books.has(book)) books.set(book, open(book))
  const { doc, paintImage } = await books.get(book)!
  const sheet = await doc.getPage(page)
  const ops = await sheet.getOperatorList()
  const id = ops.argsArray.find((a, i) => ops.fnArray[i] === paintImage && a[1] === w && a[2] === h)?.[0] as string | undefined
  if (!id) throw new Error(`Нет рисунка ${w}×${h} на странице ${page}`)
  const store = id.startsWith('g_') ? sheet.commonObjs : sheet.objs
  const img = await new Promise<PdfImage>((done) => store.get(id, done))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  if (img.bitmap) ctx.drawImage(img.bitmap, 0, 0)
  else ctx.putImageData(toImageData(img), 0, 0)
  sheet.cleanup()
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(URL.createObjectURL(b)) : fail(new Error('Рисунок не собрался'))), 'image/webp', 0.9))
}

/** Адрес рисунка. Страницы разбираются по одной, готовые рисунки живут до закрытия вкладки. */
export function bookArtUrl(book: string, art: BookArt): Promise<string> {
  const key = `${book}/${art.page}/${art.w}x${art.h}`
  let url = ready.get(key)
  if (!url) {
    url = queue.then(() => cut(book, art))
    queue = url.catch(() => {
      // не вышло из-за сети — следующий показ попробует снова
      ready.delete(key)
      books.delete(book)
    })
    ready.set(key, url)
  }
  return url
}
