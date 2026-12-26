/**
 * Движок света: какие источники горят, где они, что освещают, и как это
 * сходится с сервером (app/maps/lighting.py). Чистые функции и кэши;
 * рисует lightmap.ts.
 *
 * - Источник горит, пока темнота сцены в его диапазоне (lightActive).
 * - Прикреплённый к жетону едет за ним (lightOrigin).
 * - Многоугольник источника режут стены и объекты, которые закрывают свет на
 *   высоте источника; направленный — сектором.
 * - levelAt — свет в точке (0 темно, 1 тускло, 2 ярко), как level_at сервера.
 * - Обзор жетона режут стены и объекты на высоте его глаз.
 */
import { pxPerFt } from '../../maps/geometry'
import { floorUnder } from '../../maps/levels'
import type { BattleMap, MapLight, MapToken, Pt } from '../../maps/types'
import { animationOf, DARK_FROM, DIM_FROM, lightActive, lightFrame, seedOf, type LightFrame } from '../../maps/render/lighting'
import type { MapViewer } from '../../maps/render/types'
import { blockersAt, eyeHeight, lineBlocked, occludersOf, type Occluder, type OccluderKind } from './occluders'
import { visibilityPolygon, type Seg } from './visibility'
import { interiorRank } from '../interiors'
import { allLights } from '../../maps/objectLight'

/** дальность обзора жетона, px: дальше — граница экрана всё равно */
export const SIGHT_RANGE = 3000

const segMemo = new WeakMap<readonly Occluder[], Map<string, Seg[]>>()

/** Отрезки для видимости: тот же список на той же высоте — та же ссылка (для кэша многоугольников) */
export function segmentsAt(occ: readonly Occluder[], kind: OccluderKind, eye: number): Seg[] {
  let m = segMemo.get(occ)
  if (!m) segMemo.set(occ, (m = new Map()))
  // высоты стен — целые футы почти всегда: округление не меняет набор, а кэш держит
  const key = `${kind}:${Math.round(eye * 2) / 2}`
  let segs = m.get(key)
  if (!segs) m.set(key, (segs = blockersAt(occ, kind, eye).map((o) => ({ a: o.a, b: o.b }))))
  return segs
}

/**
 * Где источник света. Прикреплённый едет за жетоном: нарисованное положение,
 * иначе положение из данных. Жетона нет (игроку не прислали скрытый, либо
 * удалён) — не рисуем: сервер такой источник тоже не учитывает.
 */
export function lightOrigin(m: Pick<BattleMap, 'tokens'>, l: MapLight, pos: ReadonlyMap<string, Pt>): Pt | null {
  if (!l.attached_to) return { x: l.x, y: l.y }
  const p = pos.get(l.attached_to)
  if (p) return p
  const t = m.tokens.find((x) => x.id === l.attached_to)
  return t ? { x: t.x, y: t.y } : null
}

/** Горящий источник в кадре */
export interface Lit {
  l: MapLight
  at: Pt
  /** радиус яркого света, px (с анимацией) */
  rb: number
  /** полный радиус (яркий + тусклый), px (с анимацией) */
  R: number
  /** то же без анимации — для levelAt */
  rb0: number
  R0: number
  fr: LightFrame
  /** многоугольник, обрезанный стенами и сектором */
  pts: Pt[]
  negative: boolean
}

/** Горящие источники с многоугольниками. now — мс для анимации, calm — без движения. */
export function litSources(m: BattleMap, d: number, pos: ReadonlyMap<string, Pt>, now: number, calm: boolean): Lit[] {
  const ppf = pxPerFt(m.grid)
  const occ = occludersOf(m)
  const out: Lit[] = []
  for (const l of allLights(m)) {
    if (!lightActive(l, d)) continue
    const at = lightOrigin(m, l, pos)
    if (!at) continue
    const kind = animationOf(l)
    const fr = lightFrame(kind, now, l.animation_speed, l.animation_intensity, seedOf(l.id), calm)
    const rb0 = l.bright_ft * ppf
    const R0 = (l.bright_ft + l.dim_ft) * ppf
    if (R0 <= 0) continue
    // многоугольник по наибольшему радиусу анимации: мерцание не сбивает кэш
    const reach = R0 * (kind === 'none' || calm ? 1 : 1.12)
    const segs = segmentsAt(occ, 'light', l.elevation_ft ?? 0)
    const pts = visibilityPolygon(at, reach, segs, l.angle < 360 ? { rotation: l.rotation, angle: l.angle } : null)
    out.push({ l, at, rb: rb0 * fr.radius, R: R0 * fr.radius, rb0, R0, fr, pts, negative: !!l.negative })
  }
  return out
}

/** Уровень окружения 0 темно, 1 тускло, 2 ярко: темнее из уровня карты и темноты сцены (ambient_rank) */
export function ambientRank(level: string | undefined, d: number): 0 | 1 | 2 {
  const byLevel = level === 'dark' ? 0 : level === 'dim' ? 1 : 2
  const byDark = d >= DARK_FROM ? 0 : d >= DIM_FROM ? 1 : 2
  return Math.min(byLevel, byDark) as 0 | 1 | 2
}

function inCone(l: MapLight, o: Pt, p: Pt): boolean {
  if (l.angle >= 360 || Math.hypot(p.x - o.x, p.y - o.y) < 1e-6) return true
  const ang = (Math.atan2(p.y - o.y, p.x - o.x) * 180) / Math.PI
  const diff = ((((ang - l.rotation + 540) % 360) + 360) % 360) - 180
  return Math.abs(diff) <= l.angle / 2 + 1e-6
}

function covers(s: Lit, p: Pt, occ: readonly Occluder[], z: number): boolean {
  if (Math.hypot(p.x - s.at.x, p.y - s.at.y) > s.R0 + 1e-6 || !inCone(s.l, s.at, p)) return false
  return !lineBlocked(s.at, p, occ, 'light', s.l.elevation_ft ?? 0, z)
}

/**
 * Свет в точке p на высоте z (футы над полом): 0 — темно, 1 — тускло, 2 — ярко.
 * Как level_at сервера: тьма гасит любой свет, иначе лучший из окружения и источников.
 */
export function levelAt(m: BattleMap, srcs: readonly Lit[], p: Pt, z: number, d: number): 0 | 1 | 2 {
  const occ = occludersOf(m)
  const zz = z + 2.5
  if (srcs.some((s) => s.negative && covers(s, p, occ, zz))) return 0
  // в помещении окружение не ярче света снаружи сквозь окна (interior_rank сервера)
  let level = Math.min(ambientRank(m.ambient?.level, d), interiorRank(m.scene, p)) as 0 | 1 | 2
  for (const s of srcs) {
    if (s.negative || level === 2) continue
    if (covers(s, p, occ, zz)) level = Math.max(level, Math.hypot(p.x - s.at.x, p.y - s.at.y) <= s.rb0 + 1e-6 ? 2 : 1) as 0 | 1 | 2
  }
  return level
}

/* ---------- обзор жетонов ---------- */

/** обзор одного своего жетона */
export interface Sight {
  t: MapToken
  p: Pt
  pts: Pt[]
}

/**
 * Обзоры своих жетонов, если игроку нужен туман; иначе null (мастер, туман выключен, своих жетонов нет).
 * Свои есть, но на другом этаже — пустой список: на этом этаже не видно ничего.
 */
export function eyeSights(m: BattleMap, vw: MapViewer, posOf: (t: MapToken) => Pt): Sight[] | null {
  if ((vw.isDm && !vw.asPlayer) || m.fog?.mode === 'off' || !m.fog) return null
  if (!vw.eyes.length) return null
  const eyes = vw.eyes.map((id) => m.tokens.find((t) => t.id === id)).filter((t): t is MapToken => !!t)
  const occ = occludersOf(m)
  return eyes.map((t) => {
    const p = posOf(t)
    return { t, p, pts: visibilityPolygon(p, SIGHT_RANGE, segmentsAt(occ, 'sight', eyeHeight(t) - floorUnder(m, t))) }
  })
}

export function pointInPolygon(p: Pt, poly: readonly Pt[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]
    const b = poly[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

/** Точка в обзоре хоть одного своего жетона: чужие жетоны и предметы вне обзора не рисуем */
export const inSight = (sights: readonly Sight[], p: Pt) => sights.some((s) => pointInPolygon(p, s.pts))
