/**
 * Редактор карты мира: /homebrew/:id/map. Карта во весь экран, слева инструменты, снизу — настройки
 * инструмента или выбранного (стиль редакторов BG2/NWN, как редактор сцен).
 *
 * Кисти красят маски (суша, горы, лес, пустыня, снег, болото), шейдер строит из них берег с шумом,
 * мелководье, рельеф и цвета; значки гор и деревьев расставляются сами. Поверх — реки, дороги,
 * границы, подписи и метки, связанные со статьями мира. «Сохранить» загружает маски и готовую
 * картинку и пишет карту в данные мира.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Castle,
  ChevronLeft,
  Download,
  Check,
  Dices,
  Eye,
  Image as ImageIcon,
  Layers as LayersIcon,
  Loader2,
  Maximize,
  Mountain,
  Eraser,
  Redo2,
  Save,
  Undo2,
  Wand2,
} from 'lucide-react'

import { useAuth } from '../../../auth/AuthContext'
import {
  getHomebrew,
  updateHomebrew,
  type HomebrewMapLabel,
  type HomebrewMapLine,
  type HomebrewMapPin,
  type HomebrewMapRoute,
  type HomebrewMapUnderlay,
  type HomebrewOf,
  type HomebrewWikiPage,
  type MapLabelStyle,
  type MapPinIcon,
} from '../../../api'
import { newPartId } from '../../model'
import { emptyMap, worldMap } from '../worldModel'
import { PRESET_LABEL, type Preset, type Rect } from './masks'
import type { MapStyle } from './terrainGL'
import { drawVectors, hitTest, isFord, labelFrame, LINE_LOOK, type Selection } from './vectors'
import { createCity, deleteCity } from '../../../api/worldCities'
import { SERVER_GEN } from '../city/serverPlan'
import { useAsync } from '../../../hooks/useAsync'
import {
  DEFAULT_BRUSH,
  TOOL,
  TOOL_GROUPS,
  isBrush,
  isLine,
  round4,
  type LineTool,
  type SaveState,
  type SketchColor,
  type Tool,
  type Live,
  type Vec,
} from './painterTools'
import { useMapEngine } from './useMapEngine'
import { useMapView } from './useMapView'
import { useUndoHistory } from './useUndoHistory'
import { useMapPointer } from './useMapPointer'
import { useMapKeys } from './useMapKeys'
import { useMapSave } from './useMapSave'
import { mapDock } from './mapDock'
import { MapWizard, RollParts, type MapWizardStep } from './MapWizard'
import { genreStyle } from './preview'
import { drawScaleBar, snowLineOf } from './relief'
import { ReliefMenu } from './ReliefPanel'
import { WorldGenClient } from './worldgenClient'
import { DEFAULT_CLIMATE, type ClimateOpts } from './climate'
import type { River } from './hydrology'
import type { HeightBase } from './painterTools'
import type { SculptLimit, SculptMode } from './sculpt'
import { drawMeasure, drawRoute, drawSketch, type Measure } from './overlays'
import { plan as planTrip, type Leg } from './travel'
import { TravelPanel } from './TravelPanel'
import { journey, type Season } from './journey'
import type { HomebrewMapGen, TravelMode, TravelPace, WorldRollPart } from '../../../api'
import { newRoll, rollWorld, type WorldRoll } from '../gen/worldRoll'
import { planetSpan } from './climate'
import { UnderlayMenu } from './UnderlayPanel'
import { ALIGN_HINT, alignUnderlay, type AlignStep } from './underlay'
import { MASK_SCALE } from './masks'
import { mergeInArea, riversInArea } from './areaOps'
import type { Pt } from './vectorBase'
import { SettleMenu, type SettleChoice } from './SettleMenu'
import { settleExisting, settleMerge, type SettleCtx, type SettleScope, type SettleSummary } from './settleMerge'
import { labelGenerator, nameBatch, namesOnMap, pinGenerator, placeGenerator, suggestName } from './placeNames'
import { LabelGizmo, LabelTextEdit } from './LabelGizmo'
import { LabelKindMenu } from './LabelKindMenu'
import type { LabelKind } from './labelKinds'
import { LayersMenu } from './LayersMenu'
import { LAYERS, filterVec, layerOfLabel, layerOfLine, layerOfStyle, loadLayers, open, storeLayers, type LayerId, type Layers } from './layers'

export default function MapPainterPage() {
  const { id = '' } = useParams()
  const { user, ready: authReady } = useAuth()
  const [world, setWorld] = useState<HomebrewOf<'setting'> | null>(null)
  const [error, setError] = useState<string | null>(null)

  useAsync(
    [id],
    () => getHomebrew(id),
    (h) => {
      if (h.kind !== 'setting') setError('Это не мир — у этой записи нет карты')
      else if (!h.is_mine) setError('Рисовать карту может только автор мира')
      else setWorld(h)
    },
    () => setError('Мир не найден'),
  )

  if (authReady && !user) return <MapMessage id={id} text="Войдите, чтобы рисовать карту мира" />
  if (error) return <MapMessage id={id} text={error} />
  if (!world) {
    return (
      <div data-skin="atlas" className="wm-page wm-loading">
        <Loader2 className="spin" aria-hidden="true" /> Открываю карту…
      </div>
    )
  }
  return <Painter world={world} />
}

function MapMessage({ id, text }: { id: string; text: string }) {
  return (
    <div data-skin="atlas" className="wm-page wm-loading">
      <p>{text}</p>
      <Link to={`/homebrew/${id}`} className="cs-btn">
        <ArrowLeft aria-hidden="true" /> К миру
      </Link>
    </div>
  )
}

/** Реки генератора вместо прежних рек; всего линий не больше, чем примет сервер */
const MAX_LINES = 400
const MAX_PINS = 500
const MAX_REALMS = 64
const MAX_LABELS = 500
function withRivers(lines: HomebrewMapLine[], rivers: River[]): HomebrewMapLine[] {
  const rest = lines.filter((l) => l.kind !== 'river')
  return [
    ...rest,
    ...rivers.slice(0, Math.max(0, MAX_LINES - rest.length)).map((r) => ({ id: newPartId(), kind: 'river' as const, width: r.width, points: r.points })),
  ]
}

function Painter({ world }: { world: HomebrewOf<'setting'> }) {
  const navigate = useNavigate()
  // пришли из мастера мира: по «Готово» — обратно на его развилку
  const [search] = useSearchParams()
  const fromWorldWizard = search.get('wizard') === '1'
  const initial = useMemo(() => worldMap(world.data), [world])
  const W = initial?.width ?? 2048
  const H = initial?.height ?? 1440
  const mapSize = useMemo((): [number, number] => [W, H], [W, H])
  const hadUpload = !!initial?.image && !initial.layers.length

  const [tool, setTool] = useState<Tool>('land')
  const [brushes, setBrushes] = useState(DEFAULT_BRUSH)
  const [lineWidth, setLineWidth] = useState<Record<LineTool, number>>({
    river: LINE_LOOK.river.width,
    road: 1,
    border: 1,
    canyon: 1,
  })
  const [labelStyle, setLabelStyle] = useState<MapLabelStyle>('realm')
  const [pinIcon, setPinIcon] = useState<MapPinIcon>('city')
  const [erase, setErase] = useState(false)
  const [style, setStyle] = useState<MapStyle>(initial?.style ?? 'painted')
  const [seed, setSeed] = useState(initial?.seed ?? 1)
  const [roughness, setRoughness] = useState(initial?.roughness ?? 0.5)
  const [snowLine, setSnowLine] = useState(() => snowLineOf(initial?.snow_line))
  const [contour, setContour] = useState<number | null>(initial?.contour_step ?? null)
  const [kmPerPx, setKmPerPx] = useState<number | null>(initial?.km_per_px ?? null)
  const [reliefMenu, setReliefMenu] = useState(false)
  const [climate, setClimate] = useState<ClimateOpts>(() => ({ ...DEFAULT_CLIMATE, ...initial?.climate }))
  /** рецепт мира от сида: бросок, замки, королевства и культура для «Заселить» */
  const [genRecipe, setGenRecipe] = useState<HomebrewMapGen | null>(() => initial?.gen ?? null)
  const [sculptMode, setSculptMode] = useState<SculptMode>('raise')
  const [sculptLimit, setSculptLimit] = useState<SculptLimit>({ kind: 'all', height: 1000 })
  const [sketchColor, setSketchColor] = useState<SketchColor>('red')
  // слои редактора: что видно и что заперто (помнятся в браузере)
  const [layers, setLayersState] = useState<Layers>(loadLayers)
  const [layersMenu, setLayersMenu] = useState(false)
  const showSketch = !layers.sketch.hidden
  // подпись: меню «что подписать» у курсора, правка текста на карте
  const [kindMenu, setKindMenu] = useState<{ p: Pt; x: number; y: number } | null>(null)
  const [kindBusy, setKindBusy] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const gizmoKey = useRef('')
  // кисть области заселения
  const [areaSize, setAreaSize] = useState(160)
  const [areaShare, setAreaShare] = useState(0)
  const area = useRef<Uint8Array | null>(null)
  const areaCanvas = useRef<HTMLCanvasElement | null>(null)
  // короткая подсказка поверх карты
  const [notice, setNotice] = useState<string | null>(null)
  const noticeTimer = useRef(0)
  const say = (t: string) => {
    setNotice(t)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2800)
  }
  const [measure, setMeasure] = useState<Measure>({ pts: [], closed: false })
  const [underlay, setUnderlay] = useState<HomebrewMapUnderlay | null>(initial?.underlay ?? null)
  const [underlayMenu, setUnderlayMenu] = useState(false)
  // совмещение подложки: шаг и точки (на подложке, на карте, …)
  const [align, setAlign] = useState<{ step: AlignStep; pts: Pt[] } | null>(null)
  // путешествие: остановки в пикселях карты, пути между ними из воркера, сохранённые маршруты
  const [routes, setRoutes] = useState<HomebrewMapRoute[]>(initial?.routes ?? [])
  const [trip, setTrip] = useState<{ id: string | null; name: string; mode: TravelMode; pace: TravelPace; stops: Pt[] }>({
    id: null,
    name: '',
    mode: 'foot',
    pace: 'normal',
    stops: [],
  })
  const [legs, setLegs] = useState<(Leg | null)[]>([])
  const [routing, setRouting] = useState(false)
  // генератор мира в воркере: «busy» — что сейчас считается (подпись на холсте)
  const [busy, setBusy] = useState<string | null>(null)
  const gen = useRef<WorldGenClient | null>(null)
  gen.current ??= new WorldGenClient()
  useEffect(() => () => gen.current?.dispose(), [])
  const [vec, setVec] = useState<Vec>(() => ({
    pins: initial?.pins ?? [],
    labels: initial?.labels ?? [],
    lines: initial?.lines ?? [],
    sketch: initial?.sketch ?? [],
    fords: initial?.fords ?? [],
    realms: initial?.realms ?? [],
  }))
  const [newPages, setNewPages] = useState<HomebrewWikiPage[]>([])
  const [sel, setSel] = useState<Selection>(null)
  const [save, setSave] = useState<SaveState>('clean')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [glError, setGlError] = useState<string | null>(null)
  const [blank, setBlank] = useState(true)
  const [intro, setIntro] = useState(true)
  const [zoom, setZoom] = useState(1)

  const pages = useMemo(() => [...world.data.pages, ...newPages], [world, newPages])

  // ---------- движок ----------
  const stageRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const vecCanvas = useRef<HTMLCanvasElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  // свежие значения для обработчиков мыши и клавиатуры
  const pick = useRef<Live['pick']>(null)
  const live = useRef<Live>({
    tool,
    brushes,
    lineWidth,
    labelStyle,
    pinIcon,
    style,
    seed,
    roughness,
    vec,
    sel,
    erase,
    climate,
    sculptMode,
    sculptLimit,
    sketchColor,
    layers,
    areaSize,
    pick: null,
  })
  live.current = {
    tool,
    brushes,
    lineWidth,
    labelStyle,
    pinIcon,
    style,
    seed,
    roughness,
    vec,
    sel,
    erase,
    climate,
    sculptMode,
    sculptLimit,
    sketchColor,
    layers,
    areaSize,
    pick: pick.current,
  }

  const markDirty = useCallback(() => setSave((s) => (s === 'saving' ? s : 'dirty')), [])

  const { glCanvas, glyphCanvas, masks, terrain, flush, schedule, setBase, getBase, heightsNow, beginSculpt, showSculpt, endSculpt } = useMapEngine({
    W,
    H,
    initial,
    live,
    style,
    seed,
    roughness,
    snowLine,
    contour: contour ?? 0,
    ready,
    setReady,
    setGlError,
    setBlank,
    setIntro,
  })

  // векторный слой
  const pageTitle = useCallback((pid?: string | null) => (pid ? (pages.find((p) => p.id === pid)?.title ?? '') : ''), [pages])
  // векторный слой целиком: линии, подписи, метки, набросок, линейка; мышь перерисовывает его же
  const paintRef = useRef<() => void>(() => {})
  paintRef.current = () => {
    const c = vecCanvas.current
    if (!c || !ready) return
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, c.width, c.height)
    const l = live.current
    if (areaCanvas.current && (tool === 'area' || settleMenu)) {
      ctx.save()
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(areaCanvas.current, 0, 0, c.width, c.height)
      ctx.restore()
    }
    // у подписи с рамкой трансформации пунктир не нужен — рамку рисуют ручки
    const gizmo = l.sel?.kind === 'label' && (tool === 'select' || tool === 'label')
    drawVectors(ctx, filterVec(l.vec, layers), {
      style: l.style,
      selection: gizmo ? null : l.sel,
      pins: true,
      pinTitle: (p) => p.label || pageTitle(p.page_id),
      draft: draftRef.current,
      hideLabel: editing,
    })
    if (kmPerPx) drawScaleBar(ctx, kmPerPx, c.width, c.height, l.style)
    if (showSketch || sketchDraft.current) drawSketch(ctx, showSketch ? l.vec.sketch : [], sketchDraft.current)
    if (measure.pts.length) drawMeasure(ctx, measure, kmPerPx, view.current.z)
    if (tool === 'travel' && trip.stops.length)
      drawRoute(
        ctx,
        trip.stops,
        legs.length === trip.stops.length - 1 ? legs : [],
        tripPlan?.nights ?? [],
        view.current.z,
        partyAt ? [partyAt.x, partyAt.y] : null,
      )
  }
  useEffect(() => paintRef.current())

  const { view, userMoved, applyView, fit, zoomAt, toMap, focusOn } = useMapView({ W, H, stageRef, worldRef, setZoom })
  const heightBase = useMemo(() => ({ get: getBase, set: (b: HeightBase) => setBase(b.base, b.dbase) }), [getBase, setBase])
  const { undoN, redoN, pushUndo, changeVec, lastVecKey, doUndo, doRedo } = useUndoHistory({
    masks,
    live,
    setVec,
    setSel,
    setBlank,
    schedule,
    markDirty,
    heightBase,
  })
  const focusDock = useRef(false)
  const { onPointerDown, onPointerMove, onPointerUp, draftRef, sketchDraft, spaceDown } = useMapPointer({
    ready,
    W,
    H,
    stageRef,
    vecCanvas,
    cursorRef,
    masks,
    live,
    view,
    userMoved,
    applyView,
    setZoom,
    toMap,
    schedule,
    setIntro,
    setSel,
    setVec,
    setBlank,
    changeVec,
    pushUndo,
    markDirty,
    lastVecKey,
    focusDock,
    repaint: () => paintRef.current(),
    sculpt: { begin: beginSculpt, show: showSculpt, end: endSculpt, base: getBase },
    onLabelAt: (p, e) => {
      const r = stageRef.current!.getBoundingClientRect()
      setEditing(null)
      setKindMenu({ p, x: e.clientX - r.left, y: e.clientY - r.top })
    },
    onBlocked: (layer) =>
      say(`Слой «${LAYERS.find((x) => x.id === layer)!.label}» ${live.current.layers[layer].hidden ? 'скрыт' : 'заперт'} — откройте его в «Слоях»`),
    area: { paint: (a, b, erase) => paintArea(a, b, erase), end: () => endArea() },
    onPinPlaced: (pin) => void namePin(pin),
    onClick: (t, p, button) => {
      if (t === 'spring') {
        if (button === 0) void addSpring(p)
        return
      }
      if (t === 'lake') {
        if (button === 0) void pourLake(p)
        return
      }
      if (t === 'travel') {
        setTrip((tr) => {
          if (button === 2) return { ...tr, stops: tr.stops.slice(0, -1) }
          // рядом с меткой — остановка ровно в ней
          const tol = 16 / view.current.z
          const pin = live.current.vec.pins.find((x) => Math.hypot(x.x * W - p[0], x.y * H - p[1]) <= tol)
          return { ...tr, stops: [...tr.stops, pin ? ([pin.x * W, pin.y * H] as Pt) : p] }
        })
        return
      }
      setMeasure((m) => {
        if (button === 2) return { pts: [], closed: false }
        if (m.closed) return { pts: [p], closed: false }
        // щелчок по первой точке замыкает многоугольник
        const f = m.pts[0]
        if (m.pts.length > 2 && Math.hypot(f[0] - p[0], f[1] - p[1]) < 10 / view.current.z) return { pts: m.pts, closed: true }
        return { pts: [...m.pts, p], closed: false }
      })
    },
  })
  const { deleteSelected, saveRef } = useMapKeys({
    live,
    changeVec,
    setSel,
    doUndo,
    doRedo,
    spaceDown,
    stageRef,
    setBrushes,
    setErase,
    fit,
    zoomAt,
    setTool,
    mapSize,
    onEscape: () => {
      setMeasure({ pts: [], closed: false })
      setAlign(null)
    },
  })

  // незаконченная работа — предупредить при уходе
  useEffect(() => {
    if (save !== 'dirty' && save !== 'saving') return
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [save])

  // ---------- генератор ----------
  const [genMenu, setGenMenu] = useState(false)
  /**
   * Спросить перед новым миром: он стирает всё поверх рельефа — места (и карты их городов с заселением),
   * дороги, королевства, подписи, наброски, маршруты. quiet — мастер перебирает варианты:
   * пока стирать нечего, не спрашивать.
   */
  /** что лежит поверх рельефа: для вопроса перед стиранием */
  const onTop = () => {
    const v = live.current.vec
    const cities = v.pins.filter((p) => p.city_id).length
    const roads = v.lines.filter((l) => l.kind !== 'river').length
    const parts = [
      v.pins.length ? `мест: ${v.pins.length}${cities ? ` (карт городов с заселением: ${cities})` : ''}` : '',
      roads ? `дорог и границ: ${roads}` : '',
      v.realms.length ? `королевств: ${v.realms.length}` : '',
      v.labels.length ? `подписей: ${v.labels.length}` : '',
      v.sketch.length ? 'наброски' : '',
      routes.length ? `маршрутов: ${routes.length}` : '',
    ].filter(Boolean)
    return { parts, cities }
  }
  const confirmNewWorld = (quiet = false) => {
    if (blank) return true
    const { parts, cities } = onTop()
    if (quiet && !parts.length) return true
    const what = parts.length ? `\n\nБудет стёрто: ${parts.join(', ')}. Статьи мира останутся.` : ''
    const undo = cities
      ? '\n\nКарты городов удалятся при сохранении карты — после этого их не вернуть. До сохранения всё отменяет Ctrl+Z.'
      : '\n\nМожно отменить Ctrl+Z.'
    return window.confirm(`Создать новый мир? Кисти, рельеф и реки нарисуются заново.${what}${undo}`)
  }
  /** города стёртых новым миром мест: удаляются с сервера, когда карта без них сохранена (до того отмена их вернёт) */
  const dropCities = useRef(new Set<string>())
  useEffect(() => {
    if (save !== 'saved' || !dropCities.current.size) return
    const kept = new Set(live.current.vec.pins.map((p) => p.city_id).filter(Boolean))
    for (const id of [...dropCities.current]) {
      dropCities.current.delete(id)
      if (!kept.has(id)) void deleteCity(world.id, id).catch(() => setSaveError('Не удалось удалить карту стёртого города'))
    }
  }, [save, world.id, live])
  /** Очистить мир: рельеф, кисти и реки остаются, всё нанесённое поверх — стирается (одним шагом отмены) */
  const clearWorld = () => {
    setGenMenu(false)
    const { parts, cities } = onTop()
    if (!parts.length) return say('Мир и так чист: на карте ничего, кроме рельефа и рек')
    const undo = cities
      ? '\n\nКарты городов удалятся при сохранении карты — после этого их не вернуть. До сохранения всё отменяет Ctrl+Z.'
      : '\n\nМожно отменить Ctrl+Z.'
    if (!window.confirm(`Очистить мир? Рельеф и реки останутся.\n\nБудет стёрто: ${parts.join(', ')}. Статьи мира останутся.${undo}`)) return
    for (const p of live.current.vec.pins) if (p.city_id) dropCities.current.add(p.city_id)
    changeVec((v) => ({ ...v, pins: [], labels: [], realms: [], sketch: [], fords: [], lines: v.lines.filter((l) => l.kind === 'river' || l.kind === 'canyon') }))
    setRoutes([])
    setSel(null)
  }
  const genTicket = useRef(0)
  const climateTimer = useRef(0)
  /**
   * Новый мир из генератора (воркер): маски, основа рельефа и реки — одним шагом отмены.
   * Всё нанесённое на прежний мир стирается. Спрашивает вызывающий (confirmNewWorld).
   */
  const generate = async (preset: Preset = 'continent', seedArg?: number) => {
    setGenMenu(false)
    const m = masks.current
    if (!m || !ready || !gen.current) return
    const s = seedArg ?? Math.floor(Math.random() * 1e6) + 1
    const ticket = ++genTicket.current
    setBusy('Создаю мир: плиты, эрозия, реки, климат…')
    try {
      const world = await gen.current.world(m.w, m.h, s, preset, live.current.climate)
      // пока считали, выбрали другую миниатюру — этот мир уже не нужен
      if (ticket !== genTicket.current || masks.current !== m) return
      const full: Rect = { x0: 0, y0: 0, x1: m.w, y1: m.h }
      const before = live.current.vec
      pushUndo({ t: 'gen', rect: full, parts: m.copyRect(full), vec: before, base: getBase() })
      m.data[0].set(world.A)
      m.data[1].set(world.B)
      for (const p of before.pins) if (p.city_id) dropCities.current.add(p.city_id)
      const vec = { ...before, pins: [], labels: [], realms: [], sketch: [], fords: [], lines: withRivers([], world.rivers) }
      live.current.vec = vec
      setRoutes([])
      setSel(null)
      setVec(vec)
      setSeed(s)
      live.current.seed = s
      setBlank(false)
      setIntro(false)
      schedule({ upload: full, terrain: true, glyphs: 'all' })
      setBase(world.heights)
      markDirty()
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Не удалось создать мир')
    } finally {
      if (ticket === genTicket.current) setBusy(null)
    }
  }

  /** Закрашенная область заселения, если она есть, — тогда климат и реки меняются только в ней */
  const areaNow = () => {
    const m = masks.current
    const a = area.current
    return m && a && a.length === m.w * m.h && a.some((v) => v) ? a : null
  }

  /** Климат заново по высотам: лес, пустыни, снег и болота перекрашиваются (суша и горы — как были) */
  const applyClimate = async (cl: ClimateOpts, onlyArea = false) => {
    const m = masks.current
    if (!m || !ready || !gen.current) return
    const ticket = ++genTicket.current
    setBusy('Пересчитываю климат…')
    try {
      const z = await heightsNow()
      const r = await gen.current.climate(z, m.data[0].slice(), m.data[1].slice(), m.w, m.h, live.current.seed, cl)
      if (ticket !== genTicket.current || masks.current !== m) return
      const full: Rect = { x0: 0, y0: 0, x1: m.w, y1: m.h }
      pushUndo({ t: 'mask', rect: full, parts: m.copyRect(full) })
      const a = onlyArea ? areaNow() : null
      if (a) {
        mergeInArea(m.data[0], r.A, a)
        mergeInArea(m.data[1], r.B, a)
      } else {
        m.data[0].set(r.A)
        m.data[1].set(r.B)
      }
      schedule({ upload: full, glyphs: 'all' })
      markDirty()
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Не удалось пересчитать климат')
    } finally {
      if (ticket === genTicket.current) setBusy(null)
    }
  }

  /** Реки заново по нынешнему рельефу: прежние реки заменяются (отмена вернёт) */
  const rerunRivers = async (onlyArea = false) => {
    const m = masks.current
    if (!m || !ready || !gen.current) return
    const ticket = ++genTicket.current
    setBusy('Прокладываю реки…')
    try {
      const z = await heightsNow()
      const rivers = await gen.current.rivers(z, m.w, m.h, live.current.climate)
      if (ticket !== genTicket.current) return
      const a = onlyArea ? areaNow() : null
      changeVec((v) => ({ ...v, lines: a ? riversInArea(v.lines, rivers, a, m.w, m.h, MAX_LINES, newPartId) : withRivers(v.lines, rivers) }))
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Не удалось проложить реки')
    } finally {
      if (ticket === genTicket.current) setBusy(null)
    }
  }

  /** Исток: река сама стекает по рельефу до моря или озера */
  const addSpring = async (p: Pt) => {
    const m = masks.current
    if (!m || !ready || !gen.current) return
    const ticket = ++genTicket.current
    setBusy('Река ищет путь вниз…')
    try {
      const z = await heightsNow()
      const points = await gen.current.trace(z, m.w, m.h, p[0] / MASK_SCALE, p[1] / MASK_SCALE)
      if (ticket !== genTicket.current) return
      const line: HomebrewMapLine = { id: newPartId(), kind: 'river', width: lineWidth.river * 0.7, points }
      changeVec((v) => ({ ...v, lines: [...v.lines, line] }))
      setSaveError(null)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Реки не вышло')
    } finally {
      if (ticket === genTicket.current) setBusy(null)
    }
  }

  /** Название за пару секунд или запасное: без сети инструмент всё равно работает */
  const quickName = (gen: string, fallback: string) =>
    Promise.race([suggestName(gen, namesOnMap(live.current.vec)), new Promise<string>((_, no) => window.setTimeout(() => no(new Error('долго')), 2500))]).catch(
      () => fallback,
    )

  /** Новая метка сразу с названием по её значку — его можно тут же переписать */
  const namePin = async (pin: HomebrewMapPin) => {
    const name = await quickName(pinGenerator(pin.icon, world.data.genre), '')
    const cur = live.current.vec.pins.find((x) => x.id === pin.id)
    if (!name || !cur || cur.label) return
    changeVec((v) => ({ ...v, pins: v.pins.map((x) => (x.id === pin.id && !x.label ? { ...x, label: name } : x)) }), `pin-name:${pin.id}`)
  }

  /** Залить низину: вода заполняет впадину до порога, рельеф не опускается; у нового озера — подпись */
  const pourLake = async (p: Pt) => {
    const m = masks.current
    if (!m || !ready || !gen.current) return
    const ticket = ++genTicket.current
    setBusy('Вода заполняет низину…')
    try {
      const z = await heightsNow()
      const b = await gen.current.basin(z, m.w, m.h, p[0] / MASK_SCALE, p[1] / MASK_SCALE)
      if (ticket !== genTicket.current || masks.current !== m) return
      const rect: Rect = { x0: m.w, y0: m.h, x1: 0, y1: 0 }
      const cells = new Set(b.cells)
      for (const c of b.cells) {
        const x = c % m.w
        const y = (c - x) / m.w
        rect.x0 = Math.min(rect.x0, x)
        rect.y0 = Math.min(rect.y0, y)
        rect.x1 = Math.max(rect.x1, x + 1)
        rect.y1 = Math.max(rect.y1, y + 1)
      }
      // подпись — если у этого озера её ещё нет и слой подписей природы открыт
      const v0 = live.current.vec
      const inLake = (x: number, y: number) => cells.has(Math.floor((y * H) / MASK_SCALE) * m.w + Math.floor((x * W) / MASK_SCALE))
      let label: HomebrewMapLabel | null = null
      if (open(live.current.layers, 'nature') && !v0.labels.some((l) => inLake(l.x, l.y)) && v0.labels.length < MAX_LABELS) {
        setBusy('Придумываю название озеру…')
        const text = await quickName('geography-lake', 'Озеро')
        if (ticket !== genTicket.current || masks.current !== m) return
        const [cx, cy] = b.center
        label = { id: newPartId(), x: round4((cx * MASK_SCALE) / W), y: round4((cy * MASK_SCALE) / H), text, style: 'sea', size: 0.7, angle: 0 }
      }
      const before = live.current.vec
      pushUndo({ t: 'gen', rect, parts: m.copyRect(rect), vec: before, base: getBase() })
      const [A, B] = m.data
      for (const c of b.cells) {
        // вода без леса, гор, песка и снега под ней
        A[c * 4] = A[c * 4 + 1] = A[c * 4 + 2] = 0
        B[c * 4] = B[c * 4 + 1] = B[c * 4 + 2] = 0
      }
      if (label) {
        const next = { ...before, labels: [...before.labels, label] }
        live.current.vec = next
        setVec(next)
      }
      schedule({
        upload: rect,
        terrain: true,
        glyphs: { x0: rect.x0 * MASK_SCALE, y0: rect.y0 * MASK_SCALE, x1: rect.x1 * MASK_SCALE, y1: rect.y1 * MASK_SCALE },
      })
      setBlank(false)
      markDirty()
      setSaveError(null)
      say(label ? `Озеро «${label.text}» — уровень ${Math.round(b.level)} м` : `Низина залита — уровень воды ${Math.round(b.level)} м`)
    } catch (e) {
      say(e instanceof Error ? e.message : 'Воды не вышло')
    } finally {
      if (ticket === genTicket.current) setBusy(null)
    }
  }

  // совмещение подложки: щелчки по карте идут сюда, пока не набрано 4 точки
  pick.current = align
    ? (p: Pt) => {
        const pts = [...align.pts, p]
        if (align.step < 3) {
          setAlign({ step: (align.step + 1) as AlignStep, pts })
          return
        }
        setAlign(null)
        if (underlay) {
          setUnderlay(alignUnderlay(underlay, W, H, pts[0], pts[1], pts[2], pts[3]))
          markDirty()
        }
      }
    : null
  live.current.pick = pick.current

  // ---------- путешествие ----------
  // пути между остановками — в воркере, после короткой паузы (щелчки подряд не пересчитывают всё)
  useEffect(() => {
    if (!ready || trip.stops.length < 2 || !gen.current) {
      setLegs([])
      return
    }
    let alive = true
    const t = window.setTimeout(async () => {
      const m = masks.current
      if (!m || !gen.current) return
      setRouting(true)
      try {
        const z = await heightsNow()
        const v = live.current.vec
        const res = await gen.current.route(z, m.data[0].slice(), m.data[1].slice(), m.w, m.h, {
          stops: trip.stops.map(([x, y]) => [x / W, y / H]),
          mode: trip.mode,
          roads: v.lines.filter((l) => l.kind === 'road').map((l) => l.points),
          rivers: v.lines.filter((l) => l.kind === 'river').map((l) => l.points),
        })
        if (alive) setLegs(res)
      } catch (e) {
        if (alive) setSaveError(e instanceof Error ? e.message : 'Не удалось проложить путь')
      } finally {
        if (alive) setRouting(false)
      }
    }, 200)
    return () => {
      alive = false
      window.clearTimeout(t)
    }
  }, [ready, trip.stops, trip.mode, W, H, heightsNow, masks, live])
  const tripPlan = useMemo(() => {
    if (!kmPerPx || legs.length !== trip.stops.length - 1 || !legs.length) return null
    const places = vec.pins.map((p) => ({ x: p.x, y: p.y, name: p.label || pageTitle(p.page_id) || 'безымянное место' }))
    return planTrip(legs, { kmPerPx, W, H, mode: trip.mode, pace: trip.pace, places })
  }, [legs, kmPerPx, W, H, trip.mode, trip.pace, trip.stops.length, vec.pins, pageTitle])
  // дорога по дням: погода и встречи от зерна мира, маршрута и переброса
  const [tripSeason, setTripSeason] = useState<Season>('summer')
  const [tripRoll, setTripRoll] = useState(0)
  const [tripDay, setTripDay] = useState<number | null>(null)
  const tripDays = useMemo(() => {
    if (!tripPlan) return []
    let h = seed * 7919 + tripRoll * 104729
    for (const [x, y] of trip.stops) h = (h * 31 + Math.round(x) * 17 + Math.round(y)) % 2147483647
    return journey(tripPlan, { season: tripSeason, seed: h })
  }, [tripPlan, tripSeason, tripRoll, seed, trip.stops])
  const partyAt = tripDay !== null ? tripDays.find((d) => d.day === tripDay) : undefined
  useEffect(() => setTripDay(null), [trip.stops])
  const saveTrip = () => {
    const stops = trip.stops.map(([x, y]): [number, number] => [round4(x / W), round4(y / H)])
    const id = trip.id ?? newPartId()
    const r: HomebrewMapRoute = { id, name: trip.name.trim() || `Маршрут ${routes.length + 1}`, mode: trip.mode, pace: trip.pace, stops }
    setRoutes((rs) => (rs.some((x) => x.id === id) ? rs.map((x) => (x.id === id ? r : x)) : [...rs, r]))
    setTrip((t) => ({ ...t, id, name: r.name }))
    markDirty()
  }

  // ---------- заселение ----------
  const [settleMenu, setSettleMenu] = useState(false)
  /**
   * Города, дороги и подписи по рельефу; названия — из генераторов имён. Одним шагом отмены.
   * Повторно — сверка, а не второй слой: нетронутое прошлым заселением в границах прогона пересоздаётся
   * (знакомые места сохраняют название), ручное и правленое остаётся (settleMerge.ts)
   */
  const settleWorld = async (c: SettleChoice) => {
    const m = masks.current
    if (!m || !ready || !gen.current) return
    const ticket = ++genTicket.current
    setBusy('Заселяю мир: города, дороги, названия…')
    try {
      const z = await heightsNow()
      const v0 = live.current.vec
      const a = c.onlyArea && area.current?.some((x) => x === 1) ? area.current.slice() : null
      const scope: SettleScope = {
        towns: c.towns,
        roads: c.roads,
        labels: c.labels,
        kinds: c.kinds,
        inArea: a ? (x, y) => a[Math.min(m.h - 1, Math.floor(y * m.h)) * m.w + Math.min(m.w - 1, Math.floor(x * m.w))] === 1 : null,
      }
      const existing = settleExisting(v0, scope)
      const res = await gen.current.settle(z, m.data[0].slice(), m.data[1].slice(), m.w, m.h, {
        seed: live.current.seed,
        towns: c.towns,
        roads: c.roads,
        labels: c.labels,
        rivers: v0.lines.filter((l) => l.kind === 'river').map((l) => l.points),
        existing: existing.places,
        density: c.density,
        realms: c.realms,
        kinds: c.kinds,
        area: a,
      })
      if (ticket !== genTicket.current) return
      const ctx: SettleCtx = {
        genre: world.data.genre,
        culture: c.culture,
        width: W,
        newId: newPartId,
        max: { pins: MAX_PINS, lines: MAX_LINES, labels: MAX_LABELS, realms: MAX_REALMS },
      }
      // сухой прогон: сколько названий каких генераторов нужно новым местам и подписям
      const need = new Map<string, number>()
      settleMerge(v0, res, existing.pins, scope, ctx, (g) => (need.set(g, (need.get(g) ?? 0) + 1), ''))
      let names = new Map<string, string[]>()
      if (need.size) {
        setBusy('Придумываю названия…')
        names = await nameBatch(need, live.current.seed, namesOnMap(live.current.vec))
        if (ticket !== genTicket.current) return
      }
      const take = (g: string) => names.get(g)?.shift() ?? ''
      let summary: SettleSummary = { added: 0, updated: 0, removed: 0 }
      changeVec((v) => {
        const out = settleMerge(v, res, existing.pins, scope, ctx, take)
        summary = out.summary
        return { ...v, pins: out.pins, lines: out.lines, labels: out.labels, realms: out.realms }
      })
      setSaveError(null)
      if (!res.places.length && !res.labels.length && !res.roads.length) say('Здесь некого селить: в области нет удобной суши')
      else if (summary.removed || summary.updated)
        say(`Заселено заново: новых ${summary.added}, обновлено ${summary.updated}, убрано ${summary.removed}. Правленое руками не тронуто`)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Не удалось заселить мир')
    } finally {
      if (ticket === genTicket.current) setBusy(null)
    }
  }

  // ---------- область заселения ----------
  /** Кисть области: круги по пути мыши в маске размера масок; закрашенное — полупрозрачной заливкой */
  const paintArea = (from: Pt, to: Pt, erase: boolean) => {
    const m = masks.current
    if (!m) return
    if (!area.current || area.current.length !== m.w * m.h) {
      area.current = new Uint8Array(m.w * m.h)
      const cv = document.createElement('canvas')
      cv.width = m.w
      cv.height = m.h
      areaCanvas.current = cv
    }
    const a = area.current
    const r = Math.max(1, live.current.areaSize / 2 / MASK_SCALE)
    const [fx, fy] = [from[0] / MASK_SCALE, from[1] / MASK_SCALE]
    const [tx, ty] = [to[0] / MASK_SCALE, to[1] / MASK_SCALE]
    const n = Math.max(1, Math.ceil(Math.hypot(tx - fx, ty - fy) / Math.max(1, r * 0.4)))
    let x0 = m.w
    let y0 = m.h
    let x1 = -1
    let y1 = -1
    for (let k = 0; k <= n; k++) {
      const cx = fx + ((tx - fx) * k) / n
      const cy = fy + ((ty - fy) * k) / n
      const ya = Math.max(0, Math.floor(cy - r))
      const yb = Math.min(m.h - 1, Math.ceil(cy + r))
      const xa = Math.max(0, Math.floor(cx - r))
      const xb = Math.min(m.w - 1, Math.ceil(cx + r))
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) a[y * m.w + x] = erase ? 0 : 1
      x0 = Math.min(x0, xa)
      y0 = Math.min(y0, ya)
      x1 = Math.max(x1, xb)
      y1 = Math.max(y1, yb)
    }
    if (x1 < x0 || y1 < y0) return
    const ctx = areaCanvas.current!.getContext('2d')!
    const img = ctx.createImageData(x1 - x0 + 1, y1 - y0 + 1)
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        if (!a[y * m.w + x]) continue
        const o = ((y - y0) * img.width + (x - x0)) * 4
        img.data[o] = 255
        img.data[o + 1] = 190
        img.data[o + 2] = 60
        img.data[o + 3] = 100
      }
    ctx.putImageData(img, x0, y0)
    paintRef.current()
  }
  const endArea = () => {
    const a = area.current
    if (!a) return
    let s = 0
    for (let i = 0; i < a.length; i++) s += a[i]
    setAreaShare(s / a.length)
  }
  const clearArea = () => {
    area.current = null
    areaCanvas.current = null
    setAreaShare(0)
  }

  // ---------- слои ----------
  const setLayers = (ls: Layers) => {
    setLayersState(ls)
    storeLayers(ls)
    live.current.layers = ls
    // выбранное в скрытом или запертом слое — снять
    const s = live.current.sel
    const v = live.current.vec
    const lay =
      s?.kind === 'pin'
        ? 'places'
        : s?.kind === 'label'
          ? layerOfLabel(v.labels.find((x) => x.id === s.id) ?? { style: 'region' })
          : s?.kind === 'line'
            ? layerOfLine(v.lines.find((x) => x.id === s.id) ?? { kind: 'river' })
            : s?.kind === 'bridge'
              ? 'roads'
              : null
    if (lay && !open(ls, lay)) {
      setSel(null)
      setEditing(null)
    }
  }
  const layerCounts = useMemo(() => {
    const c: Partial<Record<LayerId, number>> = { places: vec.pins.length, realms: 0, nature: 0, borders: 0, roads: 0, rivers: 0, sketch: vec.sketch.length }
    for (const lb of vec.labels) c[layerOfLabel(lb)] = (c[layerOfLabel(lb)] ?? 0) + 1
    for (const l of vec.lines) c[layerOfLine(l)] = (c[layerOfLine(l)] ?? 0) + 1
    return c
  }, [vec])

  // ---------- подпись: вид у курсора, камера на неё, текст на месте ----------
  /** Камера на подпись: в середину окна, крупно настолько, чтобы читалась, но целиком */
  const focusLabel = (lb: HomebrewMapLabel) => {
    const st = stageRef.current
    if (!st) return
    const f = labelFrame(lb, W, H)
    const cur = view.current.z
    const whole = Math.min((0.8 * st.clientWidth) / f.w, (0.5 * st.clientHeight) / f.h)
    const readable = Math.min(1.6, (0.3 * st.clientWidth) / f.w)
    focusOn(f.cx, f.cy, Math.min(whole, Math.max(cur, readable)))
  }
  const pickKind = async (k: LabelKind) => {
    const menu = kindMenu
    if (!menu || kindBusy) return
    setKindBusy(k.id)
    let text = k.fallback
    try {
      text = await Promise.race([
        suggestName(k.gen, namesOnMap(live.current.vec)),
        new Promise<string>((_, no) => window.setTimeout(() => no(new Error('долго')), 2500)),
      ])
    } catch {
      /* без сети — название по виду, его тут же можно переписать */
    }
    setKindBusy(null)
    setKindMenu(null)
    setLabelStyle(k.style)
    const lb: HomebrewMapLabel = { id: newPartId(), x: round4(menu.p[0] / W), y: round4(menu.p[1] / H), text, style: k.style, size: k.size ?? 1, angle: 0 }
    changeVec((v) => ({ ...v, labels: [...v.labels, lb] }))
    setSel({ kind: 'label', id: lb.id })
    focusLabel(lb)
    setEditing(lb.id)
  }
  // Enter или F2 — править текст выбранной подписи на карте
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== 'F2') return
      const t = e.target
      if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(t.tagName))) return
      const s = live.current.sel
      if (s?.kind !== 'label') return
      e.preventDefault()
      setEditing(s.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [live])

  /** «Предложить название» для выбранной метки или подписи */
  const [naming, setNaming] = useState(false)
  const suggest = async (gen: string, current: string, apply: (t: string) => void) => {
    setNaming(true)
    try {
      apply(await suggestName(gen, [...namesOnMap(live.current.vec), current]))
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Не удалось придумать название')
    } finally {
      setNaming(false)
    }
  }

  const { doSave, download } = useMapSave({
    W,
    H,
    world,
    newPages,
    setNewPages,
    save,
    setSave,
    setSaveError,
    masks,
    terrain,
    glCanvas,
    glyphCanvas,
    live,
    flush,
    relief: { snowLine, contour, kmPerPx, climate, underlay, routes, gen: genRecipe },
    heightsNow,
  })
  saveRef.current = () => void doSave()

  // ---------- мастер карты ----------
  const [wiz, setWiz] = useState<MapWizardStep | null>(null)
  const [wizKey, setWizKey] = useState(0)
  // нынешний мир броска: место и климат — как на карте сейчас (их могли поправить на шаге «Климат»)
  const rollNow = useMemo((): WorldRoll | null => {
    if (!genRecipe) return null
    return {
      roll: genRecipe.roll,
      preset: genRecipe.preset ?? 'continent',
      terrain: seed,
      ...planetSpan(climate),
      temperature: climate.temperature,
      humidity: climate.humidity,
      realms: genRecipe.realms,
      culture: genRecipe.culture ?? '',
    }
  }, [genRecipe, seed, climate])
  const applyRoll = (w: WorldRoll, asked = false) => {
    if (!asked && !confirmNewWorld(true)) return
    const cl: ClimateOpts = { ...climate, share: w.share, center: w.center, temperature: w.temperature, humidity: w.humidity }
    setClimate(cl)
    live.current.climate = cl
    setGenRecipe((g) => ({ roll: w.roll, preset: w.preset, locks: g?.locks ?? [], realms: w.realms, culture: w.culture || null }))
    markDirty()
    void generate(w.preset, w.terrain)
    setPicked({ preset: w.preset, seed: w.terrain })
  }
  // «Случайный мир» в верхней строке: тот же бросок, что в мастере, с теми же замками.
  // Запертая форма не перерисовывается: суша и правки кистями остаются, пересчитывается только климат.
  const [backRolls, setBackRolls] = useState<WorldRoll[]>([])
  const menuRoll = (w: WorldRoll, back = false) => {
    const keepShape = !blank && !!rollNow && w.preset === rollNow.preset && w.terrain === rollNow.terrain
    if (keepShape ? !window.confirm('Бросить новый мир? Климат перекрасится, суша останется (можно отменить Ctrl+Z).') : !confirmNewWorld()) return
    setGenMenu(false)
    if (back) setBackRolls((h) => h.slice(0, -1))
    else if (rollNow) setBackRolls((h) => [...h, rollNow].slice(-30))
    if (!keepShape) return applyRoll(w, true)
    const cl: ClimateOpts = { ...climate, share: w.share, center: w.center, temperature: w.temperature, humidity: w.humidity }
    const moved = cl.share !== climate.share || cl.center !== climate.center || cl.temperature !== climate.temperature || cl.humidity !== climate.humidity
    setClimate(cl)
    live.current.climate = cl
    setGenRecipe((g) => ({ roll: w.roll, preset: w.preset, locks: g?.locks ?? [], realms: w.realms, culture: w.culture || null }))
    markDirty()
    if (moved) void applyClimate(cl)
  }
  const setLocks = (locks: WorldRollPart[]) => {
    setGenRecipe((g) => ({ ...(g ?? { roll: newRoll(), preset: picked?.preset ?? null, realms: 0, culture: null }), locks }))
    markDirty()
  }
  const [picked, setPicked] = useState<{ preset: Preset; seed: number } | null>(null)
  // метки, что были до мастера: статьи получают только поставленные в нём
  const [wizBase, setWizBase] = useState<ReadonlySet<string>>(() => new Set())
  const newPinIds = useMemo(() => new Set(vec.pins.filter((p) => !wizBase.has(p.id)).map((p) => p.id)), [vec.pins, wizBase])
  const openWizard = useCallback(
    (step: MapWizardStep) => {
      setWizBase(new Set(live.current.vec.pins.map((p) => p.id)))
      setWizKey((k) => k + 1)
      setWiz(step)
    },
    [live],
  )
  // пустая карта открывается мастером; из мастера мира с готовой картой — сразу на «Места»
  const wizInit = useRef(false)
  useEffect(() => {
    if (!ready || wizInit.current) return
    wizInit.current = true
    if (intro) {
      if (!initial) setStyle(genreStyle(world.data.genre))
      openWizard('way')
    } else if (fromWorldWizard) openWizard('places')
  }, [ready, intro, initial, fromWorldWizard, openWizard, world.data.genre])

  const onPlaces = useCallback(() => {
    setTool('pin')
    setSel(null)
  }, [])
  const uploadPicture = async (url: string) => {
    try {
      const fresh = await getHomebrew(world.id)
      if (fresh.kind !== 'setting') throw new Error('Запись больше не мир')
      await updateHomebrew(world.id, { data: { ...fresh.data, map: { ...emptyMap(), image: url }, map_image: null } })
      navigate(`/homebrew/${world.id}/edit`)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Не удалось сохранить картинку')
    }
  }
  // «Готово»: каждой новой метке — статья раздела «Места», затем сохранение (после перерисовки — со свежими данными)
  const [finishing, setFinishing] = useState<'queued' | 'saving' | null>(null)
  const finishWizard = () => {
    const pagesNew: HomebrewWikiPage[] = []
    const link = new Map<string, string>()
    for (const pin of vec.pins) {
      // заселённые генератором — без статей: статья появится по кнопке у конкретной метки
      if (!newPinIds.has(pin.id) || pin.page_id || pin.origin) continue
      const page: HomebrewWikiPage = { id: newPartId(), title: pin.label.trim() || 'Новое место', body: '', tags: [], category: 'place', parent_id: null }
      pagesNew.push(page)
      link.set(pin.id, page.id)
    }
    if (pagesNew.length) {
      setNewPages((ps) => [...ps, ...pagesNew])
      changeVec((v) => ({ ...v, pins: v.pins.map((p) => (link.has(p.id) ? { ...p, page_id: link.get(p.id)!, label: '' } : p)) }))
    }
    setFinishing('queued')
  }
  useEffect(() => {
    if (finishing === 'queued') {
      setFinishing('saving')
      void doSave()
    } else if (finishing === 'saving' && (save === 'saved' || save === 'error')) {
      setFinishing(null)
      if (save === 'error') return
      setWiz(null)
      if (fromWorldWizard) navigate(`/homebrew/${world.id}/edit`)
    }
  }, [finishing, save, doSave, fromWorldWizard, navigate, world.id])

  const leave = (to: string) => {
    if ((save === 'dirty' || save === 'error') && !window.confirm('Карта не сохранена. Уйти без сохранения?')) return
    navigate(to)
  }

  // ---------- выбранное ----------
  const selPin = sel?.kind === 'pin' ? vec.pins.find((x) => x.id === sel.id) : undefined
  const selLabel = sel?.kind === 'label' ? vec.labels.find((x) => x.id === sel.id) : undefined
  const selLine = sel?.kind === 'line' ? vec.lines.find((x) => x.id === sel.id) : undefined
  const selBridge = useMemo(() => {
    if (sel?.kind !== 'bridge') return null
    const [fx, fy] = sel.id.split(':').map(Number)
    return { ford: isFord(vec.fords, fx * W, fy * H, W, H) }
  }, [sel, vec.fords, W, H])
  const dockInput = useCallback((el: HTMLInputElement | null) => {
    if (el && focusDock.current) {
      focusDock.current = false
      el.focus()
      el.select()
    }
  }, [])

  const patchPin = (p: Partial<HomebrewMapPin>, key?: string) =>
    selPin &&
    changeVec(
      (v) => ({
        ...v,
        pins: v.pins.map((x) => (x.id === selPin.id ? { ...x, ...p } : x)),
      }),
      key,
    )
  const patchLabel = (p: Partial<HomebrewMapLabel>, key?: string) =>
    selLabel &&
    changeVec(
      (v) => ({
        ...v,
        labels: v.labels.map((x) => (x.id === selLabel.id ? { ...x, ...p } : x)),
      }),
      key,
    )
  const patchLine = (p: Partial<HomebrewMapLine>, key?: string) =>
    selLine &&
    changeVec(
      (v) => ({
        ...v,
        lines: v.lines.map((x) => (x.id === selLine.id ? { ...x, ...p } : x)),
      }),
      key,
    )

  // ---------- карта города ----------
  /** город метки: открыть; нет — создать (вода — по карте мира, культура — королевства); карта сначала сохраняется */
  const [cityGo, setCityGo] = useState<{ id: string; phase: 'queued' | 'saving' } | null>(null)
  const openCity = async () => {
    const pin = selPin
    if (!pin || busy || cityGo) return
    if (pin.city_id) {
      setCityGo({ id: pin.city_id, phase: 'queued' })
      return
    }
    setBusy('Строю город…')
    try {
      const realm = pin.realm ? live.current.vec.realms.find((r) => r.id === pin.realm) : undefined
      const size = ({ capital: 'capital', city: 'city', port: 'town', town: 'town', castle: 'village' } as const)[pin.icon as 'city'] ?? 'town'
      const made = await createCity(world.id, pin.id, {
        name: pin.label.trim() || pageTitle(pin.page_id) || 'Город',
        seed: Math.floor(Math.random() * 2 ** 31),
        gen: SERVER_GEN,
        size,
        // берег и река — по карте мира: город их берёт у метки при каждом открытии
        coast: 'auto',
        culture: realm?.culture ?? placeGenerator('capital', 0, world.data.genre, null),
        ...(pin.icon === 'castle' ? { citadel: true, walls: true } : {}),
      })
      changeVec((v) => ({ ...v, pins: v.pins.map((x) => (x.id === pin.id ? { ...x, city_id: made.id } : x)) }))
      setCityGo({ id: made.id, phase: 'queued' })
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Не удалось создать город')
    } finally {
      setBusy(null)
    }
  }
  useEffect(() => {
    if (!cityGo) return
    if (cityGo.phase === 'queued') {
      if (save === 'clean' || save === 'saved') navigate(`/homebrew/${world.id}/city/${cityGo.id}`)
      else {
        setCityGo({ ...cityGo, phase: 'saving' })
        void doSave()
      }
    } else if (save === 'saved') navigate(`/homebrew/${world.id}/city/${cityGo.id}`)
    else if (save === 'error') setCityGo(null)
  }, [cityGo, save, doSave, navigate, world.id])

  const createArticle = () => {
    if (!selPin) return
    const title = selPin.label.trim() || 'Новое место'
    const page: HomebrewWikiPage = {
      id: newPartId(),
      title,
      body: '',
      tags: [],
      category: 'place',
      parent_id: null,
    }
    setNewPages((ps) => [...ps, page])
    patchPin({ page_id: page.id, label: '' })
  }

  const brushTool = isBrush(tool) ? tool : null
  const info = TOOL[tool]

  const dock = mapDock({
    selPin,
    selLabel,
    selLine,
    selBridge,
    brushTool,
    tool,
    info,
    brushes,
    setBrushes,
    erase,
    setErase,
    roughness,
    setRoughness,
    setSeed,
    markDirty,
    lineWidth,
    setLineWidth,
    labelStyle,
    pinIcon,
    setPinIcon,
    pages,
    pageTitle,
    dockInput,
    patchPin,
    patchLabel,
    patchLine,
    createArticle,
    openCity: () => void openCity(),
    realms: vec.realms,
    deleteSelected,
    kmPerPx,
    W,
    H,
    sculptMode,
    setSculptMode,
    sculptLimit,
    setSculptLimit,
    sketchColor,
    setSketchColor,
    showSketch,
    setShowSketch: (v: boolean) => setLayers({ ...layers, sketch: { ...layers.sketch, hidden: !v } }),
    sketchCount: vec.sketch.length,
    clearSketch: () => changeVec((v) => ({ ...v, sketch: [] })),
    measure,
    clearMeasure: () => setMeasure({ pts: [], closed: false }),
    naming,
    suggestPin: () => selPin && void suggest(pinGenerator(selPin.icon, world.data.genre), selPin.label, (t) => patchPin({ label: t })),
    suggestLabel: () => selLabel && void suggest(labelGenerator(selLabel.style), selLabel.text, (t) => patchLabel({ text: t })),
    editLabel: () => selLabel && setEditing(selLabel.id),
    area: { size: areaSize, setSize: setAreaSize, share: areaShare, clear: clearArea, settle: () => setSettleMenu(true) },
  })
  const editLabel = editing ? vec.labels.find((x) => x.id === editing) : undefined

  const saveLabel =
    save === 'saving' ? (
      <>
        <Loader2 className="spin" aria-hidden="true" /> Сохраняю…
      </>
    ) : save === 'saved' ? (
      <>
        <Check aria-hidden="true" /> Сохранено
      </>
    ) : (
      <>
        <Save aria-hidden="true" /> Сохранить
      </>
    )

  return (
    <div data-skin="atlas" className="wm-page">
      <div className="wm-top">
        <button type="button" className="wm-back" onClick={() => leave(`/homebrew/${world.id}/edit`)}>
          <ArrowLeft aria-hidden="true" /> {world.data.name || 'Мир'}
        </button>
        <span className="wm-title">Карта мира</span>
        <nav className="wm-style" aria-label="Стиль карты">
          {(
            [
              ['painted', 'Цветная'],
              ['parchment', 'Пергамент'],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              className={style === v ? 'is-on' : ''}
              aria-pressed={style === v}
              onClick={() => {
                setStyle(v)
                markDirty()
              }}
            >
              {l}
            </button>
          ))}
        </nav>
        <div className="wm-menu">
          <button
            type="button"
            className="wm-btn"
            onClick={() => setReliefMenu((v) => !v)}
            disabled={!ready}
            aria-expanded={reliefMenu}
            title="Масштаб, снег на вершинах, горизонтали"
          >
            <Mountain aria-hidden="true" /> Рельеф
          </button>
          {reliefMenu && (
            <ReliefMenu
              W={W}
              kmPerPx={kmPerPx}
              snowLine={snowLine}
              contour={contour}
              onKmPerPx={(v) => {
                setKmPerPx(v)
                markDirty()
              }}
              onSnowLine={(v) => {
                setSnowLine(v)
                markDirty()
              }}
              onContour={(v) => {
                setContour(v)
                markDirty()
              }}
              climate={climate}
              onClimate={(c) => {
                setClimate(c)
                markDirty()
              }}
              inArea={areaShare > 0}
              onApplyClimate={() => {
                const where = areaShare > 0 ? ' в закрашенной области' : ''
                if (
                  window.confirm(`Перекрасить лес, пустыни, снег и болота по климату${where}? Нарисованное этими кистями заменится (можно отменить Ctrl+Z).`)
                ) {
                  setReliefMenu(false)
                  void applyClimate(climate, areaShare > 0)
                }
              }}
              onRivers={() => {
                setReliefMenu(false)
                void rerunRivers(areaShare > 0)
              }}
              onClose={() => setReliefMenu(false)}
            />
          )}
        </div>
        <div className="wm-menu">
          <button
            type="button"
            className="wm-btn"
            onClick={() => setUnderlayMenu((v) => !v)}
            disabled={!ready}
            aria-expanded={underlayMenu}
            title="Картинка под картой, чтобы обвести"
          >
            <ImageIcon aria-hidden="true" /> Подложка
          </button>
          {underlayMenu && (
            <UnderlayMenu
              value={underlay}
              onChange={(u) => {
                setUnderlay(u)
                markDirty()
              }}
              onAlign={() => {
                setUnderlayMenu(false)
                setUnderlay((u) => u && { ...u, visible: true })
                setAlign({ step: 0, pts: [] })
              }}
              onClose={() => setUnderlayMenu(false)}
            />
          )}
        </div>
        <div className="wm-menu">
          <button
            type="button"
            className="wm-btn"
            onClick={() => setSettleMenu((v) => !v)}
            disabled={!ready || blank}
            aria-expanded={settleMenu}
            title={blank ? 'Сначала нарисуйте или создайте сушу' : 'Города, дороги и названия земель — сами'}
          >
            <Castle aria-hidden="true" /> Заселить
          </button>
          {settleMenu && (
            <SettleMenu
              recipe={genRecipe}
              areaShare={areaShare}
              onSettle={(c) => {
                setSettleMenu(false)
                void settleWorld(c)
              }}
              onPaintArea={() => {
                setSettleMenu(false)
                setSel(null)
                setTool('area')
              }}
              onClearArea={clearArea}
              onClose={() => setSettleMenu(false)}
            />
          )}
        </div>
        <div className="wm-menu">
          <button
            type="button"
            className={`wm-btn${LAYERS.some((l) => layers[l.id].hidden || layers[l.id].locked) ? ' is-on' : ''}`}
            onClick={() => setLayersMenu((v) => !v)}
            disabled={!ready}
            aria-expanded={layersMenu}
            title="Слои: скрыть или запереть ландшафт, названия, города…"
          >
            <LayersIcon aria-hidden="true" /> Слои
          </button>
          {layersMenu && <LayersMenu layers={layers} counts={layerCounts} onChange={setLayers} onClose={() => setLayersMenu(false)} />}
        </div>
        <span className="wm-top-gap" />
        <button type="button" className="wm-icon" onClick={doUndo} disabled={!undoN} title="Отменить (Ctrl+Z)" aria-label="Отменить">
          <Undo2 aria-hidden="true" />
        </button>
        <button type="button" className="wm-icon" onClick={doRedo} disabled={!redoN} title="Вернуть (Ctrl+Shift+Z)" aria-label="Вернуть">
          <Redo2 aria-hidden="true" />
        </button>
        {!wiz && (
          <button
            type="button"
            className="wm-btn"
            onClick={() => openWizard(blank ? 'way' : 'places')}
            disabled={!ready}
            title="Мастер карты: форма, вид, главные места"
          >
            <Wand2 aria-hidden="true" /> Мастер
          </button>
        )}
        <div className="wm-menu">
          <button
            type="button"
            className="wm-btn"
            onClick={() => setGenMenu((v) => !v)}
            disabled={!ready}
            aria-expanded={genMenu}
            title="Случайная суша с горами, лесами и пустынями"
          >
            <Dices aria-hidden="true" /> Случайный мир
          </button>
          {genMenu && (
            <div className="wm-menu-list wm-roll-menu" role="menu">
              <div className="wm-roll-nav">
                <button
                  type="button"
                  className="wm-icon"
                  onClick={() => menuRoll(backRolls[backRolls.length - 1], true)}
                  disabled={!backRolls.length}
                  aria-label="Прошлый мир"
                  title="Вернуть прошлый мир"
                >
                  <ChevronLeft aria-hidden="true" />
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="cs-btn"
                  onClick={() => menuRoll(rollWorld(newRoll(), new Set(genRecipe?.locks ?? []), rollNow, world.data.genre))}
                >
                  <Dices aria-hidden="true" /> {rollNow ? 'Другой мир' : 'Бросить мир'}
                </button>
              </div>
              <RollParts roll={rollNow} locks={genRecipe?.locks ?? []} onLocks={setLocks} />
              <small className="wm-roll-menu-sub">Только форма суши</small>
              {(Object.keys(PRESET_LABEL) as Preset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    if (!confirmNewWorld()) return
                    void generate(p)
                    setGenRecipe((g) => (g ? { ...g, preset: p } : g))
                  }}
                >
                  {PRESET_LABEL[p]}
                </button>
              ))}
              <small className="wm-roll-menu-sub">Рельеф остаётся</small>
              <button type="button" role="menuitem" onClick={clearWorld} title="Стереть места, карты городов, дороги, границы, королевства, подписи и наброски">
                <Eraser aria-hidden="true" /> Очистить мир
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          className="wm-icon"
          onClick={() => void download()}
          disabled={!ready}
          title="Скачать картинку карты (PNG, без меток)"
          aria-label="Скачать картинку"
        >
          <Download aria-hidden="true" />
        </button>
        <button type="button" className="wm-btn" onClick={() => leave(`/homebrew/${world.id}?w=map`)} title="Страница мира, вкладка «Карта»">
          <Eye aria-hidden="true" /> На странице мира
        </button>
        <button
          type="button"
          className={`cs-btn wm-save${save === 'dirty' ? ' is-dirty' : ''}`}
          onClick={() => void doSave()}
          disabled={!ready || save === 'saving'}
          title="Сохранить (Ctrl+S)"
        >
          {saveLabel}
        </button>
      </div>
      {saveError && (
        <p className="wm-error" role="alert">
          {saveError}
        </p>
      )}

      <div className="wm-body">
        <nav className="wm-tools" aria-label="Инструменты">
          {TOOL_GROUPS.map((g, i) => (
            <div key={i} className="wm-tool-group">
              {g.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={tool === t.id ? 'is-on' : ''}
                  aria-pressed={tool === t.id}
                  title={`${t.label} (${t.key})`}
                  aria-label={t.label}
                  onClick={() => {
                    setTool(t.id)
                    if (t.id !== 'select') setSel(null)
                  }}
                >
                  <t.icon aria-hidden="true" />
                </button>
              ))}
            </div>
          ))}
          <div className="wm-tool-group wm-tool-end">
            <button type="button" onClick={fit} title="Вся карта (0)" aria-label="Вся карта">
              <Maximize aria-hidden="true" />
            </button>
            <span className="wm-zoom">{Math.round(zoom * 100)}%</span>
          </div>
        </nav>

        <div
          ref={stageRef}
          className={`wm-stage is-${isBrush(tool) ? 'brush' : isLine(tool) || align || ['label', 'pin', 'spring', 'lake', 'measure', 'sketch', 'travel'].includes(tool) ? 'place' : 'select'}${erase && isBrush(tool) && tool !== 'land' && tool !== 'sea' && tool !== 'smooth' ? ' is-erase' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={() => cursorRef.current && (cursorRef.current.style.display = 'none')}
          onContextMenu={(e) => e.preventDefault()}
          onDoubleClick={(e) => {
            const c = vecCanvas.current
            if (!c || !ready) return
            const p = toMap(e)
            const hit = hitTest(c.getContext('2d')!, filterVec(vec, layers, true), p[0], p[1], 6 / view.current.z)
            if (hit?.kind !== 'label') return
            setKindMenu(null)
            setSel(hit)
            setEditing(hit.id)
          }}
        >
          <div ref={worldRef} className="wm-world" style={{ width: W, height: H }}>
            <canvas ref={glCanvas} width={W} height={H} style={layers.terrain.hidden ? { visibility: 'hidden' } : undefined} />
            <canvas ref={glyphCanvas} width={W} height={H} style={layers.terrain.hidden ? { visibility: 'hidden' } : undefined} />
            {underlay?.visible && (
              <img
                className="wm-underlay"
                src={underlay.url}
                alt=""
                draggable={false}
                style={{
                  left: underlay.x * W,
                  top: underlay.y * H,
                  width: underlay.scale * W,
                  opacity: underlay.opacity,
                  transform: `rotate(${underlay.angle}deg)`,
                }}
              />
            )}
            <canvas ref={vecCanvas} width={W} height={H} />
            <div ref={cursorRef} className="wm-cursor" />
            {selLabel && !editing && (tool === 'select' || tool === 'label') && open(layers, layerOfLabel(selLabel)) && (
              <LabelGizmo
                label={selLabel}
                W={W}
                H={H}
                toMap={toMap}
                onBegin={() => (gizmoKey.current = `gizmo-${selLabel.id}-${Date.now()}`)}
                onChange={(p) => patchLabel(p, gizmoKey.current)}
                onEdit={() => setEditing(selLabel.id)}
              />
            )}
            {editLabel && (
              <LabelTextEdit
                key={editLabel.id}
                label={editLabel}
                W={W}
                H={H}
                style={style}
                onCommit={(text) => {
                  if (text !== editLabel.text) changeVec((v) => ({ ...v, labels: v.labels.map((x) => (x.id === editLabel.id ? { ...x, text } : x)) }))
                  setEditing(null)
                }}
                onCancel={() => setEditing(null)}
              />
            )}
          </div>
          {kindMenu && (
            <LabelKindMenu
              x={kindMenu.x}
              y={kindMenu.y}
              busy={kindBusy}
              blocked={(k) => !open(layers, layerOfStyle(k.style))}
              onPick={(k) => void pickKind(k)}
              onClose={() => !kindBusy && setKindMenu(null)}
            />
          )}
          {notice && (
            <p className="wm-busy wm-notice" role="status">
              {notice}
            </p>
          )}
          {glError && <p className="wm-stage-msg">{glError}</p>}
          {ready && tool === 'travel' && !wiz && (
            <TravelPanel
              mode={trip.mode}
              pace={trip.pace}
              name={trip.name}
              stops={trip.stops.length}
              plan={tripPlan}
              busy={routing}
              kmPerPx={kmPerPx}
              routes={routes}
              routeId={trip.id}
              season={tripSeason}
              days={tripDays}
              day={tripDay}
              onSeason={setTripSeason}
              onDay={setTripDay}
              onReroll={() => setTripRoll((n) => n + 1)}
              onMode={(mode) => setTrip((t) => ({ ...t, mode }))}
              onPace={(pace) => setTrip((t) => ({ ...t, pace }))}
              onName={(name) => setTrip((t) => ({ ...t, name }))}
              onClear={() => setTrip((t) => ({ ...t, id: null, name: '', stops: [] }))}
              onSave={saveTrip}
              onOpen={(rid) => {
                const r = routes.find((x) => x.id === rid)
                if (r) setTrip({ id: r.id, name: r.name, mode: r.mode, pace: r.pace, stops: r.stops.map(([x, y]): Pt => [x * W, y * H]) })
              }}
              onDelete={() => {
                setRoutes((rs) => rs.filter((x) => x.id !== trip.id))
                setTrip((t) => ({ ...t, id: null, name: '', stops: [] }))
                markDirty()
              }}
            />
          )}
          {align && (
            <p className="wm-busy wm-align" role="status">
              {ALIGN_HINT[align.step]} · Esc — отмена
            </p>
          )}
          {busy && (
            <p className="wm-busy" role="status">
              <Loader2 className="spin" aria-hidden="true" /> {busy}
            </p>
          )}
          {ready && wiz && (
            <MapWizard
              key={wizKey}
              start={wiz}
              genre={world.data.genre}
              blank={blank}
              hadUpload={hadUpload}
              style={style}
              roughness={roughness}
              W={W}
              climate={climate}
              onClimate={(c) => {
                setClimate(c)
                live.current.climate = c
                markDirty()
                // мир только что из генератора — климат можно перекрашивать смело
                window.clearTimeout(climateTimer.current)
                climateTimer.current = window.setTimeout(() => void applyClimate(c), 250)
              }}
              kmPerPx={kmPerPx}
              onKmPerPx={(v) => {
                setKmPerPx(v)
                markDirty()
              }}
              pins={vec.pins}
              newPinIds={newPinIds}
              picked={picked}
              saving={!!finishing}
              onStyle={(v) => {
                setStyle(v)
                markDirty()
              }}
              onRoughness={(r) => {
                setRoughness(r)
                markDirty()
              }}
              roll={rollNow}
              locks={genRecipe?.locks ?? []}
              onLocks={setLocks}
              onRoll={applyRoll}
              onGenerate={(preset, s) => {
                if (!confirmNewWorld(true)) return
                void generate(preset, s)
                setPicked({ preset, seed: s })
                setGenRecipe((g) => (g ? { ...g, preset } : { roll: newRoll(), preset, locks: [], realms: 0, culture: null }))
              }}
              onDraw={() => {
                setTool('land')
                setWiz(null)
              }}
              onUpload={(url) => void uploadPicture(url)}
              onPlaces={onPlaces}
              onPinPatch={(pid, p, key) => changeVec((v) => ({ ...v, pins: v.pins.map((x) => (x.id === pid ? { ...x, ...p } : x)) }), key)}
              onPinRemove={(pid) => {
                changeVec((v) => ({ ...v, pins: v.pins.filter((x) => x.id !== pid) }))
                setSel(null)
              }}
              onFinish={finishWizard}
              onClose={() => setWiz(null)}
            />
          )}
        </div>
      </div>

      <div className="wm-dock" role="toolbar" aria-label="Настройки инструмента">
        {dock}
      </div>
    </div>
  )
}
