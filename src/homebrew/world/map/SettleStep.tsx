/**
 * Шаг «Жители»: сколько королевств, густота, дух названий; что именно ставить (столицы, города, крепости,
 * руины, дороги, подписи) — в тонкой настройке. Повторное заселение не трогает поставленное руками.
 */
import { useState, type ReactNode } from 'react'

import type { HomebrewMapGen } from '../../../api'
import { Button, Checkbox, Select } from '../../../ui/kit'
import { Slider } from './PanelParts'
import { SETTLE_CULTURE_OPTIONS } from './placeNames'
import type { SettleKind } from './settle'

export interface SettleChoice {
  towns: boolean
  roads: boolean
  labels: boolean
  kinds: Record<SettleKind, boolean>
  /** 0.3 — редко, 1 — обычно, 2.5 — плотно */
  density: number
  /** 0 — само */
  realms: number
  /** генератор городов; пусто — по жанру мира */
  culture: string
  /** только в закрашенной области */
  onlyArea: boolean
}

const KIND_LABEL: Record<SettleKind, string> = { capital: 'Столицы', town: 'Города и порты', castle: 'Крепости', ruin: 'Руины' }

// прошлый выбор — на время вкладки: открыли снова — всё как было
let last: SettleChoice = {
  towns: true,
  roads: true,
  labels: true,
  kinds: { capital: true, town: true, castle: true, ruin: true },
  density: 1,
  realms: 0,
  culture: '',
  onlyArea: true,
}

// бросок мира, чьи королевства и культура уже подставлены: дальше — как выбрал человек
let lastRoll: number | null = null

const densityWord = (d: number) => (d < 0.6 ? 'редко' : d < 1.4 ? 'обычно' : d < 2 ? 'густо' : 'очень густо')

export function SettleStep({
  recipe,
  scope,
  disabled,
  title,
  onSettle,
}: {
  /** рецепт мира: новый бросок подставляет число королевств и стиль названий */
  recipe: HomebrewMapGen | null
  /** переключатель «Вся карта | Область» */
  scope: ReactNode
  disabled: boolean
  title?: string
  onSettle: (c: SettleChoice) => void
}) {
  const [c, setC0] = useState<SettleChoice>(() => {
    if (recipe && recipe.roll !== lastRoll) {
      lastRoll = recipe.roll
      last = { ...last, realms: recipe.realms, culture: recipe.culture ?? '' }
    }
    return last
  })
  const setC = (next: SettleChoice) => {
    last = next
    setC0(next)
  }
  const anyKind = Object.values(c.kinds).some(Boolean)
  const nothing = !(c.towns && anyKind) && !c.roads && !c.labels
  return (
    <>
      <div className="wm-field">
        <span>Королевств</span>
        <Select
          size="sm"
          label="Королевств"
          value={String(c.realms)}
          onChange={(v) => setC({ ...c, realms: Number(v) })}
          disabled={!c.towns || !c.kinds.capital}
          options={[{ value: '0', label: 'сколько уместится' }, ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: String(n), label: String(n) }))]}
        />
      </div>
      <Slider label="Густота" min={0.3} max={2.5} step={0.1} value={c.density} show={densityWord(c.density)} onChange={(density) => setC({ ...c, density })} />
      <div className="wm-field">
        <span>Названия</span>
        <Select
          size="sm"
          label="Названия"
          placeholder={SETTLE_CULTURE_OPTIONS[0].label}
          value={c.culture}
          onChange={(culture) => setC({ ...c, culture })}
          options={SETTLE_CULTURE_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
        />
      </div>
      {scope}
      <details className="wm-fine">
        <summary>Тонкая настройка</summary>
        {(Object.keys(KIND_LABEL) as SettleKind[]).map((k) => (
          <Checkbox
            key={k}
            checked={c.towns && c.kinds[k]}
            onChange={(v) => {
              const kinds = c.towns ? { ...c.kinds, [k]: v } : { capital: false, town: false, castle: false, ruin: false, [k]: v }
              setC({ ...c, kinds, towns: Object.values(kinds).some(Boolean) })
            }}
          >
            {KIND_LABEL[k]}
          </Checkbox>
        ))}
        <Checkbox checked={c.roads} onChange={(roads) => setC({ ...c, roads })} title="Между городами, в обход гор и топей; мосты — где дорога пересекает реку">
          Дороги и мосты
        </Checkbox>
        <Checkbox checked={c.labels} onChange={(labels) => setC({ ...c, labels })} title="Королевства, хребты, моря, озёра, леса и пустыни">
          Подписи земель
        </Checkbox>
      </details>
      <Button
        variant="frame"
        data-tour="wm-settle"
        disabled={disabled || nothing}
        title={title ?? 'Поставленное и правленное руками останется'}
        onClick={() => onSettle(c)}
      >
        Заселить
      </Button>
    </>
  )
}
