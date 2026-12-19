/**
 * Карта мира на столе. Игрок видит рельеф, сквозь туман — открытые мастером области с названиями, путь
 * отряда и где он сейчас. Мастер видит всё (туман полупрозрачный) и ведёт: выбирает мир, показывает карту,
 * открывает круги кистью, ставит отряд.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Eye, EyeOff, Flag, Hand, Loader2, Sparkles, X } from 'lucide-react'

import { listHomebrew, type Homebrew } from '../../api'
import { drawVectors } from '../../homebrew/world/map/vectors'
import { useRoom } from '../RoomProvider'
import { clearWorldParty, moveWorldParty, patchWorldLens, resetWorldFog, revealWorld, useWorldLens, type WorldLensView } from './lensApi'

type Mode = 'look' | 'reveal' | 'party'
type Pt = [number, number]

export function WorldLens({ view, setView, onClose }: { view: WorldLensView | null; setView: (v: WorldLensView) => void; onClose: () => void }) {
  const { roomId, isDm } = useRoom()
  const map = view?.map ?? null
  const W = map?.width ?? 2048
  const H = map?.height ?? 1440
  const [mode, setMode] = useState<Mode>(isDm ? 'reveal' : 'look')
  const [radius, setRadius] = useState(0.05)
  const [err, setErr] = useState<string | null>(null)
  const act = (p: Promise<WorldLensView>) =>
    p.then((v) => (setView(v), setErr(null))).catch((e: unknown) => setErr(e instanceof Error ? e.message : 'Не получилось'))

  // ---------- картинка: рельеф и названия на холсте размера карты ----------
  const [bg, setBg] = useState<HTMLImageElement | null>(null)
  const src = map ? (view?.fog === false || isDm ? (map.terrain ?? map.image) : map.terrain) : null
  useEffect(() => {
    setBg(null)
    if (!src) return
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => setBg(img)
    img.src = src
  }, [src])
  const base = useMemo(() => {
    if (!map) return null
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const ctx = c.getContext('2d')!
    ctx.fillStyle = map.style === 'parchment' ? '#e9dcb9' : '#2c4b5c'
    ctx.fillRect(0, 0, W, H)
    if (bg) ctx.drawImage(bg, 0, 0, W, H)
    // на готовой картинке (без тумана) названия уже есть
    if (!(bg && src === map.image && src !== map.terrain))
      drawVectors(ctx, { pins: map.pins, labels: map.labels, lines: map.lines, fords: map.fords }, { style: map.style, pins: true })
    return c
  }, [map, bg, src, W, H])

  // ---------- вид ----------
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const vw = useRef({ x: 0, y: 0, z: 1 })
  const [tick, setTick] = useState(0)
  const fitted = useRef(false)
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const fit = () => {
      const z = Math.min(el.clientWidth / W, el.clientHeight / H)
      vw.current = { z, x: (el.clientWidth - W * z) / 2, y: (el.clientHeight - H * z) / 2 }
      setTick((t) => t + 1)
    }
    if (!fitted.current) fit()
    fitted.current = true
    const ro = new ResizeObserver(() => setTick((t) => t + 1))
    ro.observe(el)
    return () => ro.disconnect()
  }, [W, H])
  // к отряду при открытии
  useEffect(() => {
    const el = stage.current
    const p = view?.party
    if (!el || !p) return
    const v = vw.current
    const z = Math.max(v.z, Math.min(el.clientWidth / W, el.clientHeight / H) * 2)
    vw.current = { z, x: el.clientWidth / 2 - p[0] * W * z, y: el.clientHeight / 2 - p[1] * H * z }
    setTick((t) => t + 1)
    // только при открытии и смене мира
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view?.setting_id])

  useEffect(() => {
    const c = canvas.current
    const el = stage.current
    if (!c || !el) return
    const dpr = window.devicePixelRatio || 1
    c.width = el.clientWidth * dpr
    c.height = el.clientHeight * dpr
    const ctx = c.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#100f0c'
    ctx.fillRect(0, 0, c.width, c.height)
    if (!base || !view) return
    const v = vw.current
    ctx.setTransform(v.z * dpr, 0, 0, v.z * dpr, v.x * dpr, v.y * dpr)
    ctx.drawImage(base, 0, 0)
    if (view.fog !== false) drawFog(ctx, view.reveals ?? [], W, H, isDm)
    drawParty(ctx, view.trail ?? [], view.party ?? null, W, H, v.z)
  }, [base, view, tick, W, H, isDm])

  // ---------- мышь ----------
  const toMap = (e: { clientX: number; clientY: number }): Pt => {
    const r = stage.current!.getBoundingClientRect()
    const v = vw.current
    return [(e.clientX - r.left - v.x) / v.z / W, (e.clientY - r.top - v.y) / v.z / H]
  }
  const drag = useRef<{ sx: number; sy: number; vx: number; vy: number; moved: boolean; last: Pt | null; pan: boolean } | null>(null)
  const pending = useRef(Promise.resolve())
  const revealAt = (p: Pt) => {
    if (p[0] < 0 || p[1] < 0 || p[0] > 1 || p[1] > 1) return
    const r = { x: round4(p[0]), y: round4(p[1]), r: radius }
    // сразу видно у мастера, запросы — по очереди
    if (view) setView({ ...view, reveals: [...(view.reveals ?? []), r] })
    pending.current = pending.current.then(() => act(revealWorld(roomId, r)))
  }
  const onDown = (e: ReactPointerEvent) => {
    ;(e.target as Element).setPointerCapture(e.pointerId)
    const pan = !isDm || mode === 'look' || e.button !== 0
    drag.current = { sx: e.clientX, sy: e.clientY, vx: vw.current.x, vy: vw.current.y, moved: false, last: null, pan }
    if (!pan && mode === 'reveal') {
      const p = toMap(e)
      drag.current.last = p
      revealAt(p)
    }
  }
  const onMove = (e: ReactPointerEvent) => {
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return
    d.moved = true
    if (d.pan) {
      vw.current = { ...vw.current, x: d.vx + e.clientX - d.sx, y: d.vy + e.clientY - d.sy }
      setTick((t) => t + 1)
      return
    }
    if (mode === 'reveal' && d.last) {
      const p = toMap(e)
      // кисть: новый круг через полрадиуса пути
      if (Math.hypot(p[0] - d.last[0], (p[1] - d.last[1]) * (H / W)) >= radius * 0.6) {
        d.last = p
        revealAt(p)
      }
    }
  }
  const onUp = (e: ReactPointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d || d.pan || d.moved) return
    if (mode === 'party') {
      const p = toMap(e)
      if (p[0] >= 0 && p[1] >= 0 && p[0] <= 1 && p[1] <= 1) void act(moveWorldParty(roomId, round4(p[0]), round4(p[1])))
    }
  }
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const v = vw.current
      const z = Math.min(8, Math.max(0.05, v.z * Math.exp(-e.deltaY * 0.0015)))
      const mx = e.clientX - r.left
      const my = e.clientY - r.top
      vw.current = { z, x: mx - ((mx - v.x) * z) / v.z, y: my - ((my - v.y) * z) / v.z }
      setTick((t) => t + 1)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="wm-page wl-lens" role="dialog" aria-label="Карта мира">
      <div className="wm-top">
        <span className="wm-title">{view?.setting?.name ?? 'Карта мира'}</span>
        {isDm && <DmTools view={view} roomId={roomId} act={act} mode={mode} setMode={setMode} radius={radius} setRadius={setRadius} />}
        <span className="wm-top-gap" />
        {err && <span className="wl-err">{err}</span>}
        <button type="button" className="wm-btn" onClick={onClose} aria-label="Закрыть карту мира">
          <X aria-hidden="true" /> Закрыть
        </button>
      </div>
      <div ref={stage} className={`wl-stage is-${isDm ? mode : 'look'}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}>
        <canvas ref={canvas} />
        {!view && (
          <p className="wl-note">
            <Loader2 className="spin" aria-hidden="true" /> Разворачиваю карту…
          </p>
        )}
        {view && !map && (
          <p className="wl-note">
            {view.missing
              ? 'Мир удалён или закрыт автором'
              : isDm
                ? view.setting_id
                  ? 'У этого мира ещё нет карты'
                  : 'Выберите мир — его карта ляжет на стол'
                : 'Мастер ещё не показал карту мира'}
          </p>
        )}
        {view && map && !isDm && view.fog !== false && !map.terrain && (
          <p className="wl-note is-corner">Рельеф появится, когда мастер пересохранит карту мира</p>
        )}
      </div>
    </div>
  )
}

function DmTools({
  view,
  roomId,
  act,
  mode,
  setMode,
  radius,
  setRadius,
}: {
  view: WorldLensView | null
  roomId: string
  act: (p: Promise<WorldLensView>) => Promise<void>
  mode: Mode
  setMode: (m: Mode) => void
  radius: number
  setRadius: (r: number) => void
}) {
  const [worlds, setWorlds] = useState<Homebrew[] | null>(null)
  useEffect(() => {
    listHomebrew({ kind: 'setting', card: true })
      .then(setWorlds)
      .catch(() => setWorlds([]))
  }, [])
  const linked = view?.setting_id ?? ''
  // мир чужой (открытый по ссылке) — в списке своих его нет, но выбран
  const options =
    worlds && linked && !worlds.some((w) => w.id === linked) ? [...worlds, { id: linked, name: view?.setting?.name ?? 'Мир' } as Homebrew] : (worlds ?? [])
  return (
    <>
      <label className="wm-field">
        <span>Мир</span>
        <select
          value={linked}
          onChange={(e) => {
            if (e.target.value && !window.confirm('Сменить мир? Туман и путь отряда начнутся заново')) return
            void act(patchWorldLens(roomId, e.target.value ? { setting_id: e.target.value } : { clear: true }))
          }}
        >
          <option value="">— не выбран —</option>
          {options.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </label>
      {linked && (
        <>
          <button
            type="button"
            className={`wm-btn${view?.visible ? ' is-on' : ''}`}
            onClick={() => void act(patchWorldLens(roomId, { visible: !view?.visible }))}
            title="Показать карту игрокам"
          >
            {view?.visible ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />} {view?.visible ? 'Игроки видят' : 'Скрыта от игроков'}
          </button>
          <button
            type="button"
            className={`wm-btn${view?.fog !== false ? ' is-on' : ''}`}
            onClick={() => void act(patchWorldLens(roomId, { fog: view?.fog === false }))}
            title="Туман войны: игрокам видно только открытое"
          >
            Туман
          </button>
          <span className="wm-sep" />
          <div className="wm-style">
            <button type="button" className={mode === 'look' ? 'is-on' : ''} onClick={() => setMode('look')} title="Двигать карту">
              <Hand aria-hidden="true" />
            </button>
            <button
              type="button"
              className={mode === 'reveal' ? 'is-on' : ''}
              onClick={() => setMode('reveal')}
              title="Открыть игрокам: щёлкните или ведите кистью"
            >
              <Sparkles aria-hidden="true" /> Открыть
            </button>
            <button type="button" className={mode === 'party' ? 'is-on' : ''} onClick={() => setMode('party')} title="Отряд: щелчок — сюда он пришёл">
              <Flag aria-hidden="true" /> Отряд
            </button>
          </div>
          {mode === 'reveal' && (
            <label className="wm-slider">
              <span>Кисть</span>
              <input type="range" min={0.01} max={0.2} step={0.005} value={radius} onChange={(e) => setRadius(Number(e.target.value))} />
            </label>
          )}
          {mode === 'party' && (
            <label className="wm-slider" title="Сколько открывается вокруг отряда на каждом шаге">
              <span>Обзор</span>
              <input
                type="range"
                min={0}
                max={0.15}
                step={0.005}
                value={view?.sight ?? 0}
                onChange={(e) => {
                  const s = Number(e.target.value)
                  void act(patchWorldLens(roomId, s > 0 ? { sight: s } : { no_sight: true }))
                }}
              />
            </label>
          )}
          <button type="button" className="wm-btn" onClick={() => window.confirm('Закрыть всю карту туманом?') && void act(resetWorldFog(roomId))}>
            Скрыть всё
          </button>
          {view?.party && (
            <button type="button" className="wm-btn" onClick={() => void act(clearWorldParty(roomId))}>
              Убрать отряд
            </button>
          )}
        </>
      )}
    </>
  )
}

const round4 = (v: number) => Math.round(v * 10000) / 10000

/** Туман: игрокам — плотный, мастеру — полупрозрачный; открытые круги с мягким краем */
function drawFog(ctx: CanvasRenderingContext2D, reveals: { x: number; y: number; r: number }[], W: number, H: number, dm: boolean) {
  const k = 4
  const f = document.createElement('canvas')
  f.width = Math.ceil(W / k)
  f.height = Math.ceil(H / k)
  const g = f.getContext('2d')!
  g.fillStyle = dm ? 'rgba(16,14,11,0.55)' : 'rgb(24,21,17)'
  g.fillRect(0, 0, f.width, f.height)
  g.globalCompositeOperation = 'destination-out'
  for (const c of reveals) {
    const x = (c.x * W) / k
    const y = (c.y * H) / k
    const r = (c.r * W) / k
    const grad = g.createRadialGradient(x, y, r * 0.7, x, y, r)
    grad.addColorStop(0, 'rgba(0,0,0,1)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(f, 0, 0, W, H)
  ctx.restore()
}

function drawParty(ctx: CanvasRenderingContext2D, trail: Pt[], party: Pt | null, W: number, H: number, z: number) {
  const s = 1 / z
  if (trail.length > 1) {
    ctx.beginPath()
    trail.forEach(([x, y], i) => (i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)))
    ctx.setLineDash([7 * s, 6 * s])
    ctx.lineWidth = 2.5 * s
    ctx.strokeStyle = 'rgba(160,30,30,0.85)'
    ctx.stroke()
    ctx.setLineDash([])
  }
  if (!party) return
  const [x, y] = [party[0] * W, party[1] * H]
  ctx.beginPath()
  ctx.arc(x, y, 9 * s, 0, Math.PI * 2)
  ctx.fillStyle = '#a81e1e'
  ctx.fill()
  ctx.lineWidth = 2.5 * s
  ctx.strokeStyle = '#f6e7c1'
  ctx.stroke()
  // флажок
  ctx.beginPath()
  ctx.moveTo(x, y - 9 * s)
  ctx.lineTo(x, y - 30 * s)
  ctx.lineTo(x + 14 * s, y - 25 * s)
  ctx.lineTo(x, y - 20 * s)
  ctx.fillStyle = '#a81e1e'
  ctx.fill()
  ctx.lineWidth = 2 * s
  ctx.strokeStyle = '#2b1a10'
  ctx.stroke()
}

/** Карта мира для колонки мастера и шапки игрока: своё состояние и событие world.updated */
export function WorldLensHost({ onClose }: { onClose: () => void }) {
  const { view, setView } = useWorldLens()
  return <WorldLens view={view} setView={setView} onClose={onClose} />
}
