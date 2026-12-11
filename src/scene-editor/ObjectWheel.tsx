/**
 * Колесо объекта — ПКМ по объекту сцены: его свойства. Сектора: «Наверх» и «Назад» (слой над/под
 * всеми, с кем пересекается), «Свет» (горит ли, радиус — дуга), «Размер», «Поворот» (дуги), «Ветер»
 * (только растения), «Тень», «Свойства» (окно со всем остальным). Вид — как у RadialMenu.
 */
import { ArrowDownToLine, ArrowUpToLine, Blend, Lightbulb, RotateCw, Scaling, SlidersHorizontal, Wind, type LucideProps } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentType, type PointerEvent as RPointerEvent } from 'react'
import { defaultLight, lightFor } from '../maps/objectLight'
import type { MapObject, ObjectLight } from '../maps/types'
import { arc, C, G0, G1, gaugeAt, polar, R_DIAL, R_IN, R_OUT, sector, SIZE, wheelBox } from './wheelGeom'

type Props = {
  at: { x: number; y: number }
  obj: MapObject
  /** качается на ветру — только у растений */
  plant: boolean
  /** first=false — продолжение протяжки дуги (без новой точки отмены) */
  onPatch: (patch: Partial<MapObject>, first: boolean) => void
  onUp: () => void
  onDown: () => void
  onProps: () => void
  onClose: () => void
}

type Tab = 'light' | 'size' | 'rotate'

/** радиус света по дуге: всего 5..60 фт, яркая часть — четверть (20 → 5 + 15) */
const MAX_FT = 60
export function lightRadii(v: number): Pick<ObjectLight, 'bright_ft' | 'dim_ft'> {
  const total = 5 + Math.round((v * (MAX_FT - 5)) / 5) * 5
  const bright = Math.round(total / 4 / 5) * 5
  return { bright_ft: bright, dim_ft: total - bright }
}
const lightV = (l: ObjectLight) => Math.max(0, Math.min(1, (l.bright_ft + l.dim_ft - 5) / (MAX_FT - 5)))
/** размер по дуге: 0.25..4, середина — 1 */
const scaleOf = (v: number) => Math.round(0.25 * Math.pow(16, v) * 20) / 20
const scaleV = (s: number) => Math.max(0, Math.min(1, Math.log(s / 0.25) / Math.log(16)))

export function ObjectWheel({ at, obj, plant, onPatch, onUp, onDown, onProps, onClose }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const canLight = !!obj.light || !!lightFor(obj)
  const [tab, setTab] = useState<Tab>(canLight ? 'light' : 'size')
  const [hot, setHot] = useState<string | null>(null)
  const [drag, setDrag] = useState(false)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  const light = obj.light ?? null
  const lit = !!light?.enabled
  const shadow = (obj.shadow ?? 'auto') === 'auto'
  const sectors: { id: string; label: string; icon: ComponentType<LucideProps>; run?: () => void; on?: boolean; off?: boolean }[] = [
    { id: 'up', label: 'Наверх', icon: ArrowUpToLine, run: onUp },
    { id: 'light', label: 'Свет', icon: Lightbulb, on: lit },
    { id: 'size', label: 'Размер', icon: Scaling },
    { id: 'rotate', label: 'Поворот', icon: RotateCw },
    { id: 'down', label: 'Назад', icon: ArrowDownToLine, run: onDown },
    {
      id: 'wind',
      label: plant ? 'Ветер' : 'Ветер — только растения',
      icon: Wind,
      on: plant && !!obj.sway,
      off: !plant,
      run: () => onPatch({ sway: !obj.sway }, true),
    },
    { id: 'shadow', label: 'Тень', icon: Blend, on: shadow, run: () => onPatch({ shadow: shadow ? 'none' : 'auto' }, true) },
    { id: 'props', label: 'Все свойства', icon: SlidersHorizontal, run: onProps },
  ]
  const step = 360 / sectors.length
  const gap = 1.2

  const setFrom = (v: number, first: boolean) => {
    if (tab === 'light') onPatch({ light: { ...(light ?? lightFor(obj) ?? defaultLight(false)), enabled: true, ...lightRadii(v) } }, first)
    else if (tab === 'size') onPatch({ scale: scaleOf(v) }, first)
    else onPatch({ rotation: (Math.round((v * 360) / 15) * 15) % 360 }, first)
  }
  const grab = {
    onPointerDown: (e: RPointerEvent) => {
      e.stopPropagation()
      ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
      setDrag(true)
      setFrom(gaugeAt(root.current!, e.clientX, e.clientY), true)
    },
    onPointerMove: (e: RPointerEvent) => drag && setFrom(gaugeAt(root.current!, e.clientX, e.clientY), false),
    onPointerUp: () => setDrag(false),
    onPointerCancel: () => setDrag(false),
  }

  const { left, top } = wheelBox(at)
  const hotLabel = sectors.find((s) => s.id === hot)?.label
  const name = obj.name || 'Объект'
  const head = name.length > 15 ? `${name.slice(0, 14)}…` : name

  const gauge = (v: number, value: string, hint: string, toggle?: { on: boolean; text: [string, string]; run: () => void }) => {
    const knob = polar(R_DIAL, G0 + (G1 - G0) * v)
    return (
      <g className={`rm-dial rm-weather${drag ? ' is-drag' : ''}`}>
        <circle className="rm-face" cx={C} cy={C} r={R_IN - 6} />
        <path className="rm-gauge" d={arc(R_DIAL, G0, G1)} />
        {v > 0 && <path className="rm-gauge is-fill" d={arc(R_DIAL, G0, G0 + (G1 - G0) * v)} />}
        <circle className="rm-hit is-ring" cx={C} cy={C} r={R_IN - 4} {...grab} />
        <text className="rm-label" x={C} y={C - 34} textAnchor="middle">
          {head}
        </text>
        <text className="rm-label" x={C} y={C - 19} textAnchor="middle" opacity={0.7}>
          слой {obj.z}
        </text>
        {toggle ? (
          <g
            className={`rm-toggle${toggle.on ? ' is-on' : ''}`}
            role="switch"
            aria-checked={toggle.on}
            onClick={(e) => {
              e.stopPropagation()
              toggle.run()
            }}
          >
            <circle cx={C} cy={C + 10} r={21} />
            <text className="rm-label is-dark" x={C} y={C + 14} textAnchor="middle">
              {toggle.on ? toggle.text[0] : toggle.text[1]}
            </text>
          </g>
        ) : (
          <text className="rm-time is-small" x={C} y={C + 14} textAnchor="middle">
            {value}
          </text>
        )}
        <text className="rm-label" x={C} y={C + 48} textAnchor="middle">
          {hotLabel ?? (toggle ? value : hint)}
        </text>
        <circle className="rm-knob" cx={knob.x} cy={knob.y} r={9} />
      </g>
    )
  }

  const center = () => {
    if (tab === 'light') {
      const l = light ?? lightFor(obj) ?? defaultLight(false)
      return gauge(lightV(l), light ? `${l.bright_ft} + ${l.dim_ft} фт` : 'тяни — зажжёт', 'радиус света', {
        on: lit,
        text: ['горит', 'не горит'],
        run: () => onPatch({ light: { ...l, enabled: !lit } }, true),
      })
    }
    if (tab === 'size') return gauge(scaleV(obj.scale ?? 1), `×${(obj.scale ?? 1).toFixed(2)}`, 'размер')
    return gauge((obj.rotation % 360) / 360, `${Math.round(obj.rotation)}°`, 'поворот, шаг 15°')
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
      <div
        ref={root}
        className="rm-root"
        style={{ left, top, width: SIZE, height: SIZE }}
        onContextMenu={(e) => e.preventDefault()}
        role="menu"
        aria-label="Объект"
      >
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          {sectors.map((it, i) => {
            const a0 = i * step - step / 2 + gap
            const a1 = i * step + step / 2 - gap
            const ic = polar((R_IN + R_OUT) / 2, i * step)
            const dot = polar(R_OUT - 12, i * step)
            const Icon = it.icon
            const isTab = !it.run
            return (
              <g
                key={it.id}
                className={`rm-sector${isTab && tab === it.id ? ' is-on' : ''}${it.off ? ' is-off' : ''}`}
                role={isTab ? 'tab' : 'menuitem'}
                aria-selected={isTab ? tab === it.id : undefined}
                aria-label={it.label}
                onPointerEnter={() => setHot(it.id)}
                onPointerLeave={() => setHot((h) => (h === it.id ? null : h))}
                onClick={() => {
                  if (it.run) {
                    if (!it.off) it.run()
                    return
                  }
                  setTab(it.id as Tab)
                }}
              >
                <path d={sector(a0, a1, R_IN, R_OUT)} />
                <Icon x={ic.x - 13} y={ic.y - 13} width={26} height={26} strokeWidth={2} />
                {it.on && <circle className="rm-dot" cx={dot.x} cy={dot.y} r={3.5} />}
              </g>
            )
          })}
          {center()}
        </svg>
      </div>
    </>
  )
}
