/**
 * Рисунки и карты из PDF книги, который уже лежит на сайте: сами картинки в репозиторий не попадают,
 * а видит их только тот, кому открыта книга. Рисунок ищется на странице по размеру в пикселях.
 */
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { getBookPdfLinks, resolvePdfUrl } from '../../api'
import type { BookArt } from '../../api/quests'
import { readCachedPdf } from '../../reader/pdfCache'
import { loadPdfJs } from '../../reader/pdfKit'
import { clearPaper } from './clearPaper'
import { pickImage, type PickOps } from './pickImage'

type PdfImage = { bitmap?: ImageBitmap; data?: Uint8Array | Uint8ClampedArray; width: number; height: number }

const books = new Map<string, Promise<{ doc: PDFDocumentProxy; ops: PickOps }>>()
const ready = new Map<string, Promise<string>>()
let queue: Promise<unknown> = Promise.resolve()

async function open(book: string) {
  const links = await getBookPdfLinks(book)
  const [{ lib, wasmUrl }, cached] = await Promise.all([loadPdfJs(), readCachedPdf(book, links.version || `size-${links.size}`)])
  const doc = await lib.getDocument(
    cached
      ? { data: new Uint8Array(cached), wasmUrl }
      : { url: resolvePdfUrl(links.read_url), wasmUrl, disableAutoFetch: true, disableStream: true, rangeChunkSize: 256 * 1024 },
  ).promise
  return { doc, ops: lib.OPS as PickOps }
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

function draw(img: PdfImage, w: number, h: number): HTMLCanvasElement {
  const own = document.createElement('canvas')
  own.width = img.width
  own.height = img.height
  const ctx = own.getContext('2d')!
  if (img.bitmap) ctx.drawImage(img.bitmap, 0, 0)
  else ctx.putImageData(toImageData(img), 0, 0)
  if (img.width === w && img.height === h) return own
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(own, 0, 0, w, h)
  return canvas
}

/** Белое в маске – рисунок, чёрное – пусто */
function cutOut(canvas: HTMLCanvasElement, mask: HTMLCanvasElement) {
  const m = mask.getContext('2d')!
  const dots = m.getImageData(0, 0, mask.width, mask.height)
  for (let i = 0; i < dots.data.length; i += 4) dots.data[i + 3] = dots.data[i]
  m.putImageData(dots, 0, 0)
  const ctx = canvas.getContext('2d')!
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(mask, 0, 0)
}

/** Часть рисунка на белом: прямоугольные дыры под текст книги иначе видны ступеньками */
function part(from: HTMLCanvasElement, [x, y, w, h]: NonNullable<BookArt['cut']>) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(from, -x, -y)
  return canvas
}

async function cut(book: string, { page, w, h, cut: only, nth }: BookArt, bare: boolean): Promise<string> {
  if (!books.has(book)) books.set(book, open(book))
  const { doc, ops } = await books.get(book)!
  const sheet = await doc.getPage(page)
  const { fnArray, argsArray } = await sheet.getOperatorList()
  const found = pickImage(ops, fnArray, argsArray, w, h, nth)
  if (!found) throw new Error(`Нет рисунка ${w}×${h} на странице ${page}`)
  const load = async (id: string) => draw(await new Promise<PdfImage>((done) => (id.startsWith('g_') ? sheet.commonObjs : sheet.objs).get(id, done)), w, h)
  const whole = await load(found.id)
  if (found.mask) cutOut(whole, await load(found.mask))
  const canvas = only ? part(whole, only) : whole
  if (bare) {
    const ctx = canvas.getContext('2d')!
    const dots = ctx.getImageData(0, 0, canvas.width, canvas.height)
    clearPaper(dots)
    ctx.putImageData(dots, 0, 0)
  }
  sheet.cleanup()
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(URL.createObjectURL(b)) : fail(new Error('Рисунок не собрался'))), 'image/webp', 0.9))
}

/** Адрес рисунка. Страницы разбираются по одной, готовые рисунки живут до закрытия вкладки. bare — без белой бумаги вокруг. */
export function bookArtUrl(book: string, art: BookArt, bare = false): Promise<string> {
  const key = `${book}/${art.page}/${art.w}x${art.h}/${art.cut ?? ''}/${art.nth ?? 1}${bare ? '/bare' : ''}`
  let url = ready.get(key)
  if (!url) {
    url = queue.then(() => cut(book, art, bare))
    queue = url.catch(() => {
      // не вышло из-за сети — следующий показ попробует снова
      ready.delete(key)
      books.delete(book)
    })
    ready.set(key, url)
  }
  return url
}
