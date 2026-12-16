/**
 * Сложность боя: партия героев против выбранных монстров по правилам
 * Руководства мастера 2014 или 2024. Всё живёт в браузере (localStorage).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, CircleHelp, Dices, ExternalLink, Loader2, Minus, Plus, RefreshCw, Skull, Swords, Trash2, UserRound, UsersRound, X } from 'lucide-react'
import { formatCR, getOne, getSheet, imageVariant, listMyCharacters, realImage, splitTitle, type Character, type Creature } from '../api'
import type { EngineWeaponAttack } from '../types/character'
import { useAuth } from '../auth/AuthContext'
import { parsePortrait } from '../characters/portrait'
import { mergeWeaponAttacks } from '../characters/sheetView'
import { Img } from '../media'
import { Corners } from '../ornaments'
import { useGlobalEdition } from '../editions/useEdition'
import type { Edition } from '../editions/edition'
import { formatXp, xpForCr } from '../rooms/gm/encounter'
import { CreaturePicker } from './CreaturePicker'
import { addToTracker, statblockHref } from './trackerBridge'
import { rateMeter, type EncounterMeter } from './encounterRules'
import {
  attackAvg,
  heroSnapshot,
  heroUnit,
  monsterUnit,
  seededRng,
  simulate,
  typicalHero,
  verdict,
  type HeroSnapshot,
  type SimResult,
  type Spend,
} from './combatSim'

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

/** Участник партии: безымянные герои одного уровня или герой из листа — один список в порядке добавления */
type Member = ({ kind: 'group' } & PartyRow) | { kind: 'hero'; hero: HeroSnapshot }

interface Saved {
  members?: Member[]
  /** прежний формат: группы и герои из листов отдельно */
  party?: PartyRow[]
  heroes?: HeroSnapshot[]
  monsters: MonsterEntry[]
  /** прогноз: тратить ресурсы экономно или всё на этот бой */
  spend?: Spend
}

const newId = () => Math.random().toString(36).slice(2, 10)
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n) || lo))
const defaultMembers = (): Member[] => [{ kind: 'group', id: newId(), count: 4, level: 3 }]
const memberKey = (m: Member) => (m.kind === 'hero' ? `c:${m.hero.characterId}` : `g:${m.id}`)

const asGroup = (r: Partial<PartyRow> | null | undefined): Member | null =>
  r && typeof r === 'object'
    ? { kind: 'group', id: typeof r.id === 'string' ? r.id : newId(), count: clamp(Number(r.count), 1, 20), level: clamp(Number(r.level), 1, 20) }
    : null
const asHero = (h: HeroSnapshot | null | undefined): Member | null =>
  h && typeof h === 'object' && typeof h.characterId === 'string' && typeof h.hp === 'number' && Array.isArray(h.weapons) ? { kind: 'hero', hero: h } : null
const known = <T,>(x: T | null): x is T => x !== null

function load(): { members: Member[]; monsters: MonsterEntry[]; spend: Spend } {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Saved> | null
    if (!raw || typeof raw !== 'object') return { members: defaultMembers(), monsters: [], spend: 'half' }
    const members = Array.isArray(raw.members)
      ? raw.members.map((m) => (m?.kind === 'hero' ? asHero(m.hero) : m?.kind === 'group' ? asGroup(m) : null)).filter(known)
      : [...(Array.isArray(raw.heroes) ? raw.heroes.map(asHero) : []), ...(Array.isArray(raw.party) ? raw.party.map(asGroup) : [])].filter(known)
    const monsters = Array.isArray(raw.monsters)
      ? raw.monsters
          .filter((m) => m && typeof m === 'object' && m.creature && typeof m.creature.id === 'string')
          .map((m) => ({ creature: m.creature, count: clamp(m.count, 1, MAX_COUNT) }))
      : []
    return { members: members.length ? members : defaultMembers(), monsters, spend: raw.spend === 'all' ? 'all' : 'half' }
  } catch {
    return { members: defaultMembers(), monsters: [], spend: 'half' }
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
  const [members, setMembers] = useState<Member[]>(initial.members)
  const [spend, setSpend] = useState<Spend>(initial.spend)
  const [monsters, setMonsters] = useState<MonsterEntry[]>(initial.monsters)
  const [added, setAdded] = useState<string | null>(null)
  const [sent, setSent] = useState<number | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ members, monsters, spend } satisfies Saved))
    } catch {
      // переполненное или запрещённое хранилище — просто без сохранения
    }
  }, [members, monsters, spend])

  const heroes = useMemo(() => members.flatMap((m) => (m.kind === 'hero' ? [m.hero] : [])), [members])
  const party = useMemo(() => members.flatMap((m): PartyRow[] => (m.kind === 'group' ? [{ id: m.id, count: m.count, level: m.level }] : [])), [members])

  useEffect(() => {
    if (!added) return
    const t = window.setTimeout(() => setAdded(null), 1600)
    return () => window.clearTimeout(t)
  }, [added])

  const levels = useMemo(() => members.flatMap((m) => (m.kind === 'hero' ? [m.hero.level] : Array<number>(m.count).fill(m.level))), [members])
  const crs = useMemo(() => monsters.flatMap((m) => Array<number | null>(m.count).fill(m.creature.challenge_rating)), [monsters])
  const meter = useMemo(() => rateMeter(edition, levels, crs), [edition, levels, crs])

  // поиск отдаёт урезанные записи — для прогноза нужны действия: дочитываем полный статблок
  const [full, setFull] = useState<Record<string, Creature>>({})
  const asked = useRef(new Set<string>())
  useEffect(() => {
    for (const m of monsters) {
      const id = m.creature.id
      if (id.startsWith('hb:') || m.creature.actions?.length || asked.current.has(id)) continue
      asked.current.add(id)
      getOne<Creature>('creatures', id)
        .then((c) => setFull((map) => ({ ...map, [id]: c })))
        .catch(() => {
          // без сети — прогноз по средним для ПО
        })
    }
  }, [monsters])

  const forecast = useMemo(() => buildForecast(heroes, party, monsters, full, spend), [heroes, party, monsters, full, spend])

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
    editMonsters((list) =>
      count <= 0 ? list.filter((m) => m.creature.id !== id) : list.map((m) => (m.creature.id === id ? { ...m, count: Math.min(MAX_COUNT, count) } : m)),
    )

  const toTracker = () => {
    const creatures = monsters.flatMap((m) => Array<Creature>(m.count).fill(m.creature))
    if (!creatures.length) return
    addToTracker(creatures)
    setSent(creatures.length)
  }

  const clearAll = () => {
    if (monsters.length && !window.confirm('Убрать всех противников и вернуть партию по умолчанию?')) return
    editMonsters(() => [])
    setMembers(defaultMembers())
  }
  const pristine = !monsters.length && members.length === 1 && members[0].kind === 'group' && members[0].count === 4 && members[0].level === 3

  const editions: Edition[] = ['2014', '2024']

  return (
    <section className="it-page en-page">
      <header className="it-head">
        <h1 className="section-title gold-text">Сложность боя</h1>
      </header>

      <div className="it-bar en-bar vt-panel" role="toolbar" aria-label="Правила и действия">
        <span className="it-seg" role="radiogroup" aria-label="Редакция правил">
          {editions.map((e) => (
            <button
              key={e}
              type="button"
              role="radio"
              aria-checked={edition === e}
              className={edition === e ? 'is-on' : ''}
              onClick={() => setOverride(e === globalEdition ? null : e)}
            >
              {e}
            </button>
          ))}
        </span>
        <span className="it-bar-gap" />
        <Link to="/tools/encounter/how" className="it-btn" title="Статья: как считаются сложность и прогноз боя">
          <CircleHelp aria-hidden="true" /> Как это считается
        </Link>
        <button type="button" className="it-btn is-main" onClick={toTracker} disabled={!monsters.length} title="Добавить всех противников в трекер инициативы">
          <Swords aria-hidden="true" /> В трекер инициативы
        </button>
        <button type="button" className="it-btn is-danger" onClick={clearAll} title="Очистить" aria-label="Очистить" disabled={pristine}>
          <Trash2 aria-hidden="true" />
        </button>
      </div>

      {sent !== null && (
        <p className="it-added" role="status">
          В трекер добавлено противников: {sent}. <Link to="/tools/initiative">Открыть трекер инициативы →</Link>
        </p>
      )}

      <Meter meter={meter} />

      <div className="en-board">
        <PartyColumn members={members} setMembers={setMembers} total={levels.length} />

        <section className="en-col" aria-label="Противники">
          <h2 className="en-col-title">
            <Skull aria-hidden="true" /> Противники
            {crs.length > 0 && <small>{crs.length}</small>}
          </h2>
          {monsters.length > 0 && (
            <ul className="en-rows">
              {monsters.map((m) => (
                <MonsterRow key={m.creature.id} entry={m} setCount={(n) => setCount(m.creature.id, n)} />
              ))}
            </ul>
          )}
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
        </section>
      </div>

      {forecast && <Forecast f={forecast} spend={spend} setSpend={setSpend} />}

      <p className="it-note en-hint">
        {edition === '2014' ? (
          <>
            Правила 2014: опыт противников умножается на множитель за их число (с поправкой на размер партии) и сравнивается с порогами героев. Герои получают
            опыт без множителя. Противники с ПО намного ниже партии можно не учитывать.
          </>
        ) : (
          <>
            Правила 2024: опыт противников складывается без множителя и сравнивается с бюджетом партии — суммой бюджетов героев. Бой, уложившийся в бюджет,
            имеет его сложность; перерасход высокого бюджета — «выше высокой».
          </>
        )}
      </p>
    </section>
  )
}

/* ---------- партия ---------- */

type SetMembers = (fn: (list: Member[]) => Member[]) => void

/** Партия: герои из листов и безымянные герои одним списком; новые — в конец, прямо над кнопками */
function PartyColumn({ members, setMembers, total }: { members: Member[]; setMembers: SetMembers; total: number }) {
  const [picking, setPicking] = useState(false)
  const patch = (id: string, p: Partial<PartyRow>) => setMembers((list) => list.map((m) => (m.kind === 'group' && m.id === id ? { ...m, ...p } : m)))
  const remove = (key: string) => setMembers((list) => list.filter((m) => memberKey(m) !== key))
  const lastLevel = () => {
    const last = members[members.length - 1]
    return last ? (last.kind === 'hero' ? last.hero.level : last.level) : 3
  }
  const lockLast = members.length === 1
  return (
    <section className="en-col" aria-label="Партия">
      <h2 className="en-col-title">
        <UsersRound aria-hidden="true" /> Партия
        <small>{total}</small>
      </h2>

      <ul className="en-rows">
        {members.map((m) => {
          const key = memberKey(m)
          if (m.kind === 'hero') {
            const h = m.hero
            return (
              <li key={key} className="en-row">
                <span className="it-avatar is-hero" aria-hidden="true">
                  {h.image ? <Img src={imageVariant(h.image, 'low')} alt="" loading="lazy" /> : <UserRound />}
                </span>
                <span className="en-row-who">
                  <b>{h.name}</b>
                  <span className="it-meta">
                    <span>{h.level} ур.</span>
                    <span>КД {h.ac}</span>
                    <span>{h.hp} хитов</span>
                    {!h.classes && <span className="en-stale">обновите из листа</span>}
                  </span>
                </span>
                <button
                  type="button"
                  className="en-row-x"
                  onClick={() => remove(key)}
                  disabled={lockLast}
                  title="Убрать из партии"
                  aria-label={`Убрать ${h.name}`}
                >
                  <X aria-hidden="true" />
                </button>
              </li>
            )
          }
          return (
            <li key={key} className="en-row is-group">
              <span className="it-avatar" aria-hidden="true">
                <UserRound />
              </span>
              <span className="en-row-who en-group">
                <Stepper value={m.count} min={1} max={20} label="Число героев" onChange={(count) => patch(m.id, { count })} />
                <span>{heroesWord(m.count)}</span>
                <Stepper value={m.level} min={1} max={20} label="Уровень" onChange={(level) => patch(m.id, { level })} />
                <span>уровня</span>
              </span>
              <button type="button" className="en-row-x" onClick={() => remove(key)} disabled={lockLast} title="Убрать" aria-label="Убрать героев">
                <X aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ul>

      <div className="en-col-add">
        <button type="button" className="it-btn" onClick={() => setMembers((list) => [...list, { kind: 'group', id: newId(), count: 1, level: lastLevel() }])}>
          <Plus aria-hidden="true" /> Герой
        </button>
        <button type="button" className={`it-btn${picking ? ' is-main' : ''}`} onClick={() => setPicking((v) => !v)} aria-expanded={picking}>
          <UserRound aria-hidden="true" /> Мои герои <ChevronDown aria-hidden="true" className={picking ? 'is-flipped' : ''} />
        </button>
      </div>
      {picking && <SheetHeroPicker members={members} setMembers={setMembers} />}
    </section>
  )
}

/** Свои персонажи: щелчок — в партию, повторный — обновить числа из листа */
function SheetHeroPicker({ members, setMembers }: { members: Member[]; setMembers: SetMembers }) {
  const { user, ready } = useAuth()
  const [chars, setChars] = useState<Character[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let alive = true
    listMyCharacters()
      .then((list) => alive && setChars(list))
      .catch(() => alive && setError('Не удалось загрузить персонажей'))
    return () => {
      alive = false
    }
  }, [user])

  const add = async (ch: Character) => {
    setBusy(ch.id)
    setError(null)
    try {
      const sheet = await getSheet(ch.id)
      const snap = heroSnapshot({
        characterId: ch.id,
        name: ch.character_name,
        image: parsePortrait(ch.avatar_url).src,
        level: ch.classes.reduce((n, cl) => n + (cl.level ?? 0), 0),
        values: sheet.values,
        attacks: mergeWeaponAttacks(ch.attacks ?? [], sheet.values['char.attacks.weapons'] as EngineWeaponAttack[] | undefined),
        slots: sheet.slots,
      })
      // уже в партии — обновить на месте, новый — в конец списка
      setMembers((list) =>
        list.some((m) => m.kind === 'hero' && m.hero.characterId === ch.id)
          ? list.map((m) => (m.kind === 'hero' && m.hero.characterId === ch.id ? { kind: 'hero', hero: snap } : m))
          : [...list, { kind: 'hero', hero: snap }],
      )
    } catch {
      setError('Не удалось прочитать лист персонажа')
    } finally {
      setBusy(null)
    }
  }

  if (!ready) return null
  if (!user)
    return (
      <p className="it-note">
        <Link to="/login">Войдите</Link>, чтобы взять своих персонажей: уровень, хиты, КД и атаки подтянутся из листа.
      </p>
    )
  if (error) return <p className="it-note is-error">{error}</p>
  if (!chars) return <p className="it-note">Загружаем…</p>
  if (!chars.length)
    return (
      <p className="it-note">
        Персонажей пока нет — <Link to="/characters/new">создать героя</Link>.
      </p>
    )
  const inParty = new Set(members.flatMap((m) => (m.kind === 'hero' ? [m.hero.characterId] : [])))
  return (
    <ul className="it-results en-hero-pick">
      {chars.map((ch) => {
        const img = parsePortrait(ch.avatar_url).src
        const here = inParty.has(ch.id)
        const level = ch.classes.reduce((n, cl) => n + (cl.level ?? 0), 0)
        return (
          <li key={ch.id}>
            <button
              type="button"
              className={`it-result${here ? ' is-here' : ''}`}
              onClick={() => void add(ch)}
              disabled={busy === ch.id}
              title={here ? 'Обновить из листа' : 'В партию'}
            >
              <span className="it-avatar is-hero" aria-hidden="true">
                {img ? <Img src={imageVariant(img, 'low')} alt="" loading="lazy" /> : <UserRound />}
              </span>
              <span className="it-result-text">
                <b>{ch.character_name || 'Без имени'}</b>
                <small>{here ? 'в партии — обновить из листа' : level ? `${level} уровень` : 'герой'}</small>
              </span>
              {busy === ch.id ? (
                <Loader2 className="it-spin" aria-hidden="true" />
              ) : here ? (
                <RefreshCw className="it-result-add" aria-hidden="true" />
              ) : (
                <Plus className="it-result-add" aria-hidden="true" />
              )}
            </button>
          </li>
        )
      })}
    </ul>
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
    <li className="en-row en-mon">
      <span className="it-avatar" aria-hidden="true">
        {img ? <Img src={imageVariant(img, 'low')} alt="" loading="lazy" /> : <Skull />}
      </span>
      <div className="en-row-who">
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
      <button type="button" className="en-row-x" onClick={() => setCount(0)} title="Убрать" aria-label={`Убрать ${ru}`}>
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
              <span
                key={i}
                className={`en-seg en-tone-${s.tone}`}
                style={{ left: pct(s.from, max), width: pct((s.to ?? max) - s.from, max) }}
                title={s.label}
              />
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
            {t.label}{' '}
            <b>
              {m.edition === '2014' ? '≥' : '≤'} {formatXp(t.xp)}
            </b>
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

/* ---------- прогноз боя ---------- */

interface HeroLine {
  key: string
  name: string
  sub: string
  fromSheet: boolean
  /** учтённые способности */
  features: string[]
  dpr: number
  /** раундов, чтобы в одиночку свалить среднего противника */
  toKill: number | null
  down: number
  hpLeft: number
}

interface ForecastData {
  result: SimResult
  verdict: ReturnType<typeof verdict>
  heroes: HeroLine[]
  enemyAc: number
  enemyHp: number
  estimated: number
  monsters: number
}

const avgOf = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

function buildForecast(heroes: HeroSnapshot[], party: PartyRow[], monsters: MonsterEntry[], full: Record<string, Creature>, spend: Spend): ForecastData | null {
  const mUnits = monsters.flatMap((m) => {
    const c = full[m.creature.id] ?? m.creature
    return Array.from({ length: m.count }, (_, i) => monsterUnit(c, `${c.id}#${i}`, splitTitle(c.name).ru))
  })
  const generic = party.flatMap((r) => Array.from({ length: r.count }, (_, i) => ({ r, unit: typicalHero(r.level, `g:${r.id}#${i}`, `Герой ${r.level} ур.`) })))
  if (!mUnits.length || (!heroes.length && !generic.length)) return null
  const enemyAc = avgOf(mUnits.map((u) => u.ac))
  const enemyHp = avgOf(mUnits.map((u) => u.hp))
  const sheetUnits = heroes.map((h) => heroUnit(h, `c:${h.characterId}`, enemyAc, spend))
  const hUnits = [...sheetUnits, ...generic.map((g) => g.unit)]
  // больше бойцов — меньше прогонов, чтобы не подвешивать страницу
  const n = hUnits.length + mUnits.length
  const runs = Math.max(200, Math.min(2000, Math.floor(120000 / (n * n))))
  const result = simulate(hUnits, mUnits, runs, seededRng(n * 7919 + Math.round(enemyHp)))
  const byKey = new Map(result.heroes.map((h) => [h.key, h]))
  const toKill = (dpr: number) => (dpr > 0 ? Math.ceil(enemyHp / dpr) : null)

  const lines: HeroLine[] = heroes.map((h, i) => {
    const u = sheetUnits[i]
    const o = byKey.get(u.key)
    const dpr = o?.dpr ?? 0
    const atk = u.attacks[0]
    const how = atk ? `${u.attacks.length > 1 ? `${u.attacks.length}×` : ''}${atk.bonus >= 0 ? '+' : ''}${atk.bonus}, ~${Math.round(attackAvg(atk))} урона` : ''
    return {
      key: u.key,
      name: h.name,
      sub: `${h.level} ур. · КД ${h.ac} · ${h.hp} хитов${how ? ` · ${how}` : ''}`,
      fromSheet: true,
      features: u.features,
      dpr,
      toKill: toKill(dpr),
      down: o?.down ?? 0,
      hpLeft: o?.hpLeft ?? 1,
    }
  })
  for (const r of party) {
    const group = generic.filter((g) => g.r.id === r.id)
    if (!group.length) continue
    const outs = group.map((g) => byKey.get(g.unit.key))
    const u = group[0].unit
    const dpr = avgOf(outs.map((o) => o?.dpr ?? 0))
    lines.push({
      key: `g:${r.id}`,
      name: r.count > 1 ? `${r.count} ${heroesWord(r.count)} ${r.level} ур.` : `Герой ${r.level} ур.`,
      sub: `типичный: КД ${u.ac} · ${u.hp} хитов`,
      fromSheet: false,
      features: [],
      dpr,
      toKill: toKill(dpr),
      down: avgOf(outs.map((o) => o?.down ?? 0)),
      hpLeft: avgOf(outs.map((o) => o?.hpLeft ?? 1)),
    })
  }
  return { result, verdict: verdict(result), heroes: lines, enemyAc, enemyHp, estimated: mUnits.filter((u) => !u.parsed).length, monsters: mUnits.length }
}

const percent = (x: number) => `${Math.round(x * 100)}%`
/** для подписи: крайние значения не округляем до «0%» и «100%» — так не бывает */
const chance = (x: number) => (x <= 0 ? '0%' : x < 0.01 ? '<1%' : x >= 1 ? '100%' : x > 0.99 ? '>99%' : percent(x))
const one = (x: number) => x.toLocaleString('ru-RU', { maximumFractionDigits: 1 })

/** Риск для одного героя словами */
function riskLabel(down: number): { label: string; tone: 1 | 2 | 3 | 4 } {
  if (down < 0.1) return { label: 'в безопасности', tone: 1 }
  if (down < 0.35) return { label: 'может упасть', tone: 2 }
  if (down < 0.65) return { label: 'в опасности', tone: 3 }
  return { label: 'скорее всего упадёт', tone: 4 }
}

function Forecast({ f, spend, setSpend }: { f: ForecastData; spend: Spend; setSpend: (s: Spend) => void }) {
  const r = f.result
  return (
    <section className={`en-forecast vt-panel en-tone-${f.verdict.tone}`} aria-label="Прогноз боя">
      <Corners size={18} gold />
      <header className="en-fc-head">
        <h2 className="en-side-title">
          <Dices aria-hidden="true" /> Прогноз боя
        </h2>
        <span className="it-seg" role="radiogroup" aria-label="Ресурсы героев">
          <button
            type="button"
            role="radio"
            aria-checked={spend === 'half'}
            className={spend === 'half' ? 'is-on' : ''}
            onClick={() => setSpend('half')}
            title="Половина ячеек, кары и ци — бой не последний за день"
          >
            Экономно
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={spend === 'all'}
            className={spend === 'all' ? 'is-on' : ''}
            onClick={() => setSpend('all')}
            title="Все ячейки, кара и ци — на этот бой"
          >
            Всё на бой
          </button>
        </span>
        <span className="en-verdict-label" aria-live="polite">
          {f.verdict.label}
        </span>
      </header>

      <FcOdds r={r} />

      <dl className="en-stats">
        <div>
          <dt>Урон партии</dt>
          <dd>
            {one(r.partyDpr)} <small>за раунд по КД {one(f.enemyAc)}</small>
          </dd>
        </div>
        <div>
          <dt>Урон противников</dt>
          <dd>
            {one(r.enemyDpr)} <small>за раунд</small>
          </dd>
        </div>
        <div>
          <dt>Длится</dt>
          <dd>
            ~{one(r.rounds)} <small>раунда</small>
          </dd>
        </div>
        <div>
          <dt>Падает героев</dt>
          <dd>
            {one(r.downs)} <small>в среднем</small>
          </dd>
        </div>
      </dl>

      <ul className="en-fc-heroes">
        {f.heroes.map((h) => {
          const risk = riskLabel(h.down)
          return (
            <li key={h.key} className={`en-fc-hero en-tone-${risk.tone}`}>
              <span className="en-fc-who">
                <b>
                  {h.name}
                  {!h.fromSheet && <i className="it-own">без листа</i>}
                </b>
                <small>{h.sub}</small>
                {h.features.length > 0 && (
                  <span className="en-fc-feats">
                    {h.features.map((x) => (
                      <i key={x}>{x}</i>
                    ))}
                  </span>
                )}
              </span>
              <span className="en-fc-num" title="Средний урон за ход в разыгранных боях: оружие, способности и заклинания">
                <small>урон/раунд</small>
                <b>{one(h.dpr)}</b>
              </span>
              <span className="en-fc-num" title="Сколько раундов нужно в одиночку на среднего противника">
                <small>на врага</small>
                <b>{h.toKill ? `${h.toKill} р.` : '—'}</b>
              </span>
              <span className="en-fc-risk" title={`${risk.label[0].toUpperCase()}${risk.label.slice(1)}: падает до 0 хитов в ${percent(h.down)} боёв`}>
                <small>шанс упасть</small>
                <span className="en-fc-meter" role="img" aria-label={`Шанс упасть ${chance(h.down)}`}>
                  <i style={{ width: percent(h.down) }} />
                </span>
                <b>{chance(h.down)}</b>
                <em>
                  {risk.label} · в среднем остаётся {percent(h.hpLeft)} хитов
                </em>
              </span>
            </li>
          )
        })}
      </ul>

      <p className="it-note">
        Разыграно боёв: {r.runs.toLocaleString('ru-RU')}. Броски к20 против КД, криты, герои добивают раненых, противники бьют случайного героя. У героев из
        листа — основные способности классов и урон заклинаниями из ячеек (по площади задевают до трёх врагов). Не учтены лечение, контроль, особые способности
        монстров, тактика и местность — это ориентир, а не приговор.{' '}
        <Link to="/tools/encounter/how" className="en-help-link">
          Подробнее, как это считается
        </Link>
        {f.estimated > 0 && ` Атаки ${f.estimated} из ${f.monsters} противников не прочитались из статблока — взяты средние для их ПО.`}
      </p>
    </section>
  )
}

/** Исходы одной шкалой: победа без потерь, победа с упавшими, затяжной бой, гибель партии */
function FcOdds({ r }: { r: SimResult }) {
  const parts = [
    { key: 'clean', label: 'Без потерь', value: r.clean },
    { key: 'win', label: 'С упавшими', value: r.win - r.clean },
    { key: 'stall', label: 'Затяжной', value: Math.max(0, 1 - r.win - r.wipe) },
    { key: 'wipe', label: 'Гибель партии', value: r.wipe },
  ]
  return (
    <div className="en-fc-odds">
      <div className="en-fc-win">
        Победа <b>{chance(r.win)}</b>
      </div>
      <span className="en-fc-bar" role="img" aria-label={parts.map((p) => `${p.label} ${chance(p.value)}`).join(', ')}>
        {parts.map((p) =>
          p.value > 0 ? <i key={p.key} className={`is-${p.key}`} style={{ flexGrow: p.value }} title={`${p.label}: ${chance(p.value)}`} /> : null,
        )}
      </span>
      <ul className="en-fc-legend">
        {parts
          .filter((p) => p.key !== 'stall' || p.value >= 0.005)
          .map((p) => (
            <li key={p.key} className={`is-${p.key}`}>
              <i aria-hidden="true" />
              {p.label} <b>{chance(p.value)}</b>
            </li>
          ))}
      </ul>
    </div>
  )
}
