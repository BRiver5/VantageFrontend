/** Генераторы: список инструментов слева с поиском; на узком экране — один выпадающий список. */
import { useMemo, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Amphora,
  Beer,
  Bookmark,
  BookOpen,
  Briefcase,
  Castle,
  Church,
  Flag,
  House,
  Leaf,
  Map,
  Mountain,
  PawPrint,
  Rocket,
  Sailboat,
  Search,
  Signature,
  Star,
  Store,
  Sword,
  UserRound,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react'

import type { NamegenCatalog } from '../../api/namegen'
import { Button, CloseButton, IconButton, Select, TextField } from '../../ui/kit'
import { useSavedNames } from './kit'
import { useKept } from './rolls'
import { lastIn, titleOf, useSearch, type Fav } from './state'
import { genHref, placeOf, startOf, toolsLike, toolsOf, type Tool } from './tools'

const FOUND_MAX = 24

const ICONS: Record<string, LucideIcon> = {
  npc: UserRound,
  names: Signature,
  roles: Briefcase,
  groups: Flag,
  settlement: Castle,
  tavern: Beer,
  shop: Store,
  building: House,
  land: Mountain,
  hook: Map,
  item: Sword,
  magic: WandSparkles,
  ship: Sailboat,
  creature: PawPrint,
  faith: Church,
  myth: BookOpen,
  nature: Leaf,
  life: Amphora,
  scifi: Rocket,
}
function ToolIcon({ tool }: { tool?: string }) {
  const Icon = ICONS[tool ?? ''] ?? Star
  return <Icon aria-hidden="true" />
}

interface Row {
  id: string
  label: string
  hint?: string
  /** чей значок */
  tool?: string
}

/** Найденное: сначала сами инструменты, дальше — их виды и варианты в порядке сервера */
function useFound(catalog: NamegenCatalog, query: string): { rows: Row[] | null; busy: boolean } {
  const { ids, busy } = useSearch(query)
  const rows = useMemo(() => {
    if (!query.trim()) return null
    const tools = toolsLike(toolsOf(catalog), query).map((t): Row => ({ id: startOf(t), label: t.label, tool: t.id }))
    const taken = new Set(tools.map((r) => r.id))
    const gens = (ids ?? []).flatMap((id): Row[] => {
      const place = placeOf(catalog, id)
      return place?.gen && !taken.has(id) ? [{ id, label: place.gen.title, hint: place.tool.label, tool: place.tool.id }] : []
    })
    return [...tools, ...gens].slice(0, FOUND_MAX)
  }, [catalog, query, ids])
  return { rows, busy }
}

interface RailProps {
  catalog: NamegenCatalog
  /** открытый генератор и его инструмент */
  id: string
  tool?: Tool
  fav: Fav
  query: string
  onQuery: (q: string) => void
  onSaved: () => void
}

export function Rail({ catalog, id, tool, fav, query, onQuery, onSaved }: RailProps) {
  const navigate = useNavigate()
  const tools = toolsOf(catalog)
  const saved = useSavedNames().length + useKept().length
  const { rows, busy } = useFound(catalog, query)
  const sections = [...new Set(tools.map((t) => t.section))]
  const favs = fav.favs.flatMap((f): Row[] => {
    const place = placeOf(catalog, f)
    const label = titleOf(place)
    return label ? [{ id: f, label, tool: place?.tool.id }] : []
  })
  const hrefOf = (t: Tool) => genHref(lastIn(catalog, t) ?? startOf(t))
  const link = (r: Row, on: boolean) => (
    <li key={r.id}>
      <Link to={genHref(r.id)} className={on ? 'is-on' : undefined} aria-current={on ? 'page' : undefined} onClick={() => onQuery('')}>
        <ToolIcon tool={r.tool} />
        <span>
          {r.label}
          {r.hint && <small>{r.hint}</small>}
        </span>
      </Link>
    </li>
  )
  const section = (name: string, items: ReactNode) => (
    <section key={name} aria-label={name}>
      <h2>{name}</h2>
      <ul>{items}</ul>
    </section>
  )

  return (
    <nav className="gen-rail" aria-label="Генераторы">
      <TextField
        look="plain"
        size="sm"
        className="gen-rail-find"
        icon={<Search aria-hidden="true" />}
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onQuery('')
          if (e.key !== 'Enter' || !rows?.length || busy) return
          navigate(genHref(rows[0].id))
          onQuery('')
        }}
        placeholder="Найти"
        aria-label="Найти генератор"
        end={query && <CloseButton size="sm" label="Очистить поиск" onClick={() => onQuery('')} />}
      />
      <div className="gen-rail-list" aria-busy={busy}>
        {rows ? (
          rows.length ? (
            <ul>{rows.map((r) => link(r, r.id === id))}</ul>
          ) : (
            !busy && <p className="gen-short">Ничего не нашлось</p>
          )
        ) : (
          <>
            {favs.length > 0 &&
              section(
                'Избранное',
                favs.map((r) => link(r, false)),
              )}
            {sections.map((s) =>
              section(
                s,
                tools
                  .filter((t) => t.section === s)
                  .map((t) => (
                    <li key={t.id}>
                      <Link to={hrefOf(t)} className={t === tool ? 'is-on' : undefined} aria-current={t === tool ? 'page' : undefined}>
                        <ToolIcon tool={t.id} />
                        <span>{t.label}</span>
                      </Link>
                    </li>
                  )),
              ),
            )}
          </>
        )}
      </div>
      {saved > 0 && (
        <Button variant="bare" className="gen-rail-saved" onClick={onSaved}>
          <Bookmark aria-hidden="true" /> Отложенные {saved}
        </Button>
      )}

      <div className="gen-rail-narrow">
        <Select
          label="Генератор"
          value={query ? id : (tool?.id ?? '')}
          placeholder="Генераторы"
          searchable
          onSearch={onQuery}
          empty={busy ? 'Ищем…' : 'Ничего не нашлось'}
          options={
            rows
              ? rows.map((r) => ({ value: r.id, label: r.hint ? `${r.label} · ${r.hint}` : r.label }))
              : [
                  ...favs.map((r) => ({ value: `fav:${r.id}`, label: r.label, group: 'Избранное' })),
                  ...tools.map((t) => ({ value: t.id, label: t.label, group: t.section })),
                ]
          }
          onChange={(v) => {
            const picked = rows ? undefined : tools.find((t) => t.id === v)
            onQuery('')
            navigate(picked ? hrefOf(picked) : genHref(v.replace(/^fav:/, '')))
          }}
        />
        {saved > 0 && (
          <IconButton label={`Отложенные: ${saved}`} onClick={onSaved}>
            <Bookmark aria-hidden="true" />
          </IconButton>
        )}
      </div>
    </nav>
  )
}
