/** Свойства источника света: основное сверху, тонкая настройка — под «Дополнительно» */
import { Trash2 } from 'lucide-react'
import type { LightAnimation, MapLight, MapToken } from '../maps/types'
import { Button, Checkbox, Slider } from '../ui/kit'
import { Num, Pick } from './fields'

const ANIMATIONS: { id: LightAnimation; label: string }[] = [
  { id: 'none', label: 'нет' },
  { id: 'torch', label: 'факел' },
  { id: 'pulse', label: 'пульсация' },
  { id: 'chroma', label: 'переливы цвета' },
  { id: 'fog', label: 'клубящийся туман' },
  { id: 'sunburst', label: 'солнечные лучи' },
]

const pct = (v: number | undefined, d: number) => Math.round((v ?? d) * 100)

export function LightProps({
  light,
  setLight,
  remove,
  tokens,
}: {
  light: MapLight
  setLight: (patch: Partial<MapLight>) => void
  remove: (id: string) => void
  tokens: MapToken[]
}) {
  const anim: LightAnimation = light.animation && light.animation !== 'none' ? light.animation : light.flicker ? 'torch' : 'none'
  const range = (label: string, value: number, min: number, max: number, step: number, set: (v: number) => void, show: (v: number) => string) => (
    <Slider className="me-light-range" showLabel label={label} min={min} max={max} step={step} value={value} onChange={set} format={show} />
  )
  return (
    <section>
      <h3>{light.negative ? 'Тьма' : 'Свет'}</h3>
      <Checkbox checked={!!light.negative} onChange={(v) => setLight({ negative: v })}>
        источник тьмы
      </Checkbox>
      {light.negative && <p className="me-light-hint">Гасит свет и закрывает обзор сквозь себя. Видят только слепое и истинное зрение.</p>}
      <Num
        label={light.negative ? 'Плотная тьма, фт' : 'Яркий, фт'}
        type="number"
        min={0}
        step={5}
        value={light.bright_ft}
        onChange={(e) => setLight({ bright_ft: Math.max(0, Number(e.target.value) || 0) })}
      />
      <Num
        label={light.negative ? 'Край, ещё фт' : 'Тусклый, ещё фт'}
        type="number"
        min={0}
        step={5}
        value={light.dim_ft}
        onChange={(e) => setLight({ dim_ft: Math.max(0, Number(e.target.value) || 0) })}
      />
      {!light.negative && (
        <>
          <label>
            Цвет
            <input type="color" value={light.color || '#ffd27a'} onChange={(e) => setLight({ color: e.target.value })} />
          </label>
          <Pick
            label="Анимация"
            value={anim}
            options={ANIMATIONS.map((a) => ({ value: a.id, label: a.label }))}
            onChange={(v) => setLight({ animation: v, flicker: false })}
          />
        </>
      )}
      <Pick
        label="Едет за жетоном"
        value={light.attached_to ?? ''}
        options={[{ value: '', label: 'нет' }, ...tokens.map((t) => ({ value: t.id, label: t.label }))]}
        onChange={(v) => setLight({ attached_to: v || null })}
      />
      <Checkbox checked={light.enabled} onChange={(v) => setLight({ enabled: v })}>
        {light.negative ? 'действует' : 'горит'}
      </Checkbox>
      <details className="me-light-adv">
        <summary>Дополнительно</summary>
        {!light.negative && anim !== 'none' && (
          <>
            {range('Скорость', light.animation_speed ?? 5, 1, 10, 1, (v) => setLight({ animation_speed: v }), String)}
            {range('Сила', light.animation_intensity ?? 5, 1, 10, 1, (v) => setLight({ animation_intensity: v }), String)}
          </>
        )}
        {!light.negative &&
          range(
            'Окраска',
            light.color_intensity ?? 0.5,
            0,
            1,
            0.05,
            (v) => setLight({ color_intensity: v }),
            () => `${pct(light.color_intensity, 0.5)} %`,
          )}
        <Num
          label="Угол сектора, °"
          type="number"
          min={1}
          max={360}
          step={5}
          value={light.angle}
          onChange={(e) => setLight({ angle: Math.min(360, Math.max(1, Number(e.target.value) || 360)) })}
        />
        {light.angle < 360 && (
          <Num
            label="Направление, °"
            type="number"
            min={0}
            max={359}
            step={15}
            value={light.rotation}
            onChange={(e) => setLight({ rotation: (((Number(e.target.value) || 0) % 360) + 360) % 360 })}
          />
        )}
        <Num label="Высота, фт" type="number" step={1} value={light.elevation_ft} onChange={(e) => setLight({ elevation_ft: Number(e.target.value) || 0 })} />
        <p className="me-light-hint">Работает, пока темнота сцены в диапазоне: фонарю на улице — от 50 %.</p>
        {range(
          'Темнота от',
          light.darkness_min ?? 0,
          0,
          1,
          0.05,
          (v) => setLight({ darkness_min: Math.min(v, light.darkness_max ?? 1) }),
          () => `${pct(light.darkness_min, 0)} %`,
        )}
        {range(
          'до',
          light.darkness_max ?? 1,
          0,
          1,
          0.05,
          (v) => setLight({ darkness_max: Math.max(v, light.darkness_min ?? 0) }),
          () => `${pct(light.darkness_max, 1)} %`,
        )}
      </details>
      <Button variant="quiet" danger onClick={() => remove(light.id)}>
        <Trash2 aria-hidden="true" /> Удалить
      </Button>
    </section>
  )
}
