/** Генераторы: содержимое каталога — главная, полки, категория, обзор. */
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Dices, Search, Star } from 'lucide-react'

import { Corners } from '../../ornaments'
import type { GeneratorMeta, NamegenCatalog } from '../../api/namegen'
import { useRollHotkeys } from './kit'
import { cardOf, presetsOf, variantsOf } from './catalogData'
import { useSearch, type Fav } from './state'
import { HUB, groupUrl, hubUrl, useTree, type TreeCat, type TreeSection } from './tree'
import { CatIcon, Pending } from './ui'
import { GenCard } from './GenCard'
import { SavedView } from './GeneratorView'
import { Button } from '../../ui/kit'

export function Hub({ fav, catalog, query, onQuery }: { fav: Fav; catalog: NamegenCatalog; query: string; onQuery: (q: string) => void }) {
  const [params] = useSearchParams()
  const tree = useTree(catalog)
  const cats = useMemo(() => tree.flatMap((s) => s.cats), [tree])
  const current = cats.find((c) => c.id === params.get('cat'))
  const favs = params.get('cat') === 'favs'
  const searching = !!query.trim()
  const { ids: found, busy } = useSearch(query)

  if (searching) {
    // порядок — как прислал сервер: самые похожие первыми
    const byId = new Map(catalog.generators.map((g) => [g.id, g]))
    // из набора вариантов — одна карточка: та, что нашлась лучше всех («красный дракон» → красный)
    const { setOf } = variantsOf(catalog)
    const takenSets = new Set<string>()
    const list = (found ?? [])
      .map((id) => byId.get(id))
      .filter((g): g is GeneratorMeta => {
        if (!g) return false
        const v = setOf(g)
        if (!v) return true
        if (takenSets.has(v.id)) return false
        takenSets.add(v.id)
        return true
      })
    const where = (g: GeneratorMeta) => {
      const c = cats.find((x) => x.id === g.category)
      return [c?.label ?? g.category, g.group].filter(Boolean).join(' · ')
    }
    const searchCard = (g: GeneratorMeta) => {
      const v = setOf(g)
      const m = v?.members.find((x) => x.id === g.id)
      // из набора — его название и найденный вариант («Славянские мифы» · «Русалка, мавка, кикимора»)
      return v && m ? { title: v.title, kicker: m.label } : { title: g.title, kicker: where(g) }
    }
    return (
      <div className={`gen-body${busy ? ' is-busy' : ''}`}>
        <div className="gen-scope">
          <span>{busy && !found ? 'Ищем…' : `Найдено: ${list.length}`}</span>
          <Button variant="quiet" onClick={() => onQuery('')}>
            Сбросить поиск
          </Button>
        </div>
        {busy && !found ? (
          <Pending text="Ищем…" />
        ) : list.length ? (
          <div className="gen-grid">
            {list.map((d) => (
              <GenCard key={d.id} id={d.id} {...searchCard(d)} description={d.description} fav={fav} />
            ))}
          </div>
        ) : (
          <div className="it-empty vt-panel">
            <Corners size={16} gold />
            <Search aria-hidden="true" />
            <p>Ничего не нашлось. Попробуйте другое слово.</p>
          </div>
        )}
      </div>
    )
  }
  if (params.get('cat') === 'saved') return <SavedView />
  if (favs) {
    const favPresets = presetsOf(catalog).filter((p) => fav.isFav(p.id))
    return (
      <div className="gen-body">
        <h1 className="gen-cat-title">
          <Star aria-hidden="true" /> Избранное
        </h1>
        {favPresets.length > 0 && (
          <div className="gen-grid">
            {favPresets.map((p) => (
              <GenCard key={p.id} id={p.id} title={p.title} description={p.description} kicker="Готовый набор" fav={fav} samples={false} />
            ))}
          </div>
        )}
        <Shelves
          list={catalog.generators.filter((g) => fav.favs.includes(g.id))}
          cats={cats}
          place={variantsOf(catalog).headOf}
          fav={fav}
          empty="В избранном пока пусто — отмечайте генераторы звёздочкой."
        />
      </div>
    )
  }
  if (current) return <CategoryView cat={current} catalog={catalog} group={params.get('g')} fav={fav} section={tree.find((s) => s.cats.includes(current))} />
  return <Overview tree={tree} catalog={catalog} />
}

/** Полки «категория · подгруппа» — для избранного. place: где стоит генератор (вариант — на полке своего набора: англичане — у людей) */
export function Shelves({
  list,
  cats,
  place = (g) => g,
  fav,
  empty,
}: {
  list: GeneratorMeta[]
  cats: TreeCat[]
  place?: (g: GeneratorMeta) => GeneratorMeta
  fav: Fav
  empty: string
}) {
  const shelves = cats.flatMap((c) =>
    c.groups
      .map((g) => ({
        key: `${c.id}:${g.title}`,
        cat: c,
        title: g.title ? `${c.label} · ${g.title}` : c.label,
        items: list.filter((x) => place(x).category === c.id && place(x).group === g.title),
      }))
      .filter((s) => s.items.length),
  )
  if (!shelves.length) {
    return (
      <div className="it-empty vt-panel">
        <Corners size={16} gold />
        <Search aria-hidden="true" />
        <p>{empty}</p>
      </div>
    )
  }
  return (
    <>
      {shelves.map((s) => (
        <section key={s.key} className="gen-shelf">
          <h2 className="gen-shelf-title">
            <CatIcon id={s.cat.id} />
            {s.title} <small>{s.items.length}</small>
          </h2>
          <div className="gen-grid">
            {s.items.map((d) => (
              <GenCard key={d.id} id={d.id} title={d.title} description={d.description} fav={fav} />
            ))}
          </div>
        </section>
      ))}
    </>
  )
}

/** Категория: шапка, вкладки подгрупп и карточки-«пробники» выбранной подгруппы — всё на одном экране */
export function CategoryView({
  cat,
  catalog,
  group,
  fav,
  section,
}: {
  cat: TreeCat
  catalog: NamegenCatalog
  group: string | null
  fav: Fav
  section?: TreeSection
}) {
  const current = cat.groups.find((g) => g.title === group) ?? cat.groups[0]
  // подгруппы-генераторы (мифы, персонажи) — все карточки разом; подгруппы из многих (народы) — вкладками
  const tabs = cat.groups.some((g) => g.count > 1)
  const items = variantsOf(catalog).visible.filter((g) => g.category === cat.id && (!tabs || g.group === current?.title))
  // «Бросить все»: новый номер — каждая карточка подгруппы берёт свежие примеры; в другой подгруппе счёт с нуля
  const groupKey = `${cat.id}:${current?.title ?? ''}`
  const [tick, setTick] = useState({ key: '', n: 0 })
  const rollAll = () => setTick((t) => ({ key: groupKey, n: t.key === groupKey ? t.n + 1 : 1 }))
  const rollTick = tick.key === groupKey ? tick.n : 0
  useRollHotkeys({ roll: rollAll, row: () => undefined })
  const siblings = section ? section.cats.filter((c) => c.id !== cat.id) : []
  return (
    <div className="gen-body">
      <header className="gen-cat-head">
        <h1 className="gen-cat-title">
          {cat.label}
          <small>{cat.count}</small>
        </h1>
        {siblings.map((c) => (
          <Link key={c.id} to={hubUrl(c.id)} className="gen-sibling">
            {c.label} <small>{c.count}</small>
          </Link>
        ))}
        <Button variant="quiet" className="gen-roll-all" onClick={rollAll} title="Новые примеры во всех карточках (Пробел)">
          <Dices aria-hidden="true" /> Бросить все
        </Button>
      </header>
      {tabs && cat.groups.length > 1 && (
        <nav className="gen-tabs-groups" aria-label="Подгруппы">
          {cat.groups.map((g) => {
            const on = g === current
            return (
              <Link key={g.title} to={hubUrl(cat.id, g.title)} replace className={`gen-group-tab${on ? ' is-on' : ''}`} aria-current={on ? 'page' : undefined}>
                {g.title || cat.label}
                <small>{g.count}</small>
              </Link>
            )
          })}
        </nav>
      )}
      <div className="gen-grid">
        {items.map((d) => (
          <GenCard key={d.id} id={d.id} {...cardOf(catalog, d)} fav={fav} rollTick={rollTick} />
        ))}
      </div>
    </div>
  )
}

/** Обзор: строка готовых наборов и плитки разделов. Личное (недавние, избранное, мой список) — в шапке и в поиске,
 *  поэтому страница не растёт, сколько бы пользователь ни сохранил */
export function Overview({ tree, catalog }: { tree: TreeSection[]; catalog: NamegenCatalog }) {
  const presets = presetsOf(catalog)
  return (
    <div className="gen-body">
      <nav className="gen-preset-strip" aria-label="Готовые наборы">
        {presets.map((p) => {
          const Icon = p.icon
          return (
            <Link key={p.id} to={`${HUB}/${p.id}`} className="gen-preset-pill" title={p.description}>
              <Icon aria-hidden="true" />
              {p.title.replace(/ целиком$/, '')}
            </Link>
          )
        })}
      </nav>

      <div className="gen-sec-grid">
        {tree.map((s) => {
          const Icon = s.icon
          // раздел из одной категории («Существа» → «Существа»): без второго уровня, плитка сама ведёт в категорию
          const only = s.cats.length === 1 ? s.cats[0] : null
          const title = (
            <>
              <span className="gen-sec-icon">
                <Icon aria-hidden="true" />
              </span>
              {s.label}
              <small>{s.count}</small>
            </>
          )
          return (
            <article key={s.id} className={`gen-sec-tile${only ? ' is-single' : ''}`}>
              {only ? (
                <Link to={hubUrl(only.id)} className="gen-sec-title gen-sec-link">
                  {title}
                </Link>
              ) : (
                <h2 className="gen-sec-title">{title}</h2>
              )}
              <ul className="gen-sec-cats">
                {only
                  ? only.groups.map((g) => (
                      <li key={g.title}>
                        <Link to={groupUrl(only.id, g)}>
                          <span>{g.title || only.label}</span>
                          {!g.only && <small>{g.count}</small>}
                        </Link>
                      </li>
                    ))
                  : s.cats.map((c) => (
                      <li key={c.id}>
                        <Link to={hubUrl(c.id)}>
                          <span>{c.label}</span>
                          <small>{c.count}</small>
                        </Link>
                      </li>
                    ))}
              </ul>
            </article>
          )
        })}
      </div>
    </div>
  )
}
