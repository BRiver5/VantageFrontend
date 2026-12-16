/**
 * Модель редактора сцены без React: что тянут мышью (Drag), пространство для колеса (SpaceTarget),
 * поправки карты после каждой правки (вырезы стен, игровые стены, помещения) и подписи.
 */
import type { BattleMap, MapObject, Pt } from '../maps/types'
import type { MapScene } from '../scene/types'
import { gridSize } from '../maps/hex'
import { rebakeInteriors } from '../scene/interiors'
import { syncTwins } from '../scene/openings'
import { rebuildWalls } from '../scene/sceneWalls'
import { resolveCuts, type WallPiece } from '../scene/wallCuts'
import type { LightRing } from './lightRings'
import { withScene, type PointHit, type SplineRef } from './sceneOps'
import type { SaveState, Tool } from './types'

/** пространство для колеса: сохранённое (id) или найденное заливкой (poly), wallId — стена-«помещение» */
export type SpaceTarget = { id: string | null; poly: Pt[]; wallId?: string }

export type Drag =
  | { kind: 'move'; ids: string[]; last: Pt; from: Pt; moved: boolean }
  | { kind: 'point'; ref: SplineRef; hit: PointHit; moved: boolean }
  | { kind: 'scatter'; last: Pt }
  | { kind: 'shape'; raw: Pt[] }
  | { kind: 'path'; raw: Pt[]; down: Pt; free: boolean }
  | { kind: 'paint'; painted: Set<string>; add: boolean }
  /** кольцо выбранного света: внутреннее — яркий радиус, внешнее — край тусклого */
  | { kind: 'ring'; id: string; ring: LightRing; moved: boolean }
  /** ручка поворота выбранного объекта */
  | { kind: 'rotate'; id: string; moved: boolean }
  | { kind: 'resize'; id: string; moved: boolean; start: MapObject; from: Pt }
  /** нажали на кусок стены у пересечения: отпустили на месте — убрать/вернуть, потянули — двигать стену */
  | { kind: 'cut'; pieces: WallPiece[]; restore: boolean; wallId: string; from: Pt }
  /** мазок кисти высот: точки центра кисти; erase — Shift, до 0 футов */
  | { kind: 'relief'; raw: Pt[]; erase: boolean }
  /** мазок кисти воды; erase — суша */
  | { kind: 'water'; raw: Pt[]; erase: boolean }
  /** дверь/окно тянут вдоль стены (может перейти на соседнюю) */
  | { kind: 'opening'; wallId: string; slotId: string; moved: boolean; from: Pt }

/** вырезы стен — правила «кусок на/внутри другой стены»: после любой правки пересчитываем, чтобы шли за стенами */
export function fixCuts(m: BattleMap): BattleMap {
  const s = m.scene
  if (!s?.walls_art?.length) return m
  const w = syncTwins(resolveCuts(s.walls_art))
  return w.every((x, i) => x === s.walls_art[i]) ? m : withScene(m, (sc) => ({ ...sc, walls_art: w }))
}

/**
 * Игровые стены из стен сцены — сразу, не дожидаясь сервера (он пересоберёт так же): открытая дверь
 * пропускает свет и обзор, перенесённая стена загораживает на новом месте.
 */
export function syncGameWalls(prev: BattleMap, next: BattleMap): BattleMap {
  if (!next.scene || prev.scene?.walls_art === next.scene.walls_art) return next
  return { ...next, walls: rebuildWalls(next.walls, next.scene) }
}

/** стены поменялись — перезапечь помещения (пол, темнота под крышей): контуры заново заливкой */
export function rebakeRooms(prev: BattleMap, next: BattleMap): BattleMap {
  const a = prev.scene
  const b = next.scene
  if (!a || !b || !b.interiors?.length) return next
  if (a.walls_art === b.walls_art && prev.walls === next.walls) return next
  const size = gridSize(next.grid)
  const sc = rebakeInteriors(a, b, next.walls, size.w + next.grid.offset_x, size.h + next.grid.offset_y)
  return sc === b ? next : { ...next, scene: sc }
}

/** инструменты, которые рисуют живую сцену: без неё (карта из картинки) им нечего делать */
export const ART_ONLY = new Set<Tool>(['object', 'wall', 'path', 'relief', 'water', 'room', 'world'])

export const STATE_RU: Record<SaveState, string> = { saved: 'сохранено', dirty: 'есть правки', saving: 'сохраняем…', error: 'ошибка' }

/** Подпись выбранного без имени: по виду (стена, путь, свет, зона), иначе — название вида из списка */
export function kindName(selKind: string | null, kindTitle: string): string {
  return selKind === 'walls' ? 'Стена' : selKind === 'paths' ? 'Путь' : selKind === 'lights' ? 'Свет' : selKind === 'zones' ? 'Зона' : kindTitle
}

/** Выбранное одно по id: игровое (стена, свет, жетон, объект, находка, зона) или сплайн сцены */
export function selectedOf(map: BattleMap, scene: MapScene, sel: string | null, selSpline: SplineRef | null) {
  return {
    wall: map.walls.find((w) => w.id === sel),
    light: map.lights.find((l) => l.id === sel),
    token: map.tokens.find((t) => t.id === sel),
    obj: map.objects.find((o) => o.id === sel),
    item: map.items.find((i) => i.id === sel),
    zone: map.zones.find((z) => z.id === sel),
    art: selSpline?.kind === 'wall' ? scene.walls_art.find((x) => x.id === sel) : undefined,
    path: selSpline?.kind === 'path' ? scene.paths.find((x) => x.id === sel) : undefined,
  }
}
export type Selected = ReturnType<typeof selectedOf>
