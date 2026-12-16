/**
 * Художественные стены сцены: лента по текстуре (или линия цветом) с кусками между проёмами, декор
 * вдоль стены (зубцы, столбы), двери и окна — картинкой пака или нарисованные (openingArt).
 */
import { Container, Graphics, Sprite, type Mesh, type MeshGeometry } from 'pixi.js'
import type { BiomeSet } from '../biome'
import { drawOpening } from '../openingArt'
import { isOwn, slotGeom } from '../openings'
import { cumulative, flatten, sampleAt, slice } from '../spline'
import type { DoorSlot, SceneWall } from '../types'
import type { SceneAssets } from './assets'
import { hex, ribbon, wallPieces } from './shapes'

export function buildWall(into: Container, assets: SceneAssets, wall: SceneWall, biome: BiomeSet | null) {
  const poly = flatten(wall.points, wall.closed)
  if (poly.length < 2) return
  const acc = cumulative(poly)
  const total = acc[acc.length - 1]
  if (total <= 0) return
  // куски без проёмов door/gap; окно рисуем полупрозрачным
  const cuts = [...wall.doors].map((d) => ({ a: Math.min(d.from_t, d.to_t), b: Math.max(d.from_t, d.to_t), kind: d.kind }))
  const pieces = wallPieces(wall)
  const res = assets.ref(wall.texture, biome)
  const tex = res ? assets.texture(res.url) : null
  const box = new Container()
  for (const pc of pieces) {
    const part = pc.from === 0 && pc.to === 1 ? poly : slice(poly, acc, pc.from * total, pc.to * total)
    const closed = wall.closed && pc.from === 0 && pc.to === 1
    let shape: Container | null = null
    if (tex) shape = ribbon(part, wall.width, tex, closed, (tex.width / tex.height) * wall.width)
    else {
      const g = new Graphics()
      g.moveTo(part[0].x, part[0].y)
      for (const q of part.slice(1)) g.lineTo(q.x, q.y)
      g.stroke({ width: wall.width, color: hex(wall.tint, 0x8a8478), cap: 'square', join: 'miter' })
      g.stroke({ width: Math.max(1.5, wall.width * 0.12), color: 0x2b261f, alpha: 0.5 })
      shape = g
    }
    if (!shape) continue
    shape.alpha = pc.alpha
    if (tex && wall.tint) (shape as Mesh<MeshGeometry>).tint = hex(wall.tint)
    box.addChild(shape)
  }
  // декор вдоль стены: зубцы, столбы
  for (const d of wall.decor) {
    const r = assets.ref(d.asset, biome)
    const dt = r ? assets.texture(r.url) : null
    if (!dt) continue
    for (let s = d.spacing / 2; s < total; s += d.spacing) {
      const t = s / total
      if (cuts.some((c) => c.kind !== 'window' && t > c.a && t < c.b)) continue
      const { p, angle } = sampleAt(poly, acc, s)
      const sp = new Sprite(dt)
      sp.anchor.set(0.5)
      const k = (wall.width / Math.max(dt.width, dt.height)) * 1.6 * d.scale
      sp.scale.set(k)
      sp.rotation = angle
      sp.position.set(p.x - Math.sin(angle) * d.height_offset, p.y + Math.cos(angle) * d.height_offset)
      box.addChild(sp)
    }
  }
  // двери и окна поверх стены (близнецы и проломы — просто дыры)
  for (const d of wall.doors) {
    if (!isOwn(d)) continue
    // картинка из библиотеки (портал пака); пока грузится или нет — нарисованная
    const art = (d.asset && d.kind !== 'gap' ? portal(assets, wall, d, biome) : null) ?? drawOpening(wall, d)
    if (art) box.addChild(art)
  }
  into.addChild(box)
}

/**
 * Дверь/окно картинкой пака: портал Dungeondraft рисуется сверху поперёк стены, ширина картинки —
 * проём с косяками. Открытая дверь — полотно повёрнуто на петле на 90° (в сторону swing).
 */
function portal(assets: SceneAssets, wall: SceneWall, d: DoorSlot, biome: BiomeSet | null): Container | null {
  const r = assets.ref(d.asset, biome)
  const tex = r ? assets.texture(r.url) : null
  if (!tex || !tex.width) return null
  const { a, b } = slotGeom(wall, d)
  const L = Math.hypot(b.x - a.x, b.y - a.y)
  if (L < 2) return null
  const ang = Math.atan2(b.y - a.y, b.x - a.x)
  const s = d.swing ?? 1
  const box = new Container()
  const sp = new Sprite(tex)
  const aspect = tex.height / tex.width
  if (d.kind === 'door' && d.open) {
    // полотно от петли, без косяков: на длину проёма
    sp.anchor.set(0, 0.5)
    sp.width = L
    sp.height = L * aspect
    if (s < 0) sp.scale.y *= -1
    sp.position.set(a.x, a.y)
    sp.rotation = ang + (s * Math.PI) / 2
    const arc = new Graphics()
    const a0 = ang
    const a1 = ang + (s * Math.PI) / 2
    arc
      .moveTo(a.x + Math.cos(a0) * L, a.y + Math.sin(a0) * L)
      .arc(a.x, a.y, L, a0, a1, s < 0)
      .stroke({ width: Math.max(0.6, wall.width * 0.05), color: 0xf2e6c8, alpha: 0.3 })
    box.addChild(arc, sp)
    return box
  }
  sp.anchor.set(0.5)
  sp.width = L * 1.2
  sp.height = L * 1.2 * aspect
  if (s < 0) sp.scale.y *= -1
  sp.position.set((a.x + b.x) / 2, (a.y + b.y) / 2)
  sp.rotation = ang
  box.addChild(sp)
  return box
}
