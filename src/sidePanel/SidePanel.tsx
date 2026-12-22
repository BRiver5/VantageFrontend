/**
 * Одна боковая панель на весь сайт: выезжает справа поверх страницы, не уводя с неё.
 *
 * Внутри — стек записей разных видов (предмет снаряжения, термин…). Из предмета можно уйти по
 * ссылке на термин, из термина — на соседний, и вернуться стрелкой: это одна панель, а не стопка
 * панелей друг на друге. Виды и их содержимое описывает `kinds` (src/sidePanel/kinds.tsx).
 *
 * Оболочка своя (стек записей, выезд и уход с анимацией, клавиши прокрутки), но на токенах окна кита
 * (--window-*), крестик и «Назад» — CloseButton и IconButton. Вариант Modal size="drawer" — для простых панелей.
 *
 * Прокрутка страницы на время панели блокируется без изменения вёрстки (scrollLock.ts):
 * страница не двигается, поэтому и при закрытии ничего не дёргается.
 */
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { CloseButton, IconButton } from '../ui/kit'
import { lockScroll } from './scrollLock'

export interface PanelKind {
  /** подпись окна для читалок экрана */
  label: string
  render: (key: string, close: () => void) => ReactNode
}

interface Entry {
  kind: string
  key: string
}

interface SidePanelApi {
  open: (kind: string, key: string) => void
  close: () => void
}

const SidePanelContext = createContext<SidePanelApi>({ open: () => {}, close: () => {} })

export function useSidePanel(): SidePanelApi {
  return useContext(SidePanelContext)
}

/** Сколько длится анимация ухода панели — столько же держим её в дереве */
const CLOSE_MS = 280

export function SidePanelProvider({ kinds, children }: { kinds: Record<string, PanelKind>; children: ReactNode }) {
  const [stack, setStack] = useState<Entry[]>([])
  const [shown, setShown] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const panelRef = useRef<HTMLElement>(null)

  const open = useCallback((kind: string, key: string) => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
    setStack((cur) => {
      const top = cur[cur.length - 1]
      return top && top.kind === kind && top.key === key ? cur : [...cur, { kind, key }]
    })
    // класс открытого состояния — следующим кадром, иначе браузеру нечего анимировать
    requestAnimationFrame(() => setShown(true))
  }, [])

  const close = useCallback(() => {
    setShown(false)
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null
      setStack([])
    }, CLOSE_MS)
  }, [])

  const back = useCallback(() => setStack((cur) => cur.slice(0, -1)), [])

  // ушли на другую страницу (например, «открыть полную страницу») — панель больше не нужна
  const { pathname } = useLocation()
  const firstPath = useRef(true)
  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false
      return
    }
    close()
  }, [pathname, close])

  const mounted = stack.length > 0

  useEffect(() => {
    if (!mounted) return
    const unlock = lockScroll()
    // фокус — в панель (клавиши прокрутки крутят её), после закрытия — обратно, без прокрутки страницы
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panelRef.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close()
        return
      }
      // фокус на самой панели: клавиши прокрутки — в её прокручиваемую часть
      const panel = panelRef.current
      const scroller = panel?.querySelector<HTMLElement>('.eq-drawer-scroll')
      if (!panel || !scroller || e.target !== panel || e.ctrlKey || e.metaKey || e.altKey) return
      const page = scroller.clientHeight * 0.85
      const top: Record<string, number> = {
        ArrowDown: 48,
        ArrowUp: -48,
        PageDown: page,
        PageUp: -page,
        ' ': e.shiftKey ? -page : page,
        Home: -scroller.scrollHeight,
        End: scroller.scrollHeight,
      }
      if (!(e.key in top)) return
      e.preventDefault()
      scroller.scrollBy({ top: top[e.key] })
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      unlock()
      window.removeEventListener('keydown', onKey, true)
      if (before?.isConnected) before.focus({ preventScroll: true })
    }
  }, [mounted, close])

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current)
    },
    [],
  )

  const api = useMemo(() => ({ open, close }), [open, close])
  const current = stack[stack.length - 1]
  const kind = current ? kinds[current.kind] : undefined

  return (
    <SidePanelContext.Provider value={api}>
      {children}
      {mounted &&
        createPortal(
          <div className={`eq-drawer-layer${shown ? ' is-open' : ''}`}>
            <div className="eq-drawer-veil" onClick={close} aria-hidden="true" />
            <aside
              ref={panelRef}
              className={`eq-drawer side-panel is-${current?.kind ?? ''}`}
              role="dialog"
              aria-modal="true"
              aria-label={kind?.label}
              tabIndex={-1}
              data-scroll-lock-allow
            >
              <div className="eq-drawer-bar">
                {stack.length > 1 && (
                  <IconButton label="Назад" onClick={back}>
                    <ArrowLeft aria-hidden="true" />
                  </IconButton>
                )}
                <CloseButton className="eq-drawer-close" onClick={close} />
              </div>
              {/* новая запись в стеке — новое содержимое с прокруткой сверху */}
              {current && kind && <Fragment key={`${current.kind}:${current.key}:${stack.length}`}>{kind.render(current.key, close)}</Fragment>}
            </aside>
          </div>,
          document.body,
        )}
    </SidePanelContext.Provider>
  )
}
