/**
 * Объекты сцены и тени от солнца. Тени стен, помещений и объектов кладутся в отдельный слой, который
 * в кадр не рисуется: SceneRenderer запекает его в маску для карты освещённости. Растения на ветру —
 * меши sway.ts; для теней под ними — уменьшенные неподвижные силуэты (swayRest).
 */
import { Graphics, Mesh, Sprite, type Container, type MeshGeometry, type Shader } from 'pixi.js'
import type { BattleMap } from '../../maps/types'
import { houseTops } from '../interiors'
import { solidBands } from '../openings'
import { cumulative, flatten, slice } from '../spline'
import { DEFAULT_WIND_ANGLE, isPlant, leaflessTree, swayMesh } from '../sway'
import type { MapScene } from '../types'
import type { SceneAssets } from './assets'
import { hex, wallPieces, wallShadow } from './shapes'

/** Крона дерева: по ней решают, над кем просвечивать */
export type Crown = { node: Container; x: number; y: number; r: number }

/** дерево, под которым можно пройти: растение от двух клеток; кусты и трава остаются под ногами */
export const isCrown = (o: { name: string; biome_key?: string | null; w: number; h: number; scale?: number }, cell: number) =>
  isPlant(`${o.name} ${o.biome_key ?? ''}`) && !/куст|bush|трав|grass|цвет|flower|папорот|fern/i.test(`${o.name} ${o.biome_key ?? ''}`) && Math.min(o.w, o.h) * (o.scale ?? 1) >= cell * 2

/** Куда кладёт объекты buildObjects: слои и списки качающихся крон (их ведёт SceneRenderer). */
export type ObjectTargets = {
  shadows: Container
  objects: Container
  /** большие деревья: рисуются поверх жетонов, если карта это просит */
  crowns: Container
  crownList: Crown[]
  /** меши крон на ветру: время ставится в render() */
  swaying: Mesh<MeshGeometry, Shader>[]
  /** силуэты крон в покое для запекания теней */
  swayRest: Sprite[]
}

/** Тени стен-сплайнов от солнца: длина — по высоте стены. */
function buildWallShadows(into: Container, sc: MapScene, ppf: number) {
  const w = sc.world
  if (w.shadow_length <= 0) return
  const ang = (w.shadow_angle * Math.PI) / 180
  const g = new Graphics()
  let any = false
  for (const wall of sc.walls_art) {
    const hft = wall.height_ft ?? 10
    if (hft <= 0) continue
    const poly = flatten(wall.points, wall.closed)
    if (poly.length < 2) continue
    const acc = cumulative(poly)
    const total = acc[acc.length - 1]
    if (total <= 0) continue
    const len = hft * ppf * w.shadow_length * 0.5
    const d = { x: Math.cos(ang) * len, y: Math.sin(ang) * len }
    for (const pc of wallPieces(wall)) {
      if (pc.alpha < 1) continue
      const part = pc.from === 0 && pc.to === 1 ? (wall.closed ? [...poly, poly[0]] : poly) : slice(poly, acc, pc.from * total, pc.to * total)
      for (const q of wallShadow(part, wall.width, d)) {
        g.poly(q.flatMap((v) => [v.x, v.y])).fill({ color: 0x000000 })
        any = true
      }
    }
    // над дверью перемычка, у окна кладка под и над ним: их тень — полоса поодаль от стены, от
    // высоты низа до высоты верха; дальний край тени идёт ровно по всей стене
    const per = len / hft
    for (const slot of wall.doors) {
      const bands = solidBands(slot, hft)
      if (!bands.length) continue
      const part = slice(poly, acc, Math.min(slot.from_t, slot.to_t) * total, Math.max(slot.from_t, slot.to_t) * total)
      for (const [h0, h1] of bands) {
        const o = { x: Math.cos(ang) * h0 * per, y: Math.sin(ang) * h0 * per }
        const span = { x: Math.cos(ang) * (h1 - h0) * per, y: Math.sin(ang) * (h1 - h0) * per }
        for (const q of wallShadow(
          part.map((v) => ({ x: v.x + o.x, y: v.y + o.y })),
          wall.width,
          span,
        )) {
          g.poly(q.flatMap((v) => [v.x, v.y])).fill({ color: 0x000000 })
          any = true
        }
      }
    }
  }
  // помещение под крышей — тень от всего здания (крыша на высоте его стен): солнце не проходит
  // насквозь через открытые двери и окна
  for (const room of sc.interiors ?? []) {
    if (room.roof === false || room.points.length < 3) continue
    const lv = room.level_id ?? null
    const hft = Math.max(0, ...sc.walls_art.filter((x) => (x.level_id ?? null) === lv).map((x) => x.height_ft ?? 10)) || 10
    const len = hft * ppf * w.shadow_length * 0.5
    const d = { x: Math.cos(ang) * len, y: Math.sin(ang) * len }
    const pts = room.points
    g.poly(pts.flatMap((v) => [v.x, v.y])).fill({ color: 0x000000 })
    g.poly(pts.flatMap((v) => [v.x + d.x, v.y + d.y])).fill({ color: 0x000000 })
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]
      const q = pts[(i + 1) % pts.length]
      g.poly([p.x, p.y, q.x, q.y, q.x + d.x, q.y + d.y, p.x + d.x, p.y + d.y]).fill({ color: 0x000000 })
    }
    any = true
  }
  if (!any) return g.destroy()
  into.addChild(g)
  // дом виден сверху крышей: стены отбрасывают тень на землю вокруг, а не на свою же черепицу
  const tops = houseTops(sc)
  if (!tops.length) return
  const clear = new Graphics()
  for (const top of tops) clear.poly(top.points.flatMap((v) => [v.x, v.y])).fill({ color: 0x000000 })
  clear.blendMode = 'erase'
  into.addChild(clear)
}

/** Тени стен и объекты карты (скрытые — только мастеру, полупрозрачными). Возвращает силу ветра. */
export function buildObjects(to: ObjectTargets, assets: SceneAssets, map: BattleMap, sc: MapScene, isDm: boolean): number {
  const w = sc.world
  buildWallShadows(to.shadows, sc, map.grid.cell_px / Math.max(1, map.grid.feet_per_cell || 5))
  const ang = (w.shadow_angle * Math.PI) / 180
  const objs = map.objects.filter((o) => isDm || !o.hidden).sort((a, b) => a.z - b.z || a.y - b.y)
  const wa = ((w.wind_angle ?? DEFAULT_WIND_ANGLE) * Math.PI) / 180
  const wind = { x: Math.cos(wa), y: Math.sin(wa) }
  for (const o of objs) {
    const tex = o.image_url ? assets.texture(o.image_url) : null
    const scale = o.scale ?? 1
    const sw = o.w * scale
    const sh = o.h * scale
    if (!tex) {
      const g = new Graphics().rect(-sw / 2, -sh / 2, sw, sh).fill({ color: 0x785a3c, alpha: 0.5 })
      g.position.set(o.x, o.y)
      g.rotation = (o.rotation * Math.PI) / 180
      to.objects.addChild(g)
      continue
    }
    const make = () => {
      const s = new Sprite(tex)
      s.anchor.set(0.5)
      s.width = sw
      s.height = sh
      if (o.flip_x) s.scale.x *= -1
      s.rotation = (o.rotation * Math.PI) / 180
      return s
    }
    if ((o.shadow ?? 'auto') === 'auto' && w.shadow_length > 0) {
      const s = make()
      const off = Math.min(sw, sh) * 0.12 * w.shadow_length
      s.position.set(o.x + Math.cos(ang) * off, o.y + Math.sin(ang) * off)
      s.tint = 0x000000
      to.shadows.addChild(s)
    }
    const rot = (o.rotation * Math.PI) / 180
    const s: Sprite | Mesh<MeshGeometry, Shader> =
      // качаются только растения: флаг мог остаться у мебели со старых карт («деревянный» стол)
      o.sway && w.wind_strength > 0 && isPlant(`${o.name} ${o.biome_key ?? ''}`)
        ? swayMesh(tex, {
            w: sw,
            h: sh,
            x: o.x,
            y: o.y,
            rotation: rot,
            flip: !!o.flip_x,
            wind,
            strength: w.wind_strength,
            leaf: leaflessTree(o.name) ? 0.25 : 1,
          })
        : make()
    if (s instanceof Mesh) {
      s.rotation = rot
      if (o.flip_x) s.scale.x = -1
      to.swaying.push(s)
      // крона всегда чуть наклонена по ветру и ходит вокруг наклона (sway.ts): силуэт для теней сдвинут
      // на средний наклон и вырезан ступенями — середина целиком, к краю всё слабее: качаясь, крона
      // не открывает резких светлых пробелов, а её собственный край затеняется мягко
      const ws = Math.sqrt(w.wind_strength)
      const R = Math.min(sw, sh) / 2
      for (const [shrink, alpha] of [
        [0.24, 1],
        [0.15, 0.45],
        [0.07, 0.45],
        [0, 0.4],
      ]) {
        const rest = make()
        const k = 1 - Math.min(0.3, shrink * ws)
        rest.position.set(o.x + wind.x * R * 0.035 * ws, o.y + wind.y * R * 0.035 * ws)
        rest.scale.set(rest.scale.x * k, rest.scale.y * k)
        rest.alpha = alpha
        to.swayRest.push(rest)
      }
    }
    s.position.set(o.x, o.y)
    if (o.tint) s.tint = hex(o.tint)
    if (o.hidden) s.alpha = 0.5
    if (isCrown(o, map.grid.cell_px)) {
      to.crowns.addChild(s)
      to.crownList.push({ node: s, x: o.x, y: o.y, r: Math.min(sw, sh) / 2 })
    } else to.objects.addChild(s)
  }
  return w.wind_strength
}
