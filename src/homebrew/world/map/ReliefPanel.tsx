/** Редактор карты мира: масштаб (заготовки и своя ширина), снеговая линия и горизонтали. */
import { useEffect, useRef, useState } from 'react'

import { latitudeRange, latWord, planetSpan, type ClimateOpts } from './climate'

/** Быстрый выбор положения на планете */
const PLACES: { id: string; label: string; share: number; center: number }[] = [
  { id: 'globe', label: 'Весь мир', share: 1, center: 0 },
  { id: 'north', label: 'Север', share: 0.42, center: 0.5 },
  { id: 'equator', label: 'Экватор', share: 0.3, center: 0 },
  { id: 'south', label: 'Юг', share: 0.42, center: -0.5 },
]
import { CONTOUR_STEPS, fmtKm, kmPerPxFor, MAX_WIDTH_KM, MIN_WIDTH_KM, SCALES, scaleOf, SNOW_OFF } from './relief'

/** Выбор масштаба: «остров / страна / континент» или своя ширина карты в км */
export function ScalePicker({ W, kmPerPx, onChange }: { W: number; kmPerPx: number | null; onChange: (v: number | null) => void }) {
  const cur = scaleOf(kmPerPx, W)
  const widthKm = kmPerPx ? Math.round(kmPerPx * W) : null
  const [text, setText] = useState(widthKm ? String(widthKm) : '')
  // заготовка поменяла масштаб — поле ширины показывает его
  useEffect(() => setText(widthKm ? String(widthKm) : ''), [widthKm])
  return (
    <div className="wm-scale">
      <div className="wm-scale-presets">
        {SCALES.map((s) => (
          <button
            key={s.id}
            type="button"
            className={cur === s.id ? 'is-on' : undefined}
            aria-pressed={cur === s.id}
            onClick={() => onChange(kmPerPxFor(s.km, W))}
          >
            <b>{s.label}</b>
            <small>
              {s.like}, ≈ {fmtKm(s.km)}
            </small>
          </button>
        ))}
      </div>
      <label className="wm-field wm-scale-own">
        <span>Ширина карты, км</span>
        <input
          type="number"
          inputMode="numeric"
          min={MIN_WIDTH_KM}
          max={MAX_WIDTH_KM}
          placeholder="не задана"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            const v = Number(e.target.value)
            if (e.target.value.trim() && v >= MIN_WIDTH_KM) onChange(kmPerPxFor(v, W))
          }}
        />
      </label>
      {kmPerPx ? (
        <p className="wm-scale-note">
          1 пиксель карты ≈ {fmtKm(kmPerPx)}. В углу карты — линейка.{' '}
          <button type="button" className="wm-link" onClick={() => onChange(null)}>
            Убрать масштаб
          </button>
        </p>
      ) : (
        <p className="wm-scale-note">Без масштаба линейки на карте нет.</p>
      )}
    </div>
  )
}

/**
 * Климат: где карта на планете (доля пути от полюса до полюса и широта середины — по ним пояса
 * температуры и ветров), теплее/холоднее, суше/влажнее
 */
export function ClimatePicker({ value, onChange }: { value: ClimateOpts; onChange: (c: ClimateOpts) => void }) {
  const word = (v: number, lo: string, mid: string, hi: string) => (v < -0.33 ? lo : v > 0.33 ? hi : mid)
  const span = planetSpan(value)
  const [top, bottom] = latitudeRange(value)
  const setSpan = (p: Partial<typeof span>) => onChange({ ...value, ...span, ...p })
  return (
    <div className="wm-climate">
      <div className="wm-climate-lat" role="radiogroup" aria-label="Где карта на планете">
        {PLACES.map((p) => {
          const on = Math.abs(span.share - p.share) < 0.01 && Math.abs(span.center - p.center) < 0.01
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              className={on ? 'is-on' : undefined}
              onClick={() => setSpan({ share: p.share, center: p.center })}
            >
              {p.label}
            </button>
          )
        })}
      </div>
      <label className="wm-slider">
        <span>Область</span>
        <input type="range" min={0.1} max={1} step={0.05} value={span.share} onChange={(e) => setSpan({ share: Number(e.target.value) })} />
        <span>Весь мир</span>
        <output>{Math.round(span.share * 100)}%</output>
      </label>
      <label className="wm-slider">
        <span>Юг</span>
        <input type="range" min={-0.9} max={0.9} step={0.05} value={span.center} onChange={(e) => setSpan({ center: Number(e.target.value) })} />
        <span>Север</span>
        <output>{latWord(Math.round(span.center * 90))}</output>
      </label>
      <p className="wm-climate-span">
        Верх карты — {latWord(top)}, низ — {latWord(bottom)}
        {Math.abs(span.center) + span.share > 1 ? ' (карта заходит за полюс)' : ''}
      </p>
      <label className="wm-slider">
        <span>Холоднее</span>
        <input
          type="range"
          min={-1}
          max={1}
          step={0.05}
          value={value.temperature}
          onChange={(e) => onChange({ ...value, temperature: Number(e.target.value) })}
        />
        <span>Теплее</span>
        <output>{word(value.temperature, 'холодный', 'умеренный', 'жаркий')}</output>
      </label>
      <label className="wm-slider">
        <span>Суше</span>
        <input type="range" min={-1} max={1} step={0.05} value={value.humidity} onChange={(e) => onChange({ ...value, humidity: Number(e.target.value) })} />
        <span>Влажнее</span>
        <output>{word(value.humidity, 'сухой', 'обычный', 'влажный')}</output>
      </label>
    </div>
  )
}

/** Выпадающая панель «Рельеф» в верхней строке редактора */
export function ReliefMenu({
  W,
  kmPerPx,
  snowLine,
  contour,
  onKmPerPx,
  onSnowLine,
  onContour,
  climate,
  onClimate,
  onApplyClimate,
  onRivers,
  inArea = false,
  onClose,
}: {
  W: number
  kmPerPx: number | null
  snowLine: number
  contour: number | null
  onKmPerPx: (v: number | null) => void
  onSnowLine: (v: number) => void
  onContour: (v: number | null) => void
  climate: ClimateOpts
  onClimate: (c: ClimateOpts) => void
  /** перекрасить биомы по климату */
  onApplyClimate: () => void
  /** проложить реки заново по рельефу */
  onRivers: () => void
  /** закрашена область заселения — климат и реки меняются только в ней */
  inArea?: boolean
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  // клик мимо панели или Esc — закрыть
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const el = ref.current
      if (el && !el.parentElement?.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('keydown', key)
    }
  }, [onClose])
  const noSnow = snowLine >= SNOW_OFF
  return (
    <div ref={ref} className="wm-menu-list wm-relief" role="dialog" aria-label="Рельеф">
      <h3>Масштаб</h3>
      <ScalePicker W={W} kmPerPx={kmPerPx} onChange={onKmPerPx} />
      <h3>Снег на вершинах</h3>
      <label className="wm-slider">
        <span>Выше</span>
        <input type="range" min={1000} max={SNOW_OFF} step={100} value={snowLine} onChange={(e) => onSnowLine(Number(e.target.value))} />
        <output>{noSnow ? 'нет' : `${snowLine.toLocaleString('ru-RU')} м`}</output>
      </label>
      <h3>Горизонтали</h3>
      <div className="wm-relief-steps" role="radiogroup" aria-label="Шаг горизонталей">
        {CONTOUR_STEPS.map((s) => (
          <button
            key={s ?? 'off'}
            type="button"
            role="radio"
            aria-checked={contour === s}
            className={contour === s ? 'is-on' : undefined}
            onClick={() => onContour(s)}
          >
            {s ? `${s} м` : 'нет'}
          </button>
        ))}
      </div>
      <p className="wm-scale-note">Каждая пятая линия жирнее. На море — линии глубин.</p>
      <h3>Климат</h3>
      <ClimatePicker value={climate} onChange={onClimate} />
      <div className="wm-relief-acts">
        <button type="button" className="wm-btn" onClick={onApplyClimate} title="Лес, пустыни, снег и болота — по температуре и дождям">
          {inArea ? 'Перекрасить область по климату' : 'Перекрасить по климату'}
        </button>
        <button type="button" className="wm-btn" onClick={onRivers} title="Реки стекут по нынешнему рельефу; прежние реки заменятся">
          {inArea ? 'Реки в области заново' : 'Проложить реки заново'}
        </button>
      </div>
      {inArea && (
        <p className="wm-scale-note">Закрашена область (инструмент «Область заселения») — меняется только она. Сотрите её, чтобы пересчитать всю карту.</p>
      )}
    </div>
  )
}
