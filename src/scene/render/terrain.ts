/**
 * Вода и рельеф сцены. Всё дорогое (поле высот, поле расстояний до берега, водопады, круги на воде,
 * картинка рельефа) считается в текстуры и кэшируется по ссылкам на мазки и размеру карты: при смене
 * времени суток пересчитываются только меши поверх готовых полей. Вода и рельеф зависят друг от друга:
 * у рельефа отражается вода, у воды водопады на уступах рельефа, камни не ложатся у края уступа.
 */
import { RenderTexture, Sprite, type Application, type Container, type Mesh, type MeshGeometry, type Shader, type Texture } from 'pixi.js'
import type { BattleMap } from '../../maps/types'
import { KeyedMemo } from '../../lib/memo'
import {
  DEFAULT_CLIFF,
  DEFAULT_FACE,
  FALL_FOAM_PX,
  fallMesh,
  fieldCanvas,
  heightAt,
  reliefField,
  reliefMesh,
  type ReliefField,
  type ReliefParams,
} from '../relief'
import {
  bankCanvas,
  DEFAULT_ROCKS,
  isWater,
  ringCanvas,
  rockGraphics,
  sceneWater,
  WATER_LOOKS,
  WATER_RANGE,
  waterCanvas,
  waterField,
  waterMesh,
  waterRocks,
  type WaterField,
  type WaterRock,
} from '../water'
import { canvasTexture } from '../textures'
import type { MapScene } from '../types'
import { mapSize } from './shapes'

type WaterMemo = { strokes: unknown; size: string; field: WaterField; tex: Texture; bank: Texture | null }
type ReliefMemo = { strokes: unknown; size: string; field: ReliefField; tex: Texture }
type Box = { x0: number; y0: number; x1: number; y1: number }

export class Terrain {
  private waterMemo = new KeyedMemo<WaterMemo>((m) => {
    m.tex.destroy(true)
    m.bank?.destroy(true)
  })
  /** камни в воде и поле кругов вокруг них и объектов в воде; ключ — вода, плотность, рельеф, объекты */
  private ringMemo = new KeyedMemo<{ rocks: WaterRock[]; tex: Texture | null }>((m) => m.tex?.destroy(true))
  /** поле высот: пересчёт только при смене мазков или размера карты */
  private reliefMemo = new KeyedMemo<ReliefMemo>((m) => m.tex.destroy(true))
  /** картинка рельефа: от объектов не зависит, перерисовывается при смене мазков, воды, света, размера карты */
  private reliefImage = new KeyedMemo<RenderTexture>((rt) => rt.destroy(true))
  /** карта водопадов (рельеф × вода): пересчёт при смене мазков рельефа или воды, ширины уступа, размера */
  private fallMemo = new KeyedMemo<{ rt: RenderTexture; box: Box }>((m) => m.rt.destroy(true))
  /** меши воды, которым каждый кадр двигаем время */
  live: Mesh<MeshGeometry, Shader>[] = []

  /** Контекст WebGL восстановлен: посчитанное в текстуры пришло пустым — забыть, не освобождая. */
  forget() {
    for (const m of [this.reliefImage, this.reliefMemo, this.waterMemo, this.fallMemo, this.ringMemo]) m.forget()
  }

  /**
   * Рельеф: утёсы из мазков кисти высот. Шейдер дорогой (лучи по полю), поэтому
   * считается один раз в текстуру размером с карту; кадр рисует готовую картинку.
   */
  buildRelief(app: Application, into: Container, map: BattleMap, sc: MapScene) {
    const strokes = sc.relief?.strokes ?? []
    if (!strokes.length) {
      this.dropRelief()
      return
    }
    const memo = this.fieldOf(map, sc)!
    const p = this.reliefParams(map, sc, memo.field)
    const key = [memo.tex, p.mapW, p.mapH, p.ppf, p.face, p.style, p.sun.x, p.sun.y, p.shadowK, p.shadowA, p.water?.tex]
    const image = this.reliefImage.get(key, () => {
      const rt = RenderTexture.create({ width: p.mapW, height: p.mapH, resolution: Math.min(1, 4096 / Math.max(p.mapW, p.mapH)) })
      const mesh = reliefMesh(memo.tex, p)
      app.renderer.render({ container: mesh, target: rt, clear: true })
      mesh.destroy()
      return rt
    })
    into.addChild(new Sprite(image))
  }

  /** Вода из мазков: поле расстояний до берега (кэш по мазкам и размеру), меш с волнами */
  buildWater(app: Application, into: Container, map: BattleMap, sc: MapScene) {
    this.live = []
    const wt = sceneWater(sc.water)
    if (!wt) {
      this.waterMemo.drop()
      this.fallMemo.drop()
      this.ringMemo.drop()
      return
    }
    const { w, h } = mapSize(map)
    const sizeKey = `${w}x${h}`
    const memo = this.waterMemo.get([wt.strokes, sizeKey], () => {
      const field = waterField(wt.strokes, w, h)
      const tex = canvasTexture(waterCanvas(field))
      const bc = bankCanvas(field)
      return { strokes: wt.strokes, size: sizeKey, field, tex, bank: bc ? canvasTexture(bc) : null }
    })
    const world = sc.world
    const ang = (world.shadow_angle * Math.PI) / 180
    const sun = { x: Math.cos(ang), y: Math.sin(ang) }
    const rings = this.buildRings(map, sc, memo, wt.rocks ?? DEFAULT_ROCKS)
    const mesh = waterMesh(memo.tex, {
      field: memo.field,
      bank: memo.bank,
      rings: rings.tex,
      fall: this.buildFalls(app, map, sc, memo),
      look: WATER_LOOKS[wt.style ?? 'lake'] ?? WATER_LOOKS.lake,
      waves: wt.waves ?? 1,
      sun,
      light: Math.min(1, world.light_intensity) * (world.shadow_length > 0 ? 1 : 0.35),
    })
    if (!mesh) return
    into.addChild(mesh)
    this.live.push(mesh)
    if (rings.rocks.length) into.addChild(rockGraphics(rings.rocks, sun))
  }

  /** Поле высот сцены (кэш по ссылке на мазки и размеру карты); мазков нет — null */
  fieldOf(map: BattleMap, sc: MapScene) {
    const strokes = sc.relief?.strokes ?? []
    if (!strokes.length) return null
    const { w, h } = mapSize(map)
    const sizeKey = `${w}x${h}`
    return this.reliefMemo.get([strokes, sizeKey], () => {
      const field = reliefField(strokes, w, h)
      return { strokes, size: sizeKey, field, tex: canvasTexture(fieldCanvas(field), 'nearest') }
    })
  }

  /** Параметры шейдера рельефа: размер, ширина уступа, палитра, солнце, вода сцены */
  private reliefParams(map: BattleMap, sc: MapScene, field: ReliefField): ReliefParams {
    const { w, h } = mapSize(map)
    const world = sc.world
    const ppf = map.grid.cell_px / Math.max(1, map.grid.feet_per_cell || 5)
    const ang = (world.shadow_angle * Math.PI) / 180
    const wm = sceneWater(sc.water) ? this.waterMemo.value : null
    return {
      mapW: w,
      mapH: h,
      field,
      ppf,
      face: sc.relief?.face ?? DEFAULT_FACE,
      style: sc.relief?.cliff || DEFAULT_CLIFF,
      sun: { x: Math.cos(ang), y: Math.sin(ang) },
      shadowK: world.shadow_length > 0 ? ppf * world.shadow_length * 0.5 : 0,
      shadowA: 0.4 * Math.min(1, world.light_intensity),
      water: wm ? { tex: wm.tex, w: wm.field.gw * wm.field.texel, h: wm.field.gh * wm.field.texel, range: WATER_RANGE } : null,
    }
  }

  /**
   * Водопады: где вода лежит на уступе рельефа — падение, у подножия — пена. Считается шейдером рельефа
   * раз в текстуру размером с рамку воды (не больше 2048 px по стороне); водный шейдер её только анимирует.
   */
  private buildFalls(app: Application, map: BattleMap, sc: MapScene, wm: WaterMemo) {
    const relief = this.fieldOf(map, sc)
    const box = wm.field.box
    if (!relief || !box) {
      this.fallMemo.drop()
      return null
    }
    const key = [relief.strokes, wm.strokes, wm.size, sc.relief?.face ?? DEFAULT_FACE]
    const falls = this.fallMemo.get(key, () => {
      const bw = box.x1 - box.x0
      const bh = box.y1 - box.y0
      const rt = RenderTexture.create({ width: bw, height: bh, resolution: Math.min(1, 2048 / Math.max(bw, bh)) })
      const mesh = fallMesh(relief.tex, this.reliefParams(map, sc, relief.field), box)
      app.renderer.render({ container: mesh, target: rt, clear: true })
      mesh.destroy()
      return { rt, box }
    })
    return { tex: falls.rt, box: falls.box, foam: FALL_FOAM_PX }
  }

  /**
   * Камни в воде (сами раскладываются по плотности, не у края рельефа — там водопады) и поле кругов
   * на воде вокруг них и вокруг объектов, чей центр стоит в воде.
   */
  private buildRings(map: BattleMap, sc: MapScene, wm: WaterMemo, density: number) {
    const key = [wm.strokes, wm.size, density, sc.relief?.strokes, map.objects, map.grid.cell_px]
    return this.ringMemo.get(key, () => this.makeRings(map, sc, wm, density))
  }

  private makeRings(map: BattleMap, sc: MapScene, wm: WaterMemo, density: number) {
    const relief = this.fieldOf(map, sc)?.field
    const cell = map.grid.cell_px
    const avoid = relief
      ? (x: number, y: number) => {
          const h = heightAt(relief, { x, y })
          const R = cell * 0.9
          for (const [dx, dy] of [
            [R, 0],
            [-R, 0],
            [0, R],
            [0, -R],
            [R * 0.7, R * 0.7],
            [-R * 0.7, R * 0.7],
            [R * 0.7, -R * 0.7],
            [-R * 0.7, -R * 0.7],
          ])
            if (heightAt(relief, { x: x + dx, y: y + dy }) !== h) return true
          return false
        }
      : undefined
    const rocks = waterRocks(wm.field, density, cell, avoid)
    const sources: { x: number; y: number; r: number }[] = [...rocks]
    for (const o of map.objects) if (isWater(wm.field, o)) sources.push({ x: o.x, y: o.y, r: Math.min(o.w, o.h) * (o.scale ?? 1) * 0.42 })
    const rc = ringCanvas(wm.field, sources)
    return { rocks, tex: rc ? canvasTexture(rc) : null }
  }

  private dropRelief() {
    this.fallMemo.drop()
    this.reliefMemo.drop()
    this.reliefImage.drop()
  }
}
