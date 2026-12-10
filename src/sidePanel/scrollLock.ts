/**
 * Блокировка прокрутки страницы под панелью или окном — без изменения вёрстки.
 *
 * Раньше body делали position: fixed со сдвигом на -scrollY, а при закрытии возвращали и звали
 * window.scrollTo. С `html { scroll-behavior: smooth }` это давало видимый «докрут» до прежнего места,
 * а пропадающая полоса прокрутки сдвигала страницу вбок. Здесь страница не трогается вовсе:
 * перехватываются только колесо, жесты и клавиши прокрутки. Внутри элементов с атрибутом
 * `data-scroll-lock-allow` прокрутка работает, пока ей есть куда крутить, — дальше на страницу
 * она не передаётся.
 *
 * Блокировки считаются: две открытые панели — две блокировки, страница оживает после последней.
 */

const ALLOW = '[data-scroll-lock-allow]'
const SCROLLS = /(auto|scroll|overlay)/

/** Прокрутит ли что-нибудь внутри разрешённой области в этом направлении */
function canScrollInside(target: EventTarget | null, dx: number, dy: number): boolean {
  if (!(target instanceof Element)) return false
  const root = target.closest(ALLOW)
  if (!root) return false
  for (let el: Element | null = target; el; el = el.parentElement) {
    if (el instanceof HTMLElement) {
      const cs = getComputedStyle(el)
      if (dy && SCROLLS.test(cs.overflowY) && el.scrollHeight > el.clientHeight) {
        if (dy < 0 ? el.scrollTop > 0 : Math.ceil(el.scrollTop + el.clientHeight) < el.scrollHeight) return true
      }
      if (dx && SCROLLS.test(cs.overflowX) && el.scrollWidth > el.clientWidth) {
        if (dx < 0 ? el.scrollLeft > 0 : Math.ceil(el.scrollLeft + el.clientWidth) < el.scrollWidth) return true
      }
    }
    if (el === root) break
  }
  return false
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

/** Клавиша прокрутки → направление по вертикали; null — не прокрутка */
function keyDirection(e: KeyboardEvent): number | null {
  switch (e.key) {
    case 'ArrowDown':
    case 'PageDown':
    case 'End':
      return 1
    case 'ArrowUp':
    case 'PageUp':
    case 'Home':
      return -1
    case ' ':
      return e.shiftKey ? -1 : 1
    default:
      return null
  }
}

let touchX = 0
let touchY = 0

const onWheel = (e: WheelEvent) => {
  if (e.ctrlKey) return // щипок-масштаб на тачпаде
  if (!canScrollInside(e.target, e.deltaX, e.deltaY)) e.preventDefault()
}
const onTouchStart = (e: TouchEvent) => {
  touchX = e.touches[0]?.clientX ?? 0
  touchY = e.touches[0]?.clientY ?? 0
}
const onTouchMove = (e: TouchEvent) => {
  if (e.touches.length !== 1 || !e.cancelable) return
  const t = e.touches[0]
  if (!canScrollInside(e.target, touchX - t.clientX, touchY - t.clientY)) e.preventDefault()
}
const onKeyDown = (e: KeyboardEvent) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return
  const dir = keyDirection(e)
  if (dir == null) return
  // пробел на кнопке или ссылке нажимает её — не мешаем
  if (e.key === ' ' && e.target instanceof Element && e.target.closest('button, a, summary, [role="button"]')) return
  if (!canScrollInside(e.target, 0, dir)) e.preventDefault()
}

let locks = 0
const OPTS: AddEventListenerOptions = { passive: false, capture: true }

/** Заблокировать прокрутку страницы; вернёт функцию снятия (повторный вызов безвреден) */
export function lockScroll(): () => void {
  if (locks++ === 0) {
    window.addEventListener('wheel', onWheel, OPTS)
    window.addEventListener('touchstart', onTouchStart, { passive: true, capture: true })
    window.addEventListener('touchmove', onTouchMove, OPTS)
    window.addEventListener('keydown', onKeyDown, OPTS)
  }
  let released = false
  return () => {
    if (released) return
    released = true
    if (--locks === 0) {
      window.removeEventListener('wheel', onWheel, OPTS)
      window.removeEventListener('touchstart', onTouchStart, { capture: true })
      window.removeEventListener('touchmove', onTouchMove, OPTS)
      window.removeEventListener('keydown', onKeyDown, OPTS)
    }
  }
}
