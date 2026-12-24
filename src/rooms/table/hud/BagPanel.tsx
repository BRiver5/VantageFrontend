/** Сумка: надетое вокруг портрета, предметы сеткой, монеты и вес. Предмет тащат на слот, в панель или на соратника */
import { useState, type DragEvent, type ReactNode } from 'react'
import { HandCoins } from 'lucide-react'
import { Button, CloseButton, IconButton } from '../../../ui/kit'
import { Glyph, ItemPic, type Tone } from './Glyph'

export type WearSlot = 'head' | 'neck' | 'cloak' | 'body' | 'hands' | 'ring' | 'feet' | 'main' | 'off' | 'ranged'

export interface BagItem {
  id: string
  name: string
  /** силуэт на случай, когда картинки нет */
  icon: string
  art?: string | null
  tone?: Tone
  /** урон, КД, свойство — одной строкой */
  note?: string
  count?: number
  weight: number
  slot?: WearSlot
  worn?: boolean
  usable?: boolean
}

const LEFT: [WearSlot, string][] = [
  ['head', 'Голова'],
  ['cloak', 'Плащ'],
  ['body', 'Доспех'],
  ['hands', 'Руки'],
  ['feet', 'Ноги'],
]
const RIGHT: [WearSlot, string][] = [
  ['neck', 'Шея'],
  ['ring', 'Кольцо'],
  ['main', 'Правая рука'],
  ['off', 'Левая рука'],
  ['ranged', 'Дальний бой'],
]
export const DRAG_ITEM = 'application/x-vantage-item'

export function BagPanel({
  name,
  art,
  items,
  coins,
  capacity,
  blanks,
  mates,
  onWear,
  onUse,
  onGive,
  onDrop,
  onCoins,
  onClose,
}: {
  name: string
  art: string | null
  items: BagItem[]
  coins: { key: string; label: string; art: ReactNode; n: number }[]
  /** сколько герой унесёт, в фунтах */
  capacity: number
  /** силуэты для пустых слотов */
  blanks: Record<WearSlot, string>
  mates: { id: string; name: string; art: string | null }[]
  onWear: (id: string, worn: boolean) => void
  onUse: (id: string) => void
  onGive: (id: string, to: string) => void
  /** выложить на стол */
  onDrop?: (id: string) => void
  /** передать монеты */
  onCoins?: () => void
  onClose: () => void
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const [giving, setGiving] = useState(false)
  const cur = items.find((x) => x.id === picked)
  const load = Math.round(items.reduce((n, x) => n + x.weight * (x.count ?? 1), 0))
  const pick = (id: string) => {
    setPicked((p) => (p === id ? null : id))
    setGiving(false)
  }
  const drag = (e: DragEvent, id: string) => {
    e.dataTransfer.effectAllowed = 'copyMove'
    e.dataTransfer.setData(DRAG_ITEM, id)
  }
  const cell = (it: BagItem, extra?: ReactNode) => (
    <button
      key={it.id}
      type="button"
      className={`bh-bag-cell${picked === it.id ? ' is-on' : ''}`}
      draggable
      onDragStart={(e) => drag(e, it.id)}
      onClick={() => pick(it.id)}
      onDoubleClick={() => (it.slot ? onWear(it.id, !it.worn) : it.usable && onUse(it.id))}
      title={it.name}
      aria-label={it.name}
      aria-pressed={picked === it.id}
    >
      <ItemPic art={it.art} src={it.icon} tone={it.tone} />
      {it.count != null && it.count > 1 && <b>{it.count}</b>}
      {extra}
    </button>
  )
  const slots = (list: [WearSlot, string][]) => (
    <div className="bh-worn">
      {list.map(([slot, label]) => {
        const it = items.find((x) => x.worn && x.slot === slot)
        return (
          <span
            key={slot}
            className="bh-worn-slot"
            title={it ? undefined : label}
            onDragOver={(e) => e.dataTransfer.types.includes(DRAG_ITEM) && e.preventDefault()}
            onDrop={(e) => {
              const id = e.dataTransfer.getData(DRAG_ITEM)
              if (items.find((x) => x.id === id)?.slot === slot) onWear(id, true)
            }}
          >
            {it ? cell(it) : <Glyph src={blanks[slot]} />}
          </span>
        )
      })}
    </div>
  )
  const free = items.filter((x) => !x.worn)
  return (
    <aside className="bh-bag" aria-label={`Сумка: ${name}`}>
      <CloseButton size="sm" className="bh-brief-x" onClick={onClose} />
      <h2>{name}</h2>
      <div className="bh-doll">
        {slots(LEFT)}
        <figure>{art && <img src={art} alt="" draggable={false} />}</figure>
        {slots(RIGHT)}
      </div>
      <div
        className="bh-bag-grid"
        onDragOver={(e) => e.dataTransfer.types.includes(DRAG_ITEM) && e.preventDefault()}
        onDrop={(e) => {
          const it = items.find((x) => x.id === e.dataTransfer.getData(DRAG_ITEM))
          if (it?.worn) onWear(it.id, false)
        }}
      >
        {free.map((it) => cell(it))}
        {Array.from({ length: Math.max(0, 12 - free.length) }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <div className="bh-bag-about">
        {cur && (
          <>
            <h3>{cur.name}</h3>
            <p>{[cur.note, `${cur.weight} фнт`].filter(Boolean).join(' · ')}</p>
            {giving ? (
              <div className="bh-bag-mates">
                {mates.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="bh-card"
                    title={m.name}
                    aria-label={`Передать: ${m.name}`}
                    onClick={() => {
                      onGive(cur.id, m.id)
                      setPicked(null)
                    }}
                  >
                    {m.art ? <img src={m.art} alt="" /> : <b>{m.name.charAt(0)}</b>}
                  </button>
                ))}
              </div>
            ) : (
              <div className="bh-bag-acts">
                {cur.slot && (
                  <Button variant="quiet" onClick={() => onWear(cur.id, !cur.worn)}>
                    {cur.worn ? 'Снять' : 'Надеть'}
                  </Button>
                )}
                {cur.usable && (
                  <Button variant="quiet" onClick={() => onUse(cur.id)}>
                    Использовать
                  </Button>
                )}
                {mates.length > 0 && (
                  <Button variant="quiet" onClick={() => setGiving(true)}>
                    Передать
                  </Button>
                )}
                {onDrop && (
                  <Button variant="quiet" onClick={() => onDrop(cur.id)}>
                    На стол
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </div>
      <footer>
        {coins.map((c) => (
          <span key={c.key} title={c.label}>
            {c.art}
            {c.n}
          </span>
        ))}
        {onCoins && (
          <IconButton label="Передать монеты" onClick={onCoins}>
            <HandCoins aria-hidden="true" />
          </IconButton>
        )}
        <span className="bh-load" title="Вес, фунты">
          <i style={{ width: `${Math.min(100, (load / capacity) * 100)}%` }} />
          <b>
            {load}/{capacity}
          </b>
        </span>
      </footer>
    </aside>
  )
}
