/**
 * Товары набора (лавка, меню таверны) как предметы: у строки — «В Своё» (сохранить предмет в библиотеку,
 * оттуда мастер выдаёт его игроку в комнате) и, у настоящих предметов, ссылка на справочник.
 */
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, BookmarkCheck, BookmarkPlus, Loader2 } from 'lucide-react'
import { resolveItemRefs, type ItemRef, type SetItem } from '../../api/namegen'
import { saveGeneratedItem } from '../../api/userContent'
import { Img } from '../../media'
import { useAuth } from '../../auth/AuthContext'
import { formatWeight } from '../../equipment'
import { IconButton } from '../../ui/kit'

/* сохранённые в этой вкладке: имя товара → id в «Своём» (кнопка помнит сохранение после переброса) */
const saved = new Map<string, string>()
const listeners = new Set<() => void>()
let version = 0
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const markSaved = (name: string, id: string) => {
  saved.set(name, id)
  version += 1
  listeners.forEach((fn) => fn())
}

/* ссылки на каталог: одна на весь сеанс, без повторных запросов */
const refCache = new Map<string, ItemRef | null>()

function useItemRefs(refs: string[]): Record<string, ItemRef | null> {
  const key = refs.join('|')
  const [, bump] = useState(0)
  useEffect(() => {
    const missing = refs.filter((r) => !refCache.has(r))
    if (!missing.length) return
    let alive = true
    resolveItemRefs(missing)
      .then((found) => {
        for (const r of missing) refCache.set(r, found[r] ?? null)
        if (alive) bump((n) => n + 1)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return Object.fromEntries(refs.map((r) => [r, refCache.get(r) ?? null]))
}

const catalogPath = (r: ItemRef) => `/${r.kind === 'equipment' ? 'equipment' : 'items'}/${r.id}`

/** Карточка товара при наведении: картинка, тип, редкость, цена, вес, описание и откуда картинка */
function GoodCard({ item, real, look, anchor }: { item: SetItem; real: ItemRef | null; look: ItemRef | null; anchor: DOMRect }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const w = el.offsetWidth
    const h = el.offsetHeight
    const gap = 12
    // слева от строки, если влезает, иначе справа; по высоте — не за край окна
    const left = anchor.left - w - gap >= 8 ? anchor.left - w - gap : Math.min(anchor.right + gap, window.innerWidth - w - 8)
    const top = Math.max(8, Math.min(anchor.top + anchor.height / 2 - h / 2, window.innerHeight - h - 8))
    setPos({ left, top })
  }, [anchor])
  const rarity = item.rarity ?? real?.rarity ?? null
  const attune = item.ref ? !!real?.attunement : item.attunement
  const weight = item.ref ? formatWeight(real?.weight ?? null) : null
  const description = item.description || real?.description || ''
  const type = item.ref ? (real?.category ?? item.type) : item.type
  return (
    <div ref={ref} className="gen-itemcard" role="tooltip" style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }}>
      <div className={`gen-itemcard-art${look?.image ? '' : ' is-empty'}`}>
        {look?.image && <Img src={look.image} alt="" draggable={false} sizeHint={160} />}
      </div>
      <div className="gen-itemcard-body">
        <strong className="gen-itemcard-name">{item.name}</strong>
        <span className="gen-itemcard-type">
          {type}
          {rarity && rarity !== 'обычный' && <>, {rarity}</>}
          {attune && <> (требует настройки)</>}
        </span>
        <dl className="gen-itemcard-stats">
          <div>
            <dt>Цена</dt>
            <dd>{item.price}</dd>
          </div>
          {weight && (
            <div>
              <dt>Вес</dt>
              <dd>{weight}</dd>
            </div>
          )}
          {item.ref && item.qty > 1 && (
            <div>
              <dt>В товаре</dt>
              <dd>×{item.qty}</dd>
            </div>
          )}
        </dl>
        {description && <p className="gen-itemcard-desc">{description}</p>}
        <p className="gen-itemcard-foot">
          {item.ref ? (
            <>Из справочника{real ? <>: «{real.name}»</> : null} — игрок получит его с правилами</>
          ) : look ? (
            <>Свой предмет · картинка: похоже на «{look.name}»</>
          ) : (
            <>Свой предмет</>
          )}
        </p>
      </div>
    </div>
  )
}

/** «Тёмный эль — 6 мм» → что и почём */
function splitPrice(line: string, price?: string): [string, string] {
  const at = price && line.endsWith(` — ${price}`) ? line.length - price.length - 3 : line.lastIndexOf(' — ')
  return at > 0 ? [line.slice(0, at), line.slice(at + 3)] : [line, '']
}

export function GoodsList({ values, items, source }: { values: string[]; items: (SetItem | null)[]; source?: string }) {
  const { user } = useAuth()
  useSyncExternalStore(subscribe, () => version)
  // и настоящие предметы, и «похожие на вид» — у всех берём картинку
  const refs = useItemRefs(items.flatMap((i) => [i?.ref, i?.look].filter((r): r is string => !!r)))
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hover, setHover] = useState<{ i: number; rect: DOMRect } | null>(null)

  const save = async (item: SetItem) => {
    setBusy(item.name)
    setError(null)
    try {
      const doc = await saveGeneratedItem(item, source)
      markSaved(item.name, doc.id)
    } catch {
      setError('Не удалось сохранить — попробуйте ещё раз')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <ul className="gen-goods">
        {values.map((line, i) => {
          const item = items[i]
          const [what, price] = splitPrice(line, item?.price)
          if (!item)
            return (
              <li key={i} className="gen-good">
                <span className="gen-good-thumb" aria-hidden="true" />
                <span className="gen-good-text">{what}</span>
                <span className="gen-good-price">{price}</span>
              </li>
            )
          const real = item.ref ? refs[item.ref] : null
          const look = item.look ? refs[item.look] : null
          const savedId = saved.get(item.name)
          return (
            <li
              key={i}
              className="gen-good"
              onMouseEnter={(e) => setHover({ i, rect: e.currentTarget.getBoundingClientRect() })}
              onMouseLeave={() => setHover((h) => (h?.i === i ? null : h))}
            >
              <span className={`gen-good-thumb`} aria-hidden="true">
                {look?.image && <Img src={look.image} alt="" loading="lazy" draggable={false} sizeHint={32} />}
              </span>
              <span className="gen-good-text">
                {what}
                {!item.ref && item.rarity && item.rarity !== 'обычный' && <span className="gen-good-magic"> · {item.rarity}</span>}
              </span>
              <span className="gen-good-price">{price}</span>
              <span className="gen-good-acts">
                {real && (
                  <Link
                    className="ui-icon-btn"
                    to={catalogPath(real)}
                    title={`Открыть в справочнике: ${real.name}`}
                    aria-label={`Открыть в справочнике: ${real.name}`}
                  >
                    <BookOpen aria-hidden="true" />
                  </Link>
                )}
                {savedId ? (
                  <Link
                    className="ui-icon-btn is-on"
                    to={`/homebrew/${savedId}`}
                    title="Сохранено в «Своё» — открыть"
                    aria-label={`${item.name}: открыть в «Своём»`}
                  >
                    <BookmarkCheck aria-hidden="true" />
                  </Link>
                ) : (
                  <IconButton
                    shape="bare"
                    disabled={!user || busy === item.name}
                    onClick={() => void save(item)}
                    title={user ? 'Сохранить в «Своё»: оттуда предмет можно выдать игроку в комнате' : 'Войдите, чтобы сохранять предметы'}
                    label={`Сохранить в «Своё»: ${item.name}`}
                  >
                    {busy === item.name ? <Loader2 className="gen-spin" aria-hidden="true" /> : <BookmarkPlus aria-hidden="true" />}
                  </IconButton>
                )}
              </span>
              {hover?.i === i && <GoodCard item={item} real={real} look={look} anchor={hover.rect} />}
            </li>
          )
        })}
      </ul>
      {error && (
        <p className="gen-good-err" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
