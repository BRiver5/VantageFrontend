/**
 * Контекст редактора сцены: всё, что нужно обработчикам мыши, помещениям и кускам разметки.
 * SceneEditor собирает его на каждой отрисовке (карта уже загружена), так что в нём — значения
 * этой отрисовки, ссылки (ref) и сеттеры состояния.
 */
import type { Dispatch, RefObject, SetStateAction } from 'react'
import type { MapCanvasHandle } from '../maps/MapCanvas'
import type { BattleMap, Pt } from '../maps/types'
import type { RoomContextValue } from '../rooms/RoomProvider'
import type { BiomeSet } from '../scene/biome'
import type { MapScene } from '../scene/types'
import type { WallCuts } from '../scene/wallCuts'
import type { Drag, SpaceTarget } from './editorModel'
import type { Pick } from './pick'
import type { ReliefBrush } from './ReliefDock'
import type { PathDefaults, SplineRef, WallDefaults } from './sceneOps'
import type { Brush, ObjectSettings, Stamp, Tool, WallMode } from './types'
import type { WaterBrush } from './WaterDock'

type Set<T> = Dispatch<SetStateAction<T>>
type At = { x: number; y: number }

/** обстановка помещения пресетом, ждущая «принять / убрать / ещё раз» */
export type RoomFill = { ids: string[]; poly: Pt[]; seed: number; preset: string; busy: boolean }
export type WallMenu = At & { wallId: string; p: Pt }
export type OpeningMenu = At & { wallId: string; slotId: string }
export type ObjectMenu = At & { id: string }
export type SpaceMenu = At & { t: SpaceTarget }

export interface EditorCtx {
  roomId: string
  data: RoomContextValue['data']
  /** карта со стеком отмены и то, что видно (этаж, время суток, погода) */
  map: BattleMap
  view: BattleMap
  scene: MapScene
  g: BattleMap['grid']
  level: string | null
  /** масштаб холста и допуски попадания в единицах карты */
  k: number
  zoomK: number
  tol: number
  plusR: number

  tool: Tool
  wallMode: WallMode
  wallDef: WallDefaults
  pathDef: PathDefaults
  reliefBrush: ReliefBrush
  waterBrush: WaterBrush
  obj: ObjectSettings
  brush: Brush
  pick: Pick | null
  placeRot: number
  scatterSet: Pick[]
  scatterBiome: BiomeSet | null
  stamp: Stamp | null
  stampHidden: boolean
  selRoom: string | null
  roomLight: number

  picked: string[]
  sel: string | null
  selSpline: SplineRef | null
  box: { a: Pt; b: Pt; mode: 'set' | 'add' | 'sub' } | null
  draft: Pt[]
  cuts: WallCuts | null
  /** черновик по кликам: игровая стена, дверь, окно, зона */
  gameDraft: boolean
  roomHover: Pt[] | null
  fill: RoomFill | null

  canvas: RefObject<MapCanvasHandle | null>
  drag: { current: Drag | null }
  toggle: { current: { id: string; from: Pt } | null }
  lastClick: { current: number }
  lastPick: { current: { id: string; t: number } | null }
  roomProbe: { current: { p: Pt; t: number } | null }

  setTool: (t: Tool) => void
  setSel: (id: string | null) => void
  setPicked: Set<string[]>
  setBox: Set<EditorCtx['box']>
  setDraft: Set<Pt[]>
  setHover: Set<Pt | null>
  setInspect: Set<boolean>
  setSelRoom: Set<string | null>
  setRoomHover: Set<Pt[] | null>
  setFill: Set<RoomFill | null>
  setRadial: Set<At | null>
  setWallMenu: Set<WallMenu | null>
  setOpenMenu: Set<OpeningMenu | null>
  setObjMenu: Set<ObjectMenu | null>
  setSpaceMenu: Set<SpaceMenu | null>
  setOutlineReady: Set<number>
  setError: (t: string | null) => void

  /** правка со стеком отмены; во время протяжки — первая с отменой, дальше без */
  change: (fn: (m: BattleMap) => BattleMap) => void
  live: (fn: (m: BattleMap) => BattleMap, first: boolean) => void
  onScene: (fn: (s: MapScene) => MapScene) => void
  flash: (t: string) => void
  finishDraft: () => void
  /** к углу клетки (free — без сетки, до целых) */
  snap: (p: Pt, free: boolean) => Pt
}
