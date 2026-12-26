/**
 * Карта города мира (/homebrew/:id/city/:cityId): слева инструменты, посередине план, справа одна панель.
 * План строит генератор по рецепту города: у городов версии 3 — сервер (рисуется текстурами боевых карт —
 * cityRender.ts), у старых — клиент (cityGen.ts). В базе — рецепт, правки мастера, места и подписи; места
 * собираются генераторами наборов (/api/namegen/set) по своему зерну.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Building2, Keyboard, Loader2, SlidersHorizontal, Type, Wand2, type LucideIcon } from 'lucide-react'

import { useAuth } from '../../../auth/AuthContext'
import { getHomebrew, updateHomebrew, type HomebrewMapLabel, type HomebrewOf, type HomebrewWikiPage } from '../../../api'
import { generateNames } from '../../../api/namegen'
import { getCity, updateCity, type CityData, type CityPlace, type CityPlaceKind, type WorldCity } from '../../../api/worldCities'
import { useAsync } from '../../../hooks/useAsync'
import { keyOf } from '../../../input/keybindings'
import { canvas2d, canvasBlob } from '../../../lib/canvas'
import { downloadBlob } from '../../../lib/download'
import { readString, removeKey } from '../../../lib/storage'
import { startTour } from '../../../tours/store'
import { Button, buttonClass } from '../../../ui/kit'
import { newPartId } from '../../model'
import { LabelGizmo, LabelTextEdit } from '../map/LabelGizmo'
import { LabelPanel } from '../map/SelectionPanel'
import { MapSidePanel } from '../map/MapSidePanel'
import { MaskSet } from '../map/masks'
import { useMapView } from '../map/useMapView'
import { buildArticle, inBatches } from './article'
import { PLACE_LOOK, drawCity, drawOverlay, lookOf, placeAt } from './cityDraw'
import { WARD_LABEL, cityHit, type Pt } from './cityGen'
import { madeName, untouched } from './cityMade'
import { withEdit, withHouses, withoutWard } from './cityOps'
import { CityPainter } from './cityRender'
import { loadCityTex, type CityTex } from './cityTex'
import {
  CITY_LABELS,
  CITY_TOOLS,
  freshKey,
  type CityLabelKind,
  type CityPanelId,
  type CitySel,
  type CityShow,
  type CityStep,
  type CityTool,
  type WardBrush,
} from './cityTools'
import { CityGenerateFoot, CityGeneratePanel } from './CityGeneratePanel'
import { CityAboutPanel, CityKeysPanel, CityToolPanel, CityViewPanel, HousePanel, WardPanel } from './CityPanels'
import { PlacePanel } from './CityPlacePanel'
import { CityRuler } from './CityRuler'
import { questLocal } from './questLocal'
import { CityToolRail, CityTopBar } from './CityTopBar'
import { populate } from './populate'
import { sampleCoast, sampleLand } from './profile'
import { SERVER_GEN, type ServerPlan, type ServerWard } from './serverPlan'
import { useCityHistory } from './useCityHistory'
import { profileOf, siteOf, useCityPlan, type CitySite, type PlanPatch } from './useCityPlan'
import { CITY_MAX_Z, NO_DRAFT, useCityPointer, type CityDraft } from './useCityPointer'

export default function CityPage() {
  const { id = '', cityId = '' } = useParams()
  const { user, ready: authReady } = useAuth()
  const [world, setWorld] = useState<HomebrewOf<'setting'> | null>(null)
  const [city, setCity] = useState<WorldCity | null>(null)
  const [error, setError] = useState<string | null>(null)
  useAsync(
    [id, cityId],
    () => Promise.all([getHomebrew(id), getCity(id, cityId)]),
    ([h, c]) => {
      if (h.kind !== 'setting') setError('Это не мир')
      else {
        setWorld(h as HomebrewOf<'setting'>)
        setCity(c)
      }
    },
    () => setError('Город не найден'),
  )
  if (authReady && !user) return <CityMessage id={id} text="Войдите, чтобы открыть карту города" />
  if (error) return <CityMessage id={id} text={error} />
  if (!world || !city)
    return (
      <div className="wm-page wm-loading">
        <Loader2 className="spin" aria-hidden="true" /> Открываю город…
      </div>
    )
  return <CityEditor world={world} city={city} />
}

function CityMessage({ id, text }: { id: string; text: string }) {
  return (
    <div className="wm-page wm-loading">
      <p>{text}</p>
      <Link to={`/homebrew/${id}/map`} className={buttonClass({ variant: 'primary' })}>
        <ArrowLeft aria-hidden="true" /> К карте мира
      </Link>
    </div>
  )
}

/**
 * Место города на карте мира: земля вокруг метки и берег — из масок карты. Карта без масок (загруженная картинка) —
 * только реки и дороги. Маски не прочитались — город не строим: без моря план вышел бы другой, а правки привязаны к плану.
 */
function useCitySite(world: HomebrewOf<'setting'>, pinId: string | null) {
  const [site, setSite] = useState<CitySite | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const map = world.data.map
    const pin = map?.pins.find((p) => p.id === pinId)
    setFailed(false)
    if (!map || !pin || (map.layers?.length ?? 0) < 2) {
      setSite(siteOf(map, pinId, null, null))
      return
    }
    let live = true
    const m = new MaskSet(map.width, map.height)
    m.load(map.layers)
      .then(() => {
        if (!live) return
        const near = sampleCoast(m.data[0], m.w, m.h, pin.x, pin.y)
        // порт ищет берег дальше
        const coast = near ?? (pin.icon === 'port' ? sampleCoast(m.data[0], m.w, m.h, pin.x, pin.y, 0.07) : null)
        setSite(siteOf(map, pinId, sampleLand(m.data[0], m.data[1], m.w, m.h, pin.x, pin.y), coast))
      })
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [world.data.map, pinId, attempt])
  return { site, failed, retry: () => setAttempt((n) => n + 1) }
}

const SHOW_ALL: CityShow = { places: true, labels: true, names: true, ghosts: true }

function CityEditor({ world, city }: { world: HomebrewOf<'setting'>; city: WorldCity }) {
  const navigate = useNavigate()
  const editable = world.is_mine
  const { data, live, dirty, canUndo, canRedo, change, quiet, markSaved, undo, redo } = useCityHistory(city.data)
  const { site, failed, retry } = useCitySite(world, city.pin_id)
  const { server, plan, base, ready: planReady, profile, draft: planDraft, busy, error: planError, lost, rebuild } = useCityPlan({ site, data, live, change })
  const shownData = useMemo(() => ({ ...data, ...planDraft }), [data, planDraft])
  const pin = world.data.map?.pins.find((p) => p.id === city.pin_id)
  const realm = world.data.map?.realms?.find((r) => r.id === pin?.realm) ?? null

  const [work, setWork] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), 5000)
    return () => clearTimeout(t)
  }, [note])
  useEffect(() => {
    if (lost) setNote(`Не перенеслось правок: ${lost}`)
  }, [lost])
  /** план на месте и к нему можно привязывать правки */
  const ready = planReady && !planDraft && !work

  const [tool, setTool] = useState<CityTool>('select')
  const [panel, setPanel] = useState<CityPanelId | null>(null)
  const [step, setStep] = useState<CityStep>('plan')
  const [sel, setSel] = useState<CitySel>(null)
  const [shut, setShut] = useState(false)
  const [show, setShow] = useState<CityShow>(SHOW_ALL)
  const [brush, setBrush] = useState<WardBrush>({ op: 'ward', kind: 'residential' })
  const [restore, setRestore] = useState(false)
  const [placeKind, setPlaceKind] = useState<CityPlaceKind>('tavern')
  const [labelKind, setLabelKind] = useState<CityLabelKind>('street')
  const [editing, setEditing] = useState<string | null>(null)
  const [naming, setNaming] = useState(false)

  const pickTool = (t: CityTool) => {
    setTool(t)
    setPanel(null)
    setSel(null)
    setShut(false)
  }
  const openPanel = (p: CityPanelId) => {
    setSel(null)
    setPanel((x) => (x === p && !sel ? null : p))
    setShut(false)
  }

  // ---------- холст ----------
  const stage = useRef<HTMLDivElement>(null)
  const over = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const painter = useRef<CityPainter | null>(null)
  const pointerDraft = useRef<CityDraft>(NO_DRAFT)
  /** закрашенное кистью, пока под него строится план */
  const pending = useRef(new Map<string, string | null>())
  const paintNow = useRef<() => void>(() => {})
  const frame = useRef(0)
  const redraw = useCallback(() => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => paintNow.current())
  }, [])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const [zoom, setZoom] = useState(1)
  // «весь город» — кварталы в стенах с запасом: вокруг ещё километр полей
  const townBox = useMemo(() => {
    const pts = (base?.wards ?? []).filter((w) => w.inner).flatMap((w) => w.poly)
    if (!base || !pts.length) return null
    const xs = pts.map((p) => p[0])
    const ys = pts.map((p) => p[1])
    const pad = base.size * 0.06
    return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad] as const
  }, [base])
  const {
    view,
    userMoved,
    applyView,
    fit,
    zoomAt,
    toMap: toPlan,
    focusOn,
  } = useMapView({
    W: plan.size,
    H: plan.size,
    stageRef: stage,
    worldRef: over,
    setZoom,
    maxZoom: CITY_MAX_Z,
    onView: redraw,
    focus: townBox,
  })
  useEffect(() => {
    if (!userMoved.current) fit()
  }, [fit, userMoved])
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(redraw)
    ro.observe(el)
    return () => ro.disconnect()
  }, [redraw])

  // текстуры боевых карт (паки видны вошедшим) и готовые картинки плана: рисуются раз, вид только масштабирует
  const [tex, setTex] = useState<CityTex | null>(null)
  const land = site?.land ?? null
  useEffect(() => {
    if (!server || !site) return
    let on = true
    loadCityTex(data.culture, land)
      .then((t) => on && setTex(t))
      .catch(() => on && setTex(null))
    return () => {
      on = false
    }
  }, [server, site, data.culture, land])
  const planRef = useRef(plan)
  planRef.current = plan
  useEffect(() => {
    if (!server || !base) return
    const p = new CityPainter(planRef.current as ServerPlan, tex, data.culture ?? null, redraw)
    painter.current = p
    redraw()
    return () => {
      p.dispose()
      if (painter.current === p) painter.current = null
    }
  }, [server, base, tex, data.culture, redraw])
  useEffect(() => {
    if (server && base) painter.current?.update(plan as ServerPlan)
  }, [server, base, plan])

  const look = useMemo(() => lookOf(data.culture), [data.culture])
  const drawPlan = (ctx: CanvasRenderingContext2D, z: number, clean: boolean) => {
    const d = pointerDraft.current
    const value = d.wards && !d.wards.back && brush.op === 'ward' ? brush.kind : null
    const wards = new Map(pending.current)
    d.wards?.ids.forEach((id) => wards.set(id, d.wards!.back ? null : (value ?? 'paint')))
    const o = {
      look,
      ward: !clean && sel?.kind === 'ward' ? sel.id : null,
      building: !clean && sel?.kind === 'house' ? sel.id : null,
      place: !clean && sel?.kind === 'place' ? sel.id : null,
      label: null,
      hideLabel: editing,
      ghosts: !clean && editable && show.ghosts,
      names: show.names,
      places: show.places
        ? data.places.map((p) => (d.place?.id === p.id ? { ...p, building: null, x: d.place.at[0] / plan.size, y: d.place.at[1] / plan.size } : p))
        : [],
      labels: show.labels ? (data.labels ?? []).map((l) => (d.label?.id === l.id ? { ...l, x: d.label.x, y: d.label.y } : l)) : [],
      paint: clean ? undefined : { wards, houses: d.houses?.ids, restore: d.houses?.restore },
      zoom: z,
    }
    if (server) {
      painter.current?.draw(ctx)
      drawOverlay(ctx, plan, o)
    } else if (base) drawCity(ctx, plan, o)
  }
  paintNow.current = () => {
    const c = canvas.current
    const el = stage.current
    if (!c || !el) return
    const dpr = window.devicePixelRatio || 1
    const w = Math.round(el.clientWidth * dpr)
    const h = Math.round(el.clientHeight * dpr)
    if (c.width !== w) c.width = w
    if (c.height !== h) c.height = h
    const ctx = c.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const v = view.current
    ctx.setTransform(v.z * dpr, 0, 0, v.z * dpr, v.x * dpr, v.y * dpr)
    drawPlan(ctx, v.z, false)
  }
  useEffect(redraw)

  // ---------- правки ----------
  const patchPlace = (pid: string, p: Partial<CityPlace>, key?: string) =>
    change((d) => ({ ...d, places: d.places.map((x) => (x.id === pid ? { ...x, ...p } : x)) }), key)
  const patchLabel = (lid: string, p: Partial<HomebrewMapLabel>, key?: string) =>
    change((d) => ({ ...d, labels: d.labels.map((x) => (x.id === lid ? { ...x, ...p } : x)) }), key)

  const paintWards = async (ids: Iterable<string>, op: 'ward' | 'density' | 'trees', value: string | null) => {
    await rebuild({}, (d) => ({ ...d, edits: [...ids].reduce((e, id) => withEdit(e, id, op, value), d.edits) }))
  }
  /** Квартал как у генератора: правки вида, застройки и деревьев снимаются, имя и снос остаются */
  const plainWards = (ids: Iterable<string>) => {
    const set = new Set(ids)
    return rebuild({}, (d) => ({ ...d, edits: d.edits.filter((e) => !set.has(e.target) || e.op === 'name' || e.op === 'remove') }))
  }
  const strokes = useRef(0)
  const onWards = async (ids: Set<string>, back: boolean) => {
    const tint = back ? null : brush.op === 'ward' ? brush.kind : 'paint'
    ids.forEach((id) => pending.current.set(id, tint))
    pointerDraft.current = NO_DRAFT
    redraw()
    const n = ++strokes.current
    await (back ? plainWards(ids) : paintWards(ids, brush.op, brush.op === 'ward' ? brush.kind : String(brush.value)))
    // пока строилось, закрасили ещё: подсветку снимет последний мазок
    if (n !== strokes.current) return
    pending.current.clear()
    redraw()
  }

  const local = profile?.local[0]
  const newPlace = (kind: CityPlaceKind, where: Pick<CityPlace, 'building' | 'x' | 'y'>): CityPlace => ({
    id: newPartId(),
    ...where,
    kind,
    name: kind === 'board' ? 'Доска объявлений' : '',
    seed: Math.floor(Math.random() * 2 ** 31),
    theme: profile?.theme ?? 'none',
    ...(local && (kind === 'npc' || kind === 'hook') ? { options: { local } } : {}),
  })
  const addPlace = (p: CityPlace) => {
    change((d) => ({ ...d, places: [...d.places, p] }))
    setSel({ kind: 'place', id: p.id })
    setShut(false)
  }
  /** На стоящем доме без другого места — дом, иначе точка */
  const spot = (at: Pt, self?: string): Pick<CityPlace, 'building' | 'x' | 'y'> => {
    const b = cityHit(plan, at)?.building
    if (b && !b.removed && !data.places.some((p) => p.building === b.id && p.id !== self)) return { building: b.id, x: null, y: null }
    return { building: null, x: at[0] / plan.size, y: at[1] / plan.size }
  }
  const addLabel = async (at: Pt) => {
    const k = CITY_LABELS.find((x) => x.id === labelKind)!
    const lid = newPartId()
    setNaming(true)
    const got = k.gen
      ? await generateNames(k.gen, { count: 1, gender: 'any', family: false, seed: Math.floor(Math.random() * 2 ** 31) }).catch(() => null)
      : null
    setNaming(false)
    const label: HomebrewMapLabel = {
      id: lid,
      x: at[0] / plan.size,
      y: at[1] / plan.size,
      text: got?.items[0]?.text ?? k.label,
      style: k.style,
      size: Math.max(0.4, Math.round((k.size * plan.size) / 20) / 100),
      angle: 0,
    }
    change((d) => ({ ...d, labels: [...(d.labels ?? []), label] }))
    setSel({ kind: 'label', id: lid })
    if (!k.gen) setEditing(lid)
  }
  const suggestLabel = async (lb: HomebrewMapLabel) => {
    const gen = CITY_LABELS.find((x) => x.id === labelKind)?.gen ?? 'settlements-street'
    setNaming(true)
    const got = await generateNames(gen, { count: 1, gender: 'any', family: false, seed: Math.floor(Math.random() * 2 ** 31) }).catch(() => null)
    setNaming(false)
    const text = got?.items[0]?.text
    if (text) patchLabel(lb.id, { text })
  }
  const remove = () => {
    if (!sel) return
    if (sel.kind === 'place') change((d) => ({ ...d, places: d.places.filter((x) => x.id !== sel.id) }))
    else if (sel.kind === 'label') change((d) => ({ ...d, labels: d.labels.filter((x) => x.id !== sel.id) }))
    else if (sel.kind === 'house') return demolish([sel.id], true)
    else return
    setSel(null)
  }
  /** Дом с местом не сносим: место осталось бы без дома */
  const demolish = (ids: Iterable<string>, gone: boolean) => {
    const busyHomes = new Set(data.places.map((p) => p.building))
    const list = [...ids].filter((x) => !gone || !busyHomes.has(x))
    if (list.length) change((d) => ({ ...d, edits: withHouses(d.edits, list, gone) }))
    else if (gone) setNote('В этом доме есть место: сначала уберите его')
  }

  // ---------- сохранение ----------
  const [saving, setSaving] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const save = async (): Promise<boolean> => {
    if (!editable || !ready || saving === 'saving') return false
    const sent = live.current
    setSaving('saving')
    try {
      await updateCity(world.id, city.id, city.pin_id, sent)
      markSaved(sent)
      removeKey(freshKey(city.id))
      setSaving('saved')
      return true
    } catch {
      setSaving('error')
      return false
    }
  }
  const saveState = saving === 'saving' || saving === 'error' ? saving : dirty ? 'dirty' : saving === 'saved' ? 'saved' : 'clean'
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  const leave = (to: string) => {
    if (dirty && !window.confirm('Город не сохранён. Уйти без сохранения?')) return
    navigate(to)
  }

  // ---------- создать само ----------
  const populateCity = async (first: boolean) => {
    if (!site) return
    const d = live.current
    const p = profileOf(site, d)
    const add = populate(planRef.current, p, d.size, d.seed, d.places, newPartId)
    if (!add.length) return setNote('Город уже населён')
    setWork('Населяю город…')
    // названия — сразу, чтобы список мест читался; остальное соберётся по зерну при открытии места
    const names = await inBatches(add, 4, madeName)
    const put = (x: CityData) => ({ ...x, places: [...x.places, ...add.map((pl, i) => ({ ...pl, name: names[i] ?? '' }))] })
    if (first) quiet(put)
    else change(put)
    setWork(null)
  }
  const unpopulate = async () => {
    setWork('Убираю места…')
    const made = await untouched(live.current.places, live.current.seed)
    setWork(null)
    if (!made.size) return setNote('Все места поставлены или изменены вами')
    change((d) => ({ ...d, places: d.places.filter((p) => !made.has(p.id)) }))
  }
  /** Заселить, как только новый план встанет на место */
  const [refill, setRefill] = useState(false)
  const newPlan = async () => {
    setWork('Строю план…')
    const made = await untouched(live.current.places, live.current.seed)
    const was = planRef.current
    setSel(null)
    const ok = await rebuild(
      // новый план — уже серверным генератором
      { seed: Math.floor(Math.random() * 2 ** 31), gen: SERVER_GEN },
      (d) => ({
        ...d,
        edits: [],
        places: d.places
          .filter((p) => !made.has(p.id))
          .map((p) => {
            const at = placeAt(was, p)
            return at ? { ...p, building: null, x: at[0] / was.size, y: at[1] / was.size } : p
          }),
      }),
      true,
    )
    setWork(null)
    if (ok && made.size) setRefill(true)
  }
  const setPlan = (p: PlanPatch) => void rebuild(p)

  // новый город открывается населённым; это ещё не правка — на сервер уйдёт с «Сохранить»
  const first = useRef(editable && readString(freshKey(city.id)) !== null && !city.data.places.length)
  useEffect(() => {
    if (!ready || !site) return
    if (first.current) {
      first.current = false
      setPanel('generate')
      void populateCity(true)
    } else if (refill) {
      setRefill(false)
      void populateCity(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, site, refill])

  const [articleId, setArticleId] = useState<string | null>(() => (pin?.page_id && world.data.pages.some((p) => p.id === pin.page_id) ? pin.page_id : null))
  const fillArticle = async () => {
    if (!site) return
    setWork('Пишу статью…')
    try {
      const d = live.current
      const body = await buildArticle({
        name: d.name || 'Город',
        size: d.size,
        seed: d.seed,
        profile: profileOf(site, d),
        realm: realm?.name || null,
        people: realm?.kind ?? null,
        places: d.places,
      })
      const now = await getHomebrew(world.id)
      if (now.kind !== 'setting') throw new Error('Запись больше не мир')
      const fd = (now as HomebrewOf<'setting'>).data
      const map = fd.map
      const at = map?.pins.find((p) => p.id === city.pin_id)
      const old = at?.page_id ? fd.pages.find((p) => p.id === at.page_id) : undefined
      if (old?.body.trim() && !window.confirm(`У города уже есть статья «${old.title}». Заменить её текст новым?`)) return
      const page: HomebrewWikiPage = old
        ? { ...old, body }
        : { id: newPartId(), title: d.name || 'Город', body, tags: ['город'], category: 'place', parent_id: null }
      const pages = old ? fd.pages.map((p) => (p.id === old.id ? page : p)) : [...fd.pages, page]
      const nextMap = map && at && !old ? { ...map, pins: map.pins.map((p) => (p.id === at.id ? { ...p, page_id: page.id } : p)) } : map
      await updateHomebrew(world.id, { data: { ...fd, pages, map: nextMap } })
      setArticleId(page.id)
      setNote(`Статья «${page.title}» ${old ? 'обновлена' : 'создана'}`)
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Не удалось написать статью')
    } finally {
      setWork(null)
    }
  }
  const openArticle = () => articleId && leave(`/homebrew/${world.id}?page=${articleId}`)

  const download = async () => {
    const px = 4096
    const [c, ctx] = canvas2d(px)
    const k = px / plan.size
    ctx.setTransform(k, 0, 0, k, 0, 0)
    drawPlan(ctx, k, true)
    try {
      downloadBlob(await canvasBlob(c), `${data.name || 'Город'}.png`)
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Не удалось сохранить картинку')
    }
  }

  // ---------- мышь и клавиши ----------
  const spaceDown = useRef(false)
  const { onPointerDown, onPointerMove, onPointerUp, labelUnder } = useCityPointer({
    stageRef: stage,
    view,
    userMoved,
    applyView,
    setZoom,
    toPlan,
    spaceDown,
    plan,
    places: data.places,
    labels: data.labels ?? [],
    show,
    tool,
    restore,
    editable,
    ready,
    // мазки подряд складываются в одну перестройку: номера кварталов она не меняет
    brushReady: !!base && !work && (!planDraft || !Object.keys(planDraft).length),
    sel,
    setSel: (s) => {
      setSel(s)
      setEditing(null)
      if (s) setShut(false)
    },
    draft: pointerDraft,
    redraw,
    onWards: (ids, back) => void onWards(ids, back),
    onHouses: (ids, back) => demolish(ids, !back),
    onPlace: (at) => addPlace(newPlace(placeKind, spot(at))),
    onLabel: (at) => void addLabel(at),
    onMovePlace: (pid, at) => patchPlace(pid, spot(at, pid)),
    onMoveLabel: (lid, [x, y]) => patchLabel(lid, { x, y }),
  })
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {})
  onKey.current = (e) => {
    const mod = e.ctrlKey || e.metaKey
    // и на русской раскладке: Ctrl+Я = Ctrl+Z
    const k = keyOf(e)
    if (mod && k === 's') {
      e.preventDefault()
      void save()
      return
    }
    const t = e.target
    if (t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
    if (mod && (k === 'z' || k === 'y')) {
      e.preventDefault()
      if (!ready || !editable) return
      if (k === 'y' || e.shiftKey) redo()
      else undo()
      return
    }
    if (mod || e.altKey) return
    if (e.code === 'Space') {
      spaceDown.current = true
      stage.current?.classList.add('is-panning')
      e.preventDefault()
    } else if (e.key === 'Escape') setSel(null)
    else if (e.key === '0') fit()
    else if (e.key === '=' || e.key === '+' || e.key === '-') {
      const r = stage.current!.getBoundingClientRect()
      zoomAt(e.key === '-' ? 1 / 1.25 : 1.25, r.width / 2, r.height / 2)
    } else if (!editable) return
    else if (e.key === 'Delete' || e.key === 'Backspace') remove()
    else if (e.key === 'Enter' && sel?.kind === 'label' && !(t instanceof HTMLButtonElement)) {
      e.preventDefault()
      setEditing(sel.id)
    } else if (k === 'e' && tool === 'houses') setRestore((v) => !v)
    else {
      const next = CITY_TOOLS.find((x) => x.key.toLowerCase() === k)
      if (next) pickTool(next.id)
    }
  }
  useEffect(() => {
    const down = (e: KeyboardEvent) => onKey.current(e)
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return
      spaceDown.current = false
      stage.current?.classList.remove('is-panning')
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  // ---------- правая панель ----------
  const selPlace = sel?.kind === 'place' ? data.places.find((p) => p.id === sel.id) : undefined
  const selLabel = sel?.kind === 'label' ? data.labels?.find((l) => l.id === sel.id) : undefined
  const wardId = sel?.kind === 'ward' ? sel.id : sel?.kind === 'house' ? sel.ward : null
  const selWard = wardId ? plan.wards.find((w) => w.id === wardId) : undefined
  const selHouse = sel?.kind === 'house' ? selWard?.buildings.find((b) => b.id === sel.id) : undefined
  const gizmoKey = useRef('')

  type View = { icon: LucideIcon; title: string; body: ReactNode; footer?: ReactNode }
  const selection = (): View | null => {
    if (selPlace && profile)
      return {
        icon: CITY_TOOLS[3].icon,
        title: PLACE_LOOK[selPlace.kind].label,
        body: (
          <PlacePanel
            key={selPlace.id}
            place={selPlace}
            editable={editable}
            profile={profile}
            local={selPlace.kind === 'board' ? questLocal(data, world.data.map, city.pin_id ?? null, profile.wealth) : undefined}
            patch={(p, key) => patchPlace(selPlace.id, p, key)}
            onNamed={(name) => quiet((d) => ({ ...d, places: d.places.map((x) => (x.id === selPlace.id && !x.name ? { ...x, name } : x)) }))}
            remove={remove}
          />
        ),
      }
    if (selLabel)
      return {
        icon: Type,
        title: 'Подпись',
        body: editable ? (
          <LabelPanel
            label={selLabel}
            fixedStyle
            naming={naming}
            inputRef={() => {}}
            onPatch={(p, key) => patchLabel(selLabel.id, p, key)}
            onSuggest={() => void suggestLabel(selLabel)}
            onEdit={() => setEditing(selLabel.id)}
            onDelete={remove}
          />
        ) : (
          selLabel.text
        ),
      }
    if (selHouse && selWard)
      return {
        icon: CITY_TOOLS[2].icon,
        title: 'Дом',
        body: (
          <HousePanel
            house={selHouse}
            editable={editable && ready}
            onRemove={(gone) => demolish([selHouse.id], gone)}
            onPlace={(k) => addPlace(newPlace(k, { building: selHouse.id, x: null, y: null }))}
          />
        ),
      }
    if (selWard)
      return {
        icon: CITY_TOOLS[1].icon,
        title: selWard.name || WARD_LABEL[selWard.kind],
        body: (
          <WardPanel
            key={selWard.id}
            ward={selWard as ServerWard}
            name={selWard.name ?? ''}
            server={server}
            editable={editable}
            edited={withoutWard(data.edits, selWard.id).length !== data.edits.length}
            onName={(v) => change((d) => ({ ...d, edits: withEdit(d.edits, selWard.id, 'name', v.trim() ? v : null) }), `ward-${selWard.id}`)}
            onKind={(k) => void paintWards([selWard.id], 'ward', k)}
            onDensity={(v) => void paintWards([selWard.id], 'density', String(v))}
            onTrees={(v) => void paintWards([selWard.id], 'trees', String(v))}
            onReset={() => void rebuild({}, (d) => ({ ...d, edits: withoutWard(d.edits, selWard.id) }))}
          />
        ),
      }
    return null
  }
  const panels: Record<CityPanelId, () => View> = {
    generate: () => ({
      icon: Wand2,
      title: 'Создать само',
      body: profile && (
        <CityGeneratePanel
          step={step}
          onStep={setStep}
          data={shownData}
          server={server}
          busy={!ready}
          profile={planDraft?.trades !== undefined && site ? profileOf(site, shownData) : profile}
          mapWater={{ coast: site?.coast ?? null, river: site?.river != null }}
          realmCulture={realm?.culture ?? null}
          article={!!articleId}
          onPlan={setPlan}
          onWealth={(wealth) => change((d) => ({ ...d, wealth }))}
          onNewPlan={() => void newPlan()}
          onPopulate={() => void populateCity(false)}
          onUnpopulate={() => void unpopulate()}
          onArticle={() => void fillArticle()}
          onOpenArticle={openArticle}
        />
      ),
      footer: (
        <CityGenerateFoot step={step} busy={!ready || saving === 'saving'} onStep={setStep} onFinish={() => void save().then((ok) => ok && setPanel(null))} />
      ),
    }),
    view: () => ({ icon: SlidersHorizontal, title: 'Вид', body: <CityViewPanel show={show} onShow={setShow} /> }),
    about: () => ({
      icon: Building2,
      title: 'Город',
      body: (
        <CityAboutPanel
          data={data}
          houses={plan.wards.reduce((s, w) => s + w.buildings.filter((b) => !b.removed).length, 0)}
          editable={editable}
          onName={(name) => change((d) => ({ ...d, name }), 'name')}
          onNotes={(notes) => change((d) => ({ ...d, notes }), 'notes')}
        />
      ),
    }),
    keys: () => ({ icon: Keyboard, title: 'Клавиши', body: <CityKeysPanel /> }),
  }
  const toolInfo = CITY_TOOLS.find((t) => t.id === tool)!
  const toolView = (): View => ({
    icon: toolInfo.icon,
    title: tool === 'select' ? 'Места города' : toolInfo.label,
    body: (
      <>
        {tool === 'select' && profile && <CityRuler data={data} profile={profile} />}
        <CityToolPanel
          tool={tool}
          server={server}
          brush={brush}
          setBrush={setBrush}
          restore={restore}
          setRestore={setRestore}
          placeKind={placeKind}
          setPlaceKind={setPlaceKind}
          labelKind={labelKind}
          setLabelKind={setLabelKind}
          places={data.places}
          onOpen={(p) => {
            setSel({ kind: 'place', id: p.id })
            const at = placeAt(plan, p)
            if (at) focusOn(at[0], at[1], Math.max(view.current.z, 1.6))
          }}
        />
      </>
    ),
  })
  const selected = selection()
  const shown = selected ?? (panel ? panels[panel]() : toolView())
  const editLabel = editing ? data.labels?.find((l) => l.id === editing) : undefined
  const status = work ?? (naming ? 'Придумываю название…' : busy || (!base && !failed && !planError) ? 'Строю план…' : null)

  return (
    <div data-skin="atlas" className={`wm-page wc-page${editable ? '' : ' is-read'}`}>
      <CityTopBar
        world={world.data.name || world.name}
        name={data.name || 'Город'}
        editable={editable}
        ready={ready}
        save={saveState}
        panel={selected ? null : panel}
        canUndo={canUndo && ready}
        canRedo={canRedo && ready}
        article={!!articleId}
        edited={data.edits.length > 0}
        onBack={() => leave(`/homebrew/${world.id}/map`)}
        onUndo={undo}
        onRedo={redo}
        onPanel={openPanel}
        onDownload={() => void download()}
        onArticle={openArticle}
        onReset={() => void rebuild({}, (d) => ({ ...d, edits: [] }))}
        onTour={() => startTour('world-city', true)}
        onSave={() => void save()}
      />
      {saving === 'error' && (
        <p className="wm-error" role="alert">
          Город не сохранился. Проверьте связь и попробуйте ещё раз.
        </p>
      )}
      <div className="wm-body">
        {editable && <CityToolRail tool={tool} active={!panel && !selected} zoom={zoom} onPick={pickTool} onAgain={() => setShut((v) => !v)} onFit={fit} />}
        <div
          ref={stage}
          className={`wm-stage wc-stage is-${tool === 'select' ? 'select' : 'place'}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onContextMenu={(e) => e.preventDefault()}
          onDoubleClick={(e) => {
            const hit = editable ? labelUnder(toPlan(e)) : undefined
            if (!hit) return
            setSel({ kind: 'label', id: hit.id })
            setEditing(hit.id)
          }}
        >
          <canvas ref={canvas} />
          <div ref={over} className="wm-world wc-over" style={{ width: plan.size, height: plan.size }}>
            {selLabel && editable && !editing && show.labels && (
              <LabelGizmo
                label={selLabel}
                W={plan.size}
                H={plan.size}
                toMap={toPlan}
                onBegin={() => (gizmoKey.current = `gizmo-${selLabel.id}-${Date.now()}`)}
                onChange={(p) => patchLabel(selLabel.id, p, gizmoKey.current)}
                onEdit={() => setEditing(selLabel.id)}
              />
            )}
            {editLabel && (
              <LabelTextEdit
                key={editLabel.id}
                label={editLabel}
                W={plan.size}
                H={plan.size}
                style="painted"
                onCommit={(text) => {
                  if (text !== editLabel.text) patchLabel(editLabel.id, { text })
                  setEditing(null)
                }}
                onCancel={() => setEditing(null)}
              />
            )}
          </div>
          {failed || (planError && !base) ? (
            <div className="wm-stage-msg" role="alert">
              <p>{failed ? 'Карта мира не загрузилась, а план города зависит от неё.' : 'План не построился.'}</p>
              <div className="wm-stage-acts">
                <Button variant="frame" size="sm" onClick={() => (failed ? retry() : window.location.reload())}>
                  Повторить
                </Button>
              </div>
            </div>
          ) : status ? (
            <p className="wm-busy" role="status">
              <Loader2 className="spin" aria-hidden="true" /> {status}
            </p>
          ) : (
            (note ?? planError) && (
              <p className="wm-busy wm-notice" role="status">
                {note ?? `План не построился: ${planError}`}
              </p>
            )
          )}
        </div>
        <MapSidePanel
          icon={shown.icon}
          title={shown.title}
          shut={shut}
          onShut={setShut}
          onClose={selected ? () => setSel(null) : panel ? () => setPanel(null) : undefined}
          footer={shown.footer}
        >
          {shown.body}
        </MapSidePanel>
      </div>
    </div>
  )
}
