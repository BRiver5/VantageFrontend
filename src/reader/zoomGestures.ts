/**
 * Зум жестами, как в Preview/Acrobat: к точке под курсором или между пальцами.
 * - Ctrl/⌘ + колесо и щипок трекпада в Chrome/Edge/Firefox (приходит как wheel с ctrlKey);
 * - щипок трекпада в Safari (gesture*-события);
 * - два пальца на сенсорном экране.
 * Браузерный зум всей страницы при этом гасится.
 */

type Zoom = (factor: number, origin: [number, number]) => void

interface GestureEvent extends UIEvent {
  scale: number
  clientX: number
  clientY: number
}

export function attachZoomGestures(el: HTMLElement, zoom: Zoom): () => void {
  const onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY
    // щелчок колеса мыши — крупное целое (100/120 px): шаг ~15 %;
    // щипок трекпада — частые мелкие дробные дельты: плавно, exp(-delta/100) как в Chrome
    const notch = e.deltaMode === 1 || (Math.abs(delta) >= 50 && Number.isInteger(delta))
    const factor = notch ? (delta < 0 ? 1.15 : 1 / 1.15) : Math.exp(-Math.max(-50, Math.min(50, delta)) / 100)
    zoom(factor, [e.clientX, e.clientY])
  }

  let gestureScale = 1
  const onGestureStart = (e: Event) => {
    e.preventDefault()
    gestureScale = 1
  }
  const onGestureChange = (e: Event) => {
    e.preventDefault()
    const g = e as GestureEvent
    if (!g.scale) return
    zoom(g.scale / gestureScale, [g.clientX, g.clientY])
    gestureScale = g.scale
  }

  let pinchDist = 0
  const touchInfo = (t: TouchList): { dist: number; mid: [number, number] } => {
    const [a, b] = [t[0], t[1]]
    return {
      dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      mid: [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2],
    }
  }
  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 2) pinchDist = touchInfo(e.touches).dist
  }
  const onTouchMove = (e: TouchEvent) => {
    if (e.touches.length !== 2 || !pinchDist) return
    e.preventDefault()
    const { dist, mid } = touchInfo(e.touches)
    if (dist > 0) zoom(dist / pinchDist, mid)
    pinchDist = dist
  }
  const onTouchEnd = (e: TouchEvent) => {
    if (e.touches.length < 2) pinchDist = 0
  }

  const opts = { passive: false } as const
  el.addEventListener('wheel', onWheel, opts)
  el.addEventListener('gesturestart', onGestureStart, opts)
  el.addEventListener('gesturechange', onGestureChange, opts)
  el.addEventListener('touchstart', onTouchStart, opts)
  el.addEventListener('touchmove', onTouchMove, opts)
  el.addEventListener('touchend', onTouchEnd)
  el.addEventListener('touchcancel', onTouchEnd)
  return () => {
    el.removeEventListener('wheel', onWheel)
    el.removeEventListener('gesturestart', onGestureStart)
    el.removeEventListener('gesturechange', onGestureChange)
    el.removeEventListener('touchstart', onTouchStart)
    el.removeEventListener('touchmove', onTouchMove)
    el.removeEventListener('touchend', onTouchEnd)
    el.removeEventListener('touchcancel', onTouchEnd)
  }
}
