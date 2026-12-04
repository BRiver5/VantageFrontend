/**
 * Сложность боя: партия героев против выбранных монстров по правилам
 * Руководства мастера 2014 или 2024. Всё живёт в браузере (localStorage).
 */
import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Minus, Plus, Scale, Skull, Swords, Trash2, UsersRound, X } from 'lucide-react'
import { formatCR, imageVariant, realImage, splitTitle, type Creature } from '../api'
import { Img } from '../media'
import { Corners } from '../ornaments'
import { useGlobalEdition } from '../editions/useEdition'
import type { Edition } from '../editions/edition'
import { formatXp, xpForCr } from '../rooms/gm/encounter'
import { CreaturePicker } from './CreaturePicker'
import { addToTracker, statblockHref } from './trackerBridge'
import { rateMeter, type EncounterMeter } from './encounterRules'

const STORAGE_KEY = 'vantage.encounter.v1'
const MAX_COUNT = 99

interface PartyRow {
  id: string
  count: number
  level: number
}

interface MonsterEntry {
  creature: Creature
  count: number
}

interface Saved {
  party: PartyRow[]
  monsters: MonsterEntry[]
}

const newId = () => Math.random().toString(36).slice(2, 10)
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n) || lo))
const defaultParty = (): PartyRow[] => [{ id: newId(), count: 4, level: 3 }]

function load(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Saved> | null
    if (!raw || typeof raw !== 'object') return { party: defaultParty(), monsters: [] }
    const party = Array.isArray(raw.party)
      ? raw.party
          .filter((r) => r && typeof r === 'object')
          .map((r) => ({ id: typeof r.id === 'string' ? r.id : newId(), count: clamp(r.count, 1, 20), level: clamp(r.level, 1, 20) }))
      : defaultParty()
    const monsters = Array.isArray(raw.monsters)
      ? raw.monsters
          .filter((m) => m && typeof m === 'object' && m.creature && typeof m.creature.id === 'string')
          .map((m) => ({ creature: m.creature, count: clamp(m.count, 1, MAX_COUNT) }))
      : []
    return { party, monsters }
  } catch {
    return { party: defaultParty(), monsters: [] }
  }
}

const heroesWord = (n: number) => {
  const d = n % 10
  const h = n % 100
  if (d === 1 && h !== 11) return 'герой'
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return 'героя'
  return 'героев'
}

const pct = (n: number, max: number) => `${Math.max(0, Math.min(100, (n / max) * 100))}%`

export default function EncounterPage() {
  const [globalEdition] = useGlobalEdition()
  const [override, setOverride] = useState<Edition | null>(null)
  const edition = override ?? globalEdition

  const [initial] = useState(load)
  const [party, setParty] = useState<PartyRow[]>(initial.party)
  const [monsters, setMonsters] = useState<MonsterEntry[]>(initial.monsters)
  const [added, setAdded] = useState<string | null>(null)
  const [sent, setSent] = useState<number | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ party, monsters } satisfies Saved))
    } catch {
      // переполненное или запрещённое хранилище — просто без сохранения
    }
  }, [party, monsters])

  useEffect(() => {
    if (!added) return
    const t = window.setTimeout(() => setAdded(null), 1600)
    return () => window.clearTimeout(t)
  }, [added])

  const levels = useMemo(() => party.flatMap((r) => Array<number>(r.count).fill(r.level)), [party])
  const crs = useMemo(() => monsters.flatMap((m) => Array<number | null>(m.count).fill(m.creature.challenge_rating)), [monsters])
  const meter = useMemo(() => rateMeter(edition, levels, crs), [edition, levels, crs])

  const editMonsters = (fn: (list: MonsterEntry[]) => MonsterEntry[]) => {
    setMonsters(fn)
    setSent(null)
  }

  const pick = (c: Creature, count: number) => {
    editMonsters((list) =>
      list.some((m) => m.creature.id === c.id)
        ? list.map((m) => (m.creature.id === c.id ? { ...m, count: Math.min(MAX_COUNT, m.count + count) } : m))
        : [...list, { creature: c, count }],
    )
    setAdded(`${splitTitle(c.name).ru}${count > 1 ? ` ×${count}` : ''}`)
  }

  const setCount = (id: string, count: number) =>
    editMonsters((list) => (count <= 0 ? list.filter((m) => m.creature.id !== id) : list.map((m) => (m.creature.id === id ? { ...m, count: Math.min(MAX_COUNT, count) } : m))))

  const toTracker = () => {
    const creatures = monsters.flatMap((m) => Array<Creature>(m.count).fill(m.creature))
    if (!creatures.length) return
    addToTracker(creatures)
    setSent(creatures.length)
  }

  const clearAll = () => {
    if (monsters.length && !window.confirm('Убрать всех противников и вернуть партию по умолчанию?')) return
    editMonsters(() => [])
    setParty(defaultParty())
  }

  const editions: Edition[] = ['2014', '2024']

  return (
    <section className="it-page en-page">
      <header className="it-head">
        <h1 className="section-title gold-text">Сложность боя</h1>
        <p className="it-sub">Соберите партию и противников — посчитаем опыт и сложность по Руководству мастера</p>
      </header>

      <div className="it-layout">
        <aside className="it-add en-side vt-panel" aria-label="Партия и противники">
          <Corners size={16} gold />
          <PartyPanel party={party} setParty={setParty} heroes={levels.length} />
          <h2 className="en-side-title">
            <Skull aria-hidden="true" /> Противники
          </h2>
          <CreaturePicker
            onPick={pick}
            status={
              added && (
                <p className="it-added" role="status">
                  Добавлено: {added}
                </p>
              )
            }
          />
        </aside>

        <div className="it-main">
          <div className="it-bar en-bar vt-panel" role="toolbar" aria-label="Правила и действия">
            <span className="it-seg" role="radiogroup" aria-label="Редакция правил">
              {editions.map((e) => (
                <button key={e} type="button" role="radio" aria-checked={edition === e} className={edition === e ? 'is-on' : ''} onClick={() => setOverride(e === globalEdition ? null : e)}>
                  {e}
                </button>
              ))}
            </span>
            <span className="it-bar-gap" />
            <button type="button" className="it-btn is-main" onClick={toTracker} disabled={!monsters.length} title="Добавить всех противников в трекер инициативы">
              <Swords aria-hidden="true" /> В трекер инициативы
            </button>
            <button type="button" className="it-btn is-danger" onClick={clearAll} title="Очистить" aria-label="Очистить" disabled={!monsters.length && party.length === 1 && party[0].count === 4 && party[0].level === 3}>
              <Trash2 aria-hidden="true" />
            </button>
          </div>

          {sent !== null && (
            <p className="it-added" role="status">
              В трекер добавлено противников: {sent}. <Link to="/tools/initiative">Открыть трекер инициативы →</Link>
            </p>
          )}

          <Meter meter={meter} />

          {monsters.length ? (
            <ul className="en-list">
              {monsters.map((m) => (
                <MonsterRow key={m.creature.id} entry={m} setCount={(n) => setCount(m.creature.id, n)} />
              ))}
            </ul>
          ) : (
            <div className="it-empty vt-panel">
              <Corners size={16} gold />
              <Scale aria-hidden="true" />
              <p>Найдите противников в бестиарии слева — сложность пересчитается сразу.</p>
            </div>
          )}

          <p className="it-note en-hint">
            {edition === '2014' ? (
              <>
                Правила 2014: опыт противников умножается на множитель за их число (с поправкой на размер партии) и сравнивается с порогами
                героев. Герои получают опыт без множителя. Противники с ПО намного ниже партии можно не учитывать.
              </>
            ) : (
              <>
                Правила 2024: опыт противников складывается без множителя и сравнивается с бюджетом партии — суммой бюджетов героев. Бой,
                уложившийся в бюджет, имеет его сложность; перерасход высокого бюджета — «выше высокой».
              </>
            )}
          </p>
        </div>
      </div>
    </section>
  )
}

/* ---------- партия ---------- */

function PartyPanel({ party, setParty, heroes }: { party: PartyRow[]; setParty: (fn: (p: PartyRow[]) => PartyRow[]) => void; heroes: number }) {
  const patch = (id: string, p: Partial<PartyRow>) => setParty((list) => list.map((r) => (r.id === id ? { ...r, ...p } : r)))
  return (
    <div className="it-pane en-party">
      <h2 className="en-side-title">
        <UsersRound aria-hidden="true" /> Партия <small>героев: {heroes}</small>
      </h2>
      {party.length ? (
        <ul className="en-party-list">
          {party.map((r) => (
            <li key={r.id} className="en-party-row">
              <Stepper value={r.count} min={1} max={20} label="Число героев" onChange={(count) => patch(r.id, { count })} />
              <span className="en-party-word">{heroesWord(r.count)} уровня</span>
              <Stepper value={r.level} min={1} max={20} label="Уровень" onChange={(level) => patch(r.id, { level })} />
              <button type="button" className="it-icon-btn it-remove" onClick={() => setParty((list) => list.filter((x) => x.id !== r.id))} title="Убрать группу" aria-label="Убрать группу">
                <X aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="it-note">Партия пуста — добавьте героев.</p>
      )}
      <button
        type="button"
        className="it-btn en-party-add"
        onClick={() => setParty((list) => [...list, { id: newId(), count: 1, level: list.length ? list[list.length - 1].level : 3 }])}
      >
        <Plus aria-hidden="true" /> Добавить героев другого уровня
      </button>
    </div>
  )
}

function Stepper({ value, min, max, label, onChange }: { value: number; min: number; max: number; label: string; onChange: (n: number) => void }) {
  return (
    <span className="it-stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Меньше">
        <Minus aria-hidden="true" />
      </button>
      <b aria-live="polite">{value}</b>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Больше">
        <Plus aria-hidden="true" />
      </button>
    </span>
  )
}

/* ---------- противник ---------- */

function MonsterRow({ entry, setCount }: { entry: MonsterEntry; setCount: (n: number) => void }) {
  const c = entry.creature
  const { ru, en } = splitTitle(c.name)
  const img = realImage(c.image_gallery) ?? realImage(c.image_url)
  const xp = xpForCr(c.challenge_rating)
  const own = c.id.startsWith('hb:')
  return (
    <li className="en-mon">
      <span className="it-avatar" aria-hidden="true">
        {img ? <Img src={imageVariant(img, 'low')} alt="" loading="lazy" /> : <Skull />}
      </span>
      <div className="en-mon-who">
        <b title={en || undefined}>{ru}</b>
        <span className="it-meta">
          <span>ПО {formatCR(c.challenge_rating)}</span>
          <span>{formatXp(xp)} опыта</span>
          {own && <i className="it-own">своё</i>}
          <Link to={statblockHref(c.id)} target="_blank" rel="noopener" className="it-link" title="Статблок в новой вкладке" aria-label="Статблок">
            <ExternalLink aria-hidden="true" />
          </Link>
        </span>
      </div>
      <span className="it-stepper" role="group" aria-label={`Количество: ${ru}`}>
        <button type="button" onClick={() => setCount(entry.count - 1)} aria-label="Меньше">
          <Minus aria-hidden="true" />
        </button>
        <b>×{entry.count}</b>
        <button type="button" onClick={() => setCount(entry.count + 1)} disabled={entry.count >= MAX_COUNT} aria-label="Больше">
          <Plus aria-hidden="true" />
        </button>
      </span>
      <span className="en-mon-xp">{formatXp(xp * entry.count)}</span>
      <button type="button" className="it-icon-btn it-remove" onClick={() => setCount(0)} title="Убрать" aria-label={`Убрать ${ru}`}>
        <X aria-hidden="true" />
      </button>
    </li>
  )
}

/* ---------- шкала сложности ---------- */

function Meter({ meter: m }: { meter: EncounterMeter }) {
  const max = m.scaleMax
  const pctShare = m.dayShare != null ? Math.round(m.dayShare * 100) : null
  return (
    <section className={`en-meter vt-panel en-tone-${m.tone}`} aria-label="Сложность боя">
      <Corners size={18} gold />
      <div className="en-verdict">
        <span className="en-verdict-label" aria-live="polite">
          {m.partySize ? m.label : 'Нет героев'}
        </span>
        <span className="en-verdict-xp">
          <b>{formatXp(m.xp)}</b> опыта{m.edition === '2014' && m.multiplier ? ' с множителем' : ''}
        </span>
      </div>

      <div className="en-scale" role="img" aria-label={`${formatXp(m.xp)} опыта; пороги: ${m.ticks.map((t) => `${t.label} ${formatXp(t.xp)}`).join(', ')}`}>
        <span className="en-track">
          {m.segments.map((s, i) =>
            m.partySize > 0 && (s.to ?? max) > s.from ? (
              <span key={i} className={`en-seg en-tone-${s.tone}`} style={{ left: pct(s.from, max), width: pct((s.to ?? max) - s.from, max) }} title={s.label} />
            ) : null,
          )}
        </span>
        {m.partySize > 0 && m.ticks.map((t) => <span key={t.key} className="en-tick" style={{ left: pct(t.xp, max) }} />)}
        <span className="en-marker" style={{ '--x': pct(m.xp, max) } as CSSProperties} />
      </div>

      <ul className="en-legend">
        {m.ticks.map((t, i) => (
          <li key={t.key} className={`en-tone-${i + 1}${m.partySize && i < m.reached ? ' is-reached' : ''}`}>
            <i aria-hidden="true" />
            {t.label} <b>{m.edition === '2014' ? '≥' : '≤'} {formatXp(t.xp)}</b>
          </li>
        ))}
      </ul>

      <dl className="en-stats">
        <div>
          <dt>Опыт героям</dt>
          <dd>
            {formatXp(m.baseXp)}
            {m.partySize > 0 && m.baseXp > 0 && <small> · по {formatXp(Math.floor(m.baseXp / m.partySize))} на героя</small>}
          </dd>
        </div>
        {m.edition === '2014' && (
          <>
            <div>
              <dt>Множитель</dt>
              <dd>
                ×{(m.multiplier ?? 0).toLocaleString('ru-RU')}
                <small>
                  {' '}
                  · противников {m.monsters}, героев {m.partySize}
                </small>
              </dd>
            </div>
            <div>
              <dt>С множителем</dt>
              <dd>{formatXp(m.xp)}</dd>
            </div>
            {m.dayBudget ? (
              <div>
                <dt>Дневной бюджет</dt>
                <dd>
                  {pctShare}% <small>из {formatXp(m.dayBudget)}</small>
                </dd>
              </div>
            ) : null}
          </>
        )}
      </dl>
    </section>
  )
}
