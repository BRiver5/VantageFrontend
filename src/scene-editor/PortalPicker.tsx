/**
 * Дверь или окно из библиотеки — всплывашка из колеса проёма: вкладки (двери, арки, порталы / окна),
 * поиск, «Нарисованная» (без ассета). Назад к колесу — ссылкой снизу.
 */
import { CircleDot } from 'lucide-react'
import { useEffect, useState } from 'react'
import { assetThumb, assetTitle, type Asset } from '../maps/assets'
import { PORTAL_TABS, portalAssets } from './portals'
import { Button, Tabs, TextField } from '../ui/kit'
import { focusSearch } from '../input/touch'

type Props = {
  at: { x: number; y: number }
  kind: 'door' | 'window'
  value: string | null | undefined
  onPick: (asset: string | null) => void
  onClose: () => void
  onBack: () => void
}

export function PortalPicker({ at, kind, value, onPick, onClose, onBack }: Props) {
  const tabs = PORTAL_TABS[kind]
  const [tab, setTab] = useState<string>(tabs[0][1])
  const [q, setQ] = useState('')
  const [list, setList] = useState<Asset[]>([])
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let live = true
    setBusy(true)
    const t = setTimeout(() => {
      void portalAssets(tab, q.trim()).then((items) => live && (setList(items), setBusy(false)))
    }, 200)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [tab, q])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])
  const left = Math.min(at.x, window.innerWidth - 380)
  const top = Math.min(at.y, window.innerHeight - 420)
  const title = kind === 'door' ? 'Дверь из библиотеки' : 'Окно из библиотеки'
  return (
    <>
      <div className="se-floor-veil" onPointerDown={onClose} onContextMenu={(e) => (e.preventDefault(), onClose())} />
      <section className="se-floor" style={{ left, top }} role="dialog" aria-label={title}>
        <header>
          <h2>{title}</h2>
        </header>
        <TextField
          look="plain"
          size="sm"
          type="search"
          value={q}
          placeholder="Поиск"
          aria-label="Поиск по библиотеке"
          onChange={(e) => setQ(e.target.value)}
          autoFocus={focusSearch()}
        />
        {tabs.length > 1 && <Tabs label="Раздел библиотеки" value={tab} onChange={setTab} options={tabs.map(([label, cat]) => ({ value: cat, label }))} />}
        <div className="se-floor-grid se-portal-grid" role="radiogroup" aria-label={title}>
          <button
            type="button"
            role="radio"
            aria-checked={!value}
            className={`se-tile${!value ? ' is-on' : ''}`}
            title="Нарисованная"
            onClick={() => onPick(null)}
          >
            <span className="se-tex-none" />
          </button>
          {list.map((a) => (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={a.id === value}
              className={`se-tile${a.id === value ? ' is-on' : ''}`}
              title={assetTitle(a)}
              onClick={() => onPick(a.id)}
            >
              <img src={assetThumb(a)} alt="" loading="lazy" />
            </button>
          ))}
          {busy && !list.length && <p className="se-hint">Ищем…</p>}
          {!busy && !list.length && <p className="se-hint">Пусто: войдите, чтобы видеть ассеты паков, или поищите иначе</p>}
        </div>
        <Button variant="link" className="se-floor-back" onClick={onBack}>
          <CircleDot aria-hidden="true" /> {kind === 'door' ? 'Назад к двери' : 'Назад к окну'}
        </Button>
      </section>
    </>
  )
}
