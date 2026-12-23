/** Редактор карты мира: сдвиг и масштаб. */
import { useCallback, useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react'

import type { Pt } from './vectorBase'
import { MAX_Z, MIN_Z } from './painterTools'

/** Вид: сдвиг и масштаб карты (колесо, клавиши, «Вся карта»); пока мастер сам не двигал — карта целиком в окне. */
export function useMapView({
  W,
  H,
  stageRef,
  worldRef,
  setZoom,
  maxZoom = MAX_Z,
  onView,
  focus,
}: {
  W: number
  H: number
  stageRef: RefObject<HTMLDivElement | null>
  worldRef: RefObject<HTMLDivElement | null>
  setZoom: Dispatch<SetStateAction<number>>
  maxZoom?: number
  /** вид сдвинулся: холсту, который рисуется под вид, пора перерисоваться */
  onView?: () => void
  /** что показать целиком вместо всей карты: x0, y0, x1, y1 */
  focus?: readonly [number, number, number, number] | null
}) {
  const onViewRef = useRef(onView)
  onViewRef.current = onView
  const view = useRef({ x: 0, y: 0, z: 1 })
  const applyView = useCallback(() => {
    const el = worldRef.current
    if (!el) return
    const { x, y, z } = view.current
    el.style.transform = `translate(${x}px, ${y}px) scale(${z})`
    el.style.setProperty('--z', String(z))
    onViewRef.current?.()
  }, [worldRef])

  const fit = useCallback(() => {
    const st = stageRef.current
    if (!st) return
    const r = st.getBoundingClientRect()
    const [x0, y0, x1, y1] = focus ?? [0, 0, W, H]
    const z = Math.min(r.width / (x1 - x0), r.height / (y1 - y0)) * 0.94
    view.current = { z, x: r.width / 2 - ((x0 + x1) / 2) * z, y: r.height / 2 - ((y0 + y1) / 2) * z }
    applyView()
    setZoom(z)
  }, [W, H, focus, applyView, stageRef, setZoom])

  // пока мастер сам не двигал карту — держим её целиком в окне
  const userMoved = useRef(false)
  useEffect(() => {
    const st = stageRef.current
    if (!st) return
    const ro = new ResizeObserver(() => {
      if (!userMoved.current && st.clientWidth > 0) fit()
    })
    ro.observe(st)
    return () => ro.disconnect()
  }, [fit, stageRef])

  const zoomAt = useCallback(
    (factor: number, sx: number, sy: number) => {
      const v = view.current
      userMoved.current = true
      const z = Math.min(maxZoom, Math.max(MIN_Z, v.z * factor))
      const k = z / v.z
      view.current = { z, x: sx - (sx - v.x) * k, y: sy - (sy - v.y) * k }
      applyView()
      setZoom(z)
    },
    [applyView, setZoom, maxZoom],
  )

  useEffect(() => {
    const st = stageRef.current
    if (!st) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = st.getBoundingClientRect()
      // щипок на тачпаде приходит как колесо с Ctrl — тот же масштаб, только мельче шаг
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top)
    }
    st.addEventListener('wheel', onWheel, { passive: false })
    return () => st.removeEventListener('wheel', onWheel)
  }, [zoomAt, stageRef])

  /** Плавно навести камеру: точка карты (mx, my) — в середину окна, масштаб — z (или прежний) */
  const anim = useRef(0)
  const focusOn = useCallback(
    (mx: number, my: number, z?: number) => {
      const st = stageRef.current
      if (!st) return
      const r = st.getBoundingClientRect()
      const from = { ...view.current }
      const z1 = Math.min(maxZoom, Math.max(MIN_Z, z ?? from.z))
      // ведём центр окна по карте и масштаб — без «качелей», когда меняются оба
      const c0: Pt = [(r.width / 2 - from.x) / from.z, (r.height / 2 - from.y) / from.z]
      userMoved.current = true
      cancelAnimationFrame(anim.current)
      const t0 = performance.now()
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / 360)
        const e = 1 - (1 - k) ** 3
        const zz = from.z * (z1 / from.z) ** e
        const cx = c0[0] + (mx - c0[0]) * e
        const cy = c0[1] + (my - c0[1]) * e
        view.current = { z: zz, x: r.width / 2 - cx * zz, y: r.height / 2 - cy * zz }
        applyView()
        if (k < 1) anim.current = requestAnimationFrame(step)
        else setZoom(z1)
      }
      anim.current = requestAnimationFrame(step)
    },
    [applyView, setZoom, stageRef, maxZoom],
  )
  useEffect(() => () => cancelAnimationFrame(anim.current), [])

  const toMap = (e: { clientX: number; clientY: number }): Pt => {
    const r = stageRef.current!.getBoundingClientRect()
    const v = view.current
    return [(e.clientX - r.left - v.x) / v.z, (e.clientY - r.top - v.y) / v.z]
  }

  return { view, userMoved, applyView, fit, zoomAt, toMap, focusOn }
}
