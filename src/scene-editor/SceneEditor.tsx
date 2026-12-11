/**
 * Редактор сцены (мастер, компьютер) — вместо старого конструктора. Карта рисуется живьём (WebGL-сцена
 * под MapCanvas): земля биома, пути с мостами и лестницами, объекты с тенями и ветром, стены-сплайны
 * с декором, мировой свет. Игровое (двери, окна, свет, жетоны, зоны, находки, метки, звуки, правила
 * местности, этажи, сценарий) — теми же формами, что и раньше.
 *
 * Правки копятся локально со стеком отмены и раз в пару секунд уходят на сервер (useMapDoc): пакет /edit,
 * рельеф и сцена — PATCH. Игровые стены из стен-сплайнов собирает сервер.
 *
 * Раскладка в духе BG2/NWN: холст на весь экран, слева колонка инструментов (игровое — в меню «Игровое»),
 * снизу одна полоса по смыслу — настройки активного инструмента (у «Объектов» — и лента ассетов) или
 * действия над выбранным. Свойства выбранного (двойной клик, Enter), настройки карты и мир — в плавающих
 * окнах поверх холста. Рамкой выбирается протяжкой по пустому месту; панорама — средней кнопкой или пробелом.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent as RDragEvent } from 'react'
import { List, Redo2, Save, ScrollText, Sparkles, Undo2, X } from 'lucide-react'
import { parsePortrait } from '../characters/portrait'
import { addCreatures } from '../rooms/roomsApi'
import { useRoom } from '../rooms/RoomProvider'
import { clockOf, useCalendar } from '../rooms/gm/useCalendar'
import { mapAtTime } from '../scene/sun'
import { useHoldPreview } from '../maps/radial/useHoldPreview'
import { RadialMenu } from '../maps/radial/RadialMenu'
import { creatureArt, creatureName } from '../rooms/table/parts'
import { cellOf, dist, snapToCorner } from '../maps/geometry'
import { LevelSwitcher } from '../maps/LevelSwitcher'
import { mapOnLevel, pruneLevels, setLevelOf, stampLevel } from '../maps/levels'
import { MapCanvas, type MapCanvasHandle } from '../maps/MapCanvas'
import { assetImage } from '../maps/assets'
import { textureUrl } from '../scene/SceneRenderer'
import { useLayerEditor } from '../maps/layers/useLayerEditor'
import { NoteProps } from '../maps/notes/NoteProps'
import type { SceneEditOverlay } from '../maps/render/types'
import { NewSoundProps, SoundProps } from '../maps/sounds/SoundProps'
import type { BattleMap, MapItem, MapLight, MapObject, MapToken, MapWall, MapZone, Pt } from '../maps/types'
import { defaultBiome, listBiomes, loadBiome, type BiomeSet } from '../scene/biome'
import { flatten } from '../scene/spline'
import { reliefField } from '../scene/relief'
import { reliefContours } from '../scene/reliefContours'
import { cornerHandlesOf, resizeAt, rotateHandleOf, rotationAt } from './rotateHandle'
import { applyPieces, pieceAt, plusAt, plusOf, resolveCuts, wallCuts, withTwins, type WallPiece } from '../scene/wallCuts'
import {
  DEFAULT_WORLD,
  emptyScene,
  type MapScene,
  type ReliefStroke,
  type SceneInterior,
  type ScenePath,
  type SceneWall,
  type WaterStroke,
} from '../scene/types'
import { blockersOf, enclosedArea, interiorAt, INTERIOR_LIGHT, pointInPolygon, rebakeInteriors } from '../scene/interiors'
import { gridSize } from '../maps/hex'
import { WATER_BRUSH, WaterDock, type WaterBrush } from './WaterDock'
import { DEFAULT_ROCKS } from '../scene/water'
import { RoomDock } from './RoomDock'
import { AssetBrowser } from './AssetBrowser'
import { WallDock } from './WallDock'
import { PathDock, RulesDock, TokenDock } from './ToolDocks'
import { SeWindow } from './SeWindow'
import { SpaceWheel } from './SpaceWheel'
import { ObjectWheel } from './ObjectWheel'
import { OpeningWheel, WallWheel } from './OpeningWheels'
import { PortalPicker } from './PortalPicker'
import { defaultPortal } from './portals'
import { rebuildWalls } from '../scene/sceneWalls'
import { addOpening, moveOpening, openingAt, patchOpening, removeOpening, syncTwins } from '../scene/openings'
import { SIZE as WHEEL_SIZE } from './wheelGeom'
import { overlayImage } from '../maps/render/sceneEdit'
import { isPlant } from '../scene/sway'
import { SelectionBar } from './SelectionBar'
import { allIds, duplicateMany, selKindOf, SEL_KINDS } from './selection'
import { WorldPanel } from './WorldPanel'
import { FloorPicker } from './FloorPicker'
import { RELIEF_BRUSH, ReliefDock, type ReliefBrush } from './ReliefDock'
import { ObjectDock } from './ObjectDock'
import { loadLibraryRocks, withLibraryRocks, type LibraryRocks } from './libraryRocks'
import { mapBounds, PRESETS, presetLayersIn, scatterPreset } from './scatterPresets'
import { furnishRoom, ROOM_PRESETS, roomOpenings } from './furnish'
import { RoomFillBar } from './RoomFillBar'
import { SCENE_ASSET_MIME, type Pick } from './pick'
import { errText, uid } from './batch'
import { bringUp, sendDown, settleNewObjects } from './layering'
import { assetPlacement, hitAt, nextStampNumber, paintTerrain, snapCell, toolTip } from './edit'
import { SIZE_CELLS, wallOf } from './geometry'
import { ItemProps } from './ItemProps'
import { LevelField } from './LevelField'
import { LevelsPanel } from './LevelsPanel'
import { dragRing, ringAt, type LightRing } from './lightRings'
import { LightProps } from './LightProps'
import { ObjectArtFields } from './ObjectArtFields'
import { ObjectLightFields } from './ObjectLightFields'
import { ObjectProps } from './ObjectProps'
import { idsInBox, removeIds, toggleId } from './placeables'
import { PlaceablesPanel } from './PlaceablesPanel'
import {
  deletePoint,
  dragPoint,
  expandGroups,
  hitPoint,
  hitSpline,
  insertPoint,
  moveSelection,
  newPath,
  newWall,
  objectFromBiome,
  PATH_DEFAULTS,
  removeSplines,
  roomAt,
  scatter,
  sceneOf,
  shapePoints,
  splineKindOf,
  splineOf,
  splinesInBox,
  swapBiome,
  toggleGroup,
  transformObjects,
  updateSpline,
  WALL_DEFAULTS,
  withScene,
  type PathDefaults,
  type PointHit,
  type SplineRef,
  type WallDefaults,
} from './sceneOps'
import { SidePanel } from './SidePanel'
import { PathProps, WallArtProps } from './SplineProps'
import { StampPanel } from './StampPanel'
import { TokenProps } from './TokenProps'
import { Toolbar } from './Toolbar'
import { TOOLS } from './tools'
import { matches, type ActionId } from '../input/keybindings'
import type { Brush, ObjectSettings, SaveState, Stamp, Tool, WallMode } from './types'
import { useMapDoc } from './useMapDoc'
import { WallProps } from './WallProps'
import { ZoneProps } from './ZoneProps'

/** пространство для колеса: сохранённое (id) или найденное заливкой (poly), wallId — стена-«помещение» */
type SpaceTarget = { id: string | null; poly: Pt[]; wallId?: string }

type Drag =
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
function fixCuts(m: BattleMap): BattleMap {
  const s = m.scene
  if (!s?.walls_art?.length) return m
  const w = syncTwins(resolveCuts(s.walls_art))
  return w.every((x, i) => x === s.walls_art[i]) ? m : withScene(m, (sc) => ({ ...sc, walls_art: w }))
}

/**
 * Игровые стены из стен сцены — сразу, не дожидаясь сервера (он пересоберёт так же): открытая дверь
 * пропускает свет и обзор, перенесённая стена загораживает на новом месте.
 */
function syncGameWalls(prev: BattleMap, next: BattleMap): BattleMap {
  if (!next.scene || prev.scene?.walls_art === next.scene.walls_art) return next
  return { ...next, walls: rebuildWalls(next.walls, next.scene) }
}

/** стены поменялись — перезапечь помещения (пол, темнота под крышей): контуры заново заливкой */
function rebakeRooms(prev: BattleMap, next: BattleMap): BattleMap {
  const a = prev.scene
  const b = next.scene
  if (!a || !b || !b.interiors?.length) return next
  if (a.walls_art === b.walls_art && prev.walls === next.walls) return next
  const size = gridSize(next.grid)
  const sc = rebakeInteriors(a, b, next.walls, size.w + next.grid.offset_x, size.h + next.grid.offset_y)
  return sc === b ? next : { ...next, scene: sc }
}

/** инструменты, которые рисуют живую сцену: без неё (карта из картинки) им нечего делать */
const ART_ONLY = new Set<Tool>(['object', 'wall', 'path', 'relief', 'water', 'room', 'world'])

const STATE_RU: Record<SaveState, string> = { saved: 'сохранено', dirty: 'есть правки', saving: 'сохраняем…', error: 'ошибка' }

export function SceneEditor({ mapId, onClose }: { mapId: string; onClose: () => void }) {
  const { roomId, data } = useRoom()
  const doc = useMapDoc(roomId, mapId)
  const { map, setMap, undo, redo, state, setState, error, setError, change: changeAll, save, patchProps } = doc
  const [level, setLevel] = useState<string | null>(null)
  const change = useCallback(
    (fn: (m: BattleMap) => BattleMap) => changeAll((m) => rebakeRooms(m, syncGameWalls(m, settleNewObjects(m, stampLevel(m, fixCuts(fn(m)), level))))),
    [changeAll, level],
  )
  /** карта до протяжки: при отпускании мыши перезапекаем помещения от неё (во время протяжки — дорого) */
  const liveStart = useRef<BattleMap | null>(null)
  /** правка во время протяжки: первая — со стеком отмены, дальше — без */
  const live = useCallback(
    (fn: (m: BattleMap) => BattleMap, first: boolean) => {
      if (first)
        return change((m) => {
          liveStart.current = m
          return fn(m)
        })
      setMap((m) => (m ? syncGameWalls(m, settleNewObjects(m, stampLevel(m, fixCuts(fn(m)), level))) : m))
      setState('dirty')
    },
    [change, setMap, setState, level],
  )
  // время суток комнаты: солнце, тени, темнота; preview — пока тянут ручку в круговом меню
  const { cal, setMinute } = useCalendar()
  const [dayPreview, setDayPreview] = useState<number | null>(null)
  const [radial, setRadial] = useState<{ x: number; y: number } | null>(null)
  /** ПКМ внутри помещения: выбор пола этой стены */
  /** колесо пространства (ПКМ внутри замкнутых стен) и выбор пола для него */
  const [spaceMenu, setSpaceMenu] = useState<{ x: number; y: number; t: SpaceTarget } | null>(null)
  /** пресет «помещение»: помещение под курсором и обставленное, ждущее «принять / убрать / ещё раз» */
  const [roomHover, setRoomHover] = useState<Pt[] | null>(null)
  const roomProbe = useRef<{ p: Pt; t: number } | null>(null)
  const [fill, setFill] = useState<{ ids: string[]; poly: Pt[]; seed: number; preset: string; busy: boolean } | null>(null)
  /** ПКМ по объекту: колесо его свойств */
  const [objMenu, setObjMenu] = useState<{ x: number; y: number; id: string } | null>(null)
  /** ПКМ по стене — что встроить; по двери/окну — его колесо */
  const [wallMenu, setWallMenu] = useState<{ x: number; y: number; wallId: string; p: Pt } | null>(null)
  const [openMenu, setOpenMenu] = useState<{ x: number; y: number; wallId: string; slotId: string } | null>(null)
  /** выбор двери/окна из библиотеки (из колеса проёма) */
  const [portalPop, setPortalPop] = useState<{ x: number; y: number; wallId: string; slotId: string } | null>(null)
  /** картинка для контура объекта догрузилась — перерисовать наложение */
  const [outlineReady, setOutlineReady] = useState(0)
  const [floorPop, setFloorPop] = useState<{ x: number; y: number; t: SpaceTarget } | null>(null)
  const tileDrag = useRef(true)
  const [weatherPreview, setWeatherPreview] = useState<BattleMap['weather'] | null>(null)
  useHoldPreview(dayPreview, setDayPreview, cal, map?.ambient)
  const view = useMemo(() => {
    if (!map) return null
    const timed = mapAtTime(mapOnLevel(map, level), clockOf(cal, dayPreview), dayPreview != null)
    return weatherPreview ? { ...timed, weather: weatherPreview } : timed
  }, [map, level, cal, dayPreview, weatherPreview])

  const [tool, setToolRaw] = useState<Tool>('select')
  const [picked, setPicked] = useState<string[]>([])
  const sel = picked.length === 1 ? picked[0] : null
  const setSel = useCallback((id: string | null) => setPicked(id ? [id] : []), [])
  /** рамка выбора: set — заменить выбор, add — Shift, sub — Alt */
  const [box, setBox] = useState<{ a: Pt; b: Pt; mode: 'set' | 'add' | 'sub' } | null>(null)
  /** пробел зажат — ЛКМ двигает карту */
  const space = useRef(false)
  const lastPick = useRef<{ id: string; t: number } | null>(null)
  const [draft, setDraft] = useState<Pt[]>([])
  const [hover, setHover] = useState<Pt | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [showList, setShowList] = useState(false)
  /** окно свойств выбранного; окно настроек карты */
  const [inspect, setInspect] = useState(false)
  const [mapWin, setMapWin] = useState(false)
  const [side, setSide] = useState<'map' | 'levels' | 'script'>('map')
  const [eyes, setEyes] = useState<string | null>(null)
  // настройки инструментов
  const [wallMode, setWallMode] = useState<WallMode>('line')
  const [wallDef, setWallDef] = useState<WallDefaults>(WALL_DEFAULTS)
  const [pathDef, setPathDef] = useState<PathDefaults>(PATH_DEFAULTS)
  const [reliefBrush, setReliefBrush] = useState<ReliefBrush>(RELIEF_BRUSH)
  const [waterBrush, setWaterBrush] = useState<WaterBrush>(WATER_BRUSH)
  /** помещения: выбранное и свет у новых */
  const [selRoom, setSelRoom] = useState<string | null>(null)
  const [roomLight, setRoomLight] = useState(INTERIOR_LIGHT)
  const [obj, setObj] = useState<ObjectSettings>({ snap: false, scatter: false, radius: 220, count: 6, preset: 'grove', density: 1 })
  const [brush, setBrush] = useState<Brush>('difficult')
  const [pick, setPick] = useState<Pick | null>(null)
  /** угол, с которым встанет выбранный ассет (колёсико над картой); новый ассет — с нуля */
  const [placeRot, setPlaceRot] = useState(0)
  useEffect(() => setPlaceRot(0), [pick])
  const wheel = useRef({ acc: 0, at: 0 })
  const [scatterSet, setScatterSet] = useState<Pick[]>([])
  const [stamp, setStamp] = useState<Stamp | null>(null)
  const [stampHidden, setStampHidden] = useState(false)
  const [biome, setBiome] = useState<BiomeSet | null>(null)

  const canvas = useRef<MapCanvasHandle>(null)
  const drag = useRef<Drag | null>(null)
  const toggle = useRef<{ id: string; from: Pt } | null>(null)
  const lastClick = useRef(0)
  const lay = useLayerEditor({ roomId, mapId, tool, canvas, level, onError: (t) => setError(t) })

  const flash = useCallback((t: string) => {
    setNote(t)
    setTimeout(() => setNote((n) => (n === t ? null : n)), 2600)
  }, [])
  const setTool = useCallback((t: Tool) => {
    setToolRaw(t)
    setDraft([])
    drag.current = null
  }, [])

  // набор биома сцены
  const biomeId = map?.scene?.biome ?? null
  useEffect(() => {
    if (!biomeId) return setBiome(null)
    let ok = true
    void loadBiome(biomeId).then((b) => ok && setBiome(b))
    return () => {
      ok = false
    }
  }, [biomeId])

  // валуны из библиотеки для кистей россыпи
  const [rocks, setRocks] = useState<LibraryRocks | null>(null)
  useEffect(() => {
    if (tool !== 'object' || rocks) return
    let ok = true
    void loadLibraryRocks().then((r) => ok && setRocks(r))
    return () => {
      ok = false
    }
  }, [tool, rocks])
  const scatterBiome = useMemo(() => withLibraryRocks(biome, rocks), [biome, rocks])

  /** старая карта из картинки: включить живую сцену (картинка останется слоем над землёй) */
  const enableScene = useCallback(async () => {
    const info = defaultBiome(await listBiomes())
    change((m) => ({ ...m, scene: { ...emptyScene(info?.id ?? 'summer'), world: { ...DEFAULT_WORLD, ...(info?.world ?? {}) } } }))
  }, [change])

  const g = map?.grid
  const k = canvas.current?.zoom() ?? 1
  const tol = 8 / k
  const snap = useCallback((p: Pt, free: boolean) => (free || !g ? { x: Math.round(p.x), y: Math.round(p.y) } : snapToCorner(g, p)), [g])

  const selSpline = useMemo<SplineRef | null>(() => {
    const kind = sel && map ? splineKindOf(map.scene, sel) : null
    return kind && sel ? { kind, id: sel } : null
  }, [sel, map])

  /** закончить ломаную: стена (линией или игровая), путь, зона, дверь */
  const finishDraft = useCallback(() => {
    if (!map) return
    if (tool === 'zone' && draft.length > 0) {
      const shape: MapZone['shape'] = draft.length >= 3 ? { kind: 'polygon', points: draft } : { kind: 'circle', center: draft[0], radius_ft: 10 }
      const z: MapZone = {
        id: uid('z'),
        name: 'Зона',
        shape,
        visible_to_players: true,
        enabled: true,
        frequency: 'every_time',
        affects: 'all',
        obscured: 'none',
        difficult_terrain: false,
        on_enter: [],
        on_start_turn: [],
        on_end_turn: [],
        on_leave: [],
        source: { kind: 'dm' },
      }
      change((m) => ({ ...m, zones: [...m.zones, z] }))
      setSel(z.id)
      setTool('select')
      setInspect(true)
    } else if (tool === 'wall' && wallMode === 'game' && draft.length >= 2) {
      const segs = draft.slice(1).map((b, i) => wallOf('wall', draft[i], b))
      change((m) => ({ ...m, walls: [...m.walls, ...segs] }))
    } else if (tool === 'wall' && draft.length >= 2) {
      const { points, closed } = shapePoints('line', draft)
      const w = newWall(wallDef, 'line', points, closed, level)
      change((m) => withScene(m, (s) => ({ ...s, walls_art: [...s.walls_art, w] })))
      setSel(w.id)
    } else if (tool === 'path' && draft.length >= 2) {
      const p = newPath(pathDef, shapePoints('free', draft, 0).points, level)
      change((m) => withScene(m, (s) => ({ ...s, paths: [...s.paths, p] })))
      setSel(p.id)
    }
    setDraft([])
  }, [map, tool, draft, wallMode, wallDef, pathDef, level, change, setSel, setTool])

  const removeMany = useCallback(
    (ids: string[]) => {
      change((m) => removeSplines(removeIds(m, ids), ids))
      setPicked([])
    },
    [change],
  )

  /** копии выбранного рядом; выбор переходит на копии */
  const duplicate = useCallback(() => {
    if (!map || !picked.length) return
    const { map: next, ids } = duplicateMany(map, picked, map.grid.cell_px)
    if (!ids.length) return
    change(() => next)
    setPicked(ids)
  }, [map, picked, change])

  // клавиши — из реестра (Настройки → Управление → «Редактор карт»)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea, select')) return
      const undoKey = matches(e, 'map.undo')
      if (undoKey || matches(e, 'map.redo')) {
        e.preventDefault()
        if (!map) return
        const from = undoKey ? undo.current : redo.current
        const to = undoKey ? redo.current : undo.current
        const prev = from.pop()
        if (prev) {
          to.push(map)
          setMap(prev)
          setState('dirty')
        }
        return
      }
      if (matches(e, 'map.duplicate') && picked.length) {
        e.preventDefault()
        return duplicate()
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.code === 'KeyA' && view) {
        e.preventDefault()
        setTool('select')
        return setPicked(allIds(view))
      }
      if (e.code === 'Space' && !e.repeat) {
        space.current = true
        e.preventDefault()
      }
      if (matches(e, 'map.group') && picked.length) {
        e.preventDefault()
        change((m) => toggleGroup(m, picked))
        flash('Группа: клик по любому из них выбирает всех')
        return
      }
      if (matches(e, 'map.cancel')) return draft.length ? setDraft([]) : inspect ? setInspect(false) : setSel(null)
      if (matches(e, 'map.finish') && tool === 'select' && picked.length === 1) return setInspect(true)
      if (matches(e, 'map.finish')) return finishDraft()
      if (matches(e, 'map.delete') && picked.length) return removeMany(picked)
      if (tool === 'select' && picked.length) {
        const turn = matches(e, 'map.rotate.left') ? -1 : matches(e, 'map.rotate.right') ? 1 : 0
        if (turn) return change((m) => transformObjects(m, picked, turn * 15, 1))
        const grow = matches(e, 'map.scale.up') ? 1.1 : matches(e, 'map.scale.down') ? 1 / 1.1 : 0
        if (grow) return change((m) => transformObjects(m, picked, 0, grow))
      }
      if ((tool === 'relief' || tool === 'water') && (e.key === '[' || e.key === ']')) {
        const k = e.key === ']' ? 1.15 : 1 / 1.15
        const grow = <B extends { radius: number }>(b: B): B => ({ ...b, radius: Math.round(Math.max(20, Math.min(600, b.radius * k))) })
        return tool === 'relief' ? setReliefBrush(grow) : setWaterBrush(grow)
      }
      if (tool === 'room' && selRoom && matches(e, 'map.delete')) {
        e.preventDefault()
        change((m) => withScene(m, (sc) => ({ ...sc, interiors: (sc.interiors ?? []).filter((r) => r.id !== selRoom) })))
        return setSelRoom(null)
      }
      const t = TOOLS.find((x) => matches(e, `map.tool.${x.id}` as ActionId))
      if (t) setTool(t.id)
    }
    const off = (e: KeyboardEvent) => e.code === 'Space' && (space.current = false)
    window.addEventListener('keydown', on)
    window.addEventListener('keyup', off)
    return () => {
      window.removeEventListener('keydown', on)
      window.removeEventListener('keyup', off)
    }
  }, [map, view, draft, picked, tool, inspect, finishDraft, removeMany, duplicate, setSel, change, undo, redo, setMap, setState, flash, setTool, selRoom])

  const artOf = useCallback(
    (t: MapToken): string | null => {
      if (t.image_url) return t.image_url
      if (t.character_id) {
        const c = data?.characters.find((x) => x.id === t.character_id)
        return c?.avatar_url ? parsePortrait(c.avatar_url).src : null
      }
      const cr = t.creature_id ? data?.creatures.find((x) => x.id === t.creature_id) : null
      return cr ? creatureArt(cr) : null
    },
    [data?.characters, data?.creatures],
  )
  const creatureRefs = useMemo(
    () =>
      (data?.creatures ?? [])
        .map((c) => ({ ref: ('catalog_ref' in c ? (c.catalog_ref as string | null) : null) ?? '', name: creatureName(c) }))
        .filter((c) => c.ref),
    [data?.creatures],
  )

  // пересечения стен: ромбики, кусок под курсором (красный — убрать), вырезанные (пунктир и плюс — вернуть)
  const cutsOn = !eyes && (tool === 'select' || tool === 'wall')
  const cuts = useMemo(() => (view?.scene && cutsOn ? wallCuts(view.scene.walls_art) : null), [view?.scene, cutsOn])
  // режим «Рельеф»: контуры уровней и метки высот — пересчёт только при правке мазков или размера карты
  const reliefStrokes = tool === 'relief' ? view?.scene?.relief?.strokes : undefined
  const reliefGrid = view?.grid
  const reliefHints = useMemo(() => {
    if (!reliefStrokes?.length || !reliefGrid) return null
    const size = gridSize(reliefGrid)
    return reliefContours(reliefField(reliefStrokes, size.w + reliefGrid.offset_x, size.h + reliefGrid.offset_y))
  }, [reliefStrokes, reliefGrid])
  const zoomK = canvas.current?.zoom() ?? 1
  const plusR = 11 / zoomK
  const hotPlus = cuts && tool === 'select' && hover ? plusAt(cuts, hover, plusR) : null
  const hotPiece = cuts && tool === 'select' && hover && !hotPlus && !drag.current ? pieceAt(cuts, hover, 4 / zoomK) : null

  // наложение редактора: выбранные сплайны с точками, рамки объектов, черновик, кисть
  const sceneEdit = useMemo<SceneEditOverlay | null>(() => {
    if (!view || eyes) return null
    const s = view.scene
    const out: SceneEditOverlay = { lines: [], points: [], handles: [], frames: [], cursor: null }
    for (const id of picked) {
      const kind = splineKindOf(s, id)
      if (kind && s) {
        const x = splineOf(s, { kind, id })!
        out.lines.push({ poly: flatten(x.points, x.closed), width: x.width, closed: x.closed, hot: true })
        if (picked.length === 1) {
          for (const q of x.points) {
            out.points.push({ p: q })
            if (q.h_in) out.handles.push({ from: q, to: { x: q.x + q.h_in.x, y: q.y + q.h_in.y } })
            if (q.h_out) out.handles.push({ from: q, to: { x: q.x + q.h_out.x, y: q.y + q.h_out.y } })
          }
        }
        continue
      }
      const o = view.objects.find((x) => x.id === id)
      if (o)
        out.frames.push({
          x: o.x,
          y: o.y,
          w: o.w * (o.scale ?? 1),
          h: o.h * (o.scale ?? 1),
          rotation: o.rotation,
          rotate: picked.length === 1 ? rotateHandleOf(o, 24 / zoomK) : undefined,
          corners: picked.length === 1 ? cornerHandlesOf(o) : undefined,
        })
    }
    const d = drag.current
    if (tool === 'wall' && wallMode !== 'game' && d?.kind === 'shape' && d.raw.length > 1) {
      const sp = shapePoints(wallMode === 'line' ? 'free' : wallMode, d.raw, 0)
      out.lines.push({ poly: flatten(sp.points, sp.closed), width: wallDef.width, closed: sp.closed })
    }
    if (tool === 'path' && d?.kind === 'path' && d.free && d.raw.length > 1) out.lines.push({ poly: d.raw, width: pathDef.width })
    if ((tool === 'path' || (tool === 'wall' && wallMode === 'line')) && draft.length) {
      const pts = [...draft, ...(hover ? [hover] : [])]
      out.lines.push({
        poly: tool === 'path' && pts.length > 2 ? flatten(shapePoints('free', pts, 0).points, false) : pts,
        width: tool === 'path' ? pathDef.width : wallDef.width,
      })
    }
    if (fill) out.room = { poly: fill.poly, pending: true }
    else if (tool === 'object' && obj.room && roomHover) out.room = { poly: roomHover }
    if (tool === 'object' && obj.scatter && !obj.room && hover) out.cursor = { p: hover, r: obj.radius }
    if (tool === 'object' && !obj.scatter && !obj.room && pick && hover) out.ghost = ghostOf(pick, hover)
    const menuObj = objMenu ? view.objects.find((o) => o.id === objMenu.id) : undefined
    if (menuObj) {
      const k = menuObj.scale ?? 1
      out.outline = {
        url: menuObj.image_url ? textureUrl(menuObj.image_url) : '',
        x: menuObj.x,
        y: menuObj.y,
        w: menuObj.w * k,
        h: menuObj.h * k,
        rotation: menuObj.rotation,
        flip: !!menuObj.flip_x,
      }
    }
    if (tool === 'relief') {
      out.relief = reliefHints
      if (hover) out.cursor = { p: hover, r: reliefBrush.radius }
      if (d?.kind === 'relief' && d.raw.length)
        out.lines.push({ poly: d.raw.length > 1 ? d.raw : [d.raw[0], { x: d.raw[0].x + 0.1, y: d.raw[0].y }], width: reliefBrush.radius * 2 })
    }
    if (tool === 'water') {
      if (hover) out.cursor = { p: hover, r: waterBrush.radius }
      if (d?.kind === 'water' && d.raw.length)
        out.lines.push({ poly: d.raw.length > 1 ? d.raw : [d.raw[0], { x: d.raw[0].x + 0.1, y: d.raw[0].y }], width: waterBrush.radius * 2 })
    }
    if (tool === 'room') {
      const over = hover ? interiorAt(s, hover, level) : null
      out.areas = (s?.interiors ?? []).map((r) => ({ poly: r.points, hot: r.id === selRoom || r.id === over?.id }))
    }
    if (cuts) {
      out.crossings = cuts.points
      out.cuts = cuts.pieces.filter((pc) => pc.cutId).map((pc) => ({ polys: pc.polys, plus: plusOf(pc), hot: pc === hotPlus }))
      if (hotPiece && cuts) out.danger = { polys: withTwins(cuts, hotPiece, false).flatMap((x) => x.polys), width: hotPiece.width }
    }
    return out
    // drag.current меняется вместе с map (протяжка правит карту) или hover
  }, [
    view,
    eyes,
    picked,
    tool,
    wallMode,
    wallDef.width,
    pathDef.width,
    draft,
    hover,
    obj.scatter,
    obj.radius,
    cuts,
    hotPiece,
    hotPlus,
    zoomK,
    reliefBrush.radius,
    waterBrush.radius,
    selRoom,
    level,
    reliefHints,
    pick,
    placeRot,
    obj.snap,
    objMenu,
    outlineReady,
    fill,
    roomHover,
    obj.room,
  ])

  const viewer = useMemo(() => ({ isDm: !eyes, eyes: eyes ? [eyes] : [], asPlayer: !!eyes }), [eyes])
  const gameDraft = (tool === 'wall' && wallMode === 'game') || tool === 'door' || tool === 'window' || tool === 'zone'
  const overlays = useMemo(
    () => ({
      editor: !eyes,
      heights: !eyes && tool === 'rules',
      selected: sel && !selSpline ? sel : null,
      multi: picked.length > 1 ? picked : undefined,
      selectBox: box,
      draft: gameDraft && draft.length ? [...draft, ...(hover ? [hover] : [])] : null,
      closeDraft: tool === 'zone',
      sceneEdit,
    }),
    [eyes, tool, sel, selSpline, picked, box, gameDraft, draft, hover, sceneEdit],
  )

  if (!map || !view || !g) {
    return (
      <div className="se-shell" role="dialog" aria-label="Редактор карты">
        <p className="se-hint">{error ?? 'Открываем карту…'}</p>
        <button type="button" className="se-icon" onClick={onClose} aria-label="Закрыть">
          <X aria-hidden="true" />
        </button>
      </div>
    )
  }
  const scene: MapScene = sceneOf(map)

  /** призрак ставимого ассета: размер — как встанет (клетки по footprint), по сетке — в центр клетки */
  function ghostOf(pk: Pick, p: Pt): SceneEditOverlay['ghost'] {
    if (!g) return null
    const cell = g.cell_px
    let w: number
    let h: number
    let url: string
    if (pk.from === 'biome') {
      const a = pk.asset
      w = Math.max(0.25, a.footprint?.w_cells || (a.w ?? cell) / cell)
      h = Math.max(0.25, a.footprint?.h_cells || (a.h ?? cell) / cell)
      url = a.urls.medium || a.urls.original
    } else {
      if (pk.asset.kind === 'map_background' || pk.asset.kind === 'terrain' || pk.asset.kind === 'token') return null
      w = Math.max(0.5, pk.asset.footprint?.w_cells ?? 1)
      h = Math.max(0.5, pk.asset.footprint?.h_cells ?? 1)
      url = pk.asset.urls.medium || assetImage(pk.asset)
    }
    const at = obj.snap ? snapCell(g, p, Math.round(w), Math.round(h)) : p
    return { url: textureUrl(url), x: at.x, y: at.y, w: w * cell, h: h * cell, rotation: placeRot }
  }

  /**
   * Колёсико над картой: с выбранным ассетом в «Объектах» — поворот того, что поставим (15°, с Shift — 5°);
   * Alt — поворот выделенных объектов на карте. Ctrl (и щипок трекпада) — как обычно, масштаб.
   */
  const onWheelTool = (e: React.WheelEvent): boolean => {
    if (e.ctrlKey || e.metaKey) return false
    const placing = tool === 'object' && !obj.scatter && !!pick
    const ids = e.altKey ? new Set(picked) : null
    const rotSel = !!ids && view.objects.some((o) => ids.has(o.id))
    if (!placing && !rotSel) return false
    const w = wheel.current
    const raw = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 40 : 1)
    const now = performance.now()
    if (now - w.at > 400) w.acc = 0
    w.acc += raw
    const fresh = now - w.at > 700
    w.at = now
    if (Math.abs(w.acc) < 40) return true
    const d = (w.acc > 0 ? 1 : -1) * (e.shiftKey ? 5 : 15)
    w.acc = 0
    const norm = (a: number) => ((Math.round(a) % 360) + 360) % 360
    if (placing && !e.altKey) setPlaceRot((r) => norm(r + d))
    else if (ids) live((m) => ({ ...m, objects: m.objects.map((o) => (ids.has(o.id) ? { ...o, rotation: norm(o.rotation + d) } : o)) }), fresh)
    return true
  }

  /** центр колеса объекта: справа от его рамки на экране, не влезает — слева */
  const wheelBeside = (o: MapObject, e: { clientX: number; clientY: number }) => {
    const cv = canvas.current
    if (!cv) return { x: e.clientX, y: e.clientY }
    const k = cv.zoom()
    const s = o.scale ?? 1
    const a = (o.rotation * Math.PI) / 180
    const hw = ((Math.abs(Math.cos(a)) * o.w + Math.abs(Math.sin(a)) * o.h) * s * k) / 2
    const c = cv.toClient(o)
    const half = WHEEL_SIZE / 2
    const right = c.x + hw + 14 + half
    const x = right + half <= window.innerWidth - 8 ? right : c.x - hw - 14 - half
    return { x, y: c.y }
  }

  /** поставить ассет (из биома — свободно и с ключом биома, из библиотеки — по виду ассета) */
  const placePick = (pk: Pick, p: Pt, snapIt: boolean) => {
    if (pk.from === 'library') {
      const placed = assetPlacement(g, pk.asset, p)
      change((m) => {
        const next = placed.apply(m)
        if (!placed.select) return next
        return {
          ...next,
          objects: next.objects.map((o) =>
            o.id !== placed.select
              ? o
              : snapIt
                ? { ...o, rotation: placeRot }
                : { ...o, x: Math.round(p.x), y: Math.round(p.y), scale: 1, shadow: 'auto', rotation: placeRot },
          ),
        }
      })
      if (placed.select) setSel(placed.select)
      return
    }
    const o = objectFromBiome(pk.key, pk.asset, p, g.cell_px)
    const at = snapIt ? snapCell(g, p, Math.round(o.w / g.cell_px), Math.round(o.h / g.cell_px)) : p
    const placed: MapObject = { ...o, x: Math.round(at.x), y: Math.round(at.y), rotation: placeRot }
    change((m) => ({ ...m, objects: [...m.objects, placed] }))
    setSel(placed.id)
  }

  const scatterAt = (p: Pt, first: boolean) => {
    const preset = obj.preset ? PRESETS.find((x) => x.id === obj.preset) : null
    if (preset) {
      const avoid = (view?.scene?.paths ?? []).map((x) => ({ poly: flatten(x.points, x.closed), half: x.width / 2 }))
      const made = scatterPreset(p, obj.radius, preset, scatterBiome, view?.objects ?? [], g.cell_px, obj.density, Math.random, avoid, mapBounds(g))
      if (made.length) live((m) => ({ ...m, objects: [...m.objects, ...made.map((o) => ({ ...o, level_id: level }))] }), first)
      else if (first && !presetLayersIn(preset, scatterBiome).length) flash('В этом биоме нет ассетов для пресета')
      return
    }
    const pool = (scatterSet.length ? scatterSet : pick ? [pick] : []).filter((x): x is Extract<Pick, { from: 'biome' }> => x.from === 'biome')
    if (!pool.length) {
      if (first) flash('Россыпь: выберите ассеты биома (Ctrl+клик)')
      return
    }
    const made = scatter(
      p,
      obj.radius,
      obj.count,
      pool.map((x) => [x.key, x.asset]),
      g.cell_px,
      Math.random,
      mapBounds(g),
      view?.objects ?? [],
    )
    live((m) => ({ ...m, objects: [...m.objects, ...made] }), first)
  }

  const paintCell = (p: Pt, d: Extract<Drag, { kind: 'paint' }>, first: boolean) => {
    const [c, r] = cellOf(g, p)
    if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) return
    const key = `${c},${r}`
    if (d.painted.has(key)) return
    d.painted.add(key)
    live((m) => paintTerrain(m, key, brush, d.add), first)
  }

  const placeToken = (p: Pt) => {
    if (!stamp) return flash('Выберите в панели снизу, кого ставить')
    const cr = stamp.creature_id ? data?.creatures.find((x) => x.id === stamp.creature_id) : null
    const size = cr && 'snapshot' in cr ? (SIZE_CELLS[String((cr.snapshot as { size?: string })?.size ?? 'medium').toLowerCase()] ?? 1) : 1
    const at = snapCell(g, p, size, size)
    // один жетон — одно существо; уже стоит — добавляем в комнату ещё одного такого же
    if (stamp.creature_id && map.tokens.some((x) => x.creature_id === stamp.creature_id)) {
      if (!cr || !('snapshot' in cr)) return
      const base = cr as { catalog_ref?: string | null; snapshot: unknown; image_url?: string | null }
      const n = nextStampNumber(
        map.tokens.map((x) => x.label),
        stamp.label,
      )
      void addCreatures(
        roomId,
        base.catalog_ref
          ? { catalog_ref: base.catalog_ref, count: 1, on_screen_only: true }
          : ({ snapshot: base.snapshot, image_url: base.image_url ?? null, count: 1, on_screen_only: true } as Parameters<typeof addCreatures>[1]),
      ).then(
        ([made]) => {
          if (!made) return
          change((m) => ({
            ...m,
            tokens: [
              ...m.tokens,
              {
                id: uid('t'),
                creature_id: made.id,
                label: `${stamp.label} ${n}`,
                x: at.x,
                y: at.y,
                elevation_ft: 0,
                size,
                rotation: 0,
                vision_mode: 'normal',
                senses: {},
                flying: false,
                hidden: stampHidden,
                side: 'enemies',
              },
            ],
          }))
        },
        (err) => setError(errText(err)),
      )
      return
    }
    const t: MapToken = {
      id: uid('t'),
      ...(stamp.creature_id ? { creature_id: stamp.creature_id } : {}),
      ...(stamp.character_id ? { character_id: stamp.character_id } : {}),
      label: stamp.label,
      x: at.x,
      y: at.y,
      elevation_ft: 0,
      size,
      rotation: 0,
      vision_mode: 'normal',
      senses: {},
      flying: false,
      hidden: !!stamp.creature_id && stampHidden,
      side: stamp.character_id ? 'party' : 'enemies',
    }
    change((m) => ({ ...m, tokens: [...m.tokens, t] }))
  }

  /**
   * Пространство под точкой: сохранённое (scene.interiors), замкнутая стена-«помещение» или любое место,
   * замкнутое стенами (заливка; двери и окна не мешают, пролом — мешает). Нет — null.
   */
  const spaceAt = (p: Pt): SpaceTarget | null => {
    const have = interiorAt(scene, p, level)
    if (have) return { id: have.id, poly: have.points }
    const wall = roomAt(scene, p, level)
    if (wall) return { id: null, poly: flatten(wall.points, true), wallId: wall.id }
    const size = gridSize(g)
    const poly = enclosedArea(blockersOf(scene, map.walls, level), size.w + g.offset_x, size.h + g.offset_y, p)
    return poly ? { id: null, poly } : null
  }
  /**
   * Правка пространства: первая создаёт запись в scene.interiors (без крыши — только пол; пол стены-«помещения»
   * переезжает в неё), дальше — правит её. first — новая точка отмены.
   */
  const updateSpace = (t: SpaceTarget, patch: Partial<SceneInterior>, first: boolean) => {
    const id = (t.id ??= uid('room'))
    live(
      (m) =>
        withScene(m, (sc) => {
          const list = sc.interiors ?? []
          const have = list.find((r) => r.id === id)
          let walls = sc.walls_art
          let base: SceneInterior = have ?? { id, points: t.poly, light: INTERIOR_LIGHT, roof: false, level_id: level }
          const w = !have && t.wallId ? walls.find((x) => x.id === t.wallId) : null
          if (w?.floor) {
            base = { ...base, floor: w.floor, floor_tile_px: w.floor_tile_px }
            walls = walls.map((x) => (x.id === w.id ? { ...x, floor: null } : x))
          }
          const next = { ...base, ...patch }
          return { ...sc, walls_art: walls, interiors: have ? list.map((r) => (r.id === id ? next : r)) : [...list, next] }
        }),
      first,
    )
  }
  /**
   * Обставить помещение пресетом: раскладка по правилам шаблона, одной правкой (отмена — целиком).
   * replace — что поставили прошлой попыткой («ещё раз» заменяет её).
   */
  const runFill = async (poly: Pt[], seed: number, replace: string[]) => {
    const preset = ROOM_PRESETS.find((x) => x.id === obj.room) ?? ROOM_PRESETS.find((x) => x.id === fill?.preset)
    if (!preset) return
    setFill((f) => (replace.length && f ? { ...f, busy: true } : { ids: [], poly, seed, preset: preset.id, busy: true }))
    const drop = new Set(replace)
    const blocked = (view?.objects ?? [])
      .filter((o) => !drop.has(o.id) && (level == null || o.level_id == null || o.level_id === level) && pointInPolygon(o, poly))
      .map((o) => ({ x: o.x, y: o.y, w: o.w * (o.scale ?? 1), h: o.h * (o.scale ?? 1), rot: o.rotation ?? 0 }))
    const room = { poly, openings: roomOpenings(scene, poly, level, g.cell_px), blocked }
    let res: Awaited<ReturnType<typeof furnishRoom>>
    try {
      res = await furnishRoom(preset, room, g.cell_px, seed, level)
    } catch {
      res = { objects: [], missing: [] }
    }
    if (!res.objects.length) {
      setFill(replace.length ? (f) => (f ? { ...f, busy: false } : f) : null)
      flash('Не нашлось ассетов: мебель таверны — из паков библиотеки, они видны только вошедшим')
      return
    }
    const ids = res.objects.map((o) => o.id)
    change((m) => ({ ...m, objects: [...m.objects.filter((o) => !drop.has(o.id)), ...res.objects] }))
    setFill({ ids, poly, seed, preset: preset.id, busy: false })
    if (res.missing.length) {
      const RU: Record<string, string> = { bar: 'барной стойки', table: 'столов', chair: 'стульев', fireplace: 'камина' }
      flash(`В библиотеке нет ${res.missing.map((r) => RU[r] ?? r).join(', ')} — расставлено без них`)
    }
  }
  const acceptFill = () => setFill(null)
  const rejectFill = () => {
    if (!fill) return
    const drop = new Set(fill.ids)
    change((m) => ({ ...m, objects: m.objects.filter((o) => !drop.has(o.id)) }))
    setFill(null)
  }
  const retryFill = () => fill && !fill.busy && void runFill(fill.poly, fill.seed + 1 + Math.floor(Math.random() * 1000), fill.ids)

  const forgetSpace = (t: SpaceTarget) => {
    change((m) =>
      withScene(m, (sc) => ({
        ...sc,
        interiors: (sc.interiors ?? []).filter((r) => r.id !== t.id),
        walls_art: t.wallId ? sc.walls_art.map((x) => (x.id === t.wallId ? { ...x, floor: null } : x)) : sc.walls_art,
      })),
    )
    t.id = null
  }
  const spaceInfo = (t: SpaceTarget) => {
    const rec = t.id ? (scene.interiors ?? []).find((r) => r.id === t.id) : undefined
    const wall = t.wallId ? scene.walls_art.find((x) => x.id === t.wallId) : undefined
    let area = 0
    t.poly.forEach((a, i) => {
      const b = t.poly[(i + 1) % t.poly.length]
      area += a.x * b.y - b.x * a.y
    })
    return {
      rec,
      floor: rec?.floor ?? wall?.floor ?? null,
      tile: rec?.floor_tile_px ?? wall?.floor_tile_px ?? 256,
      info: {
        saved: !!rec || !!wall?.floor,
        roof: !!rec && rec.roof !== false,
        light: rec?.light ?? INTERIOR_LIGHT,
        hasFloor: !!(rec?.floor ?? wall?.floor),
        cells: Math.max(1, Math.round(Math.abs(area) / 2 / (g.cell_px * g.cell_px))),
      },
    }
  }

  const onPointer = (kind: 'down' | 'move' | 'up', p: Pt, e: React.PointerEvent): boolean | void => {
    const out = onPointerTool(kind, p, e)
    // отпустили после протяжки (стену двигали, тянули точки) — перезапечь помещения
    if (kind === 'up' && liveStart.current) {
      const base = liveStart.current
      liveStart.current = null
      setMap((m) => (m ? rebakeRooms(base, m) : m))
    }
    return out
  }

  const onPointerTool = (kind: 'down' | 'move' | 'up', p: Pt, e: React.PointerEvent): boolean | void => {
    const free = e.shiftKey
    const layered = lay.pointer(kind, p, e)
    if (layered !== undefined) {
      if (layered && kind === 'down') setSel(null)
      return layered
    }
    if (kind === 'down' && e.button === 2) {
      // ПКМ — всегда к выбору; дверь/окно — его колесо, объект — его, стена — что встроить,
      // пространство в стенах — его, иначе время и погода
      if (tool !== 'select') setTool('select')
      const op = openingAt(view.scene, p, level, tol)
      if (op) {
        setSel(op.wall.id)
        setOpenMenu({ x: e.clientX, y: e.clientY, wallId: op.wall.id, slotId: op.slot.id })
        return true
      }
      const hitObj = hitAt({ ...view, walls: [], lights: [], tokens: [], items: [], zones: [] }, p)
      if (hitObj) {
        setSel(hitObj)
        const o = view.objects.find((x) => x.id === hitObj)!
        setObjMenu({ ...wheelBeside(o, e), id: hitObj })
        if (o.image_url) overlayImage(textureUrl(o.image_url), () => setOutlineReady((n) => n + 1))
        return true
      }
      const wallHit = hitSpline(view.scene, p, tol, level)
      if (wallHit?.kind === 'wall') {
        setSel(wallHit.id)
        setWallMenu({ x: e.clientX, y: e.clientY, wallId: wallHit.id, p })
        return true
      }
      const t = spaceAt(p)
      if (t) setSpaceMenu({ x: e.clientX, y: e.clientY, t })
      else setRadial({ x: e.clientX, y: e.clientY })
      return true
    }
    // пробел или средняя кнопка — двигать карту
    if (kind === 'down' && (space.current || e.button === 1)) return false
    const d = drag.current
    if (kind === 'move')
      setHover(gameDraft || (tool === 'wall' && wallMode === 'line') ? snap(p, free) : tool === 'path' ? { x: Math.round(p.x), y: Math.round(p.y) } : p)

    // ломаные по кликам: игровая стена, зона, стена линией
    if (gameDraft || (tool === 'wall' && wallMode === 'line')) {
      if (kind === 'down') return e.button === 0
      if (kind === 'up' && e.button === 0) {
        const q = snap(p, free)
        const now = performance.now()
        const dbl = now - lastClick.current < 320
        lastClick.current = now
        if (dbl) return finishDraft()
        if (tool === 'door' || tool === 'window') {
          if (draft.length === 1) {
            if (dist(draft[0], q) > 1) change((m) => ({ ...m, walls: [...m.walls, wallOf(tool, draft[0], q)] }))
            setDraft([])
          } else setDraft([q])
          return
        }
        setDraft((dr) => (dr.length && dist(dr[dr.length - 1], q) < 1 ? dr : [...dr, q]))
      }
      return
    }
    // стена от руки, прямоугольником, кругом — протяжкой
    if (tool === 'wall') {
      if (kind === 'down') {
        if (e.button !== 0) return false
        drag.current = { kind: 'shape', raw: [wallMode === 'free' ? p : snap(p, free)] }
        return true
      }
      if (d?.kind !== 'shape') return
      const q = wallMode === 'free' ? p : snap(p, free)
      if (kind === 'move') {
        d.raw = wallMode === 'free' ? [...d.raw, q] : [d.raw[0], q]
        setHover(q)
        return
      }
      drag.current = null
      if (d.raw.length < 2 || dist(d.raw[0], d.raw[d.raw.length - 1]) < 4) return
      const sp = shapePoints(wallMode as Exclude<WallMode, 'game' | 'line'>, d.raw, 4 / k)
      const w = newWall(wallDef, wallMode as Exclude<WallMode, 'game'>, sp.points, sp.closed, level)
      change((m) => withScene(m, (s) => ({ ...s, walls_art: [...s.walls_art, w] })))
      setSel(w.id)
      return
    }
    // кисть высот: мазок протяжкой, на отпускании — в рельеф сцены
    if (tool === 'relief') {
      if (kind === 'down') {
        if (e.button !== 0) return false
        drag.current = { kind: 'relief', raw: [p], erase: e.shiftKey }
        setHover(p)
        return true
      }
      if (d?.kind !== 'relief') return
      if (kind === 'move') {
        if (dist(d.raw[d.raw.length - 1], p) >= Math.max(2, reliefBrush.radius * 0.25)) d.raw.push({ x: Math.round(p.x), y: Math.round(p.y) })
        return
      }
      drag.current = null
      const b = reliefBrush
      const stroke: ReliefStroke = {
        id: uid('rl'),
        points: d.raw.map((q) => ({ x: Math.round(q.x), y: Math.round(q.y) })),
        radius: b.radius,
        height_ft: d.erase ? 0 : b.height_ft,
        mode: d.erase ? 'set' : b.mode,
        level_id: level,
      }
      onScene((s) => ({ ...s, relief: { ...(s.relief ?? {}), strokes: [...(s.relief?.strokes ?? []), stroke] } }))
      return
    }
    // кисть воды: мазок протяжкой, на отпускании — в воду сцены (Shift или «Суша» — стереть)
    if (tool === 'water') {
      if (kind === 'down') {
        if (e.button !== 0) return false
        drag.current = { kind: 'water', raw: [p], erase: e.shiftKey || waterBrush.erase }
        setHover(p)
        return true
      }
      if (d?.kind !== 'water') return
      if (kind === 'move') {
        if (dist(d.raw[d.raw.length - 1], p) >= Math.max(2, waterBrush.radius * 0.25)) d.raw.push({ x: Math.round(p.x), y: Math.round(p.y) })
        return
      }
      drag.current = null
      const stroke: WaterStroke = {
        id: uid('wt'),
        points: d.raw.map((q) => ({ x: Math.round(q.x), y: Math.round(q.y) })),
        radius: waterBrush.radius,
        ...(d.erase ? { erase: true } : {}),
      }
      // стирать нечего — мазок суши не храним
      if (d.erase && !scene.water?.strokes?.length) return
      onScene((sc) => ({ ...sc, water: { style: 'lake', waves: 1, ...(sc.water ?? {}), strokes: [...(sc.water?.strokes ?? []), stroke] } }))
      return
    }
    // помещения: клик по помещению — выбрать, по замкнутому стенами месту — сделать помещение
    if (tool === 'room') {
      if (kind === 'down') return e.button === 0
      if (kind !== 'up' || e.button !== 0) return
      const have = interiorAt(scene, p, level)
      if (have) {
        setSelRoom(have.id === selRoom ? null : have.id)
        return
      }
      const size = gridSize(g)
      const poly = enclosedArea(blockersOf(scene, map.walls, level), size.w + g.offset_x, size.h + g.offset_y, p)
      if (!poly) {
        setSelRoom(null)
        flash('Здесь нет замкнутого пространства: стены должны сомкнуться (двери и окна не мешают, пролом — мешает)')
        return
      }
      const room: SceneInterior = { id: uid('room'), points: poly, light: roomLight, level_id: level }
      onScene((sc) => ({ ...sc, interiors: [...(sc.interiors ?? []), room] }))
      setSelRoom(room.id)
      return
    }
    // путь: клики (сглаживается) или протяжка от руки
    if (tool === 'path') {
      if (kind === 'down') {
        if (e.button !== 0) return false
        drag.current = { kind: 'path', raw: [p], down: p, free: false }
        return true
      }
      if (d?.kind !== 'path') return
      if (kind === 'move') {
        if (!d.free && dist(d.down, p) * k > 8) d.free = true
        if (d.free) d.raw.push(p)
        return
      }
      drag.current = null
      if (d.free && d.raw.length > 2) {
        const pts = shapePoints('free', d.raw, 6 / k).points
        const np = newPath(pathDef, pts, level)
        change((m) => withScene(m, (s) => ({ ...s, paths: [...s.paths, np] })))
        setSel(np.id)
        setDraft([])
        return
      }
      const now = performance.now()
      const dbl = now - lastClick.current < 320
      lastClick.current = now
      if (dbl) return finishDraft()
      const q = { x: Math.round(p.x), y: Math.round(p.y) }
      setDraft((dr) => (dr.length && dist(dr[dr.length - 1], q) < 2 ? dr : [...dr, q]))
      return
    }
    if (tool === 'object' && obj.room) {
      if (kind === 'move') {
        // помещение под курсором: заливку считаем не на каждое движение (дорого на больших картах)
        if (roomHover && pointInPolygon(p, roomHover)) return
        const now = performance.now()
        const pr = roomProbe.current
        if (pr && now - pr.t < 90 && dist(pr.p, p) < g.cell_px * 0.5) return
        roomProbe.current = { p, t: now }
        setRoomHover(spaceAt(p)?.poly ?? null)
        return
      }
      if (kind === 'down') return e.button === 0
      if (kind === 'up' && e.button === 0) {
        const t = spaceAt(p)
        if (!t) return flash('Здесь нет помещения: наведите внутрь замкнутых стен')
        void runFill(t.poly, Math.floor(Math.random() * 1e9), [])
      }
      return
    }
    if (tool === 'object') {
      if (kind === 'down') {
        if (e.button !== 0) return false
        if (obj.scatter) {
          drag.current = { kind: 'scatter', last: p }
          scatterAt(p, true)
          return true
        }
        if (!pick) {
          flash('Выберите ассет в панели снизу')
          return true
        }
        placePick(pick, p, obj.snap !== free)
        return true
      }
      if (d?.kind === 'scatter') {
        if (kind === 'move' && dist(d.last, p) >= obj.radius * (obj.preset ? 0.5 : 1)) {
          d.last = p
          scatterAt(p, false)
        }
        if (kind === 'up') drag.current = null
      }
      return
    }
    if (tool === 'rules') {
      if (kind === 'down') {
        if (e.button !== 0) return false
        const [c, r] = cellOf(g, p)
        const dd: Drag = {
          kind: 'paint',
          painted: new Set(),
          add: brush === 'up' || brush === 'down' ? true : !(map.terrain?.[brush] ?? []).includes(`${c},${r}`),
        }
        drag.current = dd
        paintCell(p, dd, true)
        return true
      }
      if (d?.kind === 'paint' && kind === 'move') paintCell(p, d, false)
      if (kind === 'up') drag.current = null
      return
    }
    if (tool === 'light' || tool === 'item' || tool === 'token') {
      if (kind === 'down') return e.button === 0
      if (kind !== 'up' || e.button !== 0) return
      if (tool === 'token') return placeToken(p)
      if (tool === 'light') {
        const l: MapLight = {
          id: uid('l'),
          x: Math.round(p.x),
          y: Math.round(p.y),
          elevation_ft: 5,
          bright_ft: 20,
          dim_ft: 20,
          color: '#ffd27a',
          angle: 360,
          rotation: 0,
          flicker: true,
          enabled: true,
        }
        change((m) => ({ ...m, lights: [...m.lights, l] }))
        setSel(l.id)
      } else {
        const chest = view.objects.find((o) => o.container && Math.abs(p.x - o.x) <= o.w / 2 && Math.abs(p.y - o.y) <= o.h / 2)
        const it: MapItem = {
          id: uid('i'),
          name: 'Находка',
          x: Math.round(p.x),
          y: Math.round(p.y),
          hidden: false,
          ...(chest ? { container_object_id: chest.id } : {}),
        }
        change((m) => ({ ...m, items: [...m.items, it] }))
        setSel(it.id)
      }
      setTool('select')
      setInspect(true)
      return
    }
    if (tool !== 'select') return

    // ---- выбор
    if (box) {
      if (kind === 'move') setBox({ ...box, b: p })
      if (kind === 'up') {
        // стены, собранные сервером из стен-сплайнов, выбираются через свой сплайн
        const ids = expandGroups(map, [
          ...idsInBox({ ...view, walls: view.walls.filter((w) => !w.source_id) }, box.a, p),
          ...splinesInBox(view.scene, box.a, p),
        ])
        // щелчок без протяжки по пустому — просто снять выбор
        const tiny = dist(box.a, p) * k < 4
        setPicked((cur) =>
          tiny
            ? box.mode === 'set'
              ? []
              : cur
            : box.mode === 'set'
              ? ids
              : box.mode === 'add'
                ? [...new Set([...cur, ...ids])]
                : cur.filter((x) => !ids.includes(x)),
        )
        setBox(null)
      }
      return
    }
    if (kind === 'down') {
      if (e.button !== 0) return false
      // кольца выбранного света: тянуть яркий и тусклый радиус
      const lit = sel ? view.lights.find((l) => l.id === sel) : undefined
      const ring = lit ? ringAt(lit, p, map.grid.cell_px / map.grid.feet_per_cell, tol * 1.5) : null
      if (lit && ring) {
        drag.current = { kind: 'ring', id: lit.id, ring, moved: false }
        return true
      }
      // точки выбранного сплайна
      if (selSpline) {
        const x = splineOf(scene, selSpline)
        const hit = x ? hitPoint(x.points, p, tol) : null
        if (x && hit && hit.part === 'pt' && (e.ctrlKey || e.metaKey)) {
          if (x.points.length > 2) change((m) => updateSpline(m, selSpline, (y) => ({ ...y, points: deletePoint(y.points, hit.i) })))
          return true
        }
        if (x && hit) {
          drag.current = { kind: 'point', ref: selSpline, hit, moved: false }
          return true
        }
        if (x && e.altKey) {
          const ins = insertPoint(x.points, x.closed, p)
          change((m) => updateSpline(m, selSpline, (y) => ({ ...y, points: ins.points })))
          drag.current = { kind: 'point', ref: selSpline, hit: { i: ins.index, part: 'pt' }, moved: true }
          return true
        }
      }
      // ручка поворота выбранного объекта
      const ob = sel ? view.objects.find((o) => o.id === sel) : undefined
      if (ob && dist(rotateHandleOf(ob, 24 / zoomK).handle, p) <= 10 / zoomK) {
        drag.current = { kind: 'rotate', id: ob.id, moved: false }
        return true
      }
      // ручки размера по углам: пропорционально, с Alt — ширина и высота отдельно
      if (ob && picked.length === 1 && cornerHandlesOf(ob).some((c) => dist(c, p) <= 9 / zoomK)) {
        drag.current = { kind: 'resize', id: ob.id, moved: false, start: ob, from: p }
        return true
      }
      // дверь или окно: держать и тянуть — вдоль стены, щелчок — выбрать стену
      const op = openingAt(view.scene, p, level, tol)
      if (op) {
        drag.current = { kind: 'opening', wallId: op.wall.id, slotId: op.slot.id, moved: false, from: p }
        return true
      }
      // пересечения стен: плюс — вернуть вырезанный кусок, красный кусок — убрать
      const piece: WallPiece | null = cuts ? (plusAt(cuts, p, plusR) ?? pieceAt(cuts, p, 4 / zoomK)) : null
      if (cuts && piece) {
        const restore = !!piece.cutId
        // наложенные стены на одной линии — вместе
        drag.current = { kind: 'cut', pieces: withTwins(cuts, piece, restore), restore, wallId: piece.wallId, from: p }
        return true
      }
      // стены из сплайнов выбираются через свою стену-сплайн; зоны — последними, после путей и стен
      const things = { ...view, walls: view.walls.filter((w) => !w.source_id), zones: [] }
      const id =
        hitAt(things, p) ?? hitSpline(view.scene, p, tol, level)?.id ?? hitAt({ ...view, walls: [], objects: [], lights: [], tokens: [], items: [] }, p)
      // пусто под курсором — рамка выбора: Shift добавляет, Alt убирает
      if (!id) {
        setBox({ a: p, b: p, mode: e.shiftKey ? 'add' : e.altKey ? 'sub' : 'set' })
        return true
      }
      // двойной клик по выбранному — окно свойств
      const now = performance.now()
      if (lastPick.current?.id === id && now - lastPick.current.t < 350) setInspect(true)
      lastPick.current = { id, t: now }
      toggle.current = e.shiftKey ? { id, from: p } : null
      const already = picked.includes(id)
      const next = e.shiftKey || already ? picked : expandGroups(map, [id])
      if (!e.shiftKey && !already) setPicked(next)
      const moving = (e.shiftKey ? [...new Set([...next, id])] : next).filter((x) => !map.walls.some((w) => w.id === x) && !map.zones.some((z) => z.id === x))
      drag.current = moving.length ? { kind: 'move', ids: moving, last: p, from: p, moved: false } : null
      return true
    }
    if (kind === 'move' && d?.kind === 'opening') {
      if (!d.moved && dist(d.from, p) * k < 3) return
      const first = !d.moved
      d.moved = true
      const reach = g ? g.cell_px * 1.5 : 60
      live(
        (m) =>
          withScene(m, (sc) => {
            const r = moveOpening(sc, d.wallId, d.slotId, p, level, reach)
            d.wallId = r.wallId
            return r.scene
          }),
        first,
      )
      return
    }
    if (kind === 'up' && d?.kind === 'opening') {
      drag.current = null
      if (!d.moved) {
        setSel(d.wallId)
        setPicked([d.wallId])
      }
      return
    }
    if (kind === 'move' && d?.kind === 'ring') {
      const first = !d.moved
      d.moved = true
      const ppf = map.grid.cell_px / map.grid.feet_per_cell
      live((m) => ({ ...m, lights: m.lights.map((l) => (l.id === d.id ? { ...l, ...dragRing(l, d.ring, dist(l, p) / ppf, !free) } : l)) }), first)
      return
    }
    if (kind === 'move' && d?.kind === 'cut') {
      // потянули кусок — это не вырезание, а перенос стены
      if (d.restore || dist(d.from, p) * k < 3) return
      const ids = expandGroups(map, [d.wallId])
      setPicked(ids)
      drag.current = { kind: 'move', ids, last: d.from, from: d.from, moved: false }
      return
    }
    if (kind === 'up' && d?.kind === 'cut') {
      drag.current = null
      if (dist(d.from, p) * k < 3) change((m) => withScene(m, (s) => ({ ...s, walls_art: applyPieces(s.walls_art, d.pieces, d.restore) })))
      return
    }
    if (kind === 'move' && d?.kind === 'resize') {
      const first = !d.moved
      d.moved = true
      live(
        (m) => ({ ...m, objects: m.objects.map((o) => (o.id === d.id ? { ...o, ...resizeAt(o, d.start, d.from, p, e.altKey, free ? 0 : 0.05) } : o)) }),
        first,
      )
      return
    }
    if (kind === 'move' && d?.kind === 'rotate') {
      const first = !d.moved
      d.moved = true
      live((m) => ({ ...m, objects: m.objects.map((o) => (o.id === d.id ? { ...o, rotation: rotationAt(o, p, free ? 0 : 15) } : o)) }), first)
      return
    }
    if (kind === 'move' && d?.kind === 'point') {
      const first = !d.moved
      d.moved = true
      const q = free ? p : { x: Math.round(p.x), y: Math.round(p.y) }
      live((m) => updateSpline(m, d.ref, (y) => ({ ...y, points: dragPoint(y.points, d.hit, q, !e.altKey) })), first)
      return
    }
    if (kind === 'move' && d?.kind === 'move') {
      if (!d.moved && dist(d.from, p) * k < 3) return
      const first = !d.moved
      d.moved = true
      const dx = Math.round(p.x - d.last.x)
      const dy = Math.round(p.y - d.last.y)
      if (!dx && !dy) return
      d.last = { x: d.last.x + dx, y: d.last.y + dy }
      live((m) => moveSelection(m, d.ids, dx, dy), first)
      return
    }
    if (kind === 'up') {
      if (toggle.current && dist(toggle.current.from, p) * k < 3) {
        const tg = toggle.current
        setPicked((cur) => expandGroups(map, toggleId(cur, tg.id)))
      }
      toggle.current = null
      drag.current = null
    }
  }

  const onDrop = (e: RDragEvent) => {
    if (lay.drop(e)) return
    const raw = e.dataTransfer.getData(SCENE_ASSET_MIME)
    if (!raw || !canvas.current) return
    e.preventDefault()
    try {
      placePick(JSON.parse(raw) as Pick, canvas.current.toMap(e.clientX, e.clientY), obj.snap !== e.shiftKey)
    } catch {
      /* чужое перетаскивание */
    }
  }

  const selWall = map.walls.find((w) => w.id === sel)
  const selLight = map.lights.find((l) => l.id === sel)
  const selToken = map.tokens.find((t) => t.id === sel)
  const selObj = map.objects.find((o) => o.id === sel)
  const selItem = map.items.find((i) => i.id === sel)
  const selZone = map.zones.find((z) => z.id === sel)
  const selArt = selSpline?.kind === 'wall' ? scene.walls_art.find((x) => x.id === sel) : undefined
  const selPath = selSpline?.kind === 'path' ? scene.paths.find((x) => x.id === sel) : undefined
  const remove = (id: string) => removeMany([id])
  const setWall = (patch: Partial<MapWall>) => change((m) => ({ ...m, walls: m.walls.map((w) => (w.id === sel ? { ...w, ...patch } : w)) }))
  const setLight = (patch: Partial<MapLight>) => change((m) => ({ ...m, lights: m.lights.map((l) => (l.id === sel ? { ...l, ...patch } : l)) }))
  const setToken = (patch: Partial<MapToken>) => change((m) => ({ ...m, tokens: m.tokens.map((t) => (t.id === sel ? { ...t, ...patch } : t)) }))
  const setObject = (id: string, patch: Partial<MapObject>) => change((m) => ({ ...m, objects: m.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)) }))
  const onScene = (fn: (s: MapScene) => MapScene) => change((m) => withScene(m, fn))
  const selOb = tool === 'select' && sel && picked.length === 1 ? view.objects.find((o) => o.id === sel) : undefined
  const tip =
    toolTip(tool, wallMode) ??
    (tool === 'select' && !picked.length
      ? 'Клик — выбрать, протяжка по пустому — рамкой (Shift — добавить, Alt — убрать), Ctrl+A — всё, пробел — двигать карту'
      : selOb
        ? 'Углы рамки — размер (Alt — растянуть по осям, Shift — без шага), кружок — поворот, Alt+колёсико — поворот на 15°'
        : null)
  const ringHot = !!(selLight && hover && ringAt(selLight, hover, g.cell_px / g.feet_per_cell, tol * 1.5))
  const resizeHot = !!(selOb && hover && cornerHandlesOf(selOb).some((c) => dist(c, hover) <= 9 / zoomK))
  const one = picked.length === 1
  /** окно свойств: по запросу для выбранного; метки и звуки — сразу */
  const layerProps = !!(lay.note || lay.sound || lay.pendingSound)
  const propsWin = (inspect && one) || layerProps
  const selName = one && sel ? selObj?.name || selToken?.label || selItem?.name || selZone?.name || null : null
  const selKind = one && sel ? selKindOf(map, sel) : null
  const kindTitle = selKind ? SEL_KINDS.find((x) => x.id === selKind)!.label : 'Свойства'
  const editing = !eyes
  const bottom = !editing ? null : tool === 'select' ? (
    picked.length > 0 && (
      <SelectionBar
        map={map}
        picked={picked}
        setPicked={setPicked}
        change={change}
        onProps={() => setInspect((v) => !v)}
        propsOpen={propsWin}
        onDuplicate={duplicate}
        onRemove={() => removeMany(picked)}
        name={
          selName
            ? `${kindTitle.replace(/ы$|и$/, '')}: ${selName}`
            : selKind
              ? selKind === 'walls'
                ? 'Стена'
                : selKind === 'paths'
                  ? 'Путь'
                  : selKind === 'lights'
                    ? 'Свет'
                    : selKind === 'zones'
                      ? 'Зона'
                      : kindTitle
              : null
        }
      />
    )
  ) : tool === 'object' ? (
    <ObjectDock
      obj={obj}
      setObj={setObj}
      biome={scatterBiome}
      ownCount={scatterSet.length}
      assets={<AssetBrowser biome={biome} picked={pick} onPick={setPick} scatterSet={scatterSet} onScatter={setScatterSet} />}
    />
  ) : tool === 'wall' ? (
    <WallDock mode={wallMode} setMode={setWallMode} wall={wallDef} setWall={setWallDef} biome={biome} />
  ) : tool === 'path' ? (
    <PathDock path={pathDef} setPath={setPathDef} biome={biome} />
  ) : tool === 'relief' ? (
    <ReliefDock
      brush={reliefBrush}
      setBrush={setReliefBrush}
      cliff={scene.relief?.cliff}
      setCliff={(v) => onScene((s) => ({ ...s, relief: { strokes: [], ...(s.relief ?? {}), cliff: v } }))}
      face={scene.relief?.face}
      setFace={(v) => onScene((s) => ({ ...s, relief: { strokes: [], ...(s.relief ?? {}), face: v } }))}
      bridge={scene.relief?.bridge}
      setBridge={(v) => onScene((s) => ({ ...s, relief: { strokes: [], ...(s.relief ?? {}), bridge: v } }))}
      stairs={scene.relief?.stairs}
      setStairs={(v) => onScene((s) => ({ ...s, relief: { strokes: [], ...(s.relief ?? {}), stairs: v } }))}
    />
  ) : tool === 'water' ? (
    <WaterDock
      brush={waterBrush}
      setBrush={setWaterBrush}
      style={scene.water?.style ?? 'lake'}
      setStyle={(v) => onScene((s) => ({ ...s, water: { strokes: [], waves: 1, ...(s.water ?? {}), style: v } }))}
      waves={scene.water?.waves ?? 1}
      setWaves={(v) => onScene((s) => ({ ...s, water: { strokes: [], style: 'lake', ...(s.water ?? {}), waves: v } }))}
      rocks={scene.water?.rocks ?? DEFAULT_ROCKS}
      setRocks={(v) => onScene((s) => ({ ...s, water: { strokes: [], style: 'lake', ...(s.water ?? {}), rocks: v } }))}
    />
  ) : tool === 'room' ? (
    (() => {
      const cur = (scene.interiors ?? []).find((r) => r.id === selRoom) ?? null
      return (
        <RoomDock
          count={scene.interiors?.length ?? 0}
          selected={cur}
          light={cur ? cur.light : roomLight}
          setLight={(v) =>
            cur ? onScene((s) => ({ ...s, interiors: (s.interiors ?? []).map((r) => (r.id === cur.id ? { ...r, light: v } : r)) })) : setRoomLight(v)
          }
          onRemove={() => {
            onScene((s) => ({ ...s, interiors: (s.interiors ?? []).filter((r) => r.id !== selRoom) }))
            setSelRoom(null)
          }}
        />
      )
    })()
  ) : tool === 'rules' ? (
    <RulesDock brush={brush} setBrush={setBrush} />
  ) : tool === 'token' ? (
    <TokenDock>
      <StampPanel data={data} stamp={stamp} setStamp={setStamp} stampHidden={stampHidden} setStampHidden={setStampHidden} flash={flash} />
    </TokenDock>
  ) : null

  return (
    <div className="se-shell" data-tour="map-editor" role="dialog" aria-label={`Редактор карты: ${map.name}`}>
      <header className="se-head">
        <input
          key={map.name}
          className="se-name"
          defaultValue={map.name}
          aria-label="Название карты"
          onBlur={(e) => e.target.value.trim() && e.target.value !== map.name && void patchProps({ name: e.target.value.trim() })}
        />
        <span className={`se-state is-${state}`}>{STATE_RU[state]}</span>
        {!map.scene && (
          <button
            type="button"
            className="se-bbtn is-accent"
            onClick={() => void enableScene()}
            title="Земля биома, пути, стены-сплайны, свет; картинка карты останется слоем"
          >
            <Sparkles aria-hidden="true" /> Живая сцена
          </button>
        )}
        <span className="se-head-gap" />
        <div className="se-head-group">
          <button
            type="button"
            className="se-bbtn is-icon"
            onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))}
            aria-label="Отменить"
            title="Отменить (Ctrl+Z)"
          >
            <Undo2 aria-hidden="true" />
          </button>
          <button
            type="button"
            className="se-bbtn is-icon"
            onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true }))}
            aria-label="Повторить"
            title="Повторить (Ctrl+Shift+Z)"
          >
            <Redo2 aria-hidden="true" />
          </button>
          <button
            type="button"
            className="se-bbtn is-icon"
            disabled={state === 'saved' || state === 'saving'}
            onClick={() => void save()}
            aria-label="Сохранить"
            title="Сохранить сейчас"
          >
            <Save aria-hidden="true" />
          </button>
        </div>
        <div className="se-head-group">
          <button
            type="button"
            className={`se-bbtn is-icon${showList ? ' is-on' : ''}`}
            aria-pressed={showList}
            onClick={() => setShowList((v) => !v)}
            aria-label="Список объектов"
            title="Список объектов"
            data-tour="map-editor-list"
          >
            <List aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`se-bbtn${mapWin ? ' is-on' : ''}`}
            aria-pressed={mapWin}
            onClick={() => setMapWin((v) => !v)}
            title="Фон, сетка, свет и туман, погода, правила, этажи, сценарий"
          >
            <ScrollText aria-hidden="true" /> Карта
          </button>
        </div>
        <button
          type="button"
          className="se-bbtn is-icon"
          onClick={async () => {
            await save()
            onClose()
          }}
          aria-label="Закрыть редактор"
          title="Сохранить и закрыть"
        >
          <X aria-hidden="true" />
        </button>
      </header>

      <Toolbar tool={tool} setTool={setTool} />

      <div className="se-canvas" onDragOver={(e) => (e.dataTransfer.types.includes(SCENE_ASSET_MIME) ? e.preventDefault() : lay.dragOver(e))} onDrop={onDrop}>
        {radial && (
          <RadialMenu
            at={radial}
            minute={dayPreview ?? cal?.minute ?? null}
            period={dayPreview == null ? cal?.period : undefined}
            onMinute={setDayPreview}
            onCommit={(m) =>
              void setMinute(m).catch((err) => {
                setDayPreview(null)
                setError(err instanceof Error ? err.message : 'Не удалось поменять время')
              })
            }
            weather={weatherPreview ?? map.weather}
            onWeather={(w, commit) => {
              setWeatherPreview(w)
              if (commit) void patchProps({ weather: w }).finally(() => setWeatherPreview(null))
            }}
            onClose={() => setRadial(null)}
          />
        )}
        {wallMenu && (
          <WallWheel
            at={wallMenu}
            onAdd={(kind) => {
              const { wallId, p } = wallMenu
              const width = g ? (g.cell_px / g.feet_per_cell) * 5 : 50
              const id = uid('door')
              const sc = scene && addOpening(scene, wallId, p, kind, width, id)
              setWallMenu(null)
              if (!sc) return flash('Здесь не помещается: мало прямой стены или мешает другой проём')
              change((m) => withScene(m, () => sc))
              if (kind === 'gap') return
              setOpenMenu({ x: wallMenu.x, y: wallMenu.y, wallId, slotId: id })
              // настоящая дверь/окно из библиотеки, если есть (без новой точки отмены)
              void defaultPortal(kind).then(
                (asset) =>
                  asset &&
                  live(
                    (m) =>
                      withScene(m, (x) => {
                        const w = x.walls_art.find((y) => y.doors.some((d) => d.id === id))
                        return w ? patchOpening(x, w.id, id, { asset }) : x
                      }),
                    false,
                  ),
              )
            }}
            onProps={() => {
              setSel(wallMenu.wallId)
              setPicked([wallMenu.wallId])
              setInspect(true)
              setWallMenu(null)
            }}
            onClose={() => setWallMenu(null)}
          />
        )}
        {openMenu &&
          (() => {
            const w = scene?.walls_art.find((x) => x.id === openMenu.wallId)
            const slot = w?.doors.find((x) => x.id === openMenu.slotId)
            if (!w || !slot) return null
            return (
              <OpeningWheel
                at={openMenu}
                slot={slot}
                onPatch={(patch) => change((m) => withScene(m, (sc) => patchOpening(sc, w.id, slot.id, patch)))}
                onRemove={() => {
                  change((m) => withScene(m, (sc) => removeOpening(sc, w.id, slot.id)))
                  setOpenMenu(null)
                }}
                onLibrary={() => {
                  setPortalPop(openMenu)
                  setOpenMenu(null)
                }}
                onClose={() => setOpenMenu(null)}
              />
            )
          })()}
        {portalPop &&
          (() => {
            const w = scene?.walls_art.find((x) => x.id === portalPop.wallId)
            const slot = w?.doors.find((x) => x.id === portalPop.slotId)
            if (!w || !slot || slot.kind === 'gap') return null
            return (
              <PortalPicker
                at={portalPop}
                kind={slot.kind}
                value={slot.asset}
                onPick={(asset) => change((m) => withScene(m, (sc) => patchOpening(sc, w.id, slot.id, { asset })))}
                onBack={() => {
                  setOpenMenu(portalPop)
                  setPortalPop(null)
                }}
                onClose={() => setPortalPop(null)}
              />
            )
          })()}
        {objMenu &&
          (() => {
            const o = map.objects.find((x) => x.id === objMenu.id)
            if (!o) return null
            return (
              <ObjectWheel
                key={o.id}
                at={objMenu}
                obj={o}
                plant={isPlant(`${o.name} ${o.biome_key ?? ''}`)}
                onPatch={(patch, first) => live((m) => ({ ...m, objects: m.objects.map((x) => (x.id === o.id ? { ...x, ...patch } : x)) }), first)}
                onUp={() => change((m) => bringUp(m, o.id))}
                onDown={() => change((m) => sendDown(m, o.id))}
                onProps={() => {
                  setInspect(true)
                  setObjMenu(null)
                }}
                onClose={() => setObjMenu(null)}
              />
            )
          })()}
        {fill && (
          <RoomFillBar
            canvas={canvas}
            poly={fill.poly}
            label={`${ROOM_PRESETS.find((x) => x.id === fill.preset)?.label ?? 'Обстановка'} · ${fill.ids.length}`}
            busy={fill.busy}
            onAccept={acceptFill}
            onReject={rejectFill}
            onRetry={retryFill}
          />
        )}
        {spaceMenu &&
          (() => {
            const { t } = spaceMenu
            const { info } = spaceInfo(t)
            return (
              <SpaceWheel
                at={spaceMenu}
                info={info}
                onFloor={() => {
                  tileDrag.current = true
                  setFloorPop({ x: spaceMenu.x, y: spaceMenu.y, t })
                  setSpaceMenu(null)
                }}
                onRoof={(v) => updateSpace(t, v ? { roof: true, light: spaceInfo(t).rec?.light ?? INTERIOR_LIGHT } : { roof: false }, true)}
                onLight={(v, first) => updateSpace(t, { roof: true, light: v }, first)}
                onWeather={() => {
                  setRadial({ x: spaceMenu.x, y: spaceMenu.y })
                  setSpaceMenu(null)
                }}
                onForget={() => {
                  forgetSpace(t)
                  setSpaceMenu(null)
                }}
                onClose={() => setSpaceMenu(null)}
              />
            )
          })()}
        {floorPop &&
          (() => {
            const { t } = floorPop
            const cur = spaceInfo(t)
            return (
              <FloorPicker
                at={floorPop}
                value={cur.floor}
                tile={cur.tile}
                onPick={(v) => updateSpace(t, { floor: v }, true)}
                onTile={(v) => {
                  updateSpace(t, { floor_tile_px: v }, tileDrag.current)
                  tileDrag.current = false
                }}
                onClose={() => setFloorPop(null)}
                onRadial={() => {
                  setSpaceMenu({ x: floorPop.x, y: floorPop.y, t })
                  setFloorPop(null)
                }}
              />
            )
          })()}
        {(map.levels?.length ?? 0) > 0 && <LevelSwitcher levels={map.levels ?? []} level={level} onLevel={setLevel} />}
        <MapCanvas
          ref={canvas}
          map={view}
          viewer={viewer}
          artOf={artOf}
          overlays={eyes ? { ...overlays, notes: lay.overlays.notes, drawings: lay.overlays.drawings } : { ...overlays, ...lay.overlays }}
          onPointer={onPointer}
          onWheelTool={onWheelTool}
          className={
            tool === 'select' || tool === 'world' ? (resizeHot || drag.current?.kind === 'resize' ? 'is-resize' : ringHot ? 'is-ring' : '') : 'is-drawing'
          }
        />
        {(error || note) && (
          <p className="se-note" role="alert">
            {error ?? note}
          </p>
        )}
        {tip && <p className="se-tip">{tip}</p>}
        {!map.scene && ART_ONLY.has(tool) && (
          <p className="se-tip is-warn">Карта из картинки — включите «Живую сцену» в шапке, чтобы рисовать землю, пути и стены.</p>
        )}
        {bottom}

        {showList && (
          <SeWindow title="Объекты сцены" side="left" width={320} onClose={() => setShowList(false)}>
            <PlaceablesPanel
              map={map}
              picked={picked}
              setPicked={setPicked}
              change={change}
              onCenter={(p) => canvas.current?.panTo(p)}
              onOpen={(id) => {
                setPicked([id])
                setTool('select')
                setInspect(true)
              }}
              onClose={() => setShowList(false)}
            />
          </SeWindow>
        )}

        {propsWin && (
          <SeWindow
            title={
              selName ??
              (layerProps
                ? lay.note
                  ? 'Метка'
                  : 'Звук'
                : selKind === 'walls'
                  ? 'Стена'
                  : selKind === 'paths'
                    ? 'Путь'
                    : selKind === 'lights'
                      ? 'Свет'
                      : selKind === 'zones'
                        ? 'Зона'
                        : kindTitle)
            }
            onClose={() => (lay.pendingSound ? lay.cancelSound() : layerProps ? lay.clear() : setInspect(false))}
          >
            <div className="me-props se-inspect">
              {selArt && (
                <WallArtProps
                  key={selArt.id}
                  wall={selArt}
                  biome={biome}
                  levels={map.levels ?? []}
                  onRemove={() => remove(selArt.id)}
                  onChange={(patch) => change((m) => updateSpline(m, { kind: 'wall', id: selArt.id }, (x) => ({ ...x, ...patch }) as SceneWall))}
                />
              )}
              {selPath && (
                <PathProps
                  key={selPath.id}
                  path={selPath}
                  biome={biome}
                  levels={map.levels ?? []}
                  onRemove={() => remove(selPath.id)}
                  onChange={(patch) => change((m) => updateSpline(m, { kind: 'path', id: selPath.id }, (x) => ({ ...x, ...patch }) as ScenePath))}
                />
              )}
              {selWall && <WallProps wall={selWall} setWall={setWall} remove={remove} />}
              {selWall?.source_id && <p className="se-hint">Эта стена собрана из стены-сплайна: её форма и правила меняются там.</p>}
              {selLight && <LightProps light={selLight} setLight={setLight} remove={remove} tokens={map.tokens} />}
              {selToken && <TokenProps token={selToken} setToken={setToken} remove={remove} />}
              {selObj && <ObjectArtFields obj={selObj} onChange={(patch) => setObject(selObj.id, patch)} />}
              {selObj && <ObjectLightFields obj={selObj} onChange={(light) => setObject(selObj.id, { light })} />}
              {selObj && (
                <ObjectProps key={selObj.id} obj={selObj} map={map} onChange={(patch) => setObject(selObj.id, patch)} onRemove={() => remove(selObj.id)} />
              )}
              {selItem && (
                <ItemProps
                  item={selItem}
                  map={map}
                  onChange={(patch) => change((m) => ({ ...m, items: m.items.map((i) => (i.id === selItem.id ? { ...i, ...patch } : i)) }))}
                  onRemove={() => remove(selItem.id)}
                />
              )}
              {(selWall || selLight || selObj || selItem || selZone) && (
                <LevelField
                  levels={map.levels ?? []}
                  value={(selWall ?? selLight ?? selObj ?? selItem ?? selZone)?.level_id}
                  onChange={(id) => change((m) => setLevelOf(m, sel, id))}
                  stairs={selZone?.stairs_to}
                  onStairs={
                    selZone ? (id) => change((m) => ({ ...m, zones: m.zones.map((z) => (z.id === selZone.id ? { ...z, stairs_to: id } : z)) })) : undefined
                  }
                />
              )}
              {selZone && (
                <ZoneProps
                  key={selZone.id}
                  zone={selZone}
                  map={map}
                  onChange={(patch) => change((m) => ({ ...m, zones: m.zones.map((z) => (z.id === selZone.id ? { ...z, ...patch } : z)) }))}
                  onRemove={() => remove(selZone.id)}
                />
              )}
              {lay.note && (
                <LevelField levels={map.levels ?? []} value={lay.note.level_id} onChange={(id) => lay.note && lay.setNote(lay.note, { level_id: id })} />
              )}
              {lay.sound && (
                <LevelField levels={map.levels ?? []} value={lay.sound.level_id} onChange={(id) => lay.sound && lay.setSound(lay.sound, { level_id: id })} />
              )}
              {lay.note && (
                <NoteProps
                  key={lay.note.id}
                  roomId={roomId}
                  note={lay.note}
                  onChange={(patch) => lay.note && lay.setNote(lay.note, patch)}
                  onRemove={() => lay.note && lay.removeNote(lay.note)}
                />
              )}
              {lay.sound && (
                <SoundProps
                  key={lay.sound.id}
                  sound={lay.sound}
                  onChange={(patch) => lay.sound && lay.setSound(lay.sound, patch)}
                  onRemove={() => lay.sound && lay.removeSound(lay.sound)}
                />
              )}
              {lay.pendingSound && <NewSoundProps onPick={(body) => void lay.addSound(body)} onCancel={lay.cancelSound} />}
            </div>
          </SeWindow>
        )}

        {tool === 'world' && editing && (
          <SeWindow title="Мир и биом" onClose={() => setTool('select')} width={360}>
            <div className="me-props se-inspect">
              <WorldPanel
                scene={scene}
                biome={biome}
                onScene={onScene}
                onBiome={(set, keepWorld) => change((m) => swapBiome(m, set, keepWorld))}
                flash={flash}
              />
            </div>
          </SeWindow>
        )}

        {mapWin && (
          <SeWindow title="Настройки карты" onClose={() => setMapWin(false)} width={380} side={propsWin || tool === 'world' ? 'left' : 'right'}>
            <div className="me-props se-inspect">
              <nav className="me-tabs is-top">
                {(
                  [
                    ['map', 'Карта'],
                    ['levels', `Этажи${map.levels?.length ? ` · ${map.levels.length}` : ''}`],
                    [
                      'script',
                      `Сценарий${(map.triggers?.length ?? 0) + (map.spawns?.length ?? 0) ? ` · ${(map.triggers?.length ?? 0) + (map.spawns?.length ?? 0)}` : ''}`,
                    ],
                  ] as const
                ).map(([id, label]) => (
                  <button key={id} type="button" className={side === id ? 'is-on' : ''} aria-pressed={side === id} onClick={() => setSide(id)}>
                    {label}
                  </button>
                ))}
              </nav>
              {side === 'levels' ? (
                <LevelsPanel
                  map={map}
                  current={level}
                  onCurrent={setLevel}
                  flash={flash}
                  onLevels={(levels, removed) => {
                    void patchProps({ levels }).then(() => {
                      if (removed) change((m) => pruneLevels(m))
                    })
                  }}
                />
              ) : (
                <SidePanel
                  tabs={false}
                  map={map}
                  roomId={roomId}
                  mapId={mapId}
                  side={side}
                  setSide={setSide}
                  eyes={eyes}
                  setEyes={setEyes}
                  creatureRefs={creatureRefs}
                  change={change}
                  save={save}
                  patchProps={patchProps}
                  flash={flash}
                  setError={setError}
                />
              )}
            </div>
          </SeWindow>
        )}
      </div>
    </div>
  )
}
