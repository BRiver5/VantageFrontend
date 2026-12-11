/**
 * Колесо пространства — ПКМ внутри замкнутых стен (вместо меню времени и погоды): настройки этого
 * пространства. Сектора: «Пол» (открывает выбор текстуры), «Крыша» (под крышей — без солнца, неба
 * и погоды; нет — двор), «Свет» (сколько света снаружи попадает под крышу: дуга, тянуть), «Время
 * и погода» (обычное колесо), «Забыть» (убрать настройки пространства). Вид — как у RadialMenu.
 */
import { CloudSun, Grid2x2, House, SunDim, Trash2, type LucideProps } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentType, type PointerEvent as RPointerEvent } from 'react'
import { arc, C, G0, G1, gaugeAt, polar, R_DIAL, R_IN, R_OUT, sector, SIZE, wheelBox } from './wheelGeom'

export type SpaceInfo = {
  /** уже сохранено (есть в scene.interiors или стена-«помещение») */
  saved: boolean
  roof: boolean
  light: number
  hasFloor: boolean
  /** площадь в клетках */
  cells: number
}

type Props = {
  at: { x: number; y: number }
  info: SpaceInfo
  onFloor: () => void
  onRoof: (v: boolean) => void
  /** свет под крышей: commit=false — пока тянут */
  onLight: (v: number, first: boolean) => void
  onWeather: () => void
  onForget: () => void
  onClose: () => void
}

type Tab = 'floor' | 'roof' | 'light'

const pct = (v: number) => `${Math.round(v * 100)}%`

export function SpaceWheel({ at, info, onFloor, onRoof, onLight, onWeather, onForget, onClose }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<Tab>('floor')
  const [hot, setHot] = useState<string | null>(null)
  const [drag, setDrag] = useState(false)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  const sectors: { id: string; label: string; icon: ComponentType<LucideProps>; run?: () => void; on?: boolean; off?: boolean }[] = [
    { id: 'floor', label: 'Пол', icon: Grid2x2, on: info.hasFloor },
    { id: 'roof', label: 'Крыша', icon: House, on: info.roof },
    { id: 'light', label: 'Свет внутри', icon: SunDim, off: !info.roof },
    { id: 'weather', label: 'Время и погода', icon: CloudSun, run: onWeather },
    { id: 'forget', label: 'Забыть пространство', icon: Trash2, run: onForget, off: !info.saved },
  ]
  const step = 360 / sectors.length
  const gap = 1.2

  const lightAt = (e: RPointerEvent) => Math.round(gaugeAt(root.current!, e.clientX, e.clientY) * 20) / 20
  const grab = {
    onPointerDown: (e: RPointerEvent) => {
      e.stopPropagation()
      ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
      setDrag(true)
      onLight(lightAt(e), true)
    },
    onPointerMove: (e: RPointerEvent) => drag && onLight(lightAt(e), false),
    onPointerUp: () => setDrag(false),
    onPointerCancel: () => setDrag(false),
  }

  const { left, top } = wheelBox(at)
  const hotLabel = sectors.find((s) => s.id === hot)?.label
  const head = `Пространство · ${info.cells} кл.`

  const toggle = (label: string, on: boolean, text: [string, string], sub: [string, string], run: () => void) => (
    <g
      className={`rm-toggle${on ? ' is-on' : ''}`}
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        run()
      }}
    >
      <circle cx={C} cy={C} r={42} />
      <text className="rm-time is-small" x={C} y={C - 2} textAnchor="middle">
        {on ? text[0] : text[1]}
      </text>
      <text className="rm-label is-dark" x={C} y={C + 15} textAnchor="middle">
        {on ? sub[0] : sub[1]}
      </text>
    </g>
  )

  const center = () => {
    if (tab === 'floor')
      return (
        <g className="rm-dial rm-weather">
          <circle className="rm-face" cx={C} cy={C} r={R_IN - 6} />
          <text className="rm-label" x={C} y={C - 48} textAnchor="middle">
            {head}
          </text>
          {toggle('Пол', info.hasFloor, ['пол есть', 'без пола'], ['сменить', 'выбрать'], onFloor)}
          <text className="rm-label" x={C} y={C + 62} textAnchor="middle">
            {hotLabel ?? 'выбрать текстуру'}
          </text>
        </g>
      )
    if (tab === 'roof')
      return (
        <g className="rm-dial rm-weather">
          <circle className="rm-face" cx={C} cy={C} r={R_IN - 6} />
          <text className="rm-label" x={C} y={C - 48} textAnchor="middle">
            {head}
          </text>
          {toggle('Крыша', info.roof, ['под крышей', 'открыто'], ['убрать', 'накрыть'], () => onRoof(!info.roof))}
          <text className="rm-label" x={C} y={C + 62} textAnchor="middle">
            {hotLabel ?? (info.roof ? 'нет солнца и погоды' : 'двор: солнце и дождь')}
          </text>
        </g>
      )
    const v = info.roof ? info.light : 1
    const knob = polar(R_DIAL, G0 + (G1 - G0) * v)
    return (
      <g className={`rm-dial rm-weather${drag ? ' is-drag' : ''}`}>
        <circle className="rm-face" cx={C} cy={C} r={R_IN - 6} />
        <path className="rm-gauge" d={arc(R_DIAL, G0, G1)} />
        {v > 0 && <path className="rm-gauge is-fill" d={arc(R_DIAL, G0, G0 + (G1 - G0) * v)} />}
        <circle className="rm-hit is-ring" cx={C} cy={C} r={R_IN - 4} {...grab} />
        <text className="rm-time is-small" x={C} y={C + 2} textAnchor="middle">
          {info.roof ? pct(v) : 'нет крыши'}
        </text>
        <text className="rm-label" x={C} y={C + 20} textAnchor="middle">
          {hotLabel ?? (info.roof ? 'света снаружи' : 'тяни — накроет крышей')}
        </text>
        <circle className="rm-knob" cx={knob.x} cy={knob.y} r={9} />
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
      <div
        ref={root}
        className="rm-root"
        style={{ left, top, width: SIZE, height: SIZE }}
        onContextMenu={(e) => e.preventDefault()}
        role="menu"
        aria-label="Пространство"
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
                  // «Пол» — сразу к выбору текстуры, если пола ещё нет
                  if (it.id === 'floor' && tab === 'floor') onFloor()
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
