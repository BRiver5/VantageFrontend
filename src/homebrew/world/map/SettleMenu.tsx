/**
 * Меню «Заселить»: что ставить (столицы, города, крепости, руины, дороги, подписи), густота, сколько королевств,
 * в каком духе названия и где — по всей карте или только в закрашенной кистью области.
 */
import { useEffect, useRef, useState } from 'react'
import { Lasso, Trash2 } from 'lucide-react'
import { SETTLE_CULTURE_OPTIONS } from './placeNames'
import type { SettleKind } from './settle'
import type { HomebrewMapGen } from '../../../api'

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

export function SettleMenu({
  recipe,
  areaShare,
  onSettle,
  onPaintArea,
  onClearArea,
  onClose,
}: {
  /** рецепт мира: новый бросок подставляет число королевств и стиль названий */
  recipe?: HomebrewMapGen | null
  /** доля карты в закрашенной области, 0 — области нет */
  areaShare: number
  onSettle: (c: SettleChoice) => void
  onPaintArea: () => void
  onClearArea: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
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
  const row = (key: 'towns' | 'roads' | 'labels', label: string, hint: string) => (
    <label className="wm-settle-row">
      <input type="checkbox" checked={c[key]} onChange={(e) => setC({ ...c, [key]: e.target.checked })} />
      <span>
        {label}
        <small>{hint}</small>
      </span>
    </label>
  )
  const anyKind = Object.values(c.kinds).some(Boolean)
  const nothing = !(c.towns && anyKind) && !c.roads && !c.labels
  const inArea = c.onlyArea && areaShare > 0
  return (
    <div ref={ref} className="wm-menu-list wm-relief wm-settle" role="dialog" aria-label="Заселить мир">
      <h3>Заселить мир</h3>
      {row('towns', 'Места', 'Где удобно жить: у рек и берегов, на равнинах, не в пустыне и не в болоте')}
      <div className="wm-modes wm-settle-kinds" role="group" aria-label="Какие места">
        {(Object.keys(KIND_LABEL) as SettleKind[]).map((k) => (
          <button
            key={k}
            type="button"
            className={c.kinds[k] ? 'is-on' : ''}
            aria-pressed={c.kinds[k]}
            disabled={!c.towns}
            onClick={() => setC({ ...c, kinds: { ...c.kinds, [k]: !c.kinds[k] } })}
          >
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      {row('roads', 'Дороги и мосты', 'Между городами, в обход гор и топей; мосты — где дорога пересекает реку')}
      {row('labels', 'Подписи земель', 'Королевства, хребты, моря, озёра, леса и пустыни')}

      <label className="wm-field wm-settle-field">
        <span>
          Густота <b>{densityWord(c.density)}</b>
        </span>
        <input type="range" min={0.3} max={2.5} step={0.1} value={c.density} onChange={(e) => setC({ ...c, density: Number(e.target.value) })} />
      </label>
      <label className="wm-field wm-settle-field">
        <span>Королевств</span>
        <select value={c.realms} onChange={(e) => setC({ ...c, realms: Number(e.target.value) })} disabled={!c.towns || !c.kinds.capital}>
          <option value={0}>сколько уместится</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label className="wm-field wm-settle-field">
        <span>В каком духе названия</span>
        <select value={c.culture} onChange={(e) => setC({ ...c, culture: e.target.value })}>
          {SETTLE_CULTURE_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <div className="wm-settle-area">
        {areaShare > 0 ? (
          <>
            <label className="wm-settle-row">
              <input type="checkbox" checked={c.onlyArea} onChange={(e) => setC({ ...c, onlyArea: e.target.checked })} />
              <span>
                Только в закрашенной области
                <small>{areaShare < 0.01 ? 'меньше 1%' : `${Math.round(areaShare * 100)}%`} карты; остальное не тронется</small>
              </span>
            </label>
            <div className="wm-relief-acts">
              <button type="button" className="wm-btn" onClick={onPaintArea}>
                <Lasso aria-hidden="true" /> Дорисовать
              </button>
              <button type="button" className="wm-btn wm-danger" onClick={onClearArea}>
                <Trash2 aria-hidden="true" /> Стереть
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="wm-btn" onClick={onPaintArea} title="Кисть «Область заселения» (A)">
            <Lasso aria-hidden="true" /> Выбрать область кистью
          </button>
        )}
      </div>

      <p className="wm-scale-note">
        Уже стоящие метки останутся, дороги их свяжут. Можно заселять по частям: страну за страной, каждую в своём духе. Всё отменяется Ctrl+Z.
      </p>
      <div className="wm-relief-acts">
        <button type="button" className="wm-btn" disabled={nothing} onClick={() => onSettle({ ...c, onlyArea: inArea })}>
          {inArea ? 'Заселить область' : 'Заселить всю карту'}
        </button>
      </div>
    </div>
  )
}
