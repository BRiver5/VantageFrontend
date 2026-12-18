/** Меню «Заселить»: города, дороги с мостами и подписи земель — по рельефу, рекам и климату карты. */
import { useEffect, useRef, useState } from 'react'

export interface SettleChoice {
  towns: boolean
  roads: boolean
  labels: boolean
}

export function SettleMenu({ onSettle, onClose }: { onSettle: (c: SettleChoice) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [c, setC] = useState<SettleChoice>({ towns: true, roads: true, labels: true })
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
  const row = (key: keyof SettleChoice, label: string, hint: string) => (
    <label className="wm-settle-row">
      <input type="checkbox" checked={c[key]} onChange={(e) => setC({ ...c, [key]: e.target.checked })} />
      <span>
        {label}
        <small>{hint}</small>
      </span>
    </label>
  )
  return (
    <div ref={ref} className="wm-menu-list wm-relief" role="dialog" aria-label="Заселить мир">
      <h3>Заселить мир</h3>
      {row('towns', 'Столицы, города и крепости', 'Где удобно жить: у рек и берегов, на равнинах, не в пустыне и не в болоте')}
      {row('roads', 'Дороги и мосты', 'Между городами, в обход гор и топей; мосты — сами, где дорога пересекает реку')}
      {row('labels', 'Подписи земель', 'Королевства, хребты, моря, озёра, леса и пустыни')}
      <p className="wm-scale-note">
        Названия — из генераторов имён, в духе жанра мира. Уже стоящие метки останутся, дороги их свяжут. Всё можно отменить Ctrl+Z.
      </p>
      <div className="wm-relief-acts">
        <button type="button" className="wm-btn" disabled={!c.towns && !c.roads && !c.labels} onClick={() => onSettle(c)}>
          Заселить
        </button>
      </div>
    </div>
  )
}
