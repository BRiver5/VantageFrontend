/** Редактор карты мира: ширина карты в км, тепло и влага (шаг «Климат и размер»). Положение на планете — PlanetGlobe.tsx. */
import { useEffect, useState } from 'react'

import type { ClimateOpts } from './climate'
import { kmPerPxFor, MAX_WIDTH_KM, MIN_WIDTH_KM, SCALES, scaleOf } from './relief'
import { Select, Slider, TextField } from '../../../ui/kit'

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
