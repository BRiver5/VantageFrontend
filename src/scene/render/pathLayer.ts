/**
 * Пути сцены: полосы троп по ассету (или линией), ручные мосты и лестницы на них, и автоматические
 * мосты и лестницы там, где путь пересекает рельеф (scene/crossings). Пути «кистью» (без текстуры
 * или с текстурой земли) рисует земля — см. groundLayer.
 */
import { Container, Graphics } from 'pixi.js'
import type { BattleMap } from '../../maps/types'
import type { BiomeSet } from '../biome'
import { chordOf, crossings, DEFAULT_BRIDGE, DEFAULT_STAIRS } from '../crossings'
import { heightAt, DEFAULT_FACE, type ReliefField } from '../relief'
import { cumulative, flatten } from '../spline'
import type { MapScene, ScenePath } from '../types'
import type { SceneAssets } from './assets'
import { bridgeOf, planks, ribbon, stairsOf, steps } from './shapes'

/** Путь рисуется грунтом в земле (кистью), а не полосой: без текстуры или с текстурой земли. */
export function isSplat(assets: SceneAssets, p: ScenePath, biome: BiomeSet | null): boolean {
  if (!p.texture) return true
  const r = assets.ref(p.texture, biome)
  return !!r && !r.strip
}

export function buildPath(into: Container, assets: SceneAssets, p: ScenePath, biome: BiomeSet | null, cell: number) {
  const poly = flatten(p.points, p.closed)
  if (poly.length < 2) return
  const res = assets.ref(p.texture, biome)
  const tex = res ? assets.texture(res.url) : null
  const box = new Container()
  box.alpha = p.opacity
  if (isSplat(assets, p, biome)) {
    // грунт пути — в земле (кисть и смешивание по травинкам), здесь только мосты и лестницы
  } else if (res?.strip && tex) {
    // полоса пути: плотная середина текстуры — ширина пути, кромка — сверх неё; длина повтора хранит пропорции
    const full = p.width / (assets.band(res.url) ?? 1)
    const repeat = (tex.width / tex.height) * full
    const mesh = ribbon(poly, full, tex, p.closed, repeat)
    if (mesh) box.addChild(mesh)
  } else {
    const g = new Graphics()
    g.moveTo(poly[0].x, poly[0].y)
    for (const q of poly.slice(1)) g.lineTo(q.x, q.y)
    g.stroke({ width: p.width, color: 0xb08a55, alpha: 0.85, cap: 'round', join: 'round' })
    box.addChild(g)
  }
  // мосты и лестницы поверх пути
  const acc = cumulative(poly)
  const total = acc[acc.length - 1]
  for (const s of p.segments) {
    const d0 = Math.min(s.from_t, s.to_t) * total
    const d1 = Math.max(s.from_t, s.to_t) * total
    if (d1 - d0 < 2) continue
    // по прямой, как и автоматические: стиль сегмента, иначе — по умолчанию
    const ch = chordOf(poly, d0, d1)
    const style = assets.ref(s.style_key || (s.kind === 'bridge' ? DEFAULT_BRIDGE : DEFAULT_STAIRS), biome)
    const stex = style ? assets.texture(style.url) : null
    const width = p.width * (s.kind === 'bridge' ? 1.35 : 1.1)
    if (s.kind === 'bridge') box.addChild(stex ? bridgeOf(ch, width, stex) : planks([ch.a, ch.b], width, cell))
    else box.addChild(stex && style ? stairsOf(ch.a, ch.b, width, stex, assets.band(style.url)) : steps([ch.a, ch.b], width, cell))
  }
  into.addChild(box)
}

/**
 * Мосты и лестницы на путях через рельеф (scene/crossings): на лету из поля высот, по прямой хорде
 * от входа до выхода — мост не гнётся за дорогой. Рисуются ассетами (стиль — scene.relief.bridge/stairs):
 * полоса — тянется вдоль пролёта, цельная картинка — растягивается на пролёт. Под мостом — тень силуэта
 * по солнцу: длина по высоте настила над низиной. Рисованные доски — только пока ассет не загрузился.
 * field — поле высот рельефа (Terrain.fieldOf), рельефа нет — null.
 */
export function buildCrossings(into: Container, assets: SceneAssets, field: ReliefField | null, map: BattleMap, sc: MapScene, biome: BiomeSet | null) {
  if (!field || !sc.paths.length) return
  const cell = map.grid.cell_px
  const ppf = cell / Math.max(1, map.grid.feet_per_cell || 5)
  const facePx = (sc.relief?.face ?? DEFAULT_FACE) * ppf
  const world = sc.world
  const ang = (world.shadow_angle * Math.PI) / 180
  const shade = new Container()
  const top = new Container()
  const bridgeStyle = assets.ref(sc.relief?.bridge || DEFAULT_BRIDGE, biome)
  const stairStyle = assets.ref(sc.relief?.stairs || DEFAULT_STAIRS, biome)
  const bridgeTex = bridgeStyle ? assets.texture(bridgeStyle.url) : null
  const stairTex = stairStyle ? assets.texture(stairStyle.url) : null
  for (const p of [...sc.paths].sort((a, b) => a.z - b.z)) {
    const poly = flatten(p.points, p.closed)
    if (poly.length < 2) continue
    const acc = cumulative(poly)
    const total = acc[acc.length - 1]
    // ручные мосты и лестницы пути важнее: там свои не ставим
    const manual = p.segments.map((x) => [Math.min(x.from_t, x.to_t) * total, Math.max(x.from_t, x.to_t) * total])
    for (const c of crossings(poly, field, { cell, ppf, facePx })) {
      if (manual.some(([a, b]) => c.d0 < b && c.d1 > a)) continue
      const ch = chordOf(poly, c.d0, c.d1)
      if (ch.len < 2) continue
      if (c.kind === 'bridge') {
        const width = p.width * 1.35
        const deck = bridgeTex ? bridgeOf(ch, width, bridgeTex) : planks([ch.a, ch.b], width, cell)
        top.addChild(deck)
        if (bridgeTex && world.shadow_length > 0) {
          const len = (c.deck - c.ground) * ppf * world.shadow_length * 0.5
          const sil = bridgeOf(ch, width, bridgeTex)
          sil.tint = 0x000000
          sil.position.set(sil.position.x + Math.cos(ang) * len, sil.position.y + Math.sin(ang) * len)
          shade.addChild(sil)
        }
      } else {
        const width = p.width * 1.1
        // сверху вниз: ступени темнеют к низу
        const down = heightAt(field, ch.a) >= heightAt(field, ch.b)
        const [hi, lo] = down ? [ch.a, ch.b] : [ch.b, ch.a]
        top.addChild(stairTex && stairStyle ? stairsOf(hi, lo, width, stairTex, assets.band(stairStyle.url)) : steps([hi, lo], width, cell))
      }
    }
  }
  if (shade.children.length) {
    shade.alpha = 0.32 * Math.min(1, world.light_intensity)
    into.addChild(shade)
  } else shade.destroy()
  if (top.children.length) into.addChild(top)
  else top.destroy()
}
