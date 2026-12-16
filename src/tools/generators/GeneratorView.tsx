/** Генераторы: страница одного генератора, список вариантов и «Мой список имён». */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Bookmark, Check, ChevronDown, ChevronRight, Copy, Dices, Link2, Loader2, Trash2, X } from 'lucide-react'

import { Corners } from '../../ornaments'
import type { GeneratorMeta, NamegenCatalog } from '../../api/namegen'
import {
  BATCH_SIZE,
  CopiedNote,
  DEFAULT_OPTS,
  GENDERS,
  HistoryList,
  LatinCheck,
  NameFilters,
  NameRows,
  Seg,
  ShortNote,
  clearSaved,
  removeSaved,
  useNameRoll,
  useRollHotkeys,
  useSavedNames,
} from './kit'
import { useCopy } from '../../hooks/useCopy'
import { cardOf, isGroupSet, variantsOf, type VMember, type VSet } from './catalogData'
import type { Fav } from './state'
import { HUB, hubUrl } from './tree'
import { Failed, Pending, ViewHead } from './ui'
import { optsFromLink, shareLink } from './viewLink'

export function GeneratorView({ def, fav, catalog }: { def: GeneratorMeta; fav: Fav; catalog: NamegenCatalog }) {
  const [params, setParams] = useSearchParams()
  const roll = useNameRoll(def.id)
  const { copied, copy } = useCopy()
  const variants = variantsOf(catalog)
  const vset = variants.setOf(def)
  const prevId = useRef<string | null>(null)

  // другой генератор — новый список с нуля; ссылка «Поделиться» задаёт настройки и зерно;
  // другой вариант того же генератора (окрас дракона) — с теми же настройками
  useEffect(() => {
    const prev = prevId.current
    prevId.current = def.id
    const sameSet = !!prev && !!vset?.members.some((m) => m.id === prev)
    const link = optsFromLink(params)
    const fromLink = link.seed != null || !!link.names
    if (link.names) roll.show(link.names.map((text) => ({ text })))
    else roll.reset(fromLink ? link.opts : sameSet ? roll.opts : { ...DEFAULT_OPTS, gender: roll.opts.gender, latin: roll.opts.latin }, link.seed)
    // адрес снова чистый: дальше списки уже свои
    if (fromLink) setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.id])

  const items = roll.items
  useRollHotkeys({
    roll: () => !roll.busy && roll.run(),
    row: (i) => items[i] && copy(items[i].text, `Скопировано: ${items[i].text}`),
  })

  // у варианта (англичане) путь и «похожие» — как у главного генератора набора (люди)
  const head = variants.headOf(def)
  // похожие — из той же категории, своя подгруппа первой
  const similar = variants.visible
    .filter((g) => g.id !== head.id && g.category === head.category)
    .sort((a, b) => Number(b.group === head.group) - Number(a.group === head.group))
    .slice(0, 8)
  const categoryLabel = catalog.categories.find((c) => c.id === head.category)?.label ?? head.category
  const allPinned = roll.pinned.length >= BATCH_SIZE

  return (
    <>
      <ViewHead
        title={vset ? vset.title : def.title}
        id={def.id}
        fav={fav}
        crumbs={[
          { label: categoryLabel, to: hubUrl(head.category) },
          // у генератора-подгруппы («Славянские мифы») подгруппа — он сам
          ...(head.group && !isGroupSet(vset) ? [{ label: head.group, to: hubUrl(head.category, head.group) }] : []),
        ]}
      />

      <div className={`gen-view-layout${vset ? ' has-vars' : ''}`}>
        {vset && <VariantList vset={vset} current={def.id} />}
        <div className="gen-card">
          <div className="gen-opts-row">
            {def.gendered && <Seg value={roll.opts.gender} options={GENDERS} label="Пол" onChange={(gender) => roll.change({ gender })} />}
            <NameFilters roll={roll} />
            {def.family_label && (
              <label className="gen-check">
                <input type="checkbox" checked={roll.opts.family} onChange={(e) => roll.change({ family: e.target.checked })} />
                {def.family_label}
              </label>
            )}
            {def.latin && <LatinCheck roll={roll} />}
          </div>

          {roll.failed && !roll.batch ? (
            <Failed retry={() => roll.run()} />
          ) : !roll.batch ? (
            <Pending text="Придумываем…" />
          ) : (
            <NameRows roll={roll} source={{ id: def.id, title: def.title }} mainTitle="Скопировать" onMain={(n) => copy(n.text, `Скопировано: ${n.text}`)} />
          )}

          <div className="gen-actions">
            <button
              type="button"
              className="it-btn is-main"
              onClick={() => roll.run()}
              disabled={roll.busy || allPinned}
              title={allPinned ? 'Все закреплены' : undefined}
            >
              {roll.busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Ещё
              {roll.pinned.length > 0 && <small className="gen-pinned-count">закреплено {roll.pinned.length}</small>}
            </button>
            <button type="button" className="it-btn" disabled={!items.length} onClick={() => copy(items.map((n) => n.text).join('\n'), 'Все скопированы')}>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать все
            </button>
            <button
              type="button"
              className="it-btn"
              disabled={!items.length}
              onClick={() => copy(shareLink(def.id, roll), 'Ссылка на этот список скопирована')}
              title="Ссылка откроет этот же список"
            >
              <Link2 aria-hidden="true" /> Ссылка
            </button>
          </div>
          <CopiedNote text={roll.failed && roll.batch ? 'Не удалось связаться с сервером — попробуйте ещё раз' : copied} />
          <ShortNote roll={roll} />
        </div>

        <aside className="gen-view-side">
          <SavedAside />
          <HistoryList
            items={roll.history}
            label={(b) =>
              `${b.items
                .slice(0, 3)
                .map((n) => n.text)
                .join(', ')}…`
            }
            onPick={roll.pickHistory}
          />
          {similar.length > 0 && (
            <section className="gen-similar">
              <h3 className="gen-history-title">Похожие генераторы</h3>
              <ul>
                {similar.map((g) => (
                  <li key={g.id}>
                    <Link to={`${HUB}/${g.id}`}>
                      {cardOf(catalog, g).title} <ChevronRight aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </>
  )
}

/** Варианты набора списком; у людей — по краям света, открыт край текущего. На узком экране — выпадающий список */
export function VariantList({ vset, current }: { vset: VSet; current: string }) {
  const navigate = useNavigate()
  const groups = useMemo(() => {
    const out = new Map<string, VMember[]>()
    for (const m of vset.members) {
      const title = m.group ?? ''
      out.set(title, [...(out.get(title) ?? []), m])
    }
    return [...out].map(([title, members]) => ({ title, members }))
  }, [vset])
  const currentGroup = vset.members.find((m) => m.id === current)?.group ?? ''
  const [open, setOpen] = useState(() => new Set([currentGroup]))
  useEffect(() => setOpen((o) => (o.has(currentGroup) ? o : new Set(o).add(currentGroup))), [currentGroup])
  const toggle = (t: string) =>
    setOpen((o) => {
      const n = new Set(o)
      if (n.has(t)) n.delete(t)
      else n.add(t)
      return n
    })
  const go = (id: string) => navigate(`${HUB}/${id}`, { replace: true, state: { keepScroll: true } })
  const rows = (list: VMember[]) => (
    <ul>
      {list.map((m) => (
        <li key={m.id}>
          <Link
            to={`${HUB}/${m.id}`}
            replace
            state={{ keepScroll: true }}
            className={m.id === current ? 'is-on' : undefined}
            aria-current={m.id === current ? 'page' : undefined}
          >
            {m.label}
          </Link>
        </li>
      ))}
    </ul>
  )
  return (
    <nav className="gen-vars" aria-label={vset.label}>
      <select className="gen-vars-select" value={current} onChange={(e) => go(e.target.value)} aria-label={vset.label}>
        {groups.map((g) =>
          g.title ? (
            <optgroup key={g.title} label={g.title}>
              {g.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </optgroup>
          ) : (
            g.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))
          ),
        )}
      </select>
      <div className="gen-vars-list">
        {groups.map((g) =>
          g.title ? (
            <div key={g.title} className="gen-vars-group">
              <button type="button" className="gen-vars-head" aria-expanded={open.has(g.title)} onClick={() => toggle(g.title)}>
                {g.title}
                <small>{g.members.length}</small>
                <ChevronDown aria-hidden="true" />
              </button>
              {open.has(g.title) && rows(g.members)}
            </div>
          ) : (
            <div key="" className="gen-vars-group">
              {rows(g.members)}
            </div>
          ),
        )}
      </div>
    </nav>
  )
}

/** Последние отложенные имена сбоку от генератора */
export function SavedAside() {
  const list = useSavedNames()
  const { copied, copy } = useCopy()
  if (!list.length) return null
  return (
    <section className="gen-saved-side">
      <h3 className="gen-history-title">
        <Bookmark aria-hidden="true" /> Мой список
        <Link to={hubUrl('saved')} className="gen-saved-all">
          все {list.length} <ChevronRight aria-hidden="true" />
        </Link>
      </h3>
      <ul>
        {list.slice(0, 5).map((n) => (
          <li key={n.text}>
            <button
              type="button"
              className="gen-history-item"
              onClick={() => copy(n.text, `Скопировано: ${n.text}`)}
              title={`Из «${n.genTitle}». Нажмите — скопировать`}
            >
              {n.text}
            </button>
          </li>
        ))}
      </ul>
      {copied && <span className="it-added gen-saved-copied">{copied}</span>}
    </section>
  )
}

/** «Мой список имён» целиком: что отложено, из какого генератора, копирование и удаление */
export function SavedView() {
  const list = useSavedNames()
  const { copied, copy } = useCopy()
  const [sure, setSure] = useState(false)
  return (
    <div className="gen-body">
      <h1 className="gen-cat-title">
        <Bookmark aria-hidden="true" /> Мой список имён
      </h1>
      {list.length ? (
        <>
          <ul className="gen-saved">
            {list.map((n) => (
              <li key={n.text}>
                <button type="button" className="gen-name" onClick={() => copy(n.text, `Скопировано: ${n.text}`)} title="Скопировать">
                  <span className="gen-name-given">{n.text}</span>
                </button>
                <Link to={`${HUB}/${n.gen}`} className="gen-saved-from" title="Открыть генератор">
                  {n.genTitle}
                </Link>
                <button type="button" className="gen-act" onClick={() => removeSaved(n.text)} title="Убрать из списка" aria-label={`Убрать «${n.text}»`}>
                  <X aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <div className="gen-actions">
            <button type="button" className="it-btn" onClick={() => copy(list.map((n) => n.text).join('\n'), 'Весь список скопирован')}>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать все
            </button>
            <button
              type="button"
              className="it-btn"
              onClick={() => {
                if (!sure) return setSure(true)
                clearSaved()
                setSure(false)
              }}
              onBlur={() => setSure(false)}
            >
              <Trash2 aria-hidden="true" /> {sure ? 'Точно очистить?' : 'Очистить'}
            </button>
            <span className="it-note gen-actions-note">Список хранится в этом браузере.</span>
          </div>
          <CopiedNote text={copied} />
        </>
      ) : (
        <div className="it-empty vt-panel">
          <Corners size={16} gold />
          <Bookmark aria-hidden="true" />
          <p>Пока пусто. В любом генераторе отмечайте понравившееся имя значком закладки — оно попадёт сюда.</p>
        </div>
      )}
    </div>
  )
}
