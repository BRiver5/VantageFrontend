/** Погода сцены в конструкторе: вид, сила, ветер. Меняется PATCH карты */
import { useState } from 'react'
import type { MapWeather, WeatherKind } from '../maps/types'
import { NO_WEATHER, WEATHER_KINDS, weatherLabel } from '../maps/weather'
import { Slider } from '../ui/kit'
import { Pick } from './fields'

const WIND_DIRS: { deg: number; label: string }[] = [
  { deg: 270, label: 'на север ↑' },
  { deg: 315, label: 'на северо-восток ↗' },
  { deg: 0, label: 'на восток →' },
  { deg: 45, label: 'на юго-восток ↘' },
  { deg: 90, label: 'на юг ↓' },
  { deg: 135, label: 'на юго-запад ↙' },
  { deg: 180, label: 'на запад ←' },
  { deg: 225, label: 'на северо-запад ↖' },
]

export function WeatherFields({ weather, onChange }: { weather: MapWeather | undefined; onChange: (w: MapWeather) => void }) {
  const w = { ...NO_WEATHER, intensity: 0.5, wind: 0.3, ...weather }
  // ползунки шлём по отпусканию, пока тянут — только показываем
  const [draft, setDraft] = useState<{ intensity?: number; wind?: number }>({})
  const commit = (patch: Partial<MapWeather>) => {
    setDraft({})
    onChange({ ...w, ...patch })
  }
  const wind = (((Math.round(w.wind_deg / 45) * 45) % 360) + 360) % 360
  return (
    <>
      <Pick<WeatherKind>
        label="Погода"
        value={w.kind}
        options={WEATHER_KINDS.map((k) => ({ value: k, label: weatherLabel(k) }))}
        onChange={(kind) => commit({ kind })}
      />
      {w.kind !== 'none' && (
        <>
          <div
            className="se-wslider"
            onPointerUp={() => draft.intensity != null && commit({ intensity: draft.intensity })}
            onKeyUp={() => draft.intensity != null && commit({ intensity: draft.intensity })}
          >
            <Slider
              showLabel
              label="Сила"
              min={0.05}
              max={1}
              step={0.05}
              value={draft.intensity ?? w.intensity}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => setDraft((d) => ({ ...d, intensity: v }))}
            />
          </div>
          <Pick
            label="Ветер дует"
            value={String(wind)}
            options={WIND_DIRS.map((d) => ({ value: String(d.deg), label: d.label }))}
            onChange={(v) => commit({ wind_deg: Number(v) })}
          />
          <div
            className="se-wslider"
            onPointerUp={() => draft.wind != null && commit({ wind: draft.wind })}
            onKeyUp={() => draft.wind != null && commit({ wind: draft.wind })}
          >
            <Slider
              showLabel
              label="Сила ветра"
              min={0}
              max={1}
              step={0.05}
              value={draft.wind ?? w.wind}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => setDraft((d) => ({ ...d, wind: v }))}
            />
          </div>
          <p className="tb-hint">Под крышами и в зонах «без погоды» осадков нет.</p>
        </>
      )}
    </>
  )
}
