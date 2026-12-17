/**
 * Управление читалкой: зум (кнопки, жесты, клавиши), листание (клавиши, колесо в постраничных
 * режимах), переход на страницу и полный экран. Эффекты — в прежнем порядке ReaderPage.
 */
import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject, type RefObject, type SetStateAction } from 'react'
import { keyOf } from '../input/keybindings'
import type { ReaderMode } from './readerPrefs'
import { attachZoomGestures } from './zoomGestures'
import { MAX_SCALE, MIN_SCALE, type ViewerKit } from './pdfKit'

export function useReaderControls({
  rootRef,
  containerRef,
  kit,
  fitFor,
  applyMode,
  effectiveMode,
  pages,
  setFullscreen,
}: {
  rootRef: RefObject<HTMLDivElement | null>
  containerRef: RefObject<HTMLDivElement | null>
  kit: MutableRefObject<ViewerKit | null>
  fitFor: MutableRefObject<ReaderMode | null>
  applyMode: (m: ReaderMode) => void
  effectiveMode: ReaderMode
  pages: number
  setFullscreen: Dispatch<SetStateAction<boolean>>
}) {
  const zoomAcc = useRef(1)

  const zoomBy = useCallback(
    (factor: number, origin?: [number, number]) => {
      const v = kit.current?.viewer
      if (!v) return
      // мелкие шаги трекпада копим: PDF.js округляет масштаб до сотых и потерял бы их
      zoomAcc.current *= factor
      const cur = v.currentScale
      const target = Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(cur * zoomAcc.current * 100) / 100))
      if (target === cur) return
      zoomAcc.current = 1
      fitFor.current = null
      v.updateScale({ scaleFactor: target / cur, origin, drawingDelay: 300 })
    },
    [kit, fitFor],
  )

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    return attachZoomGestures(el, zoomBy)
  }, [zoomBy, containerRef])

  const goTo = useCallback(
    (n: number) => {
      const k = kit.current
      if (!k) return
      k.viewer.currentPageNumber = Math.min(Math.max(1, n), k.doc.numPages)
    },
    [kit],
  )
  const next = useCallback(() => kit.current?.viewer.nextPage(), [kit])
  const prev = useCallback(() => kit.current?.viewer.previousPage(), [kit])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void rootRef.current?.requestFullscreen?.().catch(() => {})
  }
  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [setFullscreen])

  // клавиатура: листание, зум как в браузере, но только для книги
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest('input, textarea')
      const mod = e.ctrlKey || e.metaKey
      if (mod && (e.key === '=' || e.key === '+')) zoomBy(1.1)
      else if (mod && e.key === '-') zoomBy(1 / 1.1)
      else if (mod && e.key === '0') applyMode(effectiveMode)
      else if (mod && keyOf(e) === 'f') (document.querySelector('.reader-search input') as HTMLInputElement | null)?.focus()
      else if (typing) return
      else if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey && effectiveMode !== 'scroll')) next()
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey && effectiveMode !== 'scroll')) prev()
      else if (e.key === 'Home') goTo(1)
      else if (e.key === 'End') goTo(pages)
      else if (keyOf(e) === 'f' && !mod) toggleFullscreen()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // в постраничных режимах колесо (без Ctrl) листает, если лист целиком на экране
  useEffect(() => {
    const el = containerRef.current
    if (!el || effectiveMode === 'scroll') return
    let acc = 0
    let lock = 0
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return
      const fits = el.scrollHeight <= el.clientHeight + 2
      const atEdge = e.deltaY > 0 ? el.scrollTop + el.clientHeight >= el.scrollHeight - 2 : el.scrollTop <= 0
      if (!fits && !atEdge) return
      e.preventDefault()
      if (Date.now() < lock) return
      acc += e.deltaY
      if (Math.abs(acc) > 60) {
        if (acc > 0) next()
        else prev()
        acc = 0
        lock = Date.now() + 350
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [effectiveMode, next, prev, containerRef])

  return { zoomBy, goTo, next, prev, toggleFullscreen }
}
