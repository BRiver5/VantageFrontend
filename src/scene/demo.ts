/**
 * Демо-карта: всё, что умеет сцена, на одной поляне. Из набора биома берёт
 * что найдёт по имени (дорога, стена, деревья, камни); чего нет — рисуется цветом.
 *
 * - дорога с мостом через ручей и лестницей;
 * - круглый форт с зубцами и проёмом, дом с дверью и окном;
 * - низкий забор (3 фута): поверх него видит только жетон на высоте;
 * - валун загораживает обзор и свет, ящик — низкий;
 * - сумерки: костёр, фонарь-конус у ворот, свет в окне, пятно магической тьмы, переливающийся кристалл;
 * - туман игрока включён: «Смотреть как игрок» показывает обзор жетонов.
 */
import { uid } from '../scene-editor/batch'
import { objectFromBiome, scatter } from '../scene-editor/sceneOps'
import type { BattleMap, MapLight, MapObject, MapToken, Pt } from '../maps/types'
import { isCliffStrip, type BiomeAsset, type BiomeSet } from './biome'
import { circlePoints, rectPoints, smoothHandles } from './spline'
import { DEFAULT_WORLD, type MapScene, type SceneWall } from './types'

const CELL = 70
const COLS = 32
const ROWS = 22

/** повторяемый случайный ряд: демо всегда одинаковое */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Entry = [string, BiomeAsset]

/** ассеты биома с префиксом, у которых в ключе есть слово из re */
function find(set: BiomeSet | null, prefixes: string[], re: RegExp | null): Entry[] {
  return Object.entries(set?.assets ?? {})
    .filter(([k]) => prefixes.some((p) => k.startsWith(p)) && (!re || re.test(k)) && !isCliffStrip(k))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
}
const first = (set: BiomeSet | null, prefixes: string[], ...res: RegExp[]): string | null => {
  for (const re of res) {
    const hit = find(set, prefixes, re)[0]
    if (hit) return hit[0]
  }
  return find(set, prefixes, null)[0]?.[0] ?? null
}

const light = (over: Partial<MapLight>): MapLight => ({ id: uid('l'), x: 0, y: 0, elevation_ft: 0, bright_ft: 15, dim_ft: 15, angle: 360, rotation: 0, flicker: false, enabled: true, color_intensity: 0.5, ...over })

const token = (label: string, at: Pt, over: Partial<MapToken> = {}): MapToken => ({ id: uid('t'), label, x: at.x, y: at.y, elevation_ft: 0, size: 1, rotation: 0, vision_mode: 'normal', senses: {}, flying: false, hidden: false, side: 'party', ...over })

const plain = (over: Partial<MapObject>): MapObject =>
  ({
    id: uid('o'),
    name: 'Объект',
    x: 0,
    y: 0,
    w: CELL,
    h: CELL,
    rotation: 0,
    z: 2,
    height_ft: 0,
    base_ft: 0,
    climbable: false,
    cover: 'none',
    blocks_move: false,
    blocks_sight: false,
    blocks_light: false,
    walkable_top: false,
    container: false,
    interactions: [],
    hidden: false,
    scale: 1,
    shadow: 'auto',
    ...over,
  }) as MapObject

const wallOf = (over: Partial<SceneWall> & Pick<SceneWall, 'shape' | 'points' | 'closed'>): SceneWall => ({
  id: uid('sw'),
  texture: null,
  width: 24,
  tint: null,
  decor: [],
  blocks: { move: true, sight: true, light: true, sound: true },
  height_ft: 10,
  doors: [],
  z: 0,
  level_id: null,
  ...over,
})

/** Демо-сцена из набора биома (без набора — цветом). Возвращает поля новой карты. */
export function demoSceneMap(set: BiomeSet | null, base: Partial<BattleMap>): Partial<BattleMap> {
  const rnd = seeded(7)
  const W = COLS * CELL
  const H = ROWS * CELL
  const streamTex = first(set, ['paths/', 'terrain/', 'materials/'], /water|river|stream|mud/i)
  const wallTex = first(set, ['walls/'], /stone|brick|castle|rock/i)
  const fenceTex = first(set, ['walls/'], /wood|fence|plank|palisade/i) ?? wallTex
  const decor = first(set, ['objects/'], /crenel|merlon|battle|pillar|column|post|tower/i)

  const road = smoothHandles(
    [
      { x: -40, y: H * 0.7 },
      { x: W * 0.25, y: H * 0.62 },
      { x: W * 0.5, y: H * 0.55 },
      { x: W * 0.72, y: H * 0.42 },
      { x: W + 40, y: H * 0.36 },
    ],
    false,
  )
  const stream = smoothHandles(
    [
      { x: W * 0.47, y: -40 },
      { x: W * 0.52, y: H * 0.3 },
      { x: W * 0.46, y: H * 0.65 },
      { x: W * 0.53, y: H + 40 },
    ],
    false,
  )
  const fort = { x: W * 0.22, y: H * 0.3 }
  const house = { a: { x: W * 0.7, y: H * 0.58 }, b: { x: W * 0.84, y: H * 0.78 } }

  const scene: MapScene = {
    biome: set?.id ?? 'summer',
    season: set?.season ?? null,
    ground: { base: set?.ground ?? null, tile_px: 512, tint: set?.ground ? null : '#5f7f3f' },
    paths: [
      { id: uid('sp'), points: stream, closed: false, width: 90, texture: streamTex, edge_soft: 0.5, opacity: 0.95, z: -1, segments: [], level_id: null },
      {
        id: uid('sp'),
        points: road,
        closed: false,
        width: 110,
        // без текстуры — полоса тропы биома
        texture: null,
        edge_soft: 0.8,
        opacity: 1,
        z: 0,
        segments: [
          { id: uid('seg'), from_t: 0.43, to_t: 0.53, kind: 'bridge', style_key: null },
          { id: uid('seg'), from_t: 0.78, to_t: 0.84, kind: 'stairs', style_key: null },
        ],
        level_id: null,
      },
    ],
    walls_art: [
      // форт: проём к дороге
      wallOf({ shape: 'circle', points: circlePoints(fort, CELL * 3.6), closed: true, texture: wallTex, width: 34, decor: decor ? [{ asset: decor, spacing: 110, height_offset: 0, scale: 0.6 }] : [], doors: [{ id: uid('d'), from_t: 0.18, to_t: 0.25, kind: 'gap' }] }),
      // дом: дверь к дороге и окно
      wallOf({
        shape: 'rect',
        points: rectPoints(house.a, house.b),
        closed: true,
        texture: wallTex,
        width: 22,
        doors: [
          { id: uid('d'), from_t: 0.08, to_t: 0.14, kind: 'door' },
          { id: uid('d'), from_t: 0.6, to_t: 0.66, kind: 'window' },
        ],
      }),
      // низкий забор: поверх видно с высоты
      wallOf({ shape: 'line', points: [{ x: W * 0.12, y: H * 0.86 }, { x: W * 0.38, y: H * 0.86 }], closed: false, texture: fenceTex, width: 12, tint: fenceTex ? null : '#7a5a3a', height_ft: 3, blocks: { move: true, sight: true, light: false, sound: false } }),
    ],
    world: { ...DEFAULT_WORLD, ...(set?.world ?? {}) },
  }

  // лес по краям, кусты и камни
  const trees = find(set, ['objects/'], /tree/i).filter(([k]) => !/shadow|dead/i.test(k))
  const bushes = find(set, ['objects/'], /bush|fern|plant|grass|flower/i)
  const rocks = find(set, ['objects/'], /rock|stone|boulder/i)
  const objects: MapObject[] = []
  // рощи у краёв, но внутри карты: крона в 3–5 клеток не должна торчать за край
  const edges: Pt[] = [
    { x: W * 0.1, y: H * 0.15 },
    { x: W * 0.5, y: H * 0.12 },
    { x: W * 0.84, y: H * 0.14 },
    { x: W * 0.9, y: H * 0.62 },
    { x: W * 0.62, y: H * 0.86 },
    { x: W * 0.08, y: H * 0.55 },
  ]
  for (const c of edges) objects.push(...scatter(c, CELL * 1.8, 5, trees, CELL, rnd))
  for (let i = 0; i < 6; i++) objects.push(...scatter({ x: W * (0.15 + rnd() * 0.7), y: H * (0.15 + rnd() * 0.7) }, CELL * 1.2, 3, bushes, CELL, rnd))
  // валун закрывает обзор и свет; ящик низкий — поверх видно
  const boulderAt = { x: W * 0.36, y: H * 0.55 }
  const crateAt = { x: W * 0.62, y: H * 0.5 }
  const boulderArt = rocks[0]
  objects.push(
    boulderArt
      ? objectFromBiome(boulderArt[0], boulderArt[1], boulderAt, CELL, { name: 'Валун', w: CELL * 2, h: CELL * 2, height_ft: 8, blocks_sight: true, blocks_light: true, blocks_move: true, cover: 'full', sway: false })
      : plain({ name: 'Валун', x: boulderAt.x, y: boulderAt.y, w: CELL * 2, h: CELL * 2, height_ft: 8, blocks_sight: true, blocks_light: true, blocks_move: true, cover: 'full', tint: '#77736b' }),
  )
  objects.push(plain({ name: 'Ящик', x: crateAt.x, y: crateAt.y, height_ft: 3, blocks_sight: true, blocks_move: true, cover: 'half', tint: '#8a6a40' }))
  for (const [k, a] of rocks.slice(1, 6)) objects.push(objectFromBiome(k, a, { x: W * (0.1 + rnd() * 0.8), y: H * (0.1 + rnd() * 0.8) }, CELL, { rotation: Math.round(rnd() * 360) }))

  const gate = { x: fort.x + CELL * 2.2, y: fort.y + CELL * 3.2 }
  const lights: MapLight[] = [
    light({ x: fort.x, y: fort.y, bright_ft: 20, dim_ft: 20, color: '#ff9a3c', color_intensity: 0.6, animation: 'torch', animation_speed: 5, animation_intensity: 6, elevation_ft: 2 }),
    light({ x: gate.x, y: gate.y, bright_ft: 30, dim_ft: 30, angle: 60, rotation: 40, color: '#fff2c8', elevation_ft: 6 }),
    light({ x: (house.a.x + house.b.x) / 2, y: (house.a.y + house.b.y) / 2, bright_ft: 10, dim_ft: 15, color: '#ffc870', animation: 'pulse', animation_speed: 2, animation_intensity: 3, elevation_ft: 5 }),
    light({ x: W * 0.88, y: H * 0.15, bright_ft: 10, dim_ft: 10, negative: true }),
    light({ x: W * 0.55, y: H * 0.2, bright_ft: 5, dim_ft: 15, color: '#7ad7ff', color_intensity: 0.8, animation: 'chroma', animation_speed: 3, animation_intensity: 5 }),
  ]

  const tokens: MapToken[] = [
    token('Воин', { x: gate.x + CELL, y: gate.y + CELL }),
    token('Эльфийка', { x: W * 0.25, y: H * 0.93 }, { vision_mode: 'darkvision', senses: { darkvision: 60 } }),
    token('Лучник на вышке', { x: W * 0.3, y: H * 0.78 }, { elevation_ft: 15 }),
    token('Волк', { x: W * 0.58, y: H * 0.5 }, { side: 'enemies' }),
    token('Волк', { x: W * 0.78, y: H * 0.3 }, { side: 'enemies' }),
  ]
  // факел у воина — едет за ним
  lights.push(light({ attached_to: tokens[0].id, x: tokens[0].x, y: tokens[0].y, bright_ft: 15, dim_ft: 15, color: '#ffb35a', animation: 'torch', elevation_ft: 5 }))

  return {
    ...base,
    grid: { ...base.grid!, cols: COLS, rows: ROWS, cell_px: CELL },
    scene,
    objects,
    lights,
    tokens,
    ambient: { level: 'bright', color: null, darkness: 0.8 },
    fog: { mode: 'dynamic', honest: false, shared_party_vision: true },
  }
}
