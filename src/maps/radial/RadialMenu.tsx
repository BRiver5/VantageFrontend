/**
 * Круговое меню мастера по правой кнопке. Сектора — вкладки, середина меняется по вкладке:
 *  - Время: циферблат суток (полдень наверху), тянешь ручку — солнце идёт, тени поворачиваются;
 *  - Дождь / Снег / Туман / Листопад: дуга силы и кнопка «идёт / нет»;
 *  - Ветер: «джойстик» — куда тянешь, туда дует, чем дальше от центра, тем сильнее.
 * Пока тянут — предпросмотр (commit=false), отпустили — на сервер (commit=true).
 * Закрыть — щелчок мимо меню (любой кнопкой) или Esc; щелчок мимо в карту не уходит.
 */
import { useEffect, useRef, useState, type ComponentType, type PointerEvent as RPointerEvent } from 'react'
import { Clock, CloudFog, CloudRain, Leaf, Moon, Snowflake, Sun, Wind, type LucideProps } from 'lucide-react'
import type { MapWeather, WeatherKind } from '../types'
import { NO_WEATHER } from '../weather'

export interface RadialAction {
  id: string
  label: string
  icon: ComponentType<LucideProps>
  run: () => void
}

type Props = {
  /** где открыть, px окна */
  at: { x: number; y: number }
  minute: number | null
  period?: string
  onMinute: (m: number) => void
  onCommit: (m: number) => void
  weather: MapWeather | null | undefined
  onWeather: (w: MapWeather, commit: boolean) => void
  /** разовые действия (пинг): тоже сектора, но не вкладки */
  extra?: RadialAction[]
  onClose: () => void
}

type Tab = 'time' | 'rain' | 'snow' | 'fog' | 'leaves' | 'wind'

const SIZE = 320
const R_OUT = 158
const R_IN = 98
const R_DIAL = 74
const C = SIZE / 2
/** дуга силы: от -135° до +135° от верха */
const G0 = -135
const G1 = 135

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`
const pct = (v: number) => `${Math.round(v * 100)}%`

/** угол ручки от верха по часовой: полдень наверху, полночь внизу */
export const dialAngle = (minute: number) => (((minute - 720) / 1440) * 360 + 360) % 360
/** минута по углу (от верха по часовой), шаг snap минут */
export function minuteAt(deg: number, snap = 5): number {
  const m = (720 + (deg / 360) * 1440) % 1440
  return ((Math.round(m / snap) * snap) % 1440 + 1440) % 1440
}
/** сила 0..1 по углу от верха (-180..180): дуга G0..G1, за её концами — край */
export function gaugeValue(deg: number): number {
  const a = deg > 180 ? deg - 360 : deg
  return Math.max(0, Math.min(1, (a - G0) / (G1 - G0)))
}

const polar = (r: number, deg: number) => {
  const t = ((deg - 90) * Math.PI) / 180
  return { x: C + r * Math.cos(t), y: C + r * Math.sin(t) }
}
function sector(a0: number, a1: number, r0: number, r1: number): string {
  const p = (r: number, a: number) => {
    const q = polar(r, a)
    return `${q.x.toFixed(2)} ${q.y.toFixed(2)}`
  }
  const large = a1 - a0 > 180 ? 1 : 0
  return `M ${p(r1, a0)} A ${r1} ${r1} 0 ${large} 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 ${large} 0 ${p(r0, a0)} Z`
}
function arc(r: number, a0: number, a1: number): string {
  const p = polar(r, a0)
  const q = polar(r, a1)
  return `M ${p.x.toFixed(2)} ${p.y.toFixed(2)} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${q.x.toFixed(2)} ${q.y.toFixed(2)}`
}

const TABS: { id: Tab; label: string; icon: ComponentType<LucideProps> }[] = [
  { id: 'time', label: 'Время', icon: Clock },
  { id: 'rain', label: 'Дождь', icon: CloudRain },
  { id: 'snow', label: 'Снег', icon: Snowflake },
  { id: 'wind', label: 'Ветер', icon: Wind },
  { id: 'fog', label: 'Туман', icon: CloudFog },
  { id: 'leaves', label: 'Листопад', icon: Leaf },
]

export function RadialMenu({ at, minute, period, onMinute, onCommit, weather, onWeather, extra = [], onClose }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<Tab>('time')
  const [drag, setDrag] = useState(false)
  const [hot, setHot] = useState<string | null>(null)
  const lastMinute = useRef<number | null>(minute)
  const lastWeather = useRef<MapWeather | null>(null)
  const w: MapWeather = { ...NO_WEATHER, ...(weather ?? {}) }
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  const sectors = [...TABS.map((t) => ({ id: t.id, label: t.label, icon: t.icon, tab: true })), ...extra.map((x) => ({ id: x.id, label: x.label, icon: x.icon, tab: false }))]
  const step = 360 / sectors.length
  const gap = 1.2

  // где указатель относительно центра: угол от верха по часовой и расстояние
  const polarOf = (e: RPointerEvent) => {
    const r = root.current!.getBoundingClientRect()
    const dx = e.clientX - (r.left + C)
    const dy = e.clientY - (r.top + C)
    return { deg: ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360, dist: Math.hypot(dx, dy), dx, dy }
  }

  const weatherAt = (e: RPointerEvent): MapWeather | null => {
    const p = polarOf(e)
    if (tab === 'wind') {
      const wind = Math.round(Math.min(1, p.dist / R_DIAL) * 20) / 20
      const deg = Math.round(((Math.atan2(p.dy, p.dx) * 180) / Math.PI + 360) % 360 / 5) * 5 % 360
      return { ...w, wind, wind_deg: wind > 0 ? deg : w.wind_deg }
    }
    if (tab === 'time') return null
    const intensity = Math.round(gaugeValue(p.deg) * 20) / 20
    return { ...w, kind: intensity > 0 ? tab : 'none', intensity: Math.max(intensity, 0.05) }
  }

  const apply = (e: RPointerEvent) => {
    if (tab === 'time') {
      const m = minuteAt(polarOf(e).deg)
      lastMinute.current = m
      onMinute(m)
      return
    }
    const nw = weatherAt(e)
    if (!nw) return
    lastWeather.current = nw
    onWeather(nw, false)
  }
  const up = () => {
    if (!drag) return
    setDrag(false)
    if (tab === 'time') {
      if (lastMinute.current != null) onCommit(lastMinute.current)
    } else if (lastWeather.current) onWeather(lastWeather.current, true)
  }
  const grab = {
    onPointerDown: (e: RPointerEvent) => {
      e.stopPropagation()
      ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
      setDrag(true)
      apply(e)
    },
    onPointerMove: (e: RPointerEvent) => drag && apply(e),
    onPointerUp: up,
    onPointerCancel: up,
  }

  const left = Math.max(8, Math.min(window.innerWidth - SIZE - 8, at.x - C))
  const top = Math.max(8, Math.min(window.innerHeight - SIZE - 8, at.y - C))
  const hotLabel = sectors.find((s) => s.id === hot)?.label
  const on = (k: WeatherKind) => w.kind === k && w.intensity > 0

  const center = () => {
    if (tab === 'time') {
      if (minute == null) return <text className="rm-label" x={C} y={C + 4} textAnchor="middle">Время скрыто</text>
      const kt = polar(R_DIAL, dialAngle(minute))
      return (
        <g className={`rm-dial${drag ? ' is-drag' : ''}`}>
          <g clipPath="url(#rm-face)">
            <rect className="rm-sky" x={0} y={0} width={SIZE} height={C} />
            <rect className="rm-night" x={0} y={C} width={SIZE} height={C} />
          </g>
          <line className="rm-horizon" x1={C - R_DIAL} y1={C} x2={C + R_DIAL} y2={C} />
          <circle className="rm-track" cx={C} cy={C} r={R_DIAL} />
          <Sun className="rm-glyph" x={C - 11} y={C - 60} width={22} height={22} />
          <Moon className="rm-glyph" x={C - 10} y={C + 30} width={20} height={20} />
          <text className="rm-time" x={C} y={C - 8} textAnchor="middle">
            {hhmm(minute)}
          </text>
          <text className="rm-label" x={C} y={C + 13} textAnchor="middle">
            {hotLabel ?? period ?? ''}
          </text>
          <circle className="rm-hit" cx={C} cy={C} r={R_IN - 4} {...grab} />
          <circle className="rm-knob" cx={kt.x} cy={kt.y} r={11} />
        </g>
      )
    }
    if (tab === 'wind') {
      const a = (w.wind_deg * Math.PI) / 180
      const r = Math.max(0, Math.min(1, w.wind)) * R_DIAL
      const tip = { x: C + Math.cos(a) * r, y: C + Math.sin(a) * r }
      return (
        <g className={`rm-dial rm-weather${drag ? ' is-drag' : ''}`}>
          <circle className="rm-face" cx={C} cy={C} r={R_IN - 6} />
          <circle className="rm-ring" cx={C} cy={C} r={R_DIAL} />
          <circle className="rm-ring is-faint" cx={C} cy={C} r={R_DIAL / 2} />
          {r > 2 && <line className="rm-arrow" x1={C} y1={C} x2={tip.x} y2={tip.y} />}
          <text className="rm-time is-small" x={C} y={C - 30} textAnchor="middle">
            {w.wind > 0 ? pct(w.wind) : 'штиль'}
          </text>
          <text className="rm-label" x={C} y={C + 44} textAnchor="middle">
            {hotLabel ?? 'тяни — куда и как сильно'}
          </text>
          <circle className="rm-hit" cx={C} cy={C} r={R_IN - 4} {...grab} />
          <circle className="rm-knob" cx={tip.x} cy={tip.y} r={9} />
        </g>
      )
    }
    // дождь, снег, туман, листопад: дуга силы и кнопка в середине
    const active = on(tab)
    const v = active ? w.intensity : 0
    const knob = polar(R_DIAL, G0 + (G1 - G0) * v)
    const label = TABS.find((t) => t.id === tab)!.label
    return (
      <g className={`rm-dial rm-weather${drag ? ' is-drag' : ''}`}>
        <circle className="rm-face" cx={C} cy={C} r={R_IN - 6} />
        <path className="rm-gauge" d={arc(R_DIAL, G0, G1)} />
        {v > 0 && <path className="rm-gauge is-fill" d={arc(R_DIAL, G0, G0 + (G1 - G0) * v)} />}
        <circle className="rm-hit is-ring" cx={C} cy={C} r={R_IN - 4} {...grab} />
        <g
          className={`rm-toggle${active ? ' is-on' : ''}`}
          role="switch"
          aria-checked={active}
          aria-label={label}
          onClick={(e) => {
            e.stopPropagation()
            const nw: MapWeather = active ? { ...w, kind: 'none' } : { ...w, kind: tab, intensity: w.kind === tab && w.intensity > 0 ? w.intensity : 0.6 }
            onWeather(nw, true)
          }}
        >
          <circle cx={C} cy={C} r={40} />
          <text className="rm-time is-small" x={C} y={C - 2} textAnchor="middle">
            {active ? pct(v) : 'нет'}
          </text>
          <text className="rm-label is-dark" x={C} y={C + 15} textAnchor="middle">
            {active ? 'выключить' : 'включить'}
          </text>
        </g>
        <circle className="rm-knob" cx={knob.x} cy={knob.y} r={9} />
        <text className="rm-label" x={C} y={C + 70} textAnchor="middle">
          {hotLabel ?? label}
        </text>
      </g>
    )
  }

  return (
    <>
      <div
        className="rm-backdrop"
        onPointerDown={(e) => {
          e.preventDefault()
          e.stopPropagation()
          onClose()
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div ref={root} className="rm-root" style={{ left, top, width: SIZE, height: SIZE }} onContextMenu={(e) => e.preventDefault()} role="menu" aria-label="Время и погода">
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <defs>
            <clipPath id="rm-face">
              <circle cx={C} cy={C} r={R_IN - 6} />
            </clipPath>
          </defs>
          {sectors.map((it, i) => {
            const a0 = i * step - step / 2 + gap
            const a1 = i * step + step / 2 - gap
            const rc = (R_IN + R_OUT) / 2
            const ic = polar(rc, i * step)
            const dot = polar(R_OUT - 12, i * step)
            const Icon = it.icon
            const isTab = it.tab
            const weatherOn = isTab && (it.id === 'wind' ? w.wind > 0 : it.id !== 'time' && on(it.id as WeatherKind))
            return (
              <g
                key={it.id}
                className={`rm-sector${isTab && tab === it.id ? ' is-on' : ''}`}
                role={isTab ? 'tab' : 'menuitem'}
                aria-selected={isTab ? tab === it.id : undefined}
                aria-label={it.label}
                onPointerEnter={() => setHot(it.id)}
                onPointerLeave={() => setHot((h) => (h === it.id ? null : h))}
                onClick={() => (isTab ? setTab(it.id as Tab) : extra.find((x) => x.id === it.id)?.run())}
              >
                <path d={sector(a0, a1, R_IN, R_OUT)} />
                <Icon x={ic.x - 13} y={ic.y - 13} width={26} height={26} strokeWidth={2} />
                {weatherOn && <circle className="rm-dot" cx={dot.x} cy={dot.y} r={3.5} />}
              </g>
            )
          })}
          {center()}
        </svg>
      </div>
    </>
  )
}
