/**
 * Редактор карты мира: /homebrew/:id/map. Карта во весь экран, слева инструменты, снизу — настройки
 * инструмента или выбранного (стиль редакторов BG2/NWN, как редактор сцен).
 *
 * Кисти красят маски (суша, горы, лес, пустыня, снег, болото), шейдер строит из них берег с шумом,
 * мелководье, рельеф и цвета; значки гор и деревьев расставляются сами. Поверх — реки, дороги,
 * границы, подписи и метки, связанные со статьями мира. «Сохранить» загружает маски и готовую
 * картинку и пишет карту в данные мира.
 */
import { keyOf } from '../../../input/keybindings'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Blend,
  Download,
  Check,
  Dices,
  Eraser,
  Droplets,
  Eye,
  Loader2,
  Maximize,
  Mountain,
  MousePointer2,
  Paintbrush,
  Redo2,
  Route,
  Save,
  Shuffle,
  Snowflake,
  Spline,
  Sun,
  Trash2,
  Trees,
  Type,
  Undo2,
  Waves,
  Fence,
  Zap,
  MapPin,
  FilePlus2,
  type LucideIcon,
} from 'lucide-react'
import { useAuth } from '../../../auth/AuthContext'
import {
  getHomebrew,
  updateHomebrew,
  uploadMedia,
  type HomebrewMapLabel,
  type HomebrewMapLine,
  type HomebrewMapPin,
  type HomebrewOf,
  type HomebrewWikiPage,
  type HomebrewWorldMap,
  type MapLabelStyle,
  type MapPinIcon,
} from '../../../api'
import { newPartId } from '../../model'
import { CATEGORIES, categoryOf, worldMap } from '../worldModel'
import { MaskSet, emptyRect, grow, isEmpty, MASK_SCALE, PRESET_LABEL, type Channel, type Preset, type Rect } from './masks'
import { TerrainGL, type Biomes, type MapStyle } from './terrainGL'
import { drawGlyphs } from './glyphs'
import { drawVectors, hitTest, LABEL_LOOK, LINE_LOOK, MAP_FONTS, simplify, type Pt, type Selection } from './vectors'
import { PIN_ICONS } from './pinIcons'

type BrushTool = Channel | 'sea' | 'smooth'
type LineTool = HomebrewMapLine['kind']
type Tool = 'select' | BrushTool | LineTool | 'label' | 'pin'

interface Vec {
  pins: HomebrewMapPin[]
  labels: HomebrewMapLabel[]
  lines: HomebrewMapLine[]
}

interface ToolInfo {
  id: Tool
  label: string
  icon: LucideIcon
  key: string
  hint: string
}

const TOOL_GROUPS: ToolInfo[][] = [
  [
    {
      id: 'select',
      label: 'Выбор',
      icon: MousePointer2,
      key: 'V',
      hint: 'Щёлкните по метке, подписи или линии, чтобы изменить. Тяните пустое место — карта сдвинется.',
    },
  ],
  [
    {
      id: 'land',
      label: 'Суша',
      icon: Paintbrush,
      key: 'B',
      hint: 'Рисуйте сушу — берег сам станет неровным. Правая кнопка — вода.',
    },
    {
      id: 'sea',
      label: 'Вода',
      icon: Waves,
      key: 'W',
      hint: 'Стирает сушу: заливы, озёра, проливы.',
    },
    {
      id: 'mountain',
      label: 'Горы',
      icon: Mountain,
      key: 'M',
      hint: 'Горы встают сами по мазку. Правая кнопка — стереть.',
    },
    {
      id: 'forest',
      label: 'Лес',
      icon: Trees,
      key: 'F',
      hint: 'Лес. В снегу деревья станут елями. Правая кнопка — стереть.',
    },
    {
      id: 'desert',
      label: 'Пустыня',
      icon: Sun,
      key: 'D',
      hint: 'Пески и дюны. Правая кнопка — стереть.',
    },
    {
      id: 'snow',
      label: 'Снег',
      icon: Snowflake,
      key: 'N',
      hint: 'Снега и ледники; горы под снегом белеют. Правая кнопка — стереть.',
    },
    {
      id: 'swamp',
      label: 'Болото',
      icon: Droplets,
      key: 'J',
      hint: 'Топи и кочки. Правая кнопка — стереть.',
    },
    {
      id: 'smooth',
      label: 'Сгладить',
      icon: Blend,
      key: 'S',
      hint: 'Смягчает берега и края лесов, гор, пустынь — убирает кляксы.',
    },
  ],
  [
    {
      id: 'river',
      label: 'Река',
      icon: Spline,
      key: 'R',
      hint: 'Ведите от истока к устью — река расширяется к концу.',
    },
    {
      id: 'road',
      label: 'Дорога',
      icon: Route,
      key: 'O',
      hint: 'Ведите мышью от города к городу.',
    },
    {
      id: 'border',
      label: 'Граница',
      icon: Fence,
      key: 'G',
      hint: 'Граница королевства — пунктир с каймой.',
    },
    {
      id: 'canyon',
      label: 'Ущелье',
      icon: Zap,
      key: 'C',
      hint: 'Ведите мышью — получится разлом со стенами в тени и на свету, к концам он сужается. Реку можно пустить по дну.',
    },
  ],
  [
    {
      id: 'label',
      label: 'Подпись',
      icon: Type,
      key: 'T',
      hint: 'Щёлкните по карте — появится подпись. Текст, размер и наклон — внизу.',
    },
    {
      id: 'pin',
      label: 'Метка',
      icon: MapPin,
      key: 'P',
      hint: 'Город, храм, подземелье. Метку можно связать со статьёй — на странице мира она будет открывать её.',
    },
  ],
]
const TOOLS = TOOL_GROUPS.flat()
const TOOL = Object.fromEntries(TOOLS.map((t) => [t.id, t])) as Record<Tool, ToolInfo>
const isBrush = (t: Tool): t is BrushTool => ['land', 'sea', 'mountain', 'forest', 'desert', 'snow', 'swamp', 'smooth'].includes(t)
const isLine = (t: Tool): t is LineTool => t === 'river' || t === 'road' || t === 'border' || t === 'canyon'

interface BrushSet {
  size: number
  strength: number
  noise: number
}
const DEFAULT_BRUSH: Record<BrushTool, BrushSet> = {
  land: { size: 120, strength: 0.7, noise: 0.6 },
  sea: { size: 90, strength: 0.7, noise: 0.6 },
  mountain: { size: 60, strength: 0.6, noise: 0.5 },
  forest: { size: 70, strength: 0.6, noise: 0.6 },
  desert: { size: 110, strength: 0.5, noise: 0.5 },
  snow: { size: 110, strength: 0.5, noise: 0.5 },
  swamp: { size: 60, strength: 0.6, noise: 0.6 },
  smooth: { size: 90, strength: 0.7, noise: 0 },
}

const LABEL_DEFAULT: Record<MapLabelStyle, string> = {
  realm: 'Королевство',
  region: 'Область',
  sea: 'Море',
  mountains: 'Горы',
  forest: 'Лес',
  city: 'Город',
}

type Undo = { t: 'mask'; rect: Rect; parts: [Uint8ClampedArray, Uint8ClampedArray] } | { t: 'vec'; vec: Vec }

type SaveState = 'clean' | 'dirty' | 'saving' | 'saved' | 'error'

const MIN_Z = 0.15
const MAX_Z = 6
const round4 = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000

export default function MapPainterPage() {
  const { id = '' } = useParams()
  const { user, ready: authReady } = useAuth()
  const [world, setWorld] = useState<HomebrewOf<'setting'> | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    getHomebrew(id)
      .then((h) => {
        if (!live) return
        if (h.kind !== 'setting') setError('Это не мир — у этой записи нет карты')
        else if (!h.is_mine) setError('Рисовать карту может только автор мира')
        else setWorld(h)
      })
      .catch(() => live && setError('Мир не найден'))
    return () => {
      live = false
    }
  }, [id])

  if (authReady && !user) return <MapMessage id={id} text="Войдите, чтобы рисовать карту мира" />
  if (error) return <MapMessage id={id} text={error} />
  if (!world) {
    return (
      <div className="wm-page wm-loading">
        <Loader2 className="spin" aria-hidden="true" /> Открываю карту…
      </div>
    )
  }
  return <Painter world={world} />
}

function MapMessage({ id, text }: { id: string; text: string }) {
  return (
    <div className="wm-page wm-loading">
      <p>{text}</p>
      <Link to={`/homebrew/${id}`} className="cs-btn">
        <ArrowLeft aria-hidden="true" /> К миру
      </Link>
    </div>
  )
}

function Painter({ world }: { world: HomebrewOf<'setting'> }) {
  const navigate = useNavigate()
  const initial = useMemo(() => worldMap(world.data), [world])
  const W = initial?.width ?? 2048
  const H = initial?.height ?? 1440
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
  const [vec, setVec] = useState<Vec>(() => ({
    pins: initial?.pins ?? [],
    labels: initial?.labels ?? [],
    lines: initial?.lines ?? [],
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
  const [undoN, setUndoN] = useState(0)
  const [redoN, setRedoN] = useState(0)

  const pages = useMemo(() => [...world.data.pages, ...newPages], [world, newPages])

  // ---------- движок ----------
  const stageRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const glCanvas = useRef<HTMLCanvasElement>(null)
  const glyphCanvas = useRef<HTMLCanvasElement>(null)
  const vecCanvas = useRef<HTMLCanvasElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  const masks = useRef<MaskSet | null>(null)
  const terrain = useRef<TerrainGL | null>(null)
  const biomes = useRef<Biomes | null>(null)
  const view = useRef({ x: 0, y: 0, z: 1 })
  const undo = useRef<Undo[]>([])
  const redo = useRef<Undo[]>([])
  const frame = useRef({
    terrain: false,
    upload: null as Rect | null,
    glyphs: null as Rect | null,
    glyphsAt: 0,
    raf: 0,
  })
  // свежие значения для обработчиков мыши и клавиатуры
  const live = useRef({ tool, brushes, lineWidth, labelStyle, pinIcon, style, seed, roughness, vec, sel, erase })
  live.current = { tool, brushes, lineWidth, labelStyle, pinIcon, style, seed, roughness, vec, sel, erase }

  const markDirty = useCallback(() => setSave((s) => (s === 'saving' ? s : 'dirty')), [])

  /** Перерисовать то, что накопилось: маски → текстуры → картинка → значки */
  const flush = useCallback(() => {
    const f = frame.current
    f.raf = 0
    const gl = terrain.current
    if (!gl) return
    const { style: st, seed: sd, roughness: rg } = live.current
    if (f.upload) {
      gl.upload(f.upload)
      f.upload = null
      f.terrain = true
    }
    if (f.terrain) {
      gl.render(st, sd, rg)
      f.terrain = false
    }
    if (f.glyphs) {
      const now = performance.now()
      if (now - f.glyphsAt < 90) {
        f.raf = requestAnimationFrame(flush)
        return
      }
      f.glyphsAt = now
      biomes.current = gl.classify(sd, rg)
      const ctx = glyphCanvas.current!.getContext('2d')!
      const r = f.glyphs
      drawGlyphs(ctx, biomes.current, st, sd, r.x0 === -1 ? undefined : r)
      f.glyphs = null
    }
  }, [])

  const schedule = useCallback(
    (what: { upload?: Rect; terrain?: boolean; glyphs?: Rect | 'all' }) => {
      const f = frame.current
      if (what.upload) {
        f.upload ??= emptyRect()
        grow(f.upload, what.upload.x0, what.upload.y0, what.upload.x1, what.upload.y1)
      }
      if (what.terrain) f.terrain = true
      if (what.glyphs === 'all') f.glyphs = { x0: -1, y0: -1, x1: -1, y1: -1 }
      else if (what.glyphs && f.glyphs?.x0 !== -1) {
        f.glyphs ??= emptyRect()
        grow(f.glyphs, what.glyphs.x0, what.glyphs.y0, what.glyphs.x1, what.glyphs.y1)
      }
      if (!f.raf) f.raf = requestAnimationFrame(flush)
    },
    [flush],
  )

  // запуск: маски, WebGL, шрифты подписей
  useEffect(() => {
    let alive = true
    const f = frame.current
    const m = new MaskSet(W, H)
    masks.current = m
    ;(async () => {
      try {
        if (initial?.layers.length) await m.load(initial.layers)
      } catch {
        setGlError('Не удалось загрузить нарисованные слои карты — начните заново или обновите страницу')
      }
      await Promise.all(MAP_FONTS.map((f) => document.fonts.load(f).catch(() => null)))
      if (!alive) return
      try {
        terrain.current = new TerrainGL(glCanvas.current!, m)
      } catch (e) {
        setGlError(e instanceof Error ? e.message : 'WebGL недоступен')
        return
      }
      const isBlank = m.isBlank()
      setBlank(isBlank)
      setIntro(isBlank && !(initial?.lines.length || initial?.labels.length || initial?.pins.length))
      schedule({ terrain: true, glyphs: 'all' })
      setReady(true)
    })()
    return () => {
      alive = false
      cancelAnimationFrame(f.raf)
      f.raf = 0
      terrain.current?.dispose()
      terrain.current = null
    }
  }, [W, H, initial, schedule])

  // стиль, узор шума и изрезанность берегов меняют всю картинку
  useEffect(() => {
    if (ready) schedule({ terrain: true, glyphs: 'all' })
  }, [style, seed, roughness, ready, schedule])

  // векторный слой
  const pageTitle = useCallback((pid?: string | null) => (pid ? (pages.find((p) => p.id === pid)?.title ?? '') : ''), [pages])
  useEffect(() => {
    const c = vecCanvas.current
    if (!c || !ready) return
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, c.width, c.height)
    drawVectors(ctx, vec, {
      style,
      selection: sel,
      pins: true,
      pinTitle: (p) => p.label || pageTitle(p.page_id),
      draft: draftRef.current,
    })
  })

  // ---------- вид: сдвиг и масштаб ----------
  const applyView = useCallback(() => {
    const el = worldRef.current
    if (!el) return
    const { x, y, z } = view.current
    el.style.transform = `translate(${x}px, ${y}px) scale(${z})`
    el.style.setProperty('--z', String(z))
  }, [])

  const fit = useCallback(() => {
    const st = stageRef.current
    if (!st) return
    const r = st.getBoundingClientRect()
    const z = Math.min(r.width / W, r.height / H) * 0.94
    view.current = { z, x: (r.width - W * z) / 2, y: (r.height - H * z) / 2 }
    applyView()
    setZoom(z)
  }, [W, H, applyView])

  // пока мастер сам не двигал карту — держим её целиком в окне
  const userMoved = useRef(false)
  useEffect(() => {
    const st = stageRef.current
    if (!st) return
    const ro = new ResizeObserver(() => {
      if (!userMoved.current && st.clientWidth > 0) fit()
    })
    ro.observe(st)
    return () => ro.disconnect()
  }, [fit])

  const zoomAt = useCallback(
    (factor: number, sx: number, sy: number) => {
      const v = view.current
      userMoved.current = true
      const z = Math.min(MAX_Z, Math.max(MIN_Z, v.z * factor))
      const k = z / v.z
      view.current = { z, x: sx - (sx - v.x) * k, y: sy - (sy - v.y) * k }
      applyView()
      setZoom(z)
    },
    [applyView],
  )

  useEffect(() => {
    const st = stageRef.current
    if (!st) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = st.getBoundingClientRect()
      // щипок на тачпаде приходит как колесо с Ctrl — тот же масштаб, только мельче шаг
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top)
    }
    st.addEventListener('wheel', onWheel, { passive: false })
    return () => st.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  const toMap = (e: { clientX: number; clientY: number }): Pt => {
    const r = stageRef.current!.getBoundingClientRect()
    const v = view.current
    return [(e.clientX - r.left - v.x) / v.z, (e.clientY - r.top - v.y) / v.z]
  }

  // ---------- отмена ----------
  const pushUndo = useCallback((u: Undo) => {
    undo.current.push(u)
    if (undo.current.length > 60) undo.current.shift()
    redo.current = []
    setUndoN(undo.current.length)
    setRedoN(0)
  }, [])

  const lastVecKey = useRef<{ key: string; at: number } | null>(null)
  /** Правка векторов с отменой; key склеивает частые правки (набор текста, ползунок) в один шаг */
  const changeVec = useCallback(
    (fn: (v: Vec) => Vec, key?: string) => {
      const before = live.current.vec
      const now = Date.now()
      const lk = lastVecKey.current
      if (!(key && lk && lk.key === key && now - lk.at < 1500)) pushUndo({ t: 'vec', vec: before })
      lastVecKey.current = key ? { key, at: now } : null
      const next = fn(before)
      live.current.vec = next
      setVec(next)
      markDirty()
    },
    [pushUndo, markDirty],
  )

  const swap = useCallback(
    (from: React.MutableRefObject<Undo[]>, to: React.MutableRefObject<Undo[]>) => {
      const u = from.current.pop()
      const m = masks.current
      if (!u || !m) return
      lastVecKey.current = null
      if (u.t === 'vec') {
        to.current.push({ t: 'vec', vec: live.current.vec })
        live.current.vec = u.vec
        setVec(u.vec)
        setSel(null)
      } else {
        to.current.push({ t: 'mask', rect: u.rect, parts: m.copyRect(u.rect) })
        m.pasteRect(u.rect, u.parts)
        const g = {
          x0: u.rect.x0 * MASK_SCALE,
          y0: u.rect.y0 * MASK_SCALE,
          x1: u.rect.x1 * MASK_SCALE,
          y1: u.rect.y1 * MASK_SCALE,
        }
        schedule({ upload: u.rect, glyphs: g })
        setBlank(m.isBlank())
      }
      setUndoN(undo.current.length)
      setRedoN(redo.current.length)
      markDirty()
    },
    [schedule, markDirty],
  )
  const doUndo = useCallback(() => swap(undo, redo), [swap])
  const doRedo = useCallback(() => swap(redo, undo), [swap])

  // ---------- мышь ----------
  const drag = useRef<
    | null
    | { t: 'pan'; sx: number; sy: number; vx: number; vy: number }
    | {
        t: 'brush'
        erase: boolean
        last: Pt
        before: [Uint8ClampedArray, Uint8ClampedArray]
        dirty: Rect
      }
    | { t: 'line'; kind: LineTool; pts: Pt[] }
    | {
        t: 'move'
        target: NonNullable<Selection>
        start: Pt
        orig: Vec
        moved: boolean
      }
  >(null)
  const draftRef = useRef<{
    kind: LineTool
    width: number
    points: Pt[]
  } | null>(null)
  const spaceDown = useRef(false)

  const redrawVec = useCallback(() => {
    const c = vecCanvas.current
    if (!c) return
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, c.width, c.height)
    const l = live.current
    drawVectors(ctx, l.vec, {
      style: l.style,
      selection: l.sel,
      pins: true,
      pinTitle: (p) => p.label || pageTitle(p.page_id),
      draft: draftRef.current,
    })
  }, [pageTitle])

  const stampLine = (from: Pt, to: Pt, erase: boolean, dirty: Rect) => {
    const m = masks.current!
    const l = live.current
    const t = l.tool as BrushTool
    const b = l.brushes[t]
    const dist0 = Math.hypot(to[0] - from[0], to[1] - from[1])
    if (t === 'smooth') {
      const r = emptyRect()
      const step = Math.max(2, b.size * 0.15)
      const n = Math.max(1, Math.ceil(dist0 / step))
      for (let i = 1; i <= n; i++) m.smooth(from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n, b.size / 2, b.strength, r)
      if (isEmpty(r)) return
      grow(dirty, r.x0, r.y0, r.x1, r.y1)
      schedule({
        upload: r,
        glyphs: {
          x0: r.x0 * MASK_SCALE,
          y0: r.y0 * MASK_SCALE,
          x1: r.x1 * MASK_SCALE,
          y1: r.y1 * MASK_SCALE,
        },
      })
      return
    }
    const channel: Channel = t === 'sea' ? 'land' : t
    const brush = {
      channel,
      radius: b.size / 2,
      strength: b.strength * 0.4,
      erase: t === 'sea' ? !erase : erase,
      noise: b.noise,
    }
    const dist = Math.hypot(to[0] - from[0], to[1] - from[1])
    const step = Math.max(2, brush.radius * 0.25)
    const n = Math.max(1, Math.ceil(dist / step))
    const r = emptyRect()
    for (let i = 1; i <= n; i++) {
      const k = i / n
      m.stamp(brush, from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, l.seed, r)
    }
    if (isEmpty(r)) return
    grow(dirty, r.x0, r.y0, r.x1, r.y1)
    schedule({
      upload: r,
      glyphs: {
        x0: r.x0 * MASK_SCALE,
        y0: r.y0 * MASK_SCALE,
        x1: r.x1 * MASK_SCALE,
        y1: r.y1 * MASK_SCALE,
      },
    })
  }

  const moveCursor = (p: Pt) => {
    const c = cursorRef.current
    if (!c) return
    const t = live.current.tool
    if (!isBrush(t)) {
      c.style.display = 'none'
      return
    }
    const s = live.current.brushes[t].size
    c.style.display = 'block'
    c.style.width = c.style.height = `${s}px`
    c.style.transform = `translate(${p[0] - s / 2}px, ${p[1] - s / 2}px)`
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if (!ready) return
    if (e.pointerType === 'touch') {
      touches.current.set(e.pointerId, [e.clientX, e.clientY])
      if (touches.current.size === 2) {
        finishDrag(false)
        stageRef.current!.setPointerCapture(e.pointerId)
        const { d, c } = pinchState()
        pinch.current = { d0: d, z0: view.current.z, c0: c, v0: { x: view.current.x, y: view.current.y } }
        return
      }
      if (touches.current.size > 2) return
    }
    if (drag.current) return
    // щелчок по карте снимает фокус с полей внизу — снова работают клавиши инструментов
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur()
    const st = stageRef.current!
    st.setPointerCapture(e.pointerId)
    const p = toMap(e)
    const l = live.current
    const pan = e.button === 1 || spaceDown.current
    if (pan) {
      drag.current = {
        t: 'pan',
        sx: e.clientX,
        sy: e.clientY,
        vx: view.current.x,
        vy: view.current.y,
      }
      return
    }
    if (e.button !== 0 && e.button !== 2) return
    setIntro(false)
    const tl = l.tool
    if (isBrush(tl)) {
      const m = masks.current!
      drag.current = {
        t: 'brush',
        erase: e.button === 2 || l.erase,
        last: p,
        before: m.snapshot(),
        dirty: emptyRect(),
      }
      stampLine(p, p, drag.current.erase, drag.current.dirty)
      return
    }
    if (isLine(tl) && e.button === 0) {
      drag.current = { t: 'line', kind: tl, pts: [p] }
      draftRef.current = { kind: tl, width: l.lineWidth[tl], points: [p] }
      return
    }
    // выбор, подпись, метка: щелчок по существующему — выбрать и тащить
    const ctx = vecCanvas.current!.getContext('2d')!
    const hit = hitTest(ctx, l.vec, p[0], p[1], 6 / view.current.z)
    if (hit && (tl === 'select' || (tl === 'label' && hit.kind === 'label') || (tl === 'pin' && hit.kind === 'pin'))) {
      setSel(hit)
      drag.current = {
        t: 'move',
        target: hit,
        start: p,
        orig: l.vec,
        moved: false,
      }
      return
    }
    if (tl === 'label' && e.button === 0) {
      const lb: HomebrewMapLabel = {
        id: newPartId(),
        x: round4(p[0] / W),
        y: round4(p[1] / H),
        text: LABEL_DEFAULT[l.labelStyle],
        style: l.labelStyle,
        size: 1,
        angle: 0,
      }
      changeVec((v) => ({ ...v, labels: [...v.labels, lb] }))
      setSel({ kind: 'label', id: lb.id })
      focusDock.current = true
      return
    }
    if (tl === 'pin' && e.button === 0) {
      const pin: HomebrewMapPin = {
        id: newPartId(),
        x: round4(p[0] / W),
        y: round4(p[1] / H),
        label: '',
        icon: l.pinIcon,
        page_id: null,
      }
      changeVec((v) => ({ ...v, pins: [...v.pins, pin] }))
      setSel({ kind: 'pin', id: pin.id })
      focusDock.current = true
      return
    }
    setSel(null)
    drag.current = {
      t: 'pan',
      sx: e.clientX,
      sy: e.clientY,
      vx: view.current.x,
      vy: view.current.y,
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch' && touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, [e.clientX, e.clientY])
      const pc = pinch.current
      if (pc && touches.current.size >= 2) {
        const { d, c } = pinchState()
        const z = Math.min(MAX_Z, Math.max(MIN_Z, (pc.z0 * d) / Math.max(1, pc.d0)))
        // точка карты под серединой пальцев остаётся под ней
        const mx = (pc.c0[0] - pc.v0.x) / pc.z0
        const my = (pc.c0[1] - pc.v0.y) / pc.z0
        userMoved.current = true
        view.current = { z, x: c[0] - mx * z, y: c[1] - my * z }
        applyView()
        setZoom(z)
        return
      }
    }
    const p = toMap(e)
    moveCursor(p)
    const d = drag.current
    if (!d) return
    if (d.t === 'pan') {
      userMoved.current = true
      view.current = {
        ...view.current,
        x: d.vx + e.clientX - d.sx,
        y: d.vy + e.clientY - d.sy,
      }
      applyView()
    } else if (d.t === 'brush') {
      stampLine(d.last, p, d.erase, d.dirty)
      d.last = p
    } else if (d.t === 'line') {
      const last = d.pts[d.pts.length - 1]
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 3 / Math.max(0.5, view.current.z)) {
        d.pts.push([Math.min(W, Math.max(0, p[0])), Math.min(H, Math.max(0, p[1]))])
        draftRef.current = { ...draftRef.current!, points: d.pts }
        redrawVec()
      }
    } else if (d.t === 'move') {
      const dx = (p[0] - d.start[0]) / W
      const dy = (p[1] - d.start[1]) / H
      if (!d.moved && Math.hypot(p[0] - d.start[0], p[1] - d.start[1]) < 3 / view.current.z) return
      d.moved = true
      const id = d.target.id
      const o = d.orig
      const next: Vec =
        d.target.kind === 'pin'
          ? {
              ...o,
              pins: o.pins.map((x) => (x.id === id ? { ...x, x: round4(x.x + dx), y: round4(x.y + dy) } : x)),
            }
          : d.target.kind === 'label'
            ? {
                ...o,
                labels: o.labels.map((x) => (x.id === id ? { ...x, x: round4(x.x + dx), y: round4(x.y + dy) } : x)),
              }
            : {
                ...o,
                lines: o.lines.map((x) =>
                  x.id === id
                    ? {
                        ...x,
                        points: x.points.map(([a, b]) => [round4(a + dx), round4(b + dy)] as [number, number]),
                      }
                    : x,
                ),
              }
      live.current.vec = next
      setVec(next)
    }
  }

  /** Закончить действие мышью/пальцем: мазок и перенос — в отмену, линию — на карту (или выбросить) */
  const finishDrag = (commit: boolean) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (d.t === 'line' && !commit) {
      draftRef.current = null
      redrawVec()
      return
    }
    // второй палец коснулся — значит, это был не мазок, а начало щипка: стираем след первого
    if (d.t === 'brush' && !commit && !isEmpty(d.dirty)) {
      const m = masks.current!
      m.pasteRect(d.dirty, m.copyRect(d.dirty, d.before))
      const r = d.dirty
      schedule({ upload: r, glyphs: { x0: r.x0 * MASK_SCALE, y0: r.y0 * MASK_SCALE, x1: r.x1 * MASK_SCALE, y1: r.y1 * MASK_SCALE } })
      return
    }
    if (d.t === 'brush') {
      const m = masks.current!
      if (!isEmpty(d.dirty)) {
        pushUndo({
          t: 'mask',
          rect: d.dirty,
          parts: m.copyRect(d.dirty, d.before),
        })
        markDirty()
        setBlank(m.isBlank())
      }
    } else if (d.t === 'line') {
      draftRef.current = null
      const pts = simplify(d.pts, 1.2)
      if (pts.length >= 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) > 6) {
        const line: HomebrewMapLine = {
          id: newPartId(),
          kind: d.kind,
          width: live.current.lineWidth[d.kind],
          points: pts.map(([x, y]) => [round4(x / W), round4(y / H)]),
        }
        changeVec((v) => ({ ...v, lines: [...v.lines, line] }))
      } else redrawVec()
    } else if (d.t === 'move' && d.moved) {
      lastVecKey.current = null
      pushUndo({ t: 'vec', vec: d.orig })
      markDirty()
    }
  }

  // два пальца: приблизить и сдвинуть карту (начатый мазок завершается)
  const touches = useRef(new Map<number, Pt>())
  const pinch = useRef<{ d0: number; z0: number; c0: Pt; v0: { x: number; y: number } } | null>(null)
  const pinchState = () => {
    const [a, b] = [...touches.current.values()]
    const r = stageRef.current!.getBoundingClientRect()
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: [(a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top] as Pt }
  }

  const onPointerUp = (e: React.PointerEvent) => {
    stageRef.current?.releasePointerCapture(e.pointerId)
    if (e.pointerType === 'touch') {
      touches.current.delete(e.pointerId)
      if (pinch.current) {
        if (touches.current.size < 2) pinch.current = null
        return
      }
    }
    finishDrag(true)
  }

  // ---------- клавиатура ----------
  const deleteSelected = useCallback(() => {
    const s = live.current.sel
    if (!s) return
    changeVec((v) =>
      s.kind === 'pin'
        ? { ...v, pins: v.pins.filter((x) => x.id !== s.id) }
        : s.kind === 'label'
          ? { ...v, labels: v.labels.filter((x) => x.id !== s.id) }
          : { ...v, lines: v.lines.filter((x) => x.id !== s.id) },
    )
    setSel(null)
  }, [changeVec])

  const saveRef = useRef<() => void>(() => {})

  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))
    const onDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      // и на русской раскладке: Ctrl+Я = Ctrl+Z
      const k = keyOf(e)
      if (mod && k === 's') {
        e.preventDefault()
        saveRef.current()
        return
      }
      if (typing(e.target)) return
      if (mod && k === 'z') {
        e.preventDefault()
        if (e.shiftKey) doRedo()
        else doUndo()
        return
      }
      if (mod && k === 'y') {
        e.preventDefault()
        doRedo()
        return
      }
      if (mod || e.altKey) return
      if (e.code === 'Space') {
        spaceDown.current = true
        stageRef.current?.classList.add('is-panning')
        e.preventDefault()
        return
      }
      if (e.key === 'Escape') setSel(null)
      else if (e.key === 'Delete' || e.key === 'Backspace') deleteSelected()
      else if (k === '[' || k === ']') {
        const t = live.current.tool
        if (isBrush(t)) {
          const step = k === ']' ? 1.2 : 1 / 1.2
          setBrushes((b) => ({
            ...b,
            [t]: {
              ...b[t],
              size: Math.round(Math.min(400, Math.max(8, b[t].size * step))),
            },
          }))
        }
      } else if (k === 'e') setErase((v) => !v)
      else if (e.key === '0') fit()
      else if (e.key === '=' || e.key === '+' || e.key === '-') {
        const r = stageRef.current!.getBoundingClientRect()
        zoomAt(e.key === '-' ? 1 / 1.25 : 1.25, r.width / 2, r.height / 2)
      } else {
        const t = TOOLS.find((x) => x.key.toLowerCase() === e.key.toLowerCase())
        if (t) setTool(t.id)
      }
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceDown.current = false
        stageRef.current?.classList.remove('is-panning')
      }
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
    }
  }, [doUndo, doRedo, deleteSelected, fit, zoomAt])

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
  const generate = (preset: Preset = 'continent') => {
    setGenMenu(false)
    const m = masks.current
    if (!m || !ready) return
    if (!blank && !window.confirm('Нарисовать новый материк поверх? Текущие кисти пропадут (можно отменить Ctrl+Z).')) return
    const full: Rect = { x0: 0, y0: 0, x1: m.w, y1: m.h }
    pushUndo({ t: 'mask', rect: full, parts: m.copyRect(full) })
    const s = Math.floor(Math.random() * 1e6) + 1
    m.generate(s, preset)
    setSeed(s)
    setBlank(false)
    setIntro(false)
    schedule({ upload: full, terrain: true, glyphs: 'all' })
    markDirty()
  }

  // ---------- сохранение ----------
  const exportImage = useCallback(
    async (type: 'image/webp' | 'image/png' = 'image/webp'): Promise<Blob> => {
      const gl = terrain.current!
      const l = live.current
      gl.render(l.style, l.seed, l.roughness)
      const c = document.createElement('canvas')
      c.width = W
      c.height = H
      const ctx = c.getContext('2d')!
      ctx.drawImage(glCanvas.current!, 0, 0)
      ctx.drawImage(glyphCanvas.current!, 0, 0)
      drawVectors(ctx, l.vec, { style: l.style })
      return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('Не удалось собрать картинку'))), type, 0.9))
    },
    [W, H],
  )

  const doSave = useCallback(async () => {
    const m = masks.current
    if (!m || !terrain.current || save === 'saving') return
    setSave('saving')
    setSaveError(null)
    try {
      flush()
      const [a, b, img] = await Promise.all([m.toBlob(0), m.toBlob(1), exportImage()])
      const [ua, ub, ui] = await Promise.all([
        uploadMedia(new File([a], 'world-mask-a.png', { type: 'image/png' })),
        uploadMedia(new File([b], 'world-mask-b.png', { type: 'image/png' })),
        uploadMedia(new File([img], 'world-map.webp', { type: 'image/webp' })),
      ])
      const l = live.current
      const map: HomebrewWorldMap = {
        width: W,
        height: H,
        layers: [ua.url, ub.url],
        image: ui.url,
        style: l.style,
        seed: l.seed,
        roughness: l.roughness,
        pins: l.vec.pins,
        labels: l.vec.labels.filter((x) => x.text.trim()),
        lines: l.vec.lines,
      }
      // берём свежие данные мира: статьи могли поменяться в соседней вкладке
      const fresh = await getHomebrew(world.id)
      if (fresh.kind !== 'setting') throw new Error('Запись больше не мир')
      const have = new Set(fresh.data.pages.map((p) => p.id))
      const pagesNext = [...fresh.data.pages, ...newPages.filter((p) => !have.has(p.id))]
      await updateHomebrew(world.id, {
        data: { ...fresh.data, pages: pagesNext, map, map_image: null },
      })
      setNewPages([])
      setSave('saved')
    } catch (e) {
      setSave('error')
      setSaveError(e instanceof Error ? e.message : 'Не удалось сохранить карту')
    }
  }, [W, H, world.id, newPages, exportImage, flush, save])
  saveRef.current = () => void doSave()

  const download = async () => {
    if (!terrain.current) return
    const blob = await exportImage('image/png')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${(world.data.name || 'Мир').replace(/[\\/:*?"<>|]+/g, ' ').trim()} — карта.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  }

  const leave = (to: string) => {
    if ((save === 'dirty' || save === 'error') && !window.confirm('Карта не сохранена. Уйти без сохранения?')) return
    navigate(to)
  }

  // ---------- выбранное ----------
  const selPin = sel?.kind === 'pin' ? vec.pins.find((x) => x.id === sel.id) : undefined
  const selLabel = sel?.kind === 'label' ? vec.labels.find((x) => x.id === sel.id) : undefined
  const selLine = sel?.kind === 'line' ? vec.lines.find((x) => x.id === sel.id) : undefined
  const focusDock = useRef(false)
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

  let dock: ReactNode
  if (selPin) {
    dock = (
      <>
        <DockTitle icon={MapPin} title="Метка" />
        <label className="wm-field">
          <span>Название</span>
          <input
            ref={dockInput}
            value={selPin.label}
            placeholder={pageTitle(selPin.page_id) || 'Название на карте'}
            maxLength={200}
            onChange={(e) => patchPin({ label: e.target.value }, `pin-label-${selPin.id}`)}
          />
        </label>
        <IconRow value={selPin.icon} onPick={(icon) => patchPin({ icon })} />
        <label className="wm-field">
          <span>Статья</span>
          <select value={selPin.page_id ?? ''} onChange={(e) => patchPin({ page_id: e.target.value || null })}>
            <option value="">— не связана —</option>
            {CATEGORIES.map((c) => {
              const list = pages.filter((p) => categoryOf(p) === c.id)
              return list.length ? (
                <optgroup key={c.id} label={c.many}>
                  {list.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title || 'Без названия'}
                    </option>
                  ))}
                </optgroup>
              ) : null
            })}
          </select>
        </label>
        {!selPin.page_id && (
          <button type="button" className="wm-btn" onClick={createArticle} title="Новая статья в разделе «Места» с этим названием">
            <FilePlus2 aria-hidden="true" /> Создать статью
          </button>
        )}
        <DeleteBtn onClick={deleteSelected} />
      </>
    )
  } else if (selLabel) {
    dock = (
      <>
        <DockTitle icon={Type} title="Подпись" />
        <label className="wm-field wm-grow">
          <span>Текст</span>
          <input ref={dockInput} value={selLabel.text} maxLength={200} onChange={(e) => patchLabel({ text: e.target.value }, `label-text-${selLabel.id}`)} />
        </label>
        <StyleSelect value={selLabel.style} onChange={(s) => patchLabel({ style: s })} />
        <Slider
          label="Размер"
          min={0.4}
          max={4}
          step={0.05}
          value={selLabel.size}
          show={`${Math.round(selLabel.size * 100)}%`}
          onChange={(v) => patchLabel({ size: v }, `label-size-${selLabel.id}`)}
        />
        <Slider
          label="Наклон"
          min={-90}
          max={90}
          step={1}
          value={selLabel.angle}
          show={`${Math.round(selLabel.angle)}°`}
          onChange={(v) => patchLabel({ angle: v }, `label-angle-${selLabel.id}`)}
        />
        <Slider
          label="Изгиб"
          min={-1}
          max={1}
          step={0.02}
          value={selLabel.curve ?? 0}
          show={`${Math.round((selLabel.curve ?? 0) * 100)}`}
          onChange={(v) => patchLabel({ curve: Math.abs(v) < 0.03 ? 0 : v }, `label-curve-${selLabel.id}`)}
        />
        <DeleteBtn onClick={deleteSelected} />
      </>
    )
  } else if (selLine) {
    dock = (
      <>
        <DockTitle icon={TOOL[selLine.kind].icon} title={LINE_LOOK[selLine.kind].label} />
        <label className="wm-field">
          <span>Вид</span>
          <select value={selLine.kind} onChange={(e) => patchLine({ kind: e.target.value as LineTool })}>
            {(['river', 'road', 'border', 'canyon'] as const).map((k) => (
              <option key={k} value={k}>
                {LINE_LOOK[k].label}
              </option>
            ))}
          </select>
        </label>
        <Slider
          label="Толщина"
          min={0.3}
          max={4}
          step={0.05}
          value={selLine.width}
          show={selLine.width.toFixed(1)}
          onChange={(v) => patchLine({ width: v }, `line-w-${selLine.id}`)}
        />
        {selLine.kind === 'river' && (
          <button
            type="button"
            className="wm-btn"
            onClick={() => patchLine({ points: [...selLine.points].reverse() })}
            title="Река шире к устью — поменять местами исток и устье"
          >
            <Shuffle aria-hidden="true" /> Развернуть
          </button>
        )}
        <DeleteBtn onClick={deleteSelected} />
      </>
    )
  } else if (brushTool) {
    const b = brushes[brushTool]
    const setB = (p: Partial<BrushSet>) =>
      setBrushes((all) => ({
        ...all,
        [brushTool]: { ...all[brushTool], ...p },
      }))
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        <Slider label="Размер" min={8} max={400} step={1} value={b.size} show={`${b.size}`} onChange={(v) => setB({ size: v })} />
        <Slider
          label="Нажим"
          min={0.05}
          max={1}
          step={0.01}
          value={b.strength}
          show={`${Math.round(b.strength * 100)}%`}
          onChange={(v) => setB({ strength: v })}
        />
        {brushTool !== 'smooth' && (
          <Slider label="Рваный край" min={0} max={1} step={0.01} value={b.noise} show={`${Math.round(b.noise * 100)}%`} onChange={(v) => setB({ noise: v })} />
        )}
        {brushTool !== 'land' && brushTool !== 'sea' && brushTool !== 'smooth' && (
          <button type="button" className={`wm-btn${erase ? ' is-on' : ''}`} aria-pressed={erase} onClick={() => setErase((v) => !v)} title="Кисть стирает (E). Правая кнопка мыши тоже стирает">
            <Eraser aria-hidden="true" /> Стирать
          </button>
        )}
        {(brushTool === 'land' || brushTool === 'sea') && (
          <>
            <span className="wm-sep" />
            <Slider
              label="Изрезанность берегов"
              min={0}
              max={1}
              step={0.01}
              value={roughness}
              show={`${Math.round(roughness * 100)}%`}
              onChange={(v) => {
                setRoughness(v)
                markDirty()
              }}
            />
            <button
              type="button"
              className="wm-btn"
              title="Тот же рисунок суши, другой узор берегов и рельефа"
              onClick={() => {
                setSeed(Math.floor(Math.random() * 1e6) + 1)
                markDirty()
              }}
            >
              <Shuffle aria-hidden="true" /> Другой узор
            </button>
          </>
        )}
        <span className="wm-hint">{info.hint} · [ ] — размер</span>
      </>
    )
  } else if (isLine(tool)) {
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        <Slider
          label="Толщина"
          min={0.3}
          max={4}
          step={0.05}
          value={lineWidth[tool]}
          show={lineWidth[tool].toFixed(1)}
          onChange={(v) => setLineWidth((w) => ({ ...w, [tool]: v }))}
        />
        <span className="wm-hint">{info.hint}</span>
      </>
    )
  } else if (tool === 'label') {
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        <StyleSelect value={labelStyle} onChange={setLabelStyle} />
        <span className="wm-hint">{info.hint}</span>
      </>
    )
  } else if (tool === 'pin') {
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        <IconRow value={pinIcon} onPick={setPinIcon} />
        <span className="wm-hint">{info.hint}</span>
      </>
    )
  } else {
    dock = (
      <>
        <DockTitle icon={info.icon} title={info.label} />
        <span className="wm-hint">{info.hint} Пробел или колесо мыши — двигать и приближать.</span>
      </>
    )
  }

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
    <div className="wm-page">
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
        <span className="wm-top-gap" />
        <button type="button" className="wm-icon" onClick={doUndo} disabled={!undoN} title="Отменить (Ctrl+Z)" aria-label="Отменить">
          <Undo2 aria-hidden="true" />
        </button>
        <button type="button" className="wm-icon" onClick={doRedo} disabled={!redoN} title="Вернуть (Ctrl+Shift+Z)" aria-label="Вернуть">
          <Redo2 aria-hidden="true" />
        </button>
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
            <div className="wm-menu-list" role="menu">
              {(Object.keys(PRESET_LABEL) as Preset[]).map((p) => (
                <button key={p} type="button" role="menuitem" onClick={() => generate(p)}>
                  {PRESET_LABEL[p]}
                </button>
              ))}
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
          className={`wm-stage is-${isBrush(tool) ? 'brush' : isLine(tool) || tool === 'label' || tool === 'pin' ? 'place' : 'select'}${erase && isBrush(tool) && tool !== 'land' && tool !== 'sea' && tool !== 'smooth' ? ' is-erase' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={() => cursorRef.current && (cursorRef.current.style.display = 'none')}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div ref={worldRef} className="wm-world" style={{ width: W, height: H }}>
            <canvas ref={glCanvas} width={W} height={H} />
            <canvas ref={glyphCanvas} width={W} height={H} />
            <canvas ref={vecCanvas} width={W} height={H} />
            <div ref={cursorRef} className="wm-cursor" />
          </div>
          {glError && <p className="wm-stage-msg">{glError}</p>}
          {ready && intro && blank && (
            <div className="wm-intro" onPointerDown={(e) => e.stopPropagation()}>
              <h2>С чего начать</h2>
              <p>
                Нарисуйте сушу кистью — берега сами станут неровными, у побережья появятся волны. Потом горы и леса: значки встанут сами. Реки, подписи и метки
                городов — в конце.
              </p>
              {hadUpload && <p className="wm-intro-note">У мира сейчас загруженная карта-картинка. Нарисованная заменит её, когда вы сохраните.</p>}
              <p className="wm-intro-sub">Случайный мир — потом всё можно перерисовать:</p>
              <div className="wm-presets">
                {(Object.keys(PRESET_LABEL) as Preset[]).map((p) => (
                  <button key={p} type="button" className="wm-btn" onClick={() => generate(p)}>
                    <Dices aria-hidden="true" /> {PRESET_LABEL[p]}
                  </button>
                ))}
              </div>
              <div className="wm-intro-actions">
                <button
                  type="button"
                  className="wm-btn"
                  onClick={() => {
                    setTool('land')
                    setIntro(false)
                  }}
                >
                  <Paintbrush aria-hidden="true" /> Рисовать с нуля
                </button>
              </div>
              <p className="wm-intro-keys">
                <kbd>B</kbd> суша · <kbd>W</kbd> вода · <kbd>M</kbd> горы · <kbd>F</kbd> лес · <kbd>[</kbd> <kbd>]</kbd> размер кисти · правая кнопка — стереть
                · <kbd>Пробел</kbd> — двигать карту
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="wm-dock" role="toolbar" aria-label="Настройки инструмента">
        {dock}
      </div>
    </div>
  )
}

function DockTitle({ icon: Icon, title }: { icon: LucideIcon; title: string }) {
  return (
    <span className="wm-dock-title">
      <Icon aria-hidden="true" /> {title}
    </span>
  )
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  show,
  onChange,
}: {
  label: string
  min: number
  max: number
  step: number
  value: number
  show: string
  onChange: (v: number) => void
}) {
  return (
    <label className="wm-slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{show}</output>
    </label>
  )
}

function StyleSelect({ value, onChange }: { value: MapLabelStyle; onChange: (s: MapLabelStyle) => void }) {
  return (
    <label className="wm-field">
      <span>Вид</span>
      <select value={value} onChange={(e) => onChange(e.target.value as MapLabelStyle)}>
        {(Object.keys(LABEL_LOOK) as MapLabelStyle[]).map((s) => (
          <option key={s} value={s}>
            {LABEL_LOOK[s].label}
          </option>
        ))}
      </select>
    </label>
  )
}

function IconRow({ value, onPick }: { value: MapPinIcon; onPick: (i: MapPinIcon) => void }) {
  return (
    <div className="wm-icons" role="radiogroup" aria-label="Значок">
      {PIN_ICONS.map((p) => (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={value === p.id}
          className={value === p.id ? 'is-on' : ''}
          title={p.label}
          aria-label={p.label}
          onClick={() => onPick(p.id)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={p.path} />
          </svg>
        </button>
      ))}
    </div>
  )
}

function DeleteBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="wm-btn wm-danger" onClick={onClick} title="Удалить (Delete)">
      <Trash2 aria-hidden="true" /> Удалить
    </button>
  )
}
