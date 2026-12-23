/** Редактор карты мира: ширина карты в км, положение на планете, тепло и влага (шаг «Климат и размер»). */
import { useEffect, useState } from 'react'

import { latitudeRange, latWord, planetSpan, type ClimateOpts } from './climate'
import { kmPerPxFor, MAX_WIDTH_KM, MIN_WIDTH_KM, SCALES, scaleOf } from './relief'
import { Segmented, Select, Slider, TextField } from '../../../ui/kit'

/** Быстрый выбор положения на планете */
const PLACES: { id: string; label: string; share: number; center: number }[] = [
  { id: 'globe', label: 'Весь мир', share: 1, center: 0 },
  { id: 'north', label: 'Север', share: 0.42, center: 0.5 },
  { id: 'equator', label: 'Экватор', share: 0.3, center: 0 },
  { id: 'south', label: 'Юг', share: 0.42, center: -0.5 },
]

/** Ширина карты: заготовка («как Ирландия») или своё число км; без неё нет линейки и расстояний */
export function ScalePicker({ W, kmPerPx, onChange }: { W: number; kmPerPx: number | null; onChange: (v: number | null) => void }) {
  const widthKm = kmPerPx ? Math.round(kmPerPx * W) : null
  const [text, setText] = useState(widthKm ? String(widthKm) : '')
  // заготовка поменяла масштаб — поле ширины показывает его
  useEffect(() => setText(widthKm ? String(widthKm) : ''), [widthKm])
  return (
    <div className="wm-pair">
      <Select
        size="sm"
        label="Размер мира"
        placeholder="Размер мира"
        value={kmPerPx ? (scaleOf(kmPerPx, W) ?? 'own') : ''}
        onChange={(id) => {
          const s = SCALES.find((x) => x.id === id)
          if (s) onChange(kmPerPxFor(s.km, W))
          else if (!id) onChange(null)
        }}
        options={[
          { value: '', label: 'Без масштаба' },
          ...SCALES.map((s) => ({ value: s.id as string, label: `${s.label}, ${s.like}` })),
          ...(kmPerPx && !scaleOf(kmPerPx, W) ? [{ value: 'own', label: 'Своя ширина' }] : []),
        ]}
      />
      <TextField
        look="plain"
        size="sm"
        label="Ширина, км"
        type="number"
        inputMode="numeric"
        min={MIN_WIDTH_KM}
        max={MAX_WIDTH_KM}
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          const v = Number(e.target.value)
          if (e.target.value.trim() && v >= MIN_WIDTH_KM) onChange(kmPerPxFor(v, W))
        }}
      />
    </div>
  )
}

/** Где карта на планете: какую часть пути от полюса до полюса она занимает и широта её середины. Место будущего глобуса */
export function PlanetPlace({ value, onChange }: { value: ClimateOpts; onChange: (c: ClimateOpts) => void }) {
  const span = planetSpan(value)
  const [top, bottom] = latitudeRange(value)
  const setSpan = (p: Partial<typeof span>) => onChange({ ...value, ...span, ...p })
  return (
    <>
      <Segmented
        className="wm-seg-even"
        label="Где карта на планете"
        inline={false}
        value={PLACES.find((p) => Math.abs(span.share - p.share) < 0.01 && Math.abs(span.center - p.center) < 0.01)?.id ?? ''}
        onChange={(id) => {
          const p = PLACES.find((x) => x.id === id)
          if (p) setSpan({ share: p.share, center: p.center })
        }}
        options={PLACES.map((p) => ({ value: p.id, label: p.label, title: p.id === 'globe' ? 'От полюса до полюса' : undefined }))}
      />
      <Slider
        label="Часть планеты"
        showLabel
        min={0.1}
        max={1}
        step={0.05}
        value={span.share}
        onChange={(share) => setSpan({ share })}
        format={(v) => `${Math.round(v * 100)}%`}
      />
      <Slider
        label="Широта"
        showLabel
        min={-0.9}
        max={0.9}
        step={0.05}
        value={span.center}
        onChange={(center) => setSpan({ center })}
        format={() => `${latWord(top)} — ${latWord(bottom)}`}
      />
    </>
  )
}

export function WarmthFields({ value, onChange }: { value: ClimateOpts; onChange: (c: ClimateOpts) => void }) {
  const word = (v: number, lo: string, mid: string, hi: string) => (v < -0.33 ? lo : v > 0.33 ? hi : mid)
  return (
    <>
      <Slider
        label="Тепло"
        showLabel
        min={-1}
        max={1}
        step={0.05}
        value={value.temperature}
        onChange={(temperature) => onChange({ ...value, temperature })}
        format={(v) => word(v, 'холодно', 'умеренно', 'жарко')}
      />
      <Slider
        label="Влага"
        showLabel
        min={-1}
        max={1}
        step={0.05}
        value={value.humidity}
        onChange={(humidity) => onChange({ ...value, humidity })}
        format={(v) => word(v, 'сухо', 'обычно', 'влажно')}
      />
    </>
  )
}
