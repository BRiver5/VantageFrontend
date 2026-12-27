/**
 * Нижние слои сцены: земля биома (шейдер ground.ts со смешиванием травы и грунта путей, запасной
 * путь — плиткой), картинки-слои старой карты (фон, пол) и полы помещений.
 */
import { Graphics, Matrix, Sprite, Texture, TilingSprite, type Container, type Mesh, type MeshGeometry, type Shader } from 'pixi.js'
import type { BattleMap } from '../../maps/types'
import { defaultDirt, type BiomeSet, type Resolved } from '../biome'
import { fieldCanvases, groundMesh, type FieldStroke } from '../ground'
import { flatten } from '../spline'
import type { MapScene, ScenePath } from '../types'
import { DEFAULT_TILE, tileOf, type SceneAssets } from './assets'
import { hex, mapSize } from './shapes'

/**
 * Земля: трава биома, вдали — пятна тёмной травы, грунт путей-кистей со смешиванием по травинкам
 * (шейдер ground.ts). Не вышло (нет текстуры, шейдер) — плиткой, как раньше.
 * fields — поля кисти путей прошлой сборки: уничтожаются здесь, новые кладутся туда же.
 */
export function buildGround(into: Container, assets: SceneAssets, fields: Texture[], map: BattleMap, sc: MapScene, biome: BiomeSet | null, splat: ScenePath[]) {
  const { w, h } = mapSize(map)
  for (const f of fields.splice(0)) f.destroy(true)
  const baseKey = sc.ground.base ?? biome?.ground ?? null
  const base = assets.ref(baseKey, biome)
  const tex = base ? assets.texture(base.url) : null
  if (!tex || !base) {
    const g = new Graphics().rect(0, 0, w, h).fill({ color: hex(sc.ground.tint, 0x5f7f3f) })
    into.addChild(g)
    return
  }
  const tile = tileOf(sc.ground.tile_px, base, map.grid.cell_px, tex.width)
  const mesh = groundShader(assets, fields, sc, biome, splat, { w, h, baseKey: baseKey!, base, tex, tile, cell: map.grid.cell_px })
  if (mesh) {
    into.addChild(mesh)
    return
  }
  // запасной путь: плитка поверх среднего цвета (полупрозрачная земля из паков)
  const under = new Graphics().rect(0, 0, w, h).fill({ color: assets.mean(base.url) ?? 0x5f7f3f })
  const t = new TilingSprite({ texture: tex, width: w, height: h })
  t.tileScale.set(tile / tex.width)
  if (sc.ground.tint) under.tint = t.tint = hex(sc.ground.tint)
  into.addChild(under, t)
}

function groundShader(
  assets: SceneAssets,
  fields: Texture[],
  sc: MapScene,
  biome: BiomeSet | null,
  splat: ScenePath[],
  g: { w: number; h: number; baseKey: string; base: Resolved; tex: Texture; tile: number; cell: number },
): Mesh<MeshGeometry, Shader> | null {
  const cell = g.cell
  const height = assets.heightOf(g.base.url, g.tex)
  if (!height) return null
  // тёмная трава: пара к базе («…_base» → «…_detail») в том же биоме
  const detailKey = g.baseKey.includes('_base') ? g.baseKey.replace('_base', '_detail') : null
  const detailRes = detailKey && biome?.assets[detailKey] ? assets.ref(detailKey, biome) : null
  const detail = detailRes ? assets.texture(detailRes.url) : null
  // грунт путей: текстура первого пути с текстурой земли, иначе грунт биома
  const dirtKey = splat.find((p) => p.texture)?.texture ?? defaultDirt(biome)
  const dirtRes = splat.length ? assets.ref(dirtKey, biome) : null
  const dirt = dirtRes ? assets.texture(dirtRes.url) : null
  if (splat.length && dirtKey && !dirt && dirtRes) return null // грунт ещё грузится
  const strokes: FieldStroke[] = splat.map((p) => ({
    poly: flatten(p.points, p.closed),
    closed: p.closed,
    width: p.width,
    // «ширина края»: доля ширины пути, на которой грунт рвётся травинками (узкая —
    // иначе край расползается брызгами и островками травы посреди грунта)
    soft: Math.max(3, p.width * (0.05 + 0.2 * Math.min(1, Math.max(0, p.edge_soft)))),
  }))
  const fc = fieldCanvases(strokes, g.w, g.h)
  if (!fc) return null
  const field = Texture.from(fc.field)
  const near = Texture.from(fc.near)
  fields.push(field, near)
  try {
    return groundMesh(
      { grass: g.tex, detail, dirt: splat.length ? dirt : null, height, field, near },
      {
        mapW: g.w,
        mapH: g.h,
        tileGrass: g.tile,
        tileDetail: detailRes ? tileOf(sc.ground.tile_px, detailRes, cell, g.tile) : g.tile,
        tileDirt: dirtRes ? tileOf(DEFAULT_TILE, dirtRes, cell, g.tile) : g.tile,
        grassUnder: assets.mean(g.base.url) ?? 0x5f7f3f,
        dirtUnder: (dirtRes && assets.mean(dirtRes.url)) || 0xb08a55,
        tint: hex(sc.ground.tint, 0xffffff),
        fieldOrigin: { x: 0, y: 0 },
        fieldSize: { x: fc.field.width / fc.scale, y: fc.field.height / fc.scale },
      },
    )
  } catch {
    return null
  }
}

/** Картинки-слои старой карты (фон, пол) — над землёй, под путями и объектами. */
export function buildImages(into: Container, assets: SceneAssets, map: BattleMap) {
  for (const l of [...map.layers].filter((x) => x.kind === 'background' || x.kind === 'floor').sort((a, b) => a.z - b.z)) {
    const tex = l.image_url ? assets.texture(l.image_url) : null
    if (!tex) continue
    const s = new Sprite(tex)
    s.anchor.set(0.5)
    s.width = l.w
    s.height = l.h
    s.position.set(l.x + l.w / 2, l.y + l.h / 2)
    s.rotation = (l.rotation * Math.PI) / 180
    s.alpha = l.opacity
    into.addChild(s)
  }
}

/** Пол помещения: контур замкнутой стены залит тайлящейся текстурой, плитка — floor_tile_px. */
export function buildFloors(into: Container, assets: SceneAssets, sc: MapScene, biome: BiomeSet | null) {
  // пол пространства внутри стен (scene.interiors) — под полами замкнутых стен-«помещений»
  for (const it of sc.interiors ?? []) {
    if (!it.floor || it.points.length < 3) continue
    const res = assets.ref(it.floor, biome)
    const tex = res ? assets.texture(res.url) : null
    if (!tex) continue
    const tile = it.floor_tile_px ?? 256
    const g = new Graphics()
    g.poly(
      it.points.flatMap((q) => [q.x, q.y]),
      true,
    ).fill({ texture: tex, color: 0xffffff, matrix: new Matrix().scale(tile / tex.width, tile / tex.height), textureSpace: 'global' })
    g.alpha = it.floor_alpha ?? 1
    into.addChild(g)
  }
  for (const w of [...sc.walls_art].sort((a, b) => a.z - b.z)) {
    if (!w.room || !w.floor || !w.closed) continue
    const res = assets.ref(w.floor, biome)
    const tex = res ? assets.texture(res.url) : null
    const poly = flatten(w.points, true)
    if (!tex || poly.length < 3) continue
    const tile = w.floor_tile_px ?? 256
    const g = new Graphics()
    g.poly(
      poly.flatMap((q) => [q.x, q.y]),
      true,
    ).fill({ texture: tex, color: 0xffffff, matrix: new Matrix().scale(tile / tex.width, tile / tex.height), textureSpace: 'global' })
    into.addChild(g)
  }
}
