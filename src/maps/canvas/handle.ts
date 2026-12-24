/**
 * Ручка холста карты (MapCanvasHandle): перевод координат, камера (centerOn, panTo, zoom, center),
 * пинги, шаги жетонов и эффекты (attack, effect, vfx). Всё пишет в общее состояние холста и
 * помечает кадр к перерисовке — рисует frame.ts.
 */
import { ELEMENT } from '../render/constants'
import { loadPresets, presetOf } from '../vfxPresets'
import { isPingCalm, prefersReducedMotion } from '../pingSettings'
import { tokenLevel } from '../levels'
import { playSteps } from '../sounds/footsteps'
import type { MapVfx, Pt } from '../types'
import type { MapCanvasHandle } from '../render/types'
import type { CanvasState } from './state'

export function makeMapHandle(s: CanvasState): MapCanvasHandle {
  const { canvas, cam, dirty, anim, pings, flight, fx, floats, props, unseen } = s
  const panTo = (p: Pt, zoom?: number | null) => {
    const v = cam.current
    const k = zoom ? Math.max(0.15, Math.min(6, zoom)) : v.k
    v.touched = true
    flight.current = { from: { x: v.x, y: v.y, k: v.k }, to: p, k, t0: prefersReducedMotion() ? -Infinity : performance.now() }
    dirty.current = true
  }
  return {
    toMap: (cx, cy) => {
      const c = canvas.current!
      const r = c.getBoundingClientRect()
      const v = cam.current
      return { x: (cx - r.left - v.x) / v.k, y: (cy - r.top - v.y) / v.k }
    },
    toClient: (p) => {
      const r = canvas.current!.getBoundingClientRect()
      const v = cam.current
      return { x: r.left + v.x + p.x * v.k, y: r.top + v.y + p.y * v.k }
    },
    centerOn: (p) => {
      const c = canvas.current!
      cam.current.x = c.clientWidth / 2 - p.x * cam.current.k
      cam.current.y = c.clientHeight / 2 - p.y * cam.current.k
      dirty.current = true
    },
    ping: (p, color = '#f5d06a', kind = 'basic') => {
      pings.current.push({ p, t0: performance.now(), color, kind })
      dirty.current = true
    },
    panTo,
    reveal: (p) => {
      const c = canvas.current
      if (!c) return
      const v = cam.current
      const x = (v.x + p.x * v.k) / c.clientWidth
      const y = (v.y + p.y * v.k) / c.clientHeight
      if (x > 0.12 && x < 0.88 && y > 0.16 && y < 0.66) return
      // снизу панель действий: точку ставим чуть выше середины
      panTo({ x: p.x, y: p.y + (c.clientHeight * 0.08) / v.k })
    },
    zoom: () => cam.current.k,
    center: () => {
      const c = canvas.current
      const v = cam.current
      return c ? { x: (c.clientWidth / 2 - v.x) / v.k, y: (c.clientHeight / 2 - v.y) / v.k } : { x: 0, y: 0 }
    },
    seen: () => {
      const c = canvas.current
      return c ? Math.min(c.clientWidth, c.clientHeight) / 2 / cam.current.k : 0
    },
    sees: (tokenId) => !unseen.current?.has(tokenId),
    walk: (tokenId, path) => {
      if (path.length > 1) {
        anim.current.set(tokenId, { path, t0: performance.now() })
        // шаги слышно только у тех, кого видно; тише — к краю экрана
        const c = canvas.current
        const m = props.current.map
        const t = m.tokens.find((x) => x.id === tokenId)
        if (c && t && !unseen.current?.has(tokenId)) {
          const { x, y, k } = cam.current
          const at = { x: (c.clientWidth / 2 - x) / k, y: (c.clientHeight / 2 - y) / k }
          playSteps(m, path, tokenLevel(m, t), { at, reach: (Math.max(c.clientWidth, c.clientHeight) / 2 / k) * 1.8 })
        }
      }
      dirty.current = true
    },
    attack: (plan, from, targets, palette) => {
      fx.current.attack(plan, from, targets, palette, isPingCalm(), (p, text, color) => {
        if (text) floats.current.push({ x: p.x, y: p.y - 30, text, color, life: 0 })
      })
      dirty.current = true
    },
    effect: (presetId, p, size) => {
      void loadPresets([presetId]).then(() => {
        fx.current.play(presetOf(presetId), { at: p, size: size ?? 30 })
        dirty.current = true
      })
    },
    vfx: (v, at) => {
      const m = props.current.map
      const tk = v.caster_token_id ? m.tokens.find((t) => t.id === v.caster_token_id) : null
      const caster = tk ? { x: tk.x, y: tk.y } : at(v.actor_combatant_id)
      const pal = v.presentation?.palette?.length ? v.presentation.palette : (ELEMENT[v.presentation?.element ?? v.damage_type ?? 'arcane'] ?? ELEMENT.arcane)
      const pr = v.presentation
      if (pr?.cast || pr?.area || pr?.impact || pr?.travel) {
        void fx.current.run({ ...v, presentation: { ...pr, palette: pal } }, at, caster, (p, text, color) => {
          floats.current.push({ x: p.x, y: p.y - 30, text, color, life: 0 })
        })
        dirty.current = true
        return
      }
      sparkVfx(s, v, at, pal)
      dirty.current = true
    },
  }
}

/** vfx без представления: искры по пути снаряда или луча, по области, у целей — и числа урона */
function sparkVfx(s: CanvasState, v: MapVfx, at: (combatantId: string) => Pt | null, pal: string[]) {
  const { fx, floats } = s
  const burst = (p: Pt, n: number, spread: number) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const sp = Math.random() * spread
      fx.current.parts.push({
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0,
        max: 500 + Math.random() * 600,
        size: 2 + Math.random() * 4,
        rot: 0,
        spin: 0,
        gravity: 0,
        ramp: [pal[Math.floor(Math.random() * pal.length)]],
        alpha: [1, 0],
        blend: 'lighter',
        sprite: 'spark',
      })
    }
  }
  // путь снаряда или луча
  const path = v.path?.map(([x, y]) => ({ x, y })) ?? []
  for (let i = 0; i + 1 < path.length; i++) {
    const a = path[i]
    const b = path[i + 1]
    for (let t = 0; t < 1; t += 0.04) burst({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, 2, 20)
  }
  // область
  const poly = v.polygon?.map(([x, y]) => ({ x, y })) ?? []
  if (poly.length) {
    const cx = poly.reduce((acc, p) => acc + p.x, 0) / poly.length
    const cy = poly.reduce((acc, p) => acc + p.y, 0) / poly.length
    for (const p of poly) burst({ x: cx + (p.x - cx) * Math.random(), y: cy + (p.y - cy) * Math.random() }, 6, 40)
  }
  // попадания и числа
  for (const t of v.targets ?? []) {
    const p = at(t.combatant_id)
    if (!p) continue
    burst(p, t.hit || !t.saved ? 26 : 10, 90)
    const color = t.healed ? '#6fe39a' : (v.presentation?.damage_number?.color ?? pal[2])
    const text = t.healed ? `+${t.healed}` : t.damage > 0 ? `−${t.damage}` : t.saved ? 'спас' : 'мимо'
    floats.current.push({ x: p.x, y: p.y - 30, text, color, life: 0 })
  }
}
