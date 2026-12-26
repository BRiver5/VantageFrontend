/**
 * Подключение PDF.js для читалки: загрузка legacy-сборки с заплаткой для Safari, стили вьюера
 * на время чтения, набор объектов открытой книги и постоянные масштаба.
 */
import { useEffect } from 'react'
import pdfViewerCss from 'pdfjs-dist/legacy/web/pdf_viewer.css?inline'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { EventBus, PDFFindController, PDFLinkService, PDFViewer } from 'pdfjs-dist/legacy/web/pdf_viewer.mjs'

export type ViewerKit = {
  viewer: PDFViewer
  bus: EventBus
  links: PDFLinkService
  find: PDFFindController
  doc: PDFDocumentProxy
  ScrollMode: { VERTICAL: number; PAGE: number }
  SpreadMode: { NONE: number; ODD: number }
}

export type CacheState = { kind: 'idle' } | { kind: 'saving'; share: number } | { kind: 'saved' } | { kind: 'cached' }

export const MIN_SCALE = 0.25
export const MAX_SCALE = 5
export const SCROLL_FIT_CAP = 1.3 // «по ширине» на широком мониторе не крупнее книжного листа
export const PAGE_FIT_AIR = 0.95
export const ZOOM_PRESETS: { label: string; value: string }[] = [
  { label: 'По ширине', value: 'page-width' },
  { label: 'Страница целиком', value: 'page-fit' },
  { label: '50%', value: '0.5' },
  { label: '75%', value: '0.75' },
  { label: '100%', value: '1' },
  { label: '125%', value: '1.25' },
  { label: '150%', value: '1.5' },
  { label: '200%', value: '2' },
  { label: '300%', value: '3' },
]
export const NARROW = '(max-width: 900px)'

/**
 * page.getTextContent() в PDF.js перебирает ReadableStream через `for await`, а Safari этого
 * не умеет и legacy-сборка не подставляет замену — текст страниц не извлекался и поиск
 * по книге всегда отвечал «нет». Рисовать страницы это не мешало.
 */
function polyfillStreamIteration() {
  const proto = ReadableStream.prototype as ReadableStream & { [Symbol.asyncIterator]?: unknown; values?: unknown }
  if (proto[Symbol.asyncIterator]) return
  async function* values(this: ReadableStream, { preventCancel = false } = {}) {
    const reader = this.getReader()
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) return
        yield value
      }
    } finally {
      if (!preventCancel) void reader.cancel().catch(() => {})
      reader.releaseLock()
    }
  }
  Object.defineProperty(proto, 'values', { value: values, writable: true, configurable: true })
  Object.defineProperty(proto, Symbol.asyncIterator, { value: values, writable: true, configurable: true })
}

/**
 * Legacy-сборка PDF.js: обычная использует новинки JS (Map.getOrInsertComputed и др.),
 * которых нет в Safari на iOS, — там книга не открывалась. В legacy они с полифиллами.
 * pdf_viewer.mjs берёт ядро из globalThis.pdfjsLib, поэтому порядок загрузки важен.
 */
export async function loadPdfJs() {
  polyfillStreamIteration()
  const lib = await import('pdfjs-dist/legacy/build/pdf.mjs')
  lib.GlobalWorkerOptions.workerSrc = workerUrl
  ;(globalThis as { pdfjsLib?: unknown }).pdfjsLib = lib
  const viewer = await import('pdfjs-dist/legacy/web/pdf_viewer.mjs')
  // декодеры JPEG 2000 и JBIG2 кладёт сюда vite.config.ts
  return { lib, viewer, wasmUrl: `${location.origin}/pdfjs/${lib.version}/` }
}

/**
 * Стили PDF.js живут только пока открыта читалка: в них есть глобальные .sidebar/.page и
 * прочее, что ломало бы сайт после выхода из книги.
 */
export function usePdfViewerStyles() {
  useEffect(() => {
    const style = document.createElement('style')
    style.dataset.owner = 'reader'
    style.textContent = pdfViewerCss
    document.head.appendChild(style)
    return () => style.remove()
  }, [])
}
