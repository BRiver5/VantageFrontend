/**
 * Лист набора: имя и описание — крупно и без подписей; остальное — таблицей «подпись — значение».
 * Замок и кубик каждой строки стоят одной колонкой справа: закреплённое переживает «Ещё», кубик меняет одну строку.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Dices, EyeOff, Loader2, Lock, LockOpen, Swords } from 'lucide-react'

import { request } from '../../api/http'
import type { SetField } from '../../api/namegen'
import { personRef, refQuery } from '../../npc/npcRef'
import { PersonFace } from '../../npc/PersonFace'
import { IconButton } from '../../ui/kit'
import { buttonClass } from '../../ui/kit/buttonClass'
import { cx } from '../../ui/kit/cx'
import { GoodsList } from './GoodsList'
import type { Rolled, SetRolls } from './rolls'
import { NO_THEME, goodsSource, setValueText } from './setLinks'
import { HIDDEN, SPOKEN, placeAsSet, readSheet, whoIs } from './sheet'
import { genHref } from './tools'

interface SheetProps {
  r: Rolled
  rolls: SetRolls
  /** портрет НИП и то, что под ним */
  pic?: ReactNode
  /** действия с набором целиком */
  acts: ReactNode
}

export function SetSheet({ r, rolls, pic, acts }: SheetProps) {
  const { set } = r
  const { busy, locked } = rolls
  const s = readSheet(set)

  const tools = (f: SetField) => {
    const on = locked.has(f.key)
    const what = f.label.toLowerCase()
    return (
      <span className="gen-fld-tools">
        <IconButton
          shape="bare"
          on={on}
          label={on ? `Отпустить: ${what}` : `Закрепить: ${what}`}
          title={on ? 'Отпустить' : 'Закрепить'}
          onClick={() => rolls.lock(f.key)}
        >
          {on ? <Lock aria-hidden="true" /> : <LockOpen aria-hidden="true" />}
        </IconButton>
        <IconButton shape="bare" disabled={!!busy || on} label={`Перебросить: ${what}`} title="Перебросить" onClick={() => rolls.reroll(f.key)}>
          {busy === f.key ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />}
        </IconButton>
      </span>
    )
  }
  const text = (f: SetField) => (SPOKEN.includes(f.key) ? `«${setValueText(f.value)}»` : setValueText(f.value))
  /** строка с подписью: значение появляется заново при каждой смене */
  const fld = (f: SetField, body: ReactNode) => (
    <div key={f.key} className={cx('gen-fld', locked.has(f.key) && 'is-locked')}>
      <h3>
        {HIDDEN.includes(f.key) && (
          <span title="Знает только мастер">
            <EyeOff aria-label="Знает только мастер" />
          </span>
        )}
        {f.label}
      </h3>
      <div key={JSON.stringify(f.value)} className="gen-fld-val">
        {body}
      </div>
      {tools(f)}
    </div>
  )
  /** люди поля по строкам: лицо, имя, кем приходится */
  const people = (f: SetField) => {
    const lines = Array.isArray(f.value) ? f.value : [f.value]
    return fld(
      f,
      <ul className="gen-people">
        {lines.map((line, i) => {
          const person = f.persons?.find((p) => (p.line ?? 0) === i)
          const [name, role] = whoIs(line, f.label)
          return (
            <li key={line}>
              {person && <PersonFace person={person} npc={personRef(person, set.theme)} size={lines.length > 1 ? 'sm' : 'md'} />}
              <span>
                <b>{name}</b>
                {role !== f.label && <small>{role}</small>}
              </span>
            </li>
          )
        })}
      </ul>,
    )
  }
  const fact = (f: SetField) =>
    f.persons?.length
      ? people(f)
      : fld(
          f,
          f.items && Array.isArray(f.value) ? (
            <GoodsList values={f.value} items={f.items} source={goodsSource(set)} />
          ) : Array.isArray(f.value) ? (
            <ul className="gen-list">
              {f.value.map((line) => {
                const [name, what] = whoIs(line, '')
                const to = placeAsSet(line)
                return (
                  <li key={line}>
                    <span>
                      <b>{name}</b>
                      {what && <small>{what}</small>}
                    </span>
                    {to && (
                      <Link
                        className={buttonClass({ variant: 'bare' })}
                        to={`${genHref(to.kind)}?${refQuery({ theme: set.theme ?? NO_THEME, fixed: { name: to.name } })}`}
                        title={to.kind === 'tavern' ? 'Создать эту таверну' : 'Создать эту лавку'}
                      >
                        <ArrowUpRight aria-hidden="true" /> {to.kind === 'tavern' ? 'Таверна' : 'Лавка'}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p>{text(f)}</p>
          ),
        )

  return (
    <article className={cx('gen-card', `is-${set.kind}`, busy === 'all' && 'is-busy')} aria-busy={!!busy}>
      {pic && <div className="gen-card-pic">{pic}</div>}
      <div className="gen-card-body">
        <header className={cx('gen-card-head', s.head && locked.has(s.head.key) && 'is-locked')}>
          {/* заголовок-фраза (задача зацепки) — обычным шрифтом: капителью её тяжело читать */}
          <h2 key={s.title} className={set.title_field !== 'name' ? 'is-text' : s.title.length > 44 ? 'is-long' : undefined}>
            {s.title}
          </h2>
          {s.head && tools(s.head)}
          {s.place && <p className="gen-card-place">{s.place}</p>}
          {s.lead && (
            <>
              <p
                key={setValueText(s.lead.value)}
                className={cx('gen-card-lead', SPOKEN.includes(s.lead.key) && 'is-spoken', locked.has(s.lead.key) && 'is-locked')}
              >
                {text(s.lead)}
              </p>
              {tools(s.lead)}
            </>
          )}
        </header>
        <div className="gen-rows">{[...s.sub, ...s.cast, ...s.facts].map(fact)}</div>
      </div>
      <footer className="gen-card-acts">{acts}</footer>
    </article>
  )
}

/* ---------- статблок ---------- */

interface Stat {
  id: string
  name: string
  ac: number
  hp: number
}
const stats = new Map<string, Promise<Stat | null>>()

/** Статблок НИП: сервер называет подходящее существо, бестиарий находит его по этому имени */
function useStat(slug?: string | null): Stat | null {
  const [found, setFound] = useState<{ slug: string; stat: Stat | null } | null>(null)
  useEffect(() => {
    if (!slug) return
    let live = true
    if (!stats.has(slug))
      stats.set(
        slug,
        request<{ items: Stat[] }>(`/creatures?skip=0&limit=1&q=${encodeURIComponent(slug)}`).then(
          (x) => x.items[0] ?? null,
          () => null,
        ),
      )
    void stats.get(slug)!.then((stat) => live && setFound({ slug, stat }))
    return () => {
      live = false
    }
  }, [slug])
  return found && found.slug === slug ? found.stat : null
}

export function StatLink({ slug }: { slug?: string | null }) {
  const stat = useStat(slug)
  if (!stat) return null
  return (
    <Link className={cx(buttonClass({ variant: 'bare' }), 'gen-stat')} to={`/bestiary/${stat.id}`} target="_blank" rel="noopener" title="Открыть статблок">
      <Swords aria-hidden="true" />
      <span>
        <b>{stat.name}</b>
        <small>
          КД {stat.ac} · хиты {stat.hp}
        </small>
      </span>
    </Link>
  )
}
