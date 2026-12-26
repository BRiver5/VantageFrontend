/**
 * Открытие книги в читалке: название, ссылки на PDF, PDF.js с поиском и ссылками, сохранённая
 * позиция и копия книги в кеше браузера, режим чтения и масштаб «по размеру» при смене окна.
 * Состояние страницы живёт в ReaderPage, сюда приходят его сеттеры; эффекты — в прежнем порядке.
 */
import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject, type RefObject, type SetStateAction } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { ApiError, getBookFull, getBookPdfLinks, resolvePdfUrl, splitTitle } from '../api'
import type { BookPdfLinks } from '../api'
import { readCachedPdf, savePdfToCache } from './pdfCache'
import { loadMode, loadPosition, savePosition, type ReaderMode } from './readerPrefs'
import type { OutlineNode } from './Outline'
import { loadPdfJs, NARROW, PAGE_FIT_AIR, SCROLL_FIT_CAP, type CacheState, type ViewerKit } from './pdfKit'

type Set<T> = Dispatch<SetStateAction<T>>
export type Found = { current: number; total: number; done: boolean }

export function useBookLoader({
  id,
  ready,
  user,
  containerRef,
  viewerRef,
  kit,
  searching,
  effectiveMode,
  loaded,
  setTitle,
  setLinks,
  setError,
  setLoadShare,
  setLoaded,
  setDoc,
  setPage,
  setPages,
  setScale,
  setOutline,
  setFound,
  setCache,
  setPageInput,
}: {
  id: string
  ready: boolean
  user: unknown
  containerRef: RefObject<HTMLDivElement | null>
  viewerRef: RefObject<HTMLDivElement | null>
  kit: MutableRefObject<ViewerKit | null>
  searching: MutableRefObject<boolean>
  effectiveMode: ReaderMode
  loaded: boolean
  setTitle: Set<string>
  setLinks: Set<BookPdfLinks | null>
  setError: Set<string | null>
  setLoadShare: Set<number>
  setLoaded: Set<boolean>
  setDoc: Set<PDFDocumentProxy | null>
  setPage: Set<number>
  setPages: Set<number>
  setScale: Set<number>
  setOutline: Set<OutlineNode[]>
  setFound: Set<Found | null>
  setCache: Set<CacheState>
  setPageInput: Set<string>
}) {
  useEffect(() => {
    getBookFull(id)
      .then((b) => setTitle(splitTitle(b.title).ru))
      .catch(() => {})
  }, [id, setTitle])

  /** Режим и масштаб «по размеру» для него. Пока читатель сам не менял масштаб, он подстраивается под окно. */
  const fitFor = useRef<ReaderMode | null>(null)
  const applyMode = useCallback(
    (m: ReaderMode) => {
      const k = kit.current
      if (!k) return
      k.viewer.scrollMode = m === 'scroll' ? k.ScrollMode.VERTICAL : k.ScrollMode.PAGE
      k.viewer.spreadMode = m === 'spread' ? k.SpreadMode.ODD : k.SpreadMode.NONE
      if (m === 'scroll') {
        k.viewer.currentScaleValue = 'page-width'
        if (k.viewer.currentScale > SCROLL_FIT_CAP) k.viewer.currentScale = SCROLL_FIT_CAP
      } else {
        // лист целиком и немного воздуха вокруг, чтобы он не прилипал к панелям
        k.viewer.currentScaleValue = 'page-fit'
        k.viewer.currentScale = Math.round(k.viewer.currentScale * PAGE_FIT_AIR * 100) / 100
      }
      fitFor.current = m
    },
    [kit],
  )

  // загрузка книги: из кеша браузера, если она там есть, иначе кусками по сети
  useEffect(() => {
    if (!ready || !user) return
    let cancelled = false
    const abort = new AbortController()
    let destroy: (() => void) | null = null

    ;(async () => {
      try {
        const l = await getBookPdfLinks(id)
        if (cancelled) return
        setLinks(l)
        const version = l.version || `size-${l.size}`
        const [{ lib, viewer: v, wasmUrl }, cached] = await Promise.all([loadPdfJs(), readCachedPdf(id, version)])
        if (cancelled || !containerRef.current || !viewerRef.current) return
        if (cached) setCache({ kind: 'cached' })

        const bus = new v.EventBus()
        const linkService = new v.PDFLinkService({ eventBus: bus })
        const find = new v.PDFFindController({ eventBus: bus, linkService })
        const viewer = new v.PDFViewer({
          container: containerRef.current,
          viewer: viewerRef.current,
          eventBus: bus,
          linkService,
          findController: find,
          removePageBorders: true,
        })
        linkService.setViewer(viewer)

        const readUrl = resolvePdfUrl(l.read_url)
        const task = lib.getDocument(
          cached
            ? { data: new Uint8Array(cached), wasmUrl }
            : { url: readUrl, wasmUrl, disableAutoFetch: true, disableStream: true, rangeChunkSize: 256 * 1024 },
        )
        task.onProgress = ({ loaded: got, total }: { loaded: number; total: number }) => {
          if (total) setLoadShare(Math.min(1, got / total))
        }
        destroy = () => {
          void task.destroy()
          viewer.cleanup()
        }
        const pdfDoc = await task.promise
        if (cancelled) return destroy()

        kit.current = { viewer, bus, links: linkService, find, doc: pdfDoc, ScrollMode: v.ScrollMode, SpreadMode: v.SpreadMode }

        bus.on('pagesinit', () => {
          applyMode(loadMode() === 'spread' && window.matchMedia(NARROW).matches ? 'page' : loadMode())
          // ссылка на страницу (?page=12) важнее места, где остановились в прошлый раз
          const saved = Number(new URLSearchParams(window.location.search).get('page')) || (loadPosition(id)?.page ?? 0)
          if (saved > 1 && saved <= pdfDoc.numPages) viewer.currentPageNumber = saved
          setLoaded(true)
          // книга открыта — в фоне сохраняем её целиком для следующих раз
          if (!cached) {
            setCache({ kind: 'saving', share: 0 })
            void savePdfToCache(id, version, readUrl, (share) => setCache({ kind: 'saving', share }), abort.signal).then(
              (ok) => !cancelled && setCache(ok ? { kind: 'saved' } : { kind: 'idle' }),
            )
          }
        })
        bus.on('pagechanging', ({ pageNumber }: { pageNumber: number }) => {
          setPage(pageNumber)
          setPageInput(String(pageNumber))
          savePosition(id, pageNumber, pdfDoc.numPages)
        })
        bus.on('scalechanging', ({ scale: s }: { scale: number }) => setScale(s))
        // PDF.js достаёт текст страниц по очереди (по сети — частями), счётчик растёт постепенно
        bus.on('updatefindmatchescount', ({ matchesCount }: { matchesCount: { current: number; total: number } }) => {
          if (searching.current) setFound((f) => ({ ...matchesCount, done: f?.done ?? false }))
        })
        bus.on('updatefindcontrolstate', ({ state, matchesCount }: { state: number; matchesCount?: { current: number; total: number } }) => {
          if (!searching.current) return
          // 3 = PENDING: текст ещё извлекается; 1 = NOT_FOUND: обошли всю книгу
          const done = state !== v.FindState.PENDING
          setFound((f) => {
            const m = matchesCount && matchesCount.total ? matchesCount : (f ?? { current: 0, total: 0 })
            return { current: m.current, total: m.total, done: done && (state === v.FindState.NOT_FOUND || m.total > 0) }
          })
        })

        viewer.setDocument(pdfDoc)
        linkService.setDocument(pdfDoc)
        setDoc(pdfDoc)
        setPages(pdfDoc.numPages)
        pdfDoc
          .getOutline()
          .then((o) => !cancelled && setOutline((o ?? []) as OutlineNode[]))
          .catch(() => {})
      } catch (e) {
        if (cancelled) return
        if (e instanceof ApiError && e.status === 404) setError('У этой книги пока нет PDF')
        else setError(e instanceof Error ? e.message : String(e))
      }
    })()

    return () => {
      cancelled = true
      abort.abort()
      kit.current = null
      destroy?.()
    }
  }, [
    id,
    ready,
    user,
    applyMode,
    containerRef,
    viewerRef,
    kit,
    searching,
    setLinks,
    setError,
    setLoadShare,
    setLoaded,
    setDoc,
    setPage,
    setPages,
    setScale,
    setOutline,
    setFound,
    setCache,
    setPageInput,
  ])

  // смена режима (и вынужденная — при сужении окна)
  useEffect(() => {
    if (loaded) applyMode(effectiveMode)
  }, [effectiveMode, loaded, applyMode])

  // размер «по ширине / целиком» пересчитывается при изменении окна и панели
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const v = kit.current?.viewer
      if (!v) return
      if (fitFor.current) return applyMode(fitFor.current)
      const preset = v.currentScaleValue
      if (preset === 'page-width' || preset === 'page-fit' || preset === 'auto') v.currentScaleValue = preset
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [applyMode, containerRef, kit])

  return { applyMode, fitFor }
}
