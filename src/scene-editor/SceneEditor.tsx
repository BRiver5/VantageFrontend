/**
 * Редактор сцены (мастер, компьютер) — вместо старого конструктора. Карта рисуется живьём (WebGL-сцена
 * под MapCanvas): земля биома, пути с мостами и лестницами, объекты с тенями и ветром, стены-сплайны
 * с декором, мировой свет. Игровое (двери, окна, свет, жетоны, зоны, находки, метки, звуки, правила
 * местности, этажи, сценарий) — теми же формами, что и раньше.
 *
 * Правки копятся локально со стеком отмены и раз в пару секунд уходят на сервер (useMapDoc): пакет /edit,
 * рельеф и сцена — PATCH. Игровые стены из стен-сплайнов собирает сервер.
 *
 * Внизу: настройки инструмента (слева), инструменты (по центру), ассеты (справа, у «Объектов»).
 * Справа — свойства выбранного, без выбора — этажи и настройки карты.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent as RDragEvent } from 'react'
import { List, Redo2, Save, Sparkles, Undo2, X } from 'lucide-react'
import { parsePortrait } from '../characters/portrait'
import { addCreatures } from '../rooms/roomsApi'
import { useRoom } from '../rooms/RoomProvider'
import { creatureArt, creatureName } from '../rooms/table/parts'
import { cellOf, dist, snapToCorner } from '../maps/geometry'
import { LevelSwitcher } from '../maps/LevelSwitcher'
import { mapOnLevel, pruneLevels, setLevelOf, stampLevel } from '../maps/levels'
import { MapCanvas, type MapCanvasHandle } from '../maps/MapCanvas'
import { useLayerEditor } from '../maps/layers/useLayerEditor'
import { NoteProps } from '../maps/notes/NoteProps'
import type { SceneEditOverlay } from '../maps/render/types'
import { NewSoundProps, SoundProps } from '../maps/sounds/SoundProps'
import type { BattleMap, MapItem, MapLight, MapObject, MapToken, MapWall, MapZone, Pt } from '../maps/types'
import { defaultBiome, listBiomes, loadBiome, type BiomeSet } from '../scene/biome'
import { flatten } from '../scene/spline'
import { DEFAULT_WORLD, emptyScene, type MapScene, type ScenePath, type SceneWall } from '../scene/types'
import { AssetBrowser } from './AssetBrowser'
import { SCENE_ASSET_MIME, type Pick } from './pick'
import { errText, uid } from './batch'
import { assetPlacement, duplicateNear, hitAt, nextStampNumber, paintTerrain, snapCell, toolTip } from './edit'
import { SIZE_CELLS, wallOf } from './geometry'
import { ItemProps } from './ItemProps'
import { LevelField } from './LevelField'
import { LevelsPanel } from './LevelsPanel'
import { LightProps } from './LightProps'
import { ObjectArtFields } from './ObjectArtFields'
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
import { ToolPanel, type ObjectSettings } from './ToolPanel'
import type { Brush, SaveState, Stamp, Tool, WallMode } from './types'
import { useMapDoc } from './useMapDoc'
import { WallProps } from './WallProps'
import { ZoneProps } from './ZoneProps'

type Drag =
  | { kind: 'move'; ids: string[]; last: Pt; from: Pt; moved: boolean }
  | { kind: 'point'; ref: SplineRef; hit: PointHit; moved: boolean }
  | { kind: 'scatter'; last: Pt }
  | { kind: 'shape'; raw: Pt[] }
  | { kind: 'path'; raw: Pt[]; down: Pt; free: boolean }
  | { kind: 'paint'; painted: Set<string>; add: boolean }

const STATE_RU: Record<SaveState, string> = { saved: 'сохранено', dirty: 'есть правки', saving: 'сохраняем…', error: 'ошибка' }

export function SceneEditor({ mapId, onClose }: { mapId: string; onClose: () => void }) {
  const { roomId, data } = useRoom()
  const doc = useMapDoc(roomId, mapId)
  const { map, setMap, undo, redo, state, setState, error, setError, change: changeAll, save, patchProps } = doc
  const [level, setLevel] = useState<string | null>(null)
  const change = useCallback((fn: (m: BattleMap) => BattleMap) => changeAll((m) => stampLevel(m, fn(m), level)), [changeAll, level])
  /** правка во время протяжки: первая — со стеком отмены, дальше — без */
  const live = useCallback(
    (fn: (m: BattleMap) => BattleMap, first: boolean) => {
      if (first) return change(fn)
      setMap((m) => (m ? fn(m) : m))
      setState('dirty')
    },
    [change, setMap, setState],
  )
  const view = useMemo(() => (map ? mapOnLevel(map, level) : null), [map, level])

  const [tool, setToolRaw] = useState<Tool>('select')
  const [picked, setPicked] = useState<string[]>([])
  const sel = picked.length === 1 ? picked[0] : null
  const setSel = useCallback((id: string | null) => setPicked(id ? [id] : []), [])
  const [box, setBox] = useState<{ a: Pt; b: Pt } | null>(null)
  const [draft, setDraft] = useState<Pt[]>([])
  const [hover, setHover] = useState<Pt | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [showList, setShowList] = useState(false)
  const [side, setSide] = useState<'map' | 'script'>('map')
  const [eyes, setEyes] = useState<string | null>(null)
  // настройки инструментов
  const [wallMode, setWallMode] = useState<WallMode>('line')
  const [wallDef, setWallDef] = useState<WallDefaults>(WALL_DEFAULTS)
  const [pathDef, setPathDef] = useState<PathDefaults>(PATH_DEFAULTS)
  const [obj, setObj] = useState<ObjectSettings>({ snap: false, scatter: false, radius: 160, count: 6 })
  const [brush, setBrush] = useState<Brush>('difficult')
  const [pick, setPick] = useState<Pick | null>(null)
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
      const z: MapZone = { id: uid('z'), name: 'Зона', shape, visible_to_players: true, enabled: true, frequency: 'every_time', affects: 'all', obscured: 'none', difficult_terrain: false, on_enter: [], on_start_turn: [], on_end_turn: [], on_leave: [], source: { kind: 'dm' } }
      change((m) => ({ ...m, zones: [...m.zones, z] }))
      setSel(z.id)
      setTool('select')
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
        const shift = map?.grid.cell_px ?? 70
        change((m) => {
          let out = m
          for (const id of picked) {
            const kind = splineKindOf(m.scene, id)
            if (!kind) {
              out = duplicateNear(out, id)
              continue
            }
            const x = splineOf(sceneOf(m), { kind, id })!
            const copy = { ...structuredClone(x), id: uid(kind === 'path' ? 'sp' : 'sw'), points: x.points.map((q) => ({ ...q, x: q.x + shift, y: q.y + shift })) }
            out = withScene(out, (s) => (kind === 'path' ? { ...s, paths: [...s.paths, copy as ScenePath] } : { ...s, walls_art: [...s.walls_art, copy as SceneWall] }))
          }
          return out
        })
        return
      }
      if (matches(e, 'map.group') && picked.length) {
        e.preventDefault()
        change((m) => toggleGroup(m, picked))
        flash('Группа: клик по любому из них выбирает всех')
        return
      }
      if (matches(e, 'map.cancel')) return draft.length ? setDraft([]) : setSel(null)
      if (matches(e, 'map.finish')) return finishDraft()
      if (matches(e, 'map.delete') && picked.length) return removeMany(picked)
      if (tool === 'select' && picked.length) {
        const turn = matches(e, 'map.rotate.left') ? -1 : matches(e, 'map.rotate.right') ? 1 : 0
        if (turn) return change((m) => transformObjects(m, picked, turn * 15, 1))
        const grow = matches(e, 'map.scale.up') ? 1.1 : matches(e, 'map.scale.down') ? 1 / 1.1 : 0
        if (grow) return change((m) => transformObjects(m, picked, 0, grow))
      }
      const t = TOOLS.find((x) => matches(e, `map.tool.${x.id}` as ActionId))
      if (t) setTool(t.id)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [map, draft, picked, tool, finishDraft, removeMany, setSel, change, undo, redo, setMap, setState, flash, setTool])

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
      if (o) out.frames.push({ x: o.x, y: o.y, w: o.w * (o.scale ?? 1), h: o.h * (o.scale ?? 1), rotation: o.rotation })
    }
    const d = drag.current
    if (tool === 'wall' && wallMode !== 'game' && d?.kind === 'shape' && d.raw.length > 1) {
      const sp = shapePoints(wallMode === 'line' ? 'free' : wallMode, d.raw, 0)
      out.lines.push({ poly: flatten(sp.points, sp.closed), width: wallDef.width, closed: sp.closed })
    }
    if (tool === 'path' && d?.kind === 'path' && d.free && d.raw.length > 1) out.lines.push({ poly: d.raw, width: pathDef.width })
    if ((tool === 'path' || (tool === 'wall' && wallMode === 'line')) && draft.length) {
      const pts = [...draft, ...(hover ? [hover] : [])]
      out.lines.push({ poly: tool === 'path' && pts.length > 2 ? flatten(shapePoints('free', pts, 0).points, false) : pts, width: tool === 'path' ? pathDef.width : wallDef.width })
    }
    if (tool === 'object' && obj.scatter && hover) out.cursor = { p: hover, r: obj.radius }
    return out
    // drag.current меняется вместе с map (протяжка правит карту) или hover
  }, [view, eyes, picked, tool, wallMode, wallDef.width, pathDef.width, draft, hover, obj.scatter, obj.radius])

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

  /** поставить ассет (из биома — свободно и с ключом биома, из библиотеки — по виду ассета) */
  const placePick = (pk: Pick, p: Pt, snapIt: boolean) => {
    if (pk.from === 'library') {
      const placed = assetPlacement(g, pk.asset, p)
      change((m) => {
        const next = placed.apply(m)
        if (snapIt || !placed.select) return next
        return { ...next, objects: next.objects.map((o) => (o.id === placed.select ? { ...o, x: Math.round(p.x), y: Math.round(p.y), scale: 1, shadow: 'auto' } : o)) }
      })
      if (placed.select) setSel(placed.select)
      return
    }
    const o = objectFromBiome(pk.key, pk.asset, p, g.cell_px)
    const at = snapIt ? snapCell(g, p, Math.round(o.w / g.cell_px), Math.round(o.h / g.cell_px)) : p
    const placed: MapObject = { ...o, x: Math.round(at.x), y: Math.round(at.y) }
    change((m) => ({ ...m, objects: [...m.objects, placed] }))
    setSel(placed.id)
  }

  const scatterAt = (p: Pt, first: boolean) => {
    const pool = (scatterSet.length ? scatterSet : pick ? [pick] : []).filter((x): x is Extract<Pick, { from: 'biome' }> => x.from === 'biome')
    if (!pool.length) {
      if (first) flash('Россыпь: выберите ассеты биома (Ctrl+клик)')
      return
    }
    const made = scatter(p, obj.radius, obj.count, pool.map((x) => [x.key, x.asset]), g.cell_px)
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
    if (!stamp) return flash('Выберите слева, кого ставить')
    const cr = stamp.creature_id ? data?.creatures.find((x) => x.id === stamp.creature_id) : null
    const size = cr && 'snapshot' in cr ? (SIZE_CELLS[String((cr.snapshot as { size?: string })?.size ?? 'medium').toLowerCase()] ?? 1) : 1
    const at = snapCell(g, p, size, size)
    // один жетон — одно существо; уже стоит — добавляем в комнату ещё одного такого же
    if (stamp.creature_id && map.tokens.some((x) => x.creature_id === stamp.creature_id)) {
      if (!cr || !('snapshot' in cr)) return
      const base = cr as { catalog_ref?: string | null; snapshot: unknown; image_url?: string | null }
      const n = nextStampNumber(map.tokens.map((x) => x.label), stamp.label)
      void addCreatures(roomId, base.catalog_ref ? { catalog_ref: base.catalog_ref, count: 1, on_screen_only: true } : ({ snapshot: base.snapshot, image_url: base.image_url ?? null, count: 1, on_screen_only: true } as Parameters<typeof addCreatures>[1])).then(
        ([made]) => {
          if (!made) return
          change((m) => ({ ...m, tokens: [...m.tokens, { id: uid('t'), creature_id: made.id, label: `${stamp.label} ${n}`, x: at.x, y: at.y, elevation_ft: 0, size, rotation: 0, vision_mode: 'normal', senses: {}, flying: false, hidden: stampHidden, side: 'enemies' }] }))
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

  const onPointer = (kind: 'down' | 'move' | 'up', p: Pt, e: React.PointerEvent): boolean | void => {
    const free = e.shiftKey
    const layered = lay.pointer(kind, p, e)
    if (layered !== undefined) {
      if (layered && kind === 'down') setSel(null)
      return layered
    }
    const d = drag.current
    if (kind === 'move') setHover(gameDraft || (tool === 'wall' && wallMode === 'line') ? snap(p, free) : tool === 'path' ? { x: Math.round(p.x), y: Math.round(p.y) } : p)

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
    if (tool === 'object') {
      if (kind === 'down') {
        if (e.button !== 0) return false
        if (obj.scatter) {
          drag.current = { kind: 'scatter', last: p }
          scatterAt(p, true)
          return true
        }
        if (!pick) {
          flash('Выберите ассет снизу')
          return true
        }
        placePick(pick, p, obj.snap !== free)
        return true
      }
      if (d?.kind === 'scatter') {
        if (kind === 'move' && dist(d.last, p) >= obj.radius) {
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
        const dd: Drag = { kind: 'paint', painted: new Set(), add: brush === 'up' || brush === 'down' ? true : !(map.terrain?.[brush] ?? []).includes(`${c},${r}`) }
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
        const l: MapLight = { id: uid('l'), x: Math.round(p.x), y: Math.round(p.y), elevation_ft: 5, bright_ft: 20, dim_ft: 20, color: '#ffd27a', angle: 360, rotation: 0, flicker: true, enabled: true }
        change((m) => ({ ...m, lights: [...m.lights, l] }))
        setSel(l.id)
      } else {
        const chest = view.objects.find((o) => o.container && Math.abs(p.x - o.x) <= o.w / 2 && Math.abs(p.y - o.y) <= o.h / 2)
        const it: MapItem = { id: uid('i'), name: 'Находка', x: Math.round(p.x), y: Math.round(p.y), hidden: false, ...(chest ? { container_object_id: chest.id } : {}) }
        change((m) => ({ ...m, items: [...m.items, it] }))
        setSel(it.id)
      }
      setTool('select')
      return
    }
    if (tool !== 'select') return

    // ---- выбор
    if (box) {
      if (kind === 'move') setBox({ a: box.a, b: p })
      if (kind === 'up') {
        const ids = [...idsInBox(view, box.a, p), ...splinesInBox(view.scene, box.a, p)]
        setPicked((cur) => expandGroups(map, [...new Set([...cur, ...ids])]))
        setBox(null)
      }
      return
    }
    if (kind === 'down') {
      if (e.button !== 0) return false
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
      // стены из сплайнов выбираются через свою стену-сплайн; зоны — последними, после путей и стен
      const things = { ...view, walls: view.walls.filter((w) => !w.source_id), zones: [] }
      const id = hitAt(things, p) ?? hitSpline(view.scene, p, tol, level)?.id ?? hitAt({ ...view, walls: [], objects: [], lights: [], tokens: [], items: [] }, p)
      if (e.shiftKey && !id) {
        setBox({ a: p, b: p })
        return true
      }
      if (!id) {
        setPicked([])
        return false
      }
      toggle.current = e.shiftKey ? { id, from: p } : null
      const already = picked.includes(id)
      const next = e.shiftKey || already ? picked : expandGroups(map, [id])
      if (!e.shiftKey && !already) setPicked(next)
      const moving = (e.shiftKey ? [...new Set([...next, id])] : next).filter((x) => !map.walls.some((w) => w.id === x) && !map.zones.some((z) => z.id === x))
      drag.current = moving.length ? { kind: 'move', ids: moving, last: p, from: p, moved: false } : null
      return true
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
  const tip = toolTip(tool, wallMode) ?? (tool === 'select' && picked.length > 1 ? `Выбрано: ${picked.length}. Тяните — сдвинуть, Delete — удалить, Ctrl+G — группа` : null)
  const nothing = !picked.length && !lay.selected

  return (
    <div className={`se-shell${tool === 'object' ? ' has-assets' : ''}`} data-tour="map-editor" role="dialog" aria-label={`Редактор карты: ${map.name}`}>
      <header className="se-head">
        <input key={map.name} className="se-name" defaultValue={map.name} aria-label="Название карты" onBlur={(e) => e.target.value.trim() && e.target.value !== map.name && void patchProps({ name: e.target.value.trim() })} />
        <span className={`se-state is-${state}`}>{STATE_RU[state]}</span>
        {!map.scene && (
          <button type="button" className="se-btn is-accent" onClick={() => void enableScene()} title="Земля биома, пути, стены-сплайны, свет; картинка карты останется слоем">
            <Sparkles aria-hidden="true" /> Живая сцена
          </button>
        )}
        <span className="se-head-gap" />
        <button type="button" className={`se-icon${showList ? ' is-on' : ''}`} aria-pressed={showList} onClick={() => setShowList((v) => !v)} title="Список объектов" data-tour="map-editor-list">
          <List aria-hidden="true" />
        </button>
        <button type="button" className="se-icon" onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))} aria-label="Отменить" title="Отменить (Ctrl+Z)">
          <Undo2 aria-hidden="true" />
        </button>
        <button type="button" className="se-icon" onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true }))} aria-label="Повторить" title="Повторить (Ctrl+Shift+Z)">
          <Redo2 aria-hidden="true" />
        </button>
        <button type="button" className="se-icon" disabled={state === 'saved' || state === 'saving'} onClick={() => void save()} aria-label="Сохранить" title="Сохранить сейчас">
          <Save aria-hidden="true" />
        </button>
        <button
          type="button"
          className="se-icon"
          onClick={async () => {
            await save()
            onClose()
          }}
          aria-label="Закрыть редактор"
        >
          <X aria-hidden="true" />
        </button>
      </header>

      <div className="se-canvas" onDragOver={(e) => (e.dataTransfer.types.includes(SCENE_ASSET_MIME) ? e.preventDefault() : lay.dragOver(e))} onDrop={onDrop}>
        {(map.levels?.length ?? 0) > 0 && <LevelSwitcher levels={map.levels ?? []} level={level} onLevel={setLevel} />}
        <MapCanvas
          ref={canvas}
          map={view}
          viewer={viewer}
          artOf={artOf}
          overlays={eyes ? { ...overlays, notes: lay.overlays.notes, drawings: lay.overlays.drawings } : { ...overlays, ...lay.overlays }}
          onPointer={onPointer}
          className={tool === 'select' || tool === 'world' ? '' : 'is-drawing'}
        />
        {(error || note) && (
          <p className="se-note" role="alert">
            {error ?? note}
          </p>
        )}
        {tip && <p className="se-tip">{tip}</p>}
        {showList && (
          <PlaceablesPanel
            map={map}
            picked={picked}
            setPicked={setPicked}
            change={change}
            onCenter={(p) => canvas.current?.panTo(p)}
            onOpen={(id) => {
              setPicked([id])
              setTool('select')
            }}
            onClose={() => setShowList(false)}
          />
        )}
        <Toolbar tool={tool} setTool={setTool} />
      </div>

      <aside className="se-side me-props" aria-label="Свойства">
        {selArt && <WallArtProps key={selArt.id} wall={selArt} biome={biome} levels={map.levels ?? []} onRemove={() => remove(selArt.id)} onChange={(patch) => change((m) => updateSpline(m, { kind: 'wall', id: selArt.id }, (x) => ({ ...x, ...patch }) as SceneWall))} />}
        {selPath && <PathProps key={selPath.id} path={selPath} biome={biome} levels={map.levels ?? []} onRemove={() => remove(selPath.id)} onChange={(patch) => change((m) => updateSpline(m, { kind: 'path', id: selPath.id }, (x) => ({ ...x, ...patch }) as ScenePath))} />}
        {selWall && <WallProps wall={selWall} setWall={setWall} remove={remove} />}
        {selWall?.source_id && <p className="se-hint">Эта стена собрана из стены-сплайна: её форма и правила меняются там.</p>}
        {selLight && <LightProps light={selLight} setLight={setLight} remove={remove} tokens={map.tokens} />}
        {selToken && <TokenProps token={selToken} setToken={setToken} remove={remove} />}
        {selObj && <ObjectArtFields obj={selObj} onChange={(patch) => setObject(selObj.id, patch)} />}
        {selObj && <ObjectProps key={selObj.id} obj={selObj} map={map} onChange={(patch) => setObject(selObj.id, patch)} onRemove={() => remove(selObj.id)} />}
        {selItem && <ItemProps item={selItem} map={map} onChange={(patch) => change((m) => ({ ...m, items: m.items.map((i) => (i.id === selItem.id ? { ...i, ...patch } : i)) }))} onRemove={() => remove(selItem.id)} />}
        {(selWall || selLight || selObj || selItem || selZone) && (
          <LevelField
            levels={map.levels ?? []}
            value={(selWall ?? selLight ?? selObj ?? selItem ?? selZone)?.level_id}
            onChange={(id) => change((m) => setLevelOf(m, sel, id))}
            stairs={selZone?.stairs_to}
            onStairs={selZone ? (id) => change((m) => ({ ...m, zones: m.zones.map((z) => (z.id === selZone.id ? { ...z, stairs_to: id } : z)) })) : undefined}
          />
        )}
        {selZone && <ZoneProps key={selZone.id} zone={selZone} map={map} onChange={(patch) => change((m) => ({ ...m, zones: m.zones.map((z) => (z.id === selZone.id ? { ...z, ...patch } : z)) }))} onRemove={() => remove(selZone.id)} />}
        {picked.length > 1 && (
          <section className="se-props">
            <h3>Выбрано: {picked.length}</h3>
            <div className="se-row">
              <button type="button" className="se-btn" onClick={() => change((m) => toggleGroup(m, picked))}>
                Группа (Ctrl+G)
              </button>
              <button type="button" className="se-btn" onClick={() => removeMany(picked)}>
                Удалить
              </button>
            </div>
          </section>
        )}
        {lay.note && <LevelField levels={map.levels ?? []} value={lay.note.level_id} onChange={(id) => lay.note && lay.setNote(lay.note, { level_id: id })} />}
        {lay.sound && <LevelField levels={map.levels ?? []} value={lay.sound.level_id} onChange={(id) => lay.sound && lay.setSound(lay.sound, { level_id: id })} />}
        {lay.note && <NoteProps key={lay.note.id} roomId={roomId} note={lay.note} onChange={(patch) => lay.note && lay.setNote(lay.note, patch)} onRemove={() => lay.note && lay.removeNote(lay.note)} />}
        {lay.sound && <SoundProps key={lay.sound.id} sound={lay.sound} onChange={(patch) => lay.sound && lay.setSound(lay.sound, patch)} onRemove={() => lay.sound && lay.removeSound(lay.sound)} />}
        {lay.pendingSound && <NewSoundProps onPick={(body) => void lay.addSound(body)} onCancel={lay.cancelSound} />}
        {nothing && (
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
        )}
        {nothing && <SidePanel map={map} roomId={roomId} mapId={mapId} side={side} setSide={setSide} eyes={eyes} setEyes={setEyes} creatureRefs={creatureRefs} change={change} save={save} patchProps={patchProps} flash={flash} setError={setError} />}
      </aside>

      <footer className="se-dock">
        <ToolPanel
          tool={tool}
          biome={biome}
          scene={scene}
          wallMode={wallMode}
          setWallMode={setWallMode}
          wall={wallDef}
          setWall={setWallDef}
          path={pathDef}
          setPath={setPathDef}
          obj={obj}
          setObj={setObj}
          brush={brush}
          setBrush={setBrush}
          onScene={onScene}
          onBiome={(set, keepWorld) => change((m) => swapBiome(m, set, keepWorld))}
          flash={flash}
          stampPanel={<StampPanel data={data} stamp={stamp} setStamp={setStamp} stampHidden={stampHidden} setStampHidden={setStampHidden} flash={flash} />}
        />
        {tool === 'object' ? (
          <AssetBrowser biome={biome} picked={pick} onPick={setPick} scatterSet={scatterSet} onScatter={setScatterSet} />
        ) : (
          <p className="se-dock-hint">{map.scene ? (biome ? `Биом: ${biome.label}` : 'Биом загружается…') : 'Карта из картинки — включите «Живую сцену» сверху, чтобы рисовать землю, пути и стены.'}</p>
        )}
      </footer>
    </div>
  )
}
