/**
 * Ширма мастера во весь стол: четыре створки, как у бумажной ширмы.
 * Отряд (хиты, КД, пассивные навыки, тайные проверки за всех, бюджет боя) — живой;
 * остальное — справочник на одну строку: действия, укрытие, состояния, сложности,
 * урон ловушек под уровень отряда, предметы, путешествие. Плюс имена и часы.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Check, Dices, Search, X } from 'lucide-react'
import { getNamegenCatalog, searchGenerators, type GeneratorMeta, type NamegenCatalog } from '../../../api/namegen'
import { useNameRoll } from '../../../tools/generators/kit'
import { CONDITION_ORDER, conditionText, exhaustionText, type Edition } from '../../../rules/conditionInfo'
import { effectLabel } from '../../../rules/codes'
import { formatXp, partyThresholds } from '../../gm/encounter'
import { partyBudgets2024 } from '../../../tools/encounterRules'
import { NewClock } from '../../Clocks'
import { useRoom } from '../../RoomProvider'
import { rollInRoom } from '../../roomsApi'
import type { CharacterCard, DiceRollEvent } from '../../../types/rooms'
import { cardRatio, hpTone } from '../parts'
import { Panel } from '../Panel'
import { COVER, DAMAGE_TIERS, DCS, OBJECT_AC, OBJECT_HP, SEVERITY, actionsOf, miscOf, tierOf, travelOf, type Row } from './screenRules'
import { useDelayedEffect } from '../../../hooks/useDelayedEffect'
import { readString, writeString } from '../../../lib/storage'
import { copyText } from '../../../lib/clipboard'

const EDITION_KEY = 'vantage-screen-edition'

/* ---------- отряд ---------- */

type Passive = 'passive_perception' | 'passive_insight' | 'passive_investigation'
const CHECKS: { key: Passive; label: string; short: string }[] = [
  { key: 'passive_perception', label: 'Внимательность', short: 'Вним' },
  { key: 'passive_insight', label: 'Проницательность', short: 'Прон' },
  { key: 'passive_investigation', label: 'Анализ', short: 'Анал' },
]

interface Secret {
  check: string
  by: Record<string, { total: number; nat: number } | 'err'>
}

const natOf = (r: DiceRollEvent) => r.dice.find((d) => d.sides === 20)?.rolls[0] ?? 0
const signed = (n: number) => (n >= 0 ? `+${n}` : String(n))

function Party({ edition }: { edition: Edition }) {
  const { data, roomId } = useRoom()
  const heroes = data?.characters ?? []
  const [secret, setSecret] = useState<Secret | null>(null)

  /** тайная проверка за всех: к20 + (пассивное − 10), видит только мастер */
  const rollAll = async (check: (typeof CHECKS)[number]) => {
    setSecret({ check: check.label, by: {} })
    await Promise.all(
      heroes.map(async (c) => {
        const mod = (c[check.key] ?? 10) - 10
        try {
          const r = await rollInRoom(roomId, {
            expression: `1d20${signed(mod)}`,
            label: `${check.label} (тайно)`,
            visibility: 'blind',
            character_id: c.id,
            kind: 'check',
          })
          setSecret((s) => (s && s.check === check.label ? { ...s, by: { ...s.by, [c.id]: { total: r.total, nat: natOf(r) } } } : s))
        } catch {
          setSecret((s) => (s && s.check === check.label ? { ...s, by: { ...s.by, [c.id]: 'err' } } : s))
        }
      }),
    )
  }

  if (heroes.length === 0) return <p className="tp-empty">В комнате пока нет героев</p>
  return (
    <>
      <table className="tp-party">
        <thead>
          <tr>
            <th scope="col">Герой</th>
            <th scope="col">Хиты</th>
            <th scope="col">КД</th>
            {CHECKS.map((c) => (
              <th key={c.key} scope="col" title={`Пассивная ${c.label}`}>
                {c.short}
              </th>
            ))}
            {secret && (
              <th scope="col" className="is-secret" title={`${secret.check}, тайный бросок`}>
                {CHECKS.find((c) => c.label === secret.check)?.short}
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {heroes.map((c) => (
            <HeroRow key={c.id} c={c} edition={edition} secret={secret ? (secret.by[c.id] ?? null) : undefined} />
          ))}
        </tbody>
      </table>
      <div className="tp-secret">
        <span>Тайно за всех</span>
        {CHECKS.map((c) => (
          <button key={c.key} type="button" className={secret?.check === c.label ? 'is-on' : ''} onClick={() => void rollAll(c)}>
            {c.label}
          </button>
        ))}
      </div>
    </>
  )
}

function HeroRow({ c, edition, secret }: { c: CharacterCard; edition: Edition; secret?: { total: number; nat: number } | 'err' | null }) {
  const codes = c.effect_codes ?? []
  return (
    <tr className={`is-${hpTone(cardRatio(c))}`}>
      <th scope="row">
        <b>{c.name}</b>
        {c.level > 0 && <small>{c.level} ур.</small>}
        {c.effects.length > 0 && (
          <i>
            {c.effects.map((e, i) => (
              <span key={`${e}-${i}`} title={codes[i] ? conditionText(codes[i]!, edition) || undefined : undefined}>
                {i > 0 && ', '}
                {e}
              </span>
            ))}
          </i>
        )}
      </th>
      <td className="tp-hp">
        {c.hp.current}
        <small>/{c.hp.max}</small>
        {c.hp.temp > 0 && <em>+{c.hp.temp}</em>}
      </td>
      <td>{c.ac}</td>
      <td>{c.passive_perception ?? '—'}</td>
      <td>{c.passive_insight ?? '—'}</td>
      <td>{c.passive_investigation ?? '—'}</td>
      {secret !== undefined && (
        <td className={`tp-roll${secret && secret !== 'err' ? (secret.nat === 20 ? ' is-crit' : secret.nat === 1 ? ' is-fumble' : '') : ''}`}>
          {secret === null ? '…' : secret === 'err' ? '×' : secret.total}
        </td>
      )}
    </tr>
  )
}

function Budget({ edition }: { edition: Edition }) {
  const { data } = useRoom()
  const levels = (data?.characters ?? []).map((c) => c.level || 1)
  if (levels.length === 0) return null
  const rows: Row[] =
    edition === '2024'
      ? (() => {
          const b = partyBudgets2024(levels)
          return [
            ['Низкая', formatXp(b.low)],
            ['Умеренная', formatXp(b.moderate)],
            ['Высокая', formatXp(b.high)],
          ]
        })()
      : (() => {
          const t = partyThresholds(levels)
          return [
            ['Лёгкая', formatXp(t.easy)],
            ['Средняя', formatXp(t.medium)],
            ['Трудная', formatXp(t.hard)],
            ['Смертельная', formatXp(t.deadly)],
            ['На день', formatXp(t.day)],
          ]
        })()
  return <Pairs rows={rows} num />
}

/* ---------- справочник ---------- */

function Pairs({ rows, num = false }: { rows: Row[]; num?: boolean }) {
  return (
    <dl className={`tp-pairs${num ? ' is-num' : ''}`}>
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Conditions({ edition }: { edition: Edition }) {
  return (
    <>
      <Pairs rows={CONDITION_ORDER.map((code) => [effectLabel(code), conditionText(code, edition)])} />
      <table className="tp-grid tp-exh">
        <tbody>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <tr key={n}>
              <th scope="row">Истощение {n}</th>
              <td>{exhaustionText(n, edition).replace(/ Продолжительный отдых снимает один уровень\.$/, '')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

/** к10 урона ловушки: нажатие бросает тайно, итог виден в ячейке */
function DamageDie({ dice, label }: { dice: string; label: string }) {
  const { roomId } = useRoom()
  const [total, setTotal] = useState<number | null>(null)
  return (
    <button
      type="button"
      className="tp-die"
      title="Бросить тайно"
      onClick={() =>
        void rollInRoom(roomId, { expression: dice, label, visibility: 'blind' }).then(
          (r) => setTotal(r.total),
          () => setTotal(null),
        )
      }
    >
      {dice}
      {total != null && <b>{total}</b>}
    </button>
  )
}

function Hazards() {
  const { data } = useRoom()
  const levels = (data?.characters ?? []).map((c) => c.level || 1)
  const avg = levels.length ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length) : 0
  const here = avg ? tierOf(avg) : -1
  return (
    <table className="tp-grid tp-dmg">
      <thead>
        <tr>
          <th scope="col">Уровень</th>
          {SEVERITY.map((s) => (
            <th key={s.label} scope="col">
              {s.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {DAMAGE_TIERS.map((t, i) => (
          <tr key={t.levels[0]} className={i === here ? 'is-here' : ''}>
            <th scope="row">
              {t.levels[0]}–{t.levels[1]}
            </th>
            {t.dice.map((d, j) => (
              <td key={d}>
                <DamageDie dice={d} label={`${SEVERITY[j].label}: урон`} />
              </td>
            ))}
          </tr>
        ))}
        <tr className="is-foot">
          <th scope="row">Сл</th>
          {SEVERITY.map((s) => (
            <td key={s.label}>{s.dc}</td>
          ))}
        </tr>
        <tr className="is-foot">
          <th scope="row">Атака</th>
          {SEVERITY.map((s) => (
            <td key={s.label}>{s.attack}</td>
          ))}
        </tr>
      </tbody>
    </table>
  )
}

function Objects() {
  return (
    <>
      <Pairs rows={OBJECT_AC} num />
      <table className="tp-grid">
        <thead>
          <tr>
            <th scope="col">Хиты</th>
            <th scope="col">Хрупкий</th>
            <th scope="col">Прочный</th>
          </tr>
        </thead>
        <tbody>
          {OBJECT_HP.map(([size, a, b]) => (
            <tr key={size}>
              <th scope="row">{size}</th>
              <td>{a}</td>
              <td>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function Travel({ edition }: { edition: Edition }) {
  return (
    <table className="tp-grid tp-travel">
      <thead>
        <tr>
          <th scope="col">Темп</th>
          <th scope="col">Час</th>
          <th scope="col">День</th>
          <th scope="col" />
        </tr>
      </thead>
      <tbody>
        {travelOf(edition).map(([pace, hour, day, note]) => (
          <tr key={pace}>
            <th scope="row">{pace}</th>
            <td>{hour}</td>
            <td>{day}</td>
            <td className="is-note">{note}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/* ---------- имена на лету ---------- */

const GEN_KEY = 'vantage-screen-namegen'

function useCatalog(): NamegenCatalog | null {
  const [c, setC] = useState<NamegenCatalog | null>(null)
  useEffect(() => {
    let alive = true
    getNamegenCatalog().then(
      (x) => alive && setC(x),
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [])
  return c
}

function Names() {
  const catalog = useCatalog()
  const [genId, setGenId] = useState<string | null>(() => readString(GEN_KEY))
  const [q, setQ] = useState('')
  const [found, setFound] = useState<string[] | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const byId = useMemo(() => new Map((catalog?.generators ?? []).map((g) => [g.id, g])), [catalog])
  // по умолчанию — первый генератор людей с полом
  const gen: GeneratorMeta | null = (genId && byId.get(genId)) || catalog?.generators.find((g) => g.category === 'races' && g.gendered) || null
  const roll = useNameRoll(gen?.id ?? null)
  const { reset } = roll

  useEffect(() => {
    if (gen) reset()
    // новый генератор — новый список
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gen?.id])

  useEffect(() => {
    if (!q.trim()) setFound(null)
  }, [q])
  useDelayedEffect(220, [q], () => {
    const s = q.trim()
    if (!s) return
    const ctl = new AbortController()
    searchGenerators(s, ctl.signal).then(setFound, () => undefined)
    return () => ctl.abort()
  })

  const pick = (id: string) => {
    setGenId(id)
    writeString(GEN_KEY, id)
    setQ('')
  }
  const copy = (text: string) => {
    void copyText(text)
    setCopied(text)
    window.setTimeout(() => setCopied((c) => (c === text ? null : c)), 1200)
  }
  const options = (found ?? [])
    .map((id) => byId.get(id))
    .filter((g): g is GeneratorMeta => !!g)
    .slice(0, 8)

  return (
    <div className="tp-names">
      <div className="tp-names-head">
        <label className="tp-search">
          <Search aria-hidden="true" />
          <input value={q} placeholder={gen?.title ?? 'Генератор'} onChange={(e) => setQ(e.target.value)} aria-label="Какие имена" />
          {q && (
            <button type="button" onClick={() => setQ('')} aria-label="Очистить">
              <X aria-hidden="true" />
            </button>
          )}
        </label>
        <button type="button" className="tp-iconbtn" onClick={() => roll.run()} disabled={!gen || roll.busy} aria-label="Ещё имена" title="Ещё">
          <Dices aria-hidden="true" />
        </button>
      </div>
      {q.trim() && (
        <ul className="tp-list">
          {options.map((g) => (
            <li key={g.id}>
              <button type="button" className="tp-row" onClick={() => pick(g.id)}>
                {g.title}
              </button>
            </li>
          ))}
          {found && options.length === 0 && <li className="tp-empty">Ничего не нашли</li>}
        </ul>
      )}
      {!q.trim() && (
        <ul className={`tp-names-list${roll.busy ? ' is-busy' : ''}`}>
          {roll.items.map((n, i) => (
            <li key={`${n.text}-${i}`}>
              <button type="button" onClick={() => copy(n.text)} title="Скопировать">
                <span>{n.text}</span>
                {copied === n.text && <Check aria-label="скопировано" />}
              </button>
            </li>
          ))}
          {roll.failed && <li className="tb-err">Имена не пришли</li>}
        </ul>
      )}
    </div>
  )
}

/* ---------- ширма ---------- */

function Leaf({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="tp-leafsec">
      <h3 className="tp-sub">{title}</h3>
      {children}
    </section>
  )
}

export function ScreenPanel({ onClose }: { onClose: () => void }) {
  const { data } = useRoom()
  const inCombat = !!data?.combat && data.combat.status !== 'ended'
  const [edition, setEdition] = useState<Edition>(() => (readString(EDITION_KEY) === '2014' ? '2014' : '2024'))
  const pick = (e: Edition) => {
    setEdition(e)
    writeString(EDITION_KEY, e)
  }
  return (
    <Panel
      side="left"
      title="Ширма"
      onClose={onClose}
      className="is-screen"
      tools={
        <nav className="tp-tabs tp-edition" aria-label="Редакция правил">
          {(['2014', '2024'] as const).map((e) => (
            <button key={e} type="button" className={edition === e ? 'is-on' : ''} aria-pressed={edition === e} onClick={() => pick(e)}>
              {e}
            </button>
          ))}
        </nav>
      }
    >
      <div className="tp-screen">
        <div className="tp-leaf">
          <Leaf title="Отряд">
            <Party edition={edition} />
          </Leaf>
          <Leaf title="Бюджет боя, опыт">
            <Budget edition={edition} />
          </Leaf>
          <Leaf title="Часы">
            <NewClock inline inCombat={inCombat} onClose={() => undefined} />
          </Leaf>
          <Leaf title="Имена">
            <Names />
          </Leaf>
        </div>
        <div className="tp-leaf">
          <Leaf title="Действия">
            <Pairs rows={actionsOf(edition)} />
          </Leaf>
          <Leaf title="Укрытие">
            <Pairs rows={COVER} />
          </Leaf>
          <Leaf title="Мелочи">
            <Pairs rows={miscOf(edition)} />
          </Leaf>
        </div>
        <div className="tp-leaf">
          <Leaf title="Состояния">
            <Conditions edition={edition} />
          </Leaf>
        </div>
        <div className="tp-leaf">
          <Leaf title="Сложность проверки">
            <Pairs rows={DCS.map(([dc, label]) => [label, String(dc)])} num />
          </Leaf>
          <Leaf title="Ловушки и бедствия">
            <Hazards />
          </Leaf>
          <Leaf title="Предметы, КД">
            <Objects />
          </Leaf>
          <Leaf title="Путешествие">
            <Travel edition={edition} />
          </Leaf>
        </div>
      </div>
    </Panel>
  )
}
