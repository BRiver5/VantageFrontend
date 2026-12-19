/**
 * Карта города мира (/homebrew/:id/city/:cityId). План строит генератор (cityGen.ts) по рецепту города;
 * мастер меняет кварталы, сносит дома и ставит места — таверны, лавки, банды, жителей. Места собираются
 * генераторами наборов (/api/namegen/set) по своему зерну, поэтому в базе хранится только зерно и правки.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, Dices, Loader2, MapPin, RotateCcw, Save, Trash2, Users } from 'lucide-react'

import { useAuth } from '../../../auth/AuthContext'
import { getHomebrew, updateHomebrew, type HomebrewOf, type HomebrewWikiPage } from '../../../api'
import { generateSet, rerollSet, type GeneratedSet } from '../../../api/namegen'
import {
  getCity,
  updateCity,
  type CityData,
  type CityEdit,
  type CityPlace,
  type CityPlaceKind,
  type CityTrade,
  type CityWealth,
  type WorldCity,
} from '../../../api/worldCities'
import { useAsync } from '../../../hooks/useAsync'
import { newPartId } from '../../model'
import { CULTURE_OPTIONS } from '../map/placeNames'
import { CITY_GEN_VERSION, CITY_SIZE, WARD_CHOICES, WARD_LABEL, cityHit, generateCity, type Pt } from './cityGen'
import { MaskSet } from '../map/masks'
import { cityContext, cityProfile, sampleLand, TRADE_LABEL, TRADES, WEALTH_LABEL, type CityLand, type CityProfile } from './profile'
import { populate, SET_OF } from './populate'
import { buildArticle, inBatches, placeSet, templeName } from './article'
import { PLACE_LOOK, drawCity, lookOf, placeAt } from './cityDraw'

const PLACE_KINDS = Object.keys(PLACE_LOOK) as CityPlaceKind[]
const SIZE_LABEL = { village: 'Деревня', town: 'Городок', city: 'Город', capital: 'Столица' } as const
const COAST_LABEL = { auto: 'Нет', none: 'Нет', n: 'Север', s: 'Юг', e: 'Восток', w: 'Запад' } as const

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
      <Link to={`/homebrew/${id}/map`} className="cs-btn">
        <ArrowLeft aria-hidden="true" /> К карте мира
      </Link>
    </div>
  )
}

type Sel = { ward: string | null; building: string | null; place: string | null }
const NONE: Sel = { ward: null, building: null, place: null }

function CityEditor({ world, city }: { world: HomebrewOf<'setting'>; city: WorldCity }) {
  const navigate = useNavigate()
  const editable = world.is_mine
  const [data, setData] = useState<CityData>(city.data)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState<'idle' | 'saving' | 'error'>('idle')
  const [sel, setSel] = useState<Sel>(NONE)
  const change = useCallback((fn: (d: CityData) => CityData) => {
    setData(fn)
    setDirty(true)
  }, [])

  // земля вокруг метки — из масок карты мира (для профиля: горы, лес, пустыня…); без масок — null
  const [land, setLand] = useState<CityLand | null | 'loading'>('loading')
  useEffect(() => {
    const map = world.data.map
    const pin = map?.pins.find((p) => p.id === city.pin_id)
    if (!map || !pin || (map.layers?.length ?? 0) < 2) {
      setLand(null)
      return
    }
    let live = true
    const m = new MaskSet(map.width, map.height)
    m.load(map.layers)
      .then(() => live && setLand(sampleLand(m.data[0], m.data[1], m.w, m.h, pin.x, pin.y)))
      .catch(() => live && setLand(null))
    return () => {
      live = false
    }
  }, [world.data.map, city.pin_id])
  const realm = world.data.map?.realms?.find((r) => r.id === world.data.map?.pins.find((p) => p.id === city.pin_id)?.realm) ?? null
  // профиль не хранится: по карте и сиду; поправленное мастером — поверх
  const profile = useMemo<CityProfile>(
    () =>
      cityProfile(cityContext(world.data.map, city.pin_id, data, land === 'loading' ? null : land), data.seed, { trades: data.trades, wealth: data.wealth }),
    [world.data.map, city.pin_id, data, land],
  )

  // рецепт → план; «auto» у берега — без воды (берег задаёт карта мира при создании)
  const plan = useMemo(
    () =>
      generateCity(
        {
          seed: data.seed,
          size: data.size,
          walls: data.walls,
          citadel: data.citadel,
          coast: data.coast,
          river: data.river,
          culture: data.culture,
          gen: data.gen,
          trades: profile.trades,
        },
        data.edits,
      ),
    [data.seed, data.size, data.walls, data.citadel, data.coast, data.river, data.culture, data.gen, profile.trades, data.edits],
  )
  const look = useMemo(() => lookOf(data.culture), [data.culture])

  // ---------- вид: сдвиг и масштаб ----------
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef({ x: 0, y: 0, z: 1 })
  const [tick, setTick] = useState(0)
  const fit = useCallback(() => {
    const el = stage.current
    if (!el) return
    const z = Math.min(el.clientWidth, el.clientHeight) / CITY_SIZE
    view.current = { z, x: (el.clientWidth - CITY_SIZE * z) / 2, y: (el.clientHeight - CITY_SIZE * z) / 2 }
    setTick((t) => t + 1)
  }, [])
  useEffect(() => {
    fit()
    const ro = new ResizeObserver(fit)
    if (stage.current) ro.observe(stage.current)
    return () => ro.disconnect()
  }, [fit])

  useEffect(() => {
    const c = canvas.current
    const el = stage.current
    if (!c || !el) return
    const dpr = window.devicePixelRatio || 1
    c.width = el.clientWidth * dpr
    c.height = el.clientHeight * dpr
    const ctx = c.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#1a1814'
    ctx.fillRect(0, 0, c.width, c.height)
    const v = view.current
    ctx.setTransform(v.z * dpr, 0, 0, v.z * dpr, v.x * dpr, v.y * dpr)
    drawCity(ctx, plan, { look, ward: sel.ward, building: sel.building, place: sel.place, ghosts: editable, places: data.places, zoom: v.z })
  }, [plan, look, sel, data.places, tick, editable])

  const toPlan = (e: { clientX: number; clientY: number }): Pt => {
    const r = stage.current!.getBoundingClientRect()
    const v = view.current
    return [(e.clientX - r.left - v.x) / v.z, (e.clientY - r.top - v.y) / v.z]
  }
  const drag = useRef<{ sx: number; sy: number; vx: number; vy: number; moved: boolean } | null>(null)
  const onDown = (e: ReactPointerEvent) => {
    ;(e.target as Element).setPointerCapture(e.pointerId)
    drag.current = { sx: e.clientX, sy: e.clientY, vx: view.current.x, vy: view.current.y, moved: false }
  }
  const onMove = (e: ReactPointerEvent) => {
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return
    d.moved = true
    view.current = { ...view.current, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy }
    setTick((t) => t + 1)
  }
  const onUp = (e: ReactPointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d || d.moved) return
    const p = toPlan(e)
    // сначала места, потом дом, потом квартал
    const r = 12 / Math.sqrt(view.current.z)
    const place = [...data.places].reverse().find((pl) => {
      const at = placeAt(plan, pl)
      return at && Math.hypot(at[0] - p[0], at[1] - p[1]) <= r
    })
    if (place) return setSel({ ...NONE, place: place.id })
    const hit = cityHit(plan, p)
    if (!hit) return setSel(NONE)
    if (hit.building && sel.building !== hit.building.id) return setSel({ ...NONE, ward: hit.ward.id, building: hit.building.id })
    setSel({ ...NONE, ward: hit.ward.id })
  }
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const v = view.current
      const k = Math.exp(-e.deltaY * 0.0015)
      const z = Math.min(12, Math.max(0.3, v.z * k))
      const mx = e.clientX - r.left
      const my = e.clientY - r.top
      view.current = { z, x: mx - ((mx - v.x) * z) / v.z, y: my - ((my - v.y) * z) / v.z }
      setTick((t) => t + 1)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // ---------- правки ----------
  const setEdit = (target: string, op: CityEdit['op'], value: string | null) =>
    change((d) => ({
      ...d,
      edits: [...d.edits.filter((e) => !(e.target === target && e.op === op)), ...(value === null ? [] : [{ target, op, value }])],
    }))
  const editOf = (target: string, op: CityEdit['op']) => data.edits.find((e) => e.target === target && e.op === op)?.value

  const ward = sel.ward ? plan.wards.find((w) => w.id === sel.ward) : undefined
  const building = sel.building && ward ? ward.buildings.find((b) => b.id === sel.building) : undefined
  const place = sel.place ? data.places.find((p) => p.id === sel.place) : undefined
  const patchPlace = (pid: string, p: Partial<CityPlace>) => change((d) => ({ ...d, places: d.places.map((x) => (x.id === pid ? { ...x, ...p } : x)) }))

  const addPlace = (kind: CityPlaceKind) => {
    if (!building) return
    const pl: CityPlace = { id: newPartId(), building: building.id, kind, name: '', seed: Math.floor(Math.random() * 2 ** 31), theme: profile.theme ?? 'none' }
    change((d) => ({ ...d, places: [...d.places, pl] }))
    setSel({ ...NONE, place: pl.id })
  }

  // ---------- сохранение ----------
  const save = useCallback(async () => {
    if (!editable) return
    setSaving('saving')
    try {
      await updateCity(world.id, city.id, city.pin_id, data)
      setDirty(false)
      setSaving('idle')
    } catch {
      setSaving('error')
    }
  }, [editable, world.id, city.id, city.pin_id, data])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'ы')) {
        e.preventDefault()
        void save()
      } else if (e.key === 'Escape') setSel(NONE)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [save])
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  const back = async () => {
    if (dirty && editable) await save()
    navigate(`/homebrew/${world.id}/map`)
  }

  const newPlan = () => {
    // другой план — правки домов и кварталов к нему не подходят; места остаются на прежних точках
    change((d) => ({
      ...d,
      seed: Math.floor(Math.random() * 2 ** 31),
      // новый план — уже новым генератором (занятия меняют кварталы)
      gen: CITY_GEN_VERSION,
      edits: [],
      places: d.places.map((p) => {
        const at = placeAt(plan, p)
        return at ? { ...p, building: null, x: at[0] / CITY_SIZE, y: at[1] / CITY_SIZE } : p
      }),
    }))
    setSel(NONE)
  }

  // ---------- населить и статья ----------
  const [work, setWork] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const populateCity = async () => {
    const add = populate(plan, profile, data.size, data.seed, data.places, newPartId)
    if (!add.length) {
      setNote('Город уже населён: всем местам нашлись дома')
      return
    }
    setWork(`Населяю город: ${add.length} мест…`)
    // названия — сразу, чтобы список мест читался; остальное соберётся по сиду при открытии места
    const names = await inBatches(add, 4, async (p) => {
      if (p.kind === 'temple') return templeName(p)
      const set = await placeSet(p)
      const v = set?.fields.find((f) => f.key === set.title_field)?.value
      return typeof v === 'string' ? v : ''
    })
    change((d) => ({ ...d, places: [...d.places, ...add.map((p, i) => ({ ...p, name: names[i] ?? '' }))] }))
    setWork(null)
    setNote(`Добавлено мест: ${add.length}. Сохраните город, чтобы они остались`)
  }
  const fillArticle = async () => {
    setWork('Пишу статью о городе…')
    try {
      const body = await buildArticle({
        name: data.name || 'Город',
        size: data.size,
        seed: data.seed,
        profile,
        realm: realm?.name || null,
        people: realm?.kind ?? null,
        places: data.places,
      })
      const fresh = await getHomebrew(world.id)
      if (fresh.kind !== 'setting') throw new Error('Запись больше не мир')
      const fd = (fresh as HomebrewOf<'setting'>).data
      const map = fd.map
      const pin = map?.pins.find((p) => p.id === city.pin_id)
      const old = pin?.page_id ? fd.pages.find((p) => p.id === pin.page_id) : undefined
      if (old?.body.trim() && !window.confirm(`У города уже есть статья «${old.title}». Заменить её текст новым?`)) return
      const page: HomebrewWikiPage = old
        ? { ...old, body }
        : { id: newPartId(), title: data.name || 'Город', body, tags: ['город'], category: 'place', parent_id: null }
      const pages = old ? fd.pages.map((p) => (p.id === old.id ? page : p)) : [...fd.pages, page]
      const nextMap = map && pin && !old ? { ...map, pins: map.pins.map((p) => (p.id === pin.id ? { ...p, page_id: page.id } : p)) } : map
      await updateHomebrew(world.id, { data: { ...fd, pages, map: nextMap } })
      setNote(`Статья «${page.title}» ${old ? 'обновлена' : 'создана'} — она в разделе «Места» мира`)
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Не удалось написать статью')
    } finally {
      setWork(null)
    }
  }

  const houses = plan.wards.reduce((s, w) => s + w.buildings.filter((b) => !b.removed).length, 0)

  return (
    <div className="wm-page">
      <div className="wm-top">
        <button type="button" className="wm-back" onClick={() => void back()}>
          <ArrowLeft aria-hidden="true" /> {world.name}
        </button>
        <span className="wm-title">{data.name || 'Город'}</span>
        <span className="wm-top-gap" />
        {editable && (
          <button type="button" className="wm-btn" onClick={() => void save()} disabled={!dirty || saving === 'saving'}>
            {saving === 'saving' ? <Loader2 className="spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
            {saving === 'error' ? 'Не сохранилось — ещё раз' : dirty ? 'Сохранить' : 'Сохранено'}
          </button>
        )}
      </div>
      <div className="wc-body">
        <div ref={stage} className="wc-stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}>
          <canvas ref={canvas} />
        </div>
        <aside className="wc-side">
          {place ? (
            <PlacePanel
              key={place.id}
              place={place}
              editable={editable}
              patch={(p) => patchPlace(place.id, p)}
              remove={() => {
                change((d) => ({ ...d, places: d.places.filter((x) => x.id !== place.id) }))
                setSel(NONE)
              }}
            />
          ) : building && ward ? (
            <>
              <h3>Дом · {ward.name || WARD_LABEL[ward.kind]}</h3>
              {editable && (
                <>
                  <button type="button" className="wm-btn" onClick={() => setEdit(building.id, 'remove', building.removed ? null : '1')}>
                    {building.removed ? <RotateCcw aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
                    {building.removed ? 'Вернуть дом' : 'Снести дом'}
                  </button>
                  {!building.removed && (
                    <>
                      <p className="wm-travel-note">Сделать местом — имя, хозяева и товары соберёт генератор:</p>
                      <div className="wc-kinds">
                        {PLACE_KINDS.map((k) => (
                          <button key={k} type="button" className="wm-btn" onClick={() => addPlace(k)}>
                            <span aria-hidden="true">{PLACE_LOOK[k].glyph}</span> {PLACE_LOOK[k].label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
            </>
          ) : ward ? (
            <>
              <h3>{ward.name || WARD_LABEL[ward.kind]}</h3>
              <span className="wm-hint">
                {ward.inner ? 'В стенах' : 'За стеной'} · домов: {ward.buildings.filter((b) => !b.removed).length}
              </span>
              {editable && ward.kind !== 'water' && (
                <>
                  <label className="wm-field">
                    <span>Имя</span>
                    <input
                      value={editOf(ward.id, 'name') ?? ''}
                      maxLength={200}
                      placeholder={WARD_LABEL[ward.kind]}
                      onChange={(e) => setEdit(ward.id, 'name', e.target.value.trim() ? e.target.value : null)}
                    />
                  </label>
                  <label className="wm-field">
                    <span>Вид</span>
                    <select value={ward.kind} onChange={(e) => setEdit(ward.id, 'ward', e.target.value)}>
                      {WARD_CHOICES.map((k) => (
                        <option key={k} value={k}>
                          {WARD_LABEL[k]}
                        </option>
                      ))}
                    </select>
                  </label>
                  {data.edits.some((e) => e.target === ward.id || e.target.startsWith(`${ward.id}-`)) && (
                    <button
                      type="button"
                      className="wm-btn"
                      onClick={() => change((d) => ({ ...d, edits: d.edits.filter((e) => e.target !== ward.id && !e.target.startsWith(`${ward.id}-`)) }))}
                    >
                      <RotateCcw aria-hidden="true" /> Как было
                    </button>
                  )}
                </>
              )}
            </>
          ) : (
            <CityPanel
              data={data}
              editable={editable}
              houses={houses}
              change={change}
              newPlan={newPlan}
              pick={(pid) => setSel({ ...NONE, place: pid })}
              realmCulture={realm?.culture ?? null}
              profile={profile}
              landReady={land !== 'loading'}
              work={work}
              note={note}
              onPopulate={() => void populateCity()}
              onArticle={() => void fillArticle()}
            />
          )}
        </aside>
      </div>
    </div>
  )
}

function CityPanel({
  data,
  editable,
  houses,
  change,
  newPlan,
  pick,
  realmCulture,
  profile,
  landReady,
  work,
  note,
  onPopulate,
  onArticle,
}: {
  data: CityData
  editable: boolean
  houses: number
  change: (fn: (d: CityData) => CityData) => void
  newPlan: () => void
  pick: (id: string) => void
  realmCulture: string | null
  profile: CityProfile
  landReady: boolean
  work: string | null
  note: string | null
  onPopulate: () => void
  onArticle: () => void
}) {
  const toggleTrade = (t: CityTrade) => {
    const now = profile.trades
    const next = now.includes(t) ? now.filter((x) => x !== t) : [...now, t].slice(-4)
    set({ trades: next.length ? next : null })
  }
  const set = (p: Partial<CityData>) => change((d) => ({ ...d, ...p }))
  const tri = (v: boolean | null | undefined) => (v == null ? '' : v ? '1' : '0')
  const untri = (s: string) => (s === '' ? null : s === '1')
  return (
    <>
      <h3>Город</h3>
      <label className="wm-field">
        <span>Название</span>
        <input value={data.name} maxLength={200} disabled={!editable} onChange={(e) => set({ name: e.target.value })} />
      </label>
      <label className="wm-field">
        <span>Размер</span>
        <select value={data.size} disabled={!editable} onChange={(e) => set({ size: e.target.value as CityData['size'] })}>
          {Object.entries(SIZE_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="wm-field">
        <span>Стены</span>
        <select value={tri(data.walls)} disabled={!editable} onChange={(e) => set({ walls: untri(e.target.value) })}>
          <option value="">По размеру</option>
          <option value="1">Есть</option>
          <option value="0">Нет</option>
        </select>
      </label>
      <label className="wm-field">
        <span>Цитадель</span>
        <select value={tri(data.citadel)} disabled={!editable} onChange={(e) => set({ citadel: untri(e.target.value) })}>
          <option value="">По размеру</option>
          <option value="1">Есть</option>
          <option value="0">Нет</option>
        </select>
      </label>
      <label className="wm-field">
        <span>Берег</span>
        <select value={data.coast === 'auto' ? 'none' : data.coast} disabled={!editable} onChange={(e) => set({ coast: e.target.value as CityData['coast'] })}>
          {(['none', 'n', 's', 'e', 'w'] as const).map((k) => (
            <option key={k} value={k}>
              {COAST_LABEL[k]}
            </option>
          ))}
        </select>
      </label>
      <label className="wm-field wc-check">
        <input type="checkbox" checked={!!data.river} disabled={!editable} onChange={(e) => set({ river: e.target.checked })} />
        <span>Река через город</span>
      </label>
      <label className="wm-field">
        <span>Облик</span>
        <select value={data.culture ?? ''} disabled={!editable} onChange={(e) => set({ culture: e.target.value || realmCulture })}>
          {CULTURE_OPTIONS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id ? c.label : 'Как у королевства'}
            </option>
          ))}
        </select>
      </label>
      {editable && (
        <button type="button" className="wm-btn" onClick={newPlan} title="Новое зерно: другие кварталы и улицы. Правки домов сбросятся">
          <Dices aria-hidden="true" /> Другой план
        </button>
      )}
      <span className="wm-hint">Домов: {houses}. Щёлкните квартал или дом, чтобы изменить его; на доме можно открыть таверну, лавку, поселить жителя.</span>
      <h3>Чем живёт</h3>
      <div className="wc-trades" role="group" aria-label="Чем живёт город">
        {TRADES.map((t) => (
          <button
            key={t}
            type="button"
            className={profile.trades.includes(t) ? 'is-on' : undefined}
            aria-pressed={profile.trades.includes(t)}
            disabled={!editable}
            onClick={() => toggleTrade(t)}
          >
            {TRADE_LABEL[t]}
          </button>
        ))}
      </div>
      <label className="wm-field">
        <span>Достаток</span>
        <select value={data.wealth ?? ''} disabled={!editable} onChange={(e) => set({ wealth: (e.target.value || null) as CityWealth | null })}>
          <option value="">По месту — {WEALTH_LABEL[profile.wealth]}</option>
          {(Object.keys(WEALTH_LABEL) as CityWealth[]).map((w) => (
            <option key={w} value={w}>
              {WEALTH_LABEL[w]}
            </option>
          ))}
        </select>
      </label>
      <span className="wm-hint">
        {data.trades?.length ? 'Поправлено вручную' : landReady ? 'По карте мира: горы, лес, берег, дороги вокруг' : 'Смотрю карту мира…'}
        {data.gen < 2 ? ' · на план не влияет, пока не нажать «Другой план»' : ''}
      </span>
      {editable && data.trades?.length ? (
        <button type="button" className="wm-btn" onClick={() => set({ trades: null })}>
          <RotateCcw aria-hidden="true" /> По карте мира
        </button>
      ) : null}
      {editable && (
        <div className="wc-acts">
          <button
            type="button"
            className="wm-btn"
            onClick={onPopulate}
            disabled={!!work || !landReady}
            title="Таверны, лавки, храмы, гильдии, жители — по размеру и занятиям"
          >
            <Users aria-hidden="true" /> Населить город
          </button>
          <button type="button" className="wm-btn" onClick={onArticle} disabled={!!work} title="Статья вики: чем живёт, кто правит, беда, слухи, места">
            <BookOpen aria-hidden="true" /> Заполнить статью
          </button>
        </div>
      )}
      {work && (
        <span className="wm-hint">
          <Loader2 className="spin" aria-hidden="true" /> {work}
        </span>
      )}
      {note && !work && <span className="wm-hint">{note}</span>}
      {data.places.length > 0 && (
        <>
          <h3>Места</h3>
          <ul className="wc-places">
            {data.places.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => pick(p.id)}>
                  <span aria-hidden="true">{PLACE_LOOK[p.kind].glyph}</span> {p.name || PLACE_LOOK[p.kind].label}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <label className="wm-field wc-notes">
        <span>Заметки</span>
        <textarea value={data.notes ?? ''} maxLength={20000} disabled={!editable} rows={4} onChange={(e) => set({ notes: e.target.value })} />
      </label>
    </>
  )
}

/** Место: набор генератора по зерну места — пересобирается одинаково при каждом открытии */
function PlacePanel({ place, editable, patch, remove }: { place: CityPlace; editable: boolean; patch: (p: Partial<CityPlace>) => void; remove: () => void }) {
  const kind = SET_OF[place.kind]
  const [set, setSet] = useState<GeneratedSet | null>(null)
  const [busy, setBusy] = useState(false)
  const nameRef = useRef(place.name)
  nameRef.current = place.name
  useEffect(() => {
    if (!kind || place.seed == null) return
    let live = true
    setBusy(true)
    generateSet(kind, { seed: place.seed, fixed: place.fixed ?? {}, ...(place.theme ? { theme: place.theme } : {}) })
      .then((s) => {
        if (!live) return
        setSet(s)
        const title = s.fields.find((f) => f.key === s.title_field)?.value
        if (!nameRef.current && typeof title === 'string') patch({ name: title })
      })
      .catch(() => live && setSet(null))
      .finally(() => live && setBusy(false))
    return () => {
      live = false
    }
    // patch меняется каждый рендер — набор зависит только от зерна и закреплённого
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, place.seed, place.theme, JSON.stringify(place.fixed ?? {})])
  const reroll = async (field: string) => {
    if (!set) return
    const next = await rerollSet(set, field)
    // переброшенное поле закрепляется: зерно то же, набор повторится
    const v = next.fields.find((f) => f.key === field)?.value
    if (typeof v === 'string') patch({ fixed: { ...(place.fixed ?? {}), [field]: v }, ...(field === next.title_field ? { name: v } : {}) })
  }
  return (
    <>
      <h3>
        <span aria-hidden="true">{PLACE_LOOK[place.kind].glyph}</span> {PLACE_LOOK[place.kind].label}
      </h3>
      <label className="wm-field">
        <span>Имя</span>
        <input value={place.name} maxLength={200} disabled={!editable} onChange={(e) => patch({ name: e.target.value })} />
      </label>
      {kind && editable && (
        <button
          type="button"
          className="wm-btn"
          onClick={() => patch({ seed: Math.floor(Math.random() * 2 ** 31), fixed: {}, name: '' })}
          title="Собрать заново: другое имя, хозяева, товары"
        >
          <Dices aria-hidden="true" /> Другой вариант
        </button>
      )}
      {busy && <Loader2 className="spin" aria-hidden="true" />}
      {set && (
        <dl className="wc-set">
          {set.fields.map((f) => (
            <div key={f.key}>
              <dt>
                {f.label}
                {editable && typeof f.value === 'string' && (
                  <button type="button" className="wc-reroll" title="Перебросить это поле" onClick={() => void reroll(f.key)}>
                    <Dices aria-hidden="true" />
                  </button>
                )}
              </dt>
              <dd>{Array.isArray(f.value) ? f.value.join(' · ') : f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <label className="wm-field wc-notes">
        <span>Заметка</span>
        <textarea value={place.note ?? ''} maxLength={20000} disabled={!editable} rows={3} onChange={(e) => patch({ note: e.target.value })} />
      </label>
      {editable && (
        <button type="button" className="wm-btn" onClick={remove}>
          <MapPin aria-hidden="true" /> Убрать место
        </button>
      )}
    </>
  )
}
