/**
 * Редактор карты мира: /homebrew/:id/map. Слева шесть групп инструментов, посередине карта, справа одна
 * панель: настройки инструмента, выбранное на карте, «Создать само» или «Вид». Пустой мир сразу
 * открывается сгенерированным; на сервер ничего не пишется до «Сохранить».
 *
 * Кисти красят маски (суша, горы, лес, пустыня, снег, болото), шейдер строит из них берег с шумом,
 * мелководье, рельеф и цвета; значки гор и деревьев расставляются сами. Поверх — реки, дороги,
 * границы, подписи и метки, связанные со статьями мира. «Сохранить» загружает маски и готовую
 * картинку и пишет карту в данные мира.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Building2, Image as ImageIcon, Keyboard, Loader2, SlidersHorizontal, Type, Wand2, Waves } from 'lucide-react'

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
import type { Preset, Rect } from './masks'
import type { MapStyle } from './terrainGL'
import { drawVectors, hitTest, isFord, labelFrame, LINE_LOOK, type Selection } from './vectors'
import { createCity, deleteCity } from '../../../api/worldCities'
import { SERVER_GEN } from '../city/serverPlan'
import { freshKey } from '../city/cityTools'
import { writeString } from '../../../lib/storage'
import { useAsync } from '../../../hooks/useAsync'
import {
  DEFAULT_BRUSH,
  TOOL,
  canErase,
  groupOf,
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
import { Button, buttonClass } from '../../../ui/kit'
import { useMapView } from './useMapView'
import { useUndoHistory } from './useUndoHistory'
import { useMapPointer } from './useMapPointer'
import { useMapKeys } from './useMapKeys'
import { useMapSave } from './useMapSave'
import { MapTopBar, type MapPanel } from './MapTopBar'
import { MapToolRail } from './MapToolRail'
import { MapSidePanel } from './MapSidePanel'
import { ToolPanel } from './ToolPanel'
import { BridgePanel, LabelPanel, LinePanel, PinPanel } from './SelectionPanel'
import { GeneratePanel, GenerateFoot } from './GeneratePanel'
import { inScope, type GenStep } from './genSteps'
import { KeysPanel } from './KeysPanel'
import { ViewPanel } from './ViewPanel'
import { genrePreset, genreStyle } from './preview'
import { hashString } from '../../../lib/random'
import { startTour } from '../../../tours/store'
import { drawScaleBar, fmtKm, kmPerPxFor, snowLineOf } from './relief'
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
import { UnderlayPanel } from './UnderlayPanel'
import { ALIGN_HINT, alignUnderlay, type AlignStep } from './underlay'
import { MASK_SCALE } from './masks'
import { mergeInArea, riversInArea } from './areaOps'
import type { Pt } from './vectorBase'
import type { SettleChoice } from './SettleStep'
import { settleExisting, settleMerge, type SettleCtx, type SettleScope, type SettleSummary } from './settleMerge'
import { labelGenerator, nameBatch, namesOnMap, pinGenerator, placeGenerator, suggestName } from './placeNames'
import { LabelGizmo, LabelTextEdit } from './LabelGizmo'
import { LabelKindMenu } from './LabelKindMenu'
import type { LabelKind } from './labelKinds'
import { fitSpan, kmOfShare, shareOfKm, type Span } from './globe'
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
      <Link to={`/homebrew/${id}`} className={buttonClass({ variant: 'primary' })}>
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

  const [tool, setTool] = useState<Tool>('select')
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
  const [climate, setClimate] = useState<ClimateOpts>(() => ({ ...DEFAULT_CLIMATE, ...initial?.climate }))
  /** рецепт мира от сида: бросок, замки, королевства и культура для «Заселить» */
  const [genRecipe, setGenRecipe] = useState<HomebrewMapGen | null>(() => initial?.gen ?? null)
  const [sculptMode, setSculptMode] = useState<SculptMode>('raise')
  const [sculptLimit, setSculptLimit] = useState<SculptLimit>({ kind: 'all', height: 1000 })
  const [sketchColor, setSketchColor] = useState<SketchColor>('red')
  // слои редактора: что видно и что заперто (помнятся в браузере)
  const [layers, setLayersState] = useState<Layers>(loadLayers)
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
  // правая панель: null — инструмент; выбранное на карте показывается поверх любой
  const [panel, setPanel] = useState<MapPanel | null>(null)
  const [genStep, setGenStep] = useState<GenStep>('world')
  /** шаги «Создать само» работают по закрашенной области, а не по всей карте */
  const [areaOn, setAreaOn] = useState(false)
  /** телефон: панель свёрнута до заголовка */
  const [shut, setShut] = useState(false)
  /** на карте есть нарисованное руками: новый мир и климат его сотрут — сначала спросить */
  const [painted, setPainted] = useState(true)
  /** при первом входе создаётся мир: рисовать ещё рано */
  const [booting, setBooting] = useState(false)

  /** Взять инструмент: в правой панели — его настройки */
  const pickTool = (t: Tool) => {
    if (t === 'area') return openGenerate(inScope(genStep) ? genStep : 'people', true)
    setTool(t)
    setErase(false)
    setPanel(null)
    setShut(false)
    if (t !== 'select') setSel(null)
  }
  /** «Рисовать | Стереть»; у «Суши» стирание — это вода */
  const erasing = tool === 'sea' || erase
  const setErasing = (v: boolean) => (tool === 'land' || tool === 'sea' ? setTool(v ? 'sea' : 'land') : setErase(v))
  /** «Создать само» на шаге step; инструмент — под шаг: места, область или просто двигать карту */
  const openGenerate = (step: GenStep, area = areaOn) => {
    setPanel('generate')
    setGenStep(step)
    setAreaOn(area)
    setErase(false)
    setSel(null)
    setShut(false)
    setTool(step === 'articles' ? 'pin' : area && inScope(step) ? 'area' : 'select')
  }
  const openPanel = (p: MapPanel) => {
    if (p === panel && !sel) return pickTool('select')
    if (p === 'generate') return openGenerate(blank ? 'world' : genStep)
    setSel(null)
    setPanel(p)
    setShut(false)
    setTool('select')
  }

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

  const { glCanvas, glyphCanvas, masks, terrain, flush, schedule, setBase, getBase, heightsNow, beginSculpt, showSculpt, endSculpt, loadFailed, reload, picture, landAt } = useMapEngine({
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
    if (areaCanvas.current && tool === 'area') {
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
      land: landAt,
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
  // берег сдвинулся — ущелье у моря рисуется иначе
  useEffect(() => {
    let raf = 0
    const off = picture.subscribe(() => {
      if (raf || !live.current.vec.lines.some((l) => l.kind === 'canyon')) return
      raf = requestAnimationFrame(() => {
        raf = 0
        paintRef.current()
      })
    })
    return () => {
      off()
      cancelAnimationFrame(raf)
    }
  }, [picture])

  const { view, userMoved, applyView, fit, zoomAt, toMap, focusOn } = useMapView({ W, H, stageRef, worldRef, setZoom })
  const heightBase = useMemo(() => ({ get: getBase, set: (b: HeightBase) => setBase(b.base, b.dbase) }), [getBase, setBase])
  const {
    undoN,
    redoN,
    pushUndo,
    changeVec,
    lastVecKey,
    doUndo: undo,
    doRedo: redo,
  } = useUndoHistory({
    masks,
    live,
    setVec,
    setSel,
    setBlank,
    schedule,
    markDirty,
    heightBase,
  })
  // отмена могла вернуть нарисованное — дальше снова спрашиваем
  const doUndo = useCallback(() => {
    setPainted(true)
    undo()
  }, [undo])
  const doRedo = useCallback(() => {
    setPainted(true)
    redo()
  }, [redo])
  const focusDock = useRef(false)
  const { onPointerDown, onPointerMove, onPointerUp, draftRef, sketchDraft, spaceDown } = useMapPointer({
    ready: ready && !booting,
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
    changeVec: (fn, key) => {
      setPainted(true)
      changeVec(fn, key)
    },
    pushUndo: (u) => {
      setPainted(true)
      pushUndo(u)
    },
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
      say(`Слой «${LAYERS.find((x) => x.id === layer)!.label}» ${live.current.layers[layer].hidden ? 'скрыт' : 'заперт'} — откройте его в «Виде»`),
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
    toggleErase: () => setErasing(!erasing),
    fit,
    zoomAt,
    pickTool,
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
  /**
   * Спросить перед тем, как стереть карту: новый мир убирает и рельеф, и всё поверх — места (и карты их городов),
   * дороги, королевства, подписи, наброски, маршруты. Пока на карте только сгенерированное, не спрашивать.
   */
  const confirmWipe = (what = 'Создать новый мир? Суша, рельеф и реки нарисуются заново.') => {
    if (blank) return true
    const { parts, cities } = onTop()
    if (!parts.length && !painted) return true
    const gone = parts.length ? `\n\nБудет стёрто: ${parts.join(', ')}. Статьи мира останутся.` : ''
    const undo = cities
      ? '\n\nКарты городов удалятся при сохранении карты — после этого их не вернуть. До сохранения всё отменяет Ctrl+Z.'
      : '\n\nМожно отменить Ctrl+Z.'
    return window.confirm(`${what}${gone}${undo}`)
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
    const { parts, cities } = onTop()
    if (!parts.length) return say('Мир и так чист: на карте ничего, кроме рельефа и рек')
    const undo = cities
      ? '\n\nКарты городов удалятся при сохранении карты — после этого их не вернуть. До сохранения всё отменяет Ctrl+Z.'
      : '\n\nМожно отменить Ctrl+Z.'
    if (!window.confirm(`Очистить мир? Рельеф и реки останутся.\n\nБудет стёрто: ${parts.join(', ')}. Статьи мира останутся.${undo}`)) return
    for (const p of live.current.vec.pins) if (p.city_id) dropCities.current.add(p.city_id)
    changeVec((v) => ({
      ...v,
      pins: [],
      labels: [],
      realms: [],
      sketch: [],
      fords: [],
      lines: v.lines.filter((l) => l.kind === 'river' || l.kind === 'canyon'),
    }))
    setRoutes([])
    setSel(null)
  }
  const genTicket = useRef(0)
  const climateTimer = useRef(0)
  /**
   * Новый мир из генератора (воркер): маски, основа рельефа и реки — одним шагом отмены.
   * Всё нанесённое на прежний мир стирается. Спрашивает вызывающий (confirmWipe).
   * quiet — первый вход: мир не считается правкой, в отмену не попадает.
   */
  const generate = async (preset: Preset, s: number, quiet = false) => {
    const m = masks.current
    if (!m || !ready || !gen.current) return
    const ticket = ++genTicket.current
    setBusy('Создаю мир: плиты, эрозия, реки, климат…')
    try {
      const world = await gen.current.world(m.w, m.h, s, preset, live.current.climate)
      // пока считали, выбрали другую миниатюру — этот мир уже не нужен
      if (ticket !== genTicket.current || masks.current !== m) return
      const full: Rect = { x0: 0, y0: 0, x1: m.w, y1: m.h }
      const before = live.current.vec
      if (!quiet) pushUndo({ t: 'gen', rect: full, parts: m.copyRect(full), vec: before, base: getBase() })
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
      setPainted(false)
      if (!quiet) markDirty()
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Не удалось создать мир')
    } finally {
      if (ticket === genTicket.current) setBusy(null)
    }
  }

  /** Пустая карта: море без суши, дальше — кистью */
  const emptyCanvas = () => {
    const m = masks.current
    if (!m || !confirmWipe('Начать с пустой карты?')) return
    // мир, который ещё считается, уже не нужен
    genTicket.current++
    setBusy(null)
    if (!blank) {
      const full: Rect = { x0: 0, y0: 0, x1: m.w, y1: m.h }
      const before = live.current.vec
      pushUndo({ t: 'gen', rect: full, parts: m.copyRect(full), vec: before, base: getBase() })
      for (const p of before.pins) if (p.city_id) dropCities.current.add(p.city_id)
      m.clear()
      const vec: Vec = { ...before, pins: [], labels: [], realms: [], sketch: [], fords: [], lines: [] }
      live.current.vec = vec
      setVec(vec)
      setRoutes([])
      setBlank(true)
      schedule({ upload: full, terrain: true, glyphs: 'all' })
      setBase(null)
      if (initial || save !== 'clean') markDirty()
    }
    setGenRecipe(null)
    pickTool('land')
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
      setPainted(true)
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
      setPainted(true)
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
    landAt,
    live,
    flush,
    relief: { snowLine, contour, kmPerPx, climate, underlay, routes, gen: genRecipe },
    heightsNow,
  })
  saveRef.current = () => void doSave()

  // ---------- «Создать само»: мир ----------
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
  // прошлые миры, пока открыт редактор: можно вернуться
  const [hist, setHist] = useState<WorldRoll[]>([])
  const [histPos, setHistPos] = useState(-1)
  const pushHist = (w: WorldRoll) => {
    const past = hist.length ? hist.slice(0, histPos + 1) : rollNow && !blank ? [rollNow] : []
    const next = [...past, w].slice(-30)
    setHist(next)
    setHistPos(next.length - 1)
  }
  const applyRoll = (w: WorldRoll, quiet = false) => {
    const cl: ClimateOpts = { ...climate, share: w.share, center: w.center, temperature: w.temperature, humidity: w.humidity }
    setClimate(cl)
    live.current.climate = cl
    // размер мира задан — он идёт за долей планеты
    if (kmPerPx && w.share !== planetSpan(climate).share) setKmPerPx(kmPerPxFor(kmOfShare(w.share, W / H), W))
    setGenRecipe((g) => ({ roll: w.roll, preset: w.preset, locks: g?.locks ?? [], realms: w.realms, culture: w.culture || null }))
    if (!quiet) markDirty()
    return cl
  }
  /**
   * Мир броска — на карту. Запертая форма не перерисовывается: суша и правки кистями остаются,
   * пересчитывается только климат. false — человек передумал.
   */
  const showRoll = (w: WorldRoll): boolean => {
    const keepShape = !blank && !!rollNow && w.preset === rollNow.preset && w.terrain === rollNow.terrain
    if (!keepShape) {
      if (!confirmWipe()) return false
      applyRoll(w)
      void generate(w.preset, w.terrain)
      return true
    }
    const moved =
      planetSpan(climate).share !== w.share ||
      planetSpan(climate).center !== w.center ||
      climate.temperature !== w.temperature ||
      climate.humidity !== w.humidity
    if (moved && painted && !window.confirm('Климат станет другим: леса, пустыни, снег и болота перекрасятся, суша останется.\n\nМожно отменить Ctrl+Z.'))
      return false
    const cl = applyRoll(w)
    if (moved) void applyClimate(cl)
    return true
  }
  const locks = genRecipe?.locks ?? []
  const liveClimate = !painted && !areaOn && !blank
  const changeClimate = (c: ClimateOpts) => {
    setClimate(c)
    live.current.climate = c
    markDirty()
    window.clearTimeout(climateTimer.current)
    if (liveClimate) climateTimer.current = window.setTimeout(() => void applyClimate(c), 250)
  }
  /** Место карты на планете выбрали сами — «Другой мир» его уже не меняет (замок можно снять) */
  const placeMap = (s: Span) => {
    changeClimate({ ...climate, ...fitSpan(s) })
    setGenRecipe((g) => g && { ...g, locks: [...new Set([...(g.locks ?? []), 'place' as const])] })
  }
  const diceWorld = () => {
    const w = rollWorld(newRoll(), new Set(locks), rollNow, world.data.genre)
    if (showRoll(w)) pushHist(w)
  }
  const goHist = (i: number) => {
    if (hist[i] && showRoll(hist[i])) setHistPos(i)
  }
  const setLocks = (next: WorldRollPart[]) => {
    setGenRecipe((g) => g && { ...g, locks: next })
    if (save !== 'clean') markDirty()
  }
  /** Форма из миниатюр: запирается, чтобы следующий бросок её оставил */
  const pickShape = (preset: Preset, terrain: number) => {
    if (!confirmWipe()) return
    const base: WorldRoll = rollNow ?? {
      roll: newRoll(),
      preset,
      terrain,
      ...planetSpan(climate),
      temperature: climate.temperature,
      humidity: climate.humidity,
      realms: 0,
      culture: '',
    }
    setGenRecipe((g) => ({ ...(g ?? { roll: base.roll, realms: 0, culture: null }), preset, locks: [...new Set([...(g?.locks ?? []), 'shape' as const])] }))
    markDirty()
    pushHist({ ...base, preset, terrain })
    void generate(preset, terrain)
  }

  // первый вход: на пустой карте сразу мир под жанр, у каждого мира — свой и всегда один и тот же
  const enter = useRef<(() => void) | null>(() => {})
  if (enter.current)
    enter.current = () => {
      if (!intro) {
        if (fromWorldWizard) openGenerate('articles')
        return
      }
      setPainted(false)
      if (!initial) setStyle(genreStyle(world.data.genre))
      openGenerate('world')
      // у мира загруженная картинка — не заменять молча, выбор за человеком
      if (hadUpload || initial) return
      const w: WorldRoll = { ...rollWorld((hashString(world.id) % 0x7ffffffe) + 1, new Set(), null, world.data.genre), preset: genrePreset(world.data.genre) }
      setHist([w])
      setHistPos(0)
      applyRoll(w, true)
      setBooting(true)
      void generate(w.preset, w.terrain, true).finally(() => setBooting(false))
    }
  useEffect(() => {
    if (!ready) return
    enter.current?.()
    enter.current = null
  }, [ready])

  // ---------- «Создать само»: статьи ----------
  const articlesOpen = panel === 'generate' && genStep === 'articles'
  // место поставили из списка статей — название правят там же, поле справа не ждёт
  useEffect(() => {
    if (articlesOpen) focusDock.current = false
  }, [articlesOpen, sel])
  const articlePins = useMemo(() => vec.pins.filter((p) => !p.page_id && (!p.origin || p.icon === 'capital')), [vec.pins])
  /** По статье раздела «Места» на каждое место; название переходит в статью */
  const createArticles = (ids: string[]) => {
    const made = new Map<string, HomebrewWikiPage>()
    for (const p of vec.pins)
      if (ids.includes(p.id) && !p.page_id)
        made.set(p.id, { id: newPartId(), title: p.label.trim() || 'Новое место', body: '', tags: [], category: 'place', parent_id: null })
    if (!made.size) return
    setNewPages((ps) => [...ps, ...made.values()])
    changeVec((v) => ({ ...v, pins: v.pins.map((p) => (made.has(p.id) ? { ...p, page_id: made.get(p.id)!.id, label: '' } : p)) }))
    setSel(null)
    say(`Статей: ${made.size}. Появятся в мире, когда сохраните карту`)
  }
  const uploadPicture = async (url: string) => {
    if ((initial?.layers.length || save !== 'clean') && !window.confirm('Заменить карту картинкой? Нарисованная карта пропадёт, вернуть её будет нельзя.'))
      return
    try {
      const fresh = await getHomebrew(world.id)
      if (fresh.kind !== 'setting') throw new Error('Запись больше не мир')
      await updateHomebrew(world.id, { data: { ...fresh.data, map: { ...emptyMap(), image: url }, map_image: null } })
      navigate(`/homebrew/${world.id}/edit`)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Не удалось сохранить картинку')
    }
  }
  // «Готово» на последнем шаге: сохранить и вернуться в мастер мира, если пришли оттуда
  const [finishing, setFinishing] = useState<'queued' | 'saving' | null>(null)
  useEffect(() => {
    if (finishing === 'queued') {
      setFinishing('saving')
      void doSave()
    } else if (finishing === 'saving' && (save === 'saved' || save === 'error')) {
      setFinishing(null)
      if (save === 'error') return
      if (fromWorldWizard) navigate(`/homebrew/${world.id}/edit`)
      else {
        setPanel(null)
        setTool('select')
      }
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
      writeString(freshKey(made.id), '1')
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

  // ---------- правая панель ----------
  const setAll =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v)
      markDirty()
    }
  const selection = articlesOpen
    ? null
    : selPin
      ? {
          icon: Building2,
          title: 'Место',
          body: (
            <PinPanel
              pin={selPin}
              pages={pages}
              pageTitle={pageTitle}
              realms={vec.realms}
              naming={naming}
              inputRef={dockInput}
              onPatch={patchPin}
              onSuggest={() => void suggest(pinGenerator(selPin.icon, world.data.genre), selPin.label, (t) => patchPin({ label: t }))}
              onCreateArticle={createArticle}
              onCity={() => void openCity()}
              onDelete={deleteSelected}
            />
          ),
        }
      : selLabel
        ? {
            icon: Type,
            title: 'Подпись',
            body: (
              <LabelPanel
                label={selLabel}
                naming={naming}
                inputRef={dockInput}
                onPatch={patchLabel}
                onSuggest={() => void suggest(labelGenerator(selLabel.style), selLabel.text, (t) => patchLabel({ text: t }))}
                onEdit={() => setEditing(selLabel.id)}
                onDelete={deleteSelected}
              />
            ),
          }
        : selBridge
          ? { icon: Waves, title: selBridge.ford ? 'Брод' : 'Мост', body: <BridgePanel ford={selBridge.ford} onToggle={deleteSelected} /> }
          : selLine
            ? {
                icon: TOOL[selLine.kind].icon,
                title: LINE_LOOK[selLine.kind].label,
                body: <LinePanel line={selLine} kmPerPx={kmPerPx} W={W} H={H} onPatch={patchLine} onDelete={deleteSelected} />,
              }
            : null

  const panels: Record<MapPanel, () => { icon: typeof Type; title: string; body: ReactNode; footer?: ReactNode }> = {
    generate: () => ({
      icon: Wand2,
      title: 'Создать само',
      footer: <GenerateFoot step={genStep} blank={blank} saving={!!finishing} onStep={openGenerate} onFinish={() => setFinishing('queued')} />,
      body: (
        <GeneratePanel
          step={genStep}
          onStep={openGenerate}
          busy={!!busy}
          done={{
            world: !blank,
            climate: kmPerPx !== null,
            rivers: vec.lines.some((l) => l.kind === 'river'),
            people: vec.pins.some((p) => p.origin) || vec.realms.length > 0,
            articles: vec.pins.some((p) => p.page_id),
          }}
          world={{
            genre: world.data.genre,
            style,
            blank,
            hadUpload,
            roll: rollNow,
            hist,
            pos: histPos,
            locks,
            onLocks: setLocks,
            onDice: diceWorld,
            onPos: goHist,
            onShape: pickShape,
            onEmpty: emptyCanvas,
            onUpload: (url) => void uploadPicture(url),
          }}
          area={{
            on: areaOn,
            setOn: (v) => openGenerate(genStep, v),
            share: areaShare,
            size: areaSize,
            sizeShow: kmPerPx ? fmtKm(areaSize * kmPerPx) : `${areaSize}`,
            setSize: setAreaSize,
            erase,
            setErase,
            clear: clearArea,
          }}
          climate={climate}
          liveClimate={liveClimate}
          onClimate={changeClimate}
          onRepaint={() => void applyClimate(climate, areaOn)}
          W={W}
          H={H}
          picture={picture}
          kmPerPx={kmPerPx}
          onKmPerPx={(v) => {
            setKmPerPx(v)
            markDirty()
            const share = v === null ? null : shareOfKm(v * W, W / H)
            if (share !== null && share !== planetSpan(climate).share) placeMap({ share, center: planetSpan(climate).center })
          }}
          onPlace={(s, resized) => {
            if (resized) setKmPerPx(kmPerPxFor(kmOfShare(s.share, W / H), W))
            placeMap(s)
          }}
          onRivers={() => void rerunRivers(areaOn)}
          recipe={genRecipe}
          onSettle={(c) => void settleWorld(c)}
          articles={{
            pins: articlePins,
            onPatch: (id, p, key) => changeVec((v) => ({ ...v, pins: v.pins.map((x) => (x.id === id ? { ...x, ...p } : x)) }), key),
            onRemove: (id) => {
              changeVec((v) => ({ ...v, pins: v.pins.filter((x) => x.id !== id) }))
              setSel(null)
            },
            onCreate: createArticles,
          }}
        />
      ),
    }),
    view: () => ({
      icon: SlidersHorizontal,
      title: 'Вид',
      body: (
        <ViewPanel
          style={style}
          onStyle={setAll(setStyle)}
          snowLine={snowLine}
          onSnowLine={setAll(setSnowLine)}
          contour={contour}
          onContour={setAll(setContour)}
          layers={layers}
          counts={layerCounts}
          onLayers={setLayers}
        />
      ),
    }),
    underlay: () => ({
      icon: ImageIcon,
      title: 'Подложка',
      body: (
        <UnderlayPanel
          value={underlay}
          onChange={setAll(setUnderlay)}
          onAlign={() => {
            setUnderlay((u) => u && { ...u, visible: true })
            setAlign({ step: 0, pts: [] })
          }}
        />
      ),
    }),
    keys: () => ({ icon: Keyboard, title: 'Клавиши', body: <KeysPanel /> }),
  }
  const toolView = () => ({
    icon: groupOf(tool)?.icon ?? TOOL[tool].icon,
    title: tool === 'select' ? 'Места на карте' : (groupOf(tool)?.label ?? TOOL[tool].label),
    footer: undefined,
    body:
      tool === 'travel' ? (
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
      ) : (
        <ToolPanel
          tool={tool}
          onTool={pickTool}
          brushes={brushes}
          setBrushes={setBrushes}
          erase={erasing}
          onErase={setErasing}
          roughness={roughness}
          onRoughness={setAll(setRoughness)}
          onReseed={() => {
            setSeed(Math.floor(Math.random() * 1e6) + 1)
            markDirty()
          }}
          lineWidth={lineWidth}
          onLineWidth={(t, v) => setLineWidth((w) => ({ ...w, [t]: v }))}
          pinIcon={pinIcon}
          onPinIcon={setPinIcon}
          sculptMode={sculptMode}
          onSculptMode={setSculptMode}
          sculptLimit={sculptLimit}
          onSculptLimit={setSculptLimit}
          sketch={{
            color: sketchColor,
            setColor: setSketchColor,
            shown: showSketch,
            setShown: (v) => setLayers({ ...layers, sketch: { ...layers.sketch, hidden: !v } }),
            count: vec.sketch.length,
            clear: () => changeVec((v) => ({ ...v, sketch: [] })),
          }}
          measure={measure}
          onClearMeasure={() => setMeasure({ pts: [], closed: false })}
          kmPerPx={kmPerPx}
          places={{
            pins: vec.pins,
            titleOf: (p) => p.label || pageTitle(p.page_id),
            onOpen: (p) => {
              setSel({ kind: 'pin', id: p.id })
              focusOn(p.x * W, p.y * H, Math.max(view.current.z, 1))
            },
          }}
        />
      ),
  })
  const shown = panel ? panels[panel]() : toolView()
  const editLabel = editing ? vec.labels.find((x) => x.id === editing) : undefined
  return (
    <div data-skin="atlas" className="wm-page">
      <MapTopBar
        name={world.data.name || 'Мир'}
        ready={ready}
        save={save}
        panel={selection ? null : panel}
        canUndo={!!undoN}
        canRedo={!!redoN}
        onBack={() => leave(`/homebrew/${world.id}/edit`)}
        onUndo={doUndo}
        onRedo={doRedo}
        onPanel={openPanel}
        onTool={pickTool}
        onDownload={() => void download()}
        onWorldPage={() => leave(`/homebrew/${world.id}?w=map`)}
        onClear={clearWorld}
        onTour={() => startTour('world-map', true)}
        onSave={() => void doSave()}
      />
      {saveError && (
        <p className="wm-error" role="alert">
          {saveError}
        </p>
      )}

      <div className="wm-body">
        <MapToolRail tool={tool} active={!panel && !selection} zoom={zoom} onPick={pickTool} onAgain={() => setShut((v) => !v)} onFit={fit} />

        <div
          ref={stageRef}
          className={`wm-stage is-${isBrush(tool) ? 'brush' : isLine(tool) || align || ['label', 'pin', 'spring', 'lake', 'measure', 'sketch', 'travel'].includes(tool) ? 'place' : 'select'}${erasing && canErase(tool) ? ' is-erase' : ''}`}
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
          {loadFailed && (
            <div className="wm-stage-msg" role="alert">
              <p>Карта не загрузилась.</p>
              <div className="wm-stage-acts">
                <Button variant="frame" size="sm" onClick={() => reload(false)}>
                  Повторить
                </Button>
                <Button
                  variant="flat"
                  size="sm"
                  onClick={() => window.confirm('Начать с пустой карты? После «Сохранить» прежняя суша пропадёт, вернуть её будет нельзя.') && reload(true)}
                >
                  Начать заново
                </Button>
              </div>
            </div>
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
        </div>

        {selection ? (
          <MapSidePanel icon={selection.icon} title={selection.title} shut={shut} onShut={setShut} onClose={() => setSel(null)}>
            {selection.body}
          </MapSidePanel>
        ) : (
          <MapSidePanel
            icon={shown.icon}
            title={shown.title}
            shut={shut}
            onShut={setShut}
            onClose={panel || !groupOf(tool) ? () => pickTool('select') : undefined}
            footer={shown.footer}
          >
            {shown.body}
          </MapSidePanel>
        )}
      </div>
    </div>
  )
}
