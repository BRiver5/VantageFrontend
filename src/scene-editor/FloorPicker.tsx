/**
 * Пол пространства — всплывашка из колеса пространства (ПКМ внутри замкнутых стен): быстрые подборки
 * (доски, паркет, камень, плитка, пещера), поиск по текстурам земли, размер плитки, «без пола».
 * Назад к колесу пространства — ссылкой снизу.
 */
import { CircleDot } from 'lucide-react'
import { useEffect, useState } from 'react'
import { assetThumb, assetTitle, searchAssets, type Asset } from '../maps/assets'
import { DockSlider } from './dockParts'
import { Button, TextField } from '../ui/kit'
import { focusSearch } from '../input/touch'

const QUICK = ['доски', 'паркет', 'ёлочка', 'плитка', 'камень', 'булыжник', 'пещера пол', 'ковёр']

type Props = {
  at: { x: number; y: number }
  value: string | null | undefined
  tile: number
  onPick: (v: string | null) => void
  onTile: (v: number) => void
  onClose: () => void
  /** вернуться к колесу пространства */
  onRadial: () => void
}

export function FloorPicker({ at, value, tile, onPick, onTile, onClose, onRadial }: Props) {
  const [q, setQ] = useState('доски')
  const [list, setList] = useState<Asset[]>([])
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let live = true
    setBusy(true)
    const t = setTimeout(() => {
      void Promise.all([searchAssets({ kind: 'terrain', q, limit: 48 }), searchAssets({ kind: 'material', q, limit: 12 })]).then(
        ([a, b]) => live && (setList([...a.items, ...b.items]), setBusy(false)),
        () => live && setBusy(false),
      )
    }, 200)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])
  // не вылезать за окно
  const left = Math.min(at.x, window.innerWidth - 380)
  const top = Math.min(at.y, window.innerHeight - 380)
  return (
    <>
      <div className="se-floor-veil" onPointerDown={onClose} onContextMenu={(e) => (e.preventDefault(), onClose())} />
      <section className="se-floor" style={{ left, top }} role="dialog" aria-label="Пол помещения">
        <header>
          <h2>Пол помещения</h2>
        </header>
        <TextField
          look="plain"
          size="sm"
          type="search"
          value={q}
          placeholder="Поиск текстуры"
          aria-label="Поиск текстуры пола"
          onChange={(e) => setQ(e.target.value)}
          autoFocus={focusSearch()}
        />
        <div className="se-chips">
          {QUICK.map((x) => (
            <Button key={x} variant="quiet" on={q === x} onClick={() => setQ(x)}>
              {x}
            </Button>
          ))}
        </div>
        <div className="se-floor-grid" role="radiogroup" aria-label="Текстура пола">
          <button type="button" role="radio" aria-checked={!value} className={`se-tile${!value ? ' is-on' : ''}`} title="Без пола" onClick={() => onPick(null)}>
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
          {!busy && !list.length && <p className="se-hint">Ничего не нашлось</p>}
        </div>
        <DockSlider label="Плитка" value={tile} min={32} max={1024} step={8} onChange={onTile} show={(v) => `${v}px`} />
        <Button variant="link" className="se-floor-back" onClick={onRadial}>
          <CircleDot aria-hidden="true" /> Назад к пространству
        </Button>
      </section>
    </>
  )
}
