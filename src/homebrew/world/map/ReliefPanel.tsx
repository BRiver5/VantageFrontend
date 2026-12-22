/** Редактор карты мира: масштаб (заготовки и своя ширина), снеговая линия и горизонтали. */
import { useEffect, useRef, useState } from 'react'

import { latitudeRange, latWord, planetSpan, type ClimateOpts } from './climate'
import { Button, Segmented, Slider, TextField } from '../../../ui/kit'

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
      <Segmented
        className="wm-scale-presets"
        label="Масштаб"
        inline={false}
        value={cur ?? ''}
        onChange={(id) => {
          const s = SCALES.find((x) => x.id === id)
          if (s) onChange(kmPerPxFor(s.km, W))
        }}
        options={SCALES.map((s) => ({
          value: s.id,
          label: (
            <>
              <b>{s.label}</b>
              <small>
                {s.like}, ≈ {fmtKm(s.km)}
              </small>
            </>
          ),
        }))}
      />
      <TextField
        look="plain"
        size="sm"
        className="wm-scale-own"
        label="Ширина карты, км"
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
      {kmPerPx ? (
        <p className="wm-scale-note">
          1 пиксель карты ≈ {fmtKm(kmPerPx)}. В углу карты — линейка.{' '}
          <Button variant="link" onClick={() => onChange(null)}>
            Убрать масштаб
          </Button>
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
      <Segmented
        className="wm-climate-lat"
        label="Где карта на планете"
        inline={false}
        value={PLACES.find((p) => Math.abs(span.share - p.share) < 0.01 && Math.abs(span.center - p.center) < 0.01)?.id ?? ''}
        onChange={(id) => {
          const p = PLACES.find((x) => x.id === id)
          if (p) setSpan({ share: p.share, center: p.center })
        }}
        options={PLACES.map((p) => ({ value: p.id, label: p.label }))}
      />
      <Slider
        label="Область"
        showLabel
        after="Весь мир"
        min={0.1}
        max={1}
        step={0.05}
        value={span.share}
        onChange={(share) => setSpan({ share })}
        format={(v) => `${Math.round(v * 100)}%`}
      />
      <Slider
        label="Юг"
        showLabel
        after="Север"
        min={-0.9}
        max={0.9}
        step={0.05}
        value={span.center}
        onChange={(center) => setSpan({ center })}
        format={(v) => latWord(Math.round(v * 90))}
      />
      <p className="wm-climate-span">
        Верх карты — {latWord(top)}, низ — {latWord(bottom)}
        {Math.abs(span.center) + span.share > 1 ? ' (карта заходит за полюс)' : ''}
      </p>
      <Slider
        label="Холоднее"
        showLabel
        after="Теплее"
        min={-1}
        max={1}
        step={0.05}
        value={value.temperature}
        onChange={(temperature) => onChange({ ...value, temperature })}
        format={(v) => word(v, 'холодный', 'умеренный', 'жаркий')}
      />
      <Slider
        label="Суше"
        showLabel
        after="Влажнее"
        min={-1}
        max={1}
        step={0.05}
        value={value.humidity}
        onChange={(humidity) => onChange({ ...value, humidity })}
        format={(v) => word(v, 'сухой', 'обычный', 'влажный')}
      />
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
  return (
    <div ref={ref} className="ui-menu wm-menu-list wm-relief" role="dialog" aria-label="Рельеф">
      <h3>Масштаб</h3>
      <ScalePicker W={W} kmPerPx={kmPerPx} onChange={onKmPerPx} />
      <h3>Снег на вершинах</h3>
      <Slider
        label="Выше"
        showLabel
        min={1000}
        max={SNOW_OFF}
        step={100}
        value={snowLine}
        onChange={onSnowLine}
        format={(v) => (v >= SNOW_OFF ? 'нет' : `${v.toLocaleString('ru-RU')} м`)}
      />
      <h3>Горизонтали</h3>
      <Segmented
        className="wm-relief-steps"
        label="Шаг горизонталей"
        value={String(contour ?? 'off')}
        onChange={(v) => onContour(v === 'off' ? null : Number(v))}
        options={CONTOUR_STEPS.map((s) => ({ value: String(s ?? 'off'), label: s ? `${s} м` : 'нет' }))}
      />
      <p className="wm-scale-note">Каждая пятая линия жирнее. На море — линии глубин.</p>
      <h3>Климат</h3>
      <ClimatePicker value={climate} onChange={onClimate} />
      <div className="wm-relief-acts">
        <Button variant="quiet" onClick={onApplyClimate} title="Лес, пустыни, снег и болота — по температуре и дождям">
          {inArea ? 'Перекрасить область по климату' : 'Перекрасить по климату'}
        </Button>
        <Button variant="quiet" onClick={onRivers} title="Реки стекут по нынешнему рельефу; прежние реки заменятся">
          {inArea ? 'Реки в области заново' : 'Проложить реки заново'}
        </Button>
      </div>
      {inArea && (
        <p className="wm-scale-note">Закрашена область (инструмент «Область заселения») — меняется только она. Сотрите её, чтобы пересчитать всю карту.</p>
      )}
    </div>
  )
}
