/**
 * Товары набора (лавка, меню таверны) как предметы: у строки — «В Своё» (сохранить предмет в библиотеку,
 * оттуда мастер выдаёт его игроку в комнате) и, у настоящих предметов, ссылка на справочник.
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, BookmarkCheck, BookmarkPlus, Loader2 } from 'lucide-react'
import { resolveItemRefs, type ItemRef, type SetItem } from '../../api/namegen'
import { saveGeneratedItem } from '../../api/userContent'
import { useAuth } from '../../auth/AuthContext'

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

function hint(item: SetItem, real: ItemRef | null): string {
  const parts = [item.description]
  if (item.ref) {
    const name = real?.name ?? item.ref.slice(item.ref.indexOf(':') + 1)
    parts.push(`Настоящий предмет из справочника${real ? `: «${name}»` : ''}${item.qty > 1 ? ` ×${item.qty}` : ''} — игрок получит его с правилами.`)
  }
  else if (item.rarity && item.rarity !== 'обычный') parts.push(`Магический, ${item.rarity}${item.attunement ? ', требует настройки' : ''}.`)
  return parts.filter(Boolean).join('\n\n')
}

export function GoodsList({ values, items, source }: { values: string[]; items: (SetItem | null)[]; source?: string }) {
  const { user } = useAuth()
  useSyncExternalStore(subscribe, () => version)
  const refs = useItemRefs(items.flatMap((i) => (i?.ref ? [i.ref] : [])))
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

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
      <ul className="gen-set-list gen-goods">
        {values.map((line, i) => {
          const item = items[i]
          if (!item) return <li key={i}>{line}</li>
          const real = item.ref ? refs[item.ref] : null
          const savedId = saved.get(item.name)
          return (
            <li key={i} className="gen-good" title={hint(item, real)}>
              <span className="gen-good-text">
                {line}
                {item.ref && <span className="gen-good-real"> · из справочника</span>}
                {!item.ref && item.rarity && item.rarity !== 'обычный' && <span className="gen-good-magic"> · {item.rarity}</span>}
              </span>
              <span className="gen-good-acts">
                {real && (
                  <Link className="gen-act" to={catalogPath(real)} title={`Открыть в справочнике: ${real.name}`} aria-label={`Открыть в справочнике: ${real.name}`}>
                    <BookOpen aria-hidden="true" />
                  </Link>
                )}
                {savedId ? (
                  <Link className="gen-act is-on" to={`/homebrew/${savedId}`} title="Сохранено в «Своё» — открыть" aria-label={`${item.name}: открыть в «Своём»`}>
                    <BookmarkCheck aria-hidden="true" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="gen-act"
                    disabled={!user || busy === item.name}
                    onClick={() => void save(item)}
                    title={user ? 'Сохранить в «Своё»: оттуда предмет можно выдать игроку в комнате' : 'Войдите, чтобы сохранять предметы'}
                    aria-label={`Сохранить в «Своё»: ${item.name}`}
                  >
                    {busy === item.name ? <Loader2 className="gen-spin" aria-hidden="true" /> : <BookmarkPlus aria-hidden="true" />}
                  </button>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {error && <p className="gen-good-err" role="alert">{error}</p>}
    </>
  )
}
