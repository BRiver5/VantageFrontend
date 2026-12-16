/**
 * Сложность боя: партия героев против выбранных монстров по правилам
 * Руководства мастера 2014 или 2024. Всё живёт в браузере (localStorage).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleHelp, Skull, Swords, Trash2 } from 'lucide-react'

import { getOne, splitTitle, type Creature } from '../api'
import { useGlobalEdition } from '../editions/useEdition'
import type { Edition } from '../editions/edition'
import { CreaturePicker } from './CreaturePicker'
import { addToTracker } from './trackerBridge'
import { rateMeter } from './encounterRules'
import type { Spend } from './combatSim'
import { useDelayedEffect } from '../hooks/useDelayedEffect'
import { writeJson } from '../lib/storage'
import { MAX_COUNT, STORAGE_KEY, defaultMembers, load, type Member, type MonsterEntry, type PartyRow, type Saved } from './encounter/model'
import { PartyColumn } from './encounter/Party'
import { MonsterRow } from './encounter/MonsterRow'
import { Meter } from './encounter/Meter'
import { buildForecast } from './encounter/forecastData'
import { Forecast } from './encounter/Forecast'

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
    writeJson(STORAGE_KEY, { members, monsters, spend } satisfies Saved)
  }, [members, monsters, spend])

  const heroes = useMemo(() => members.flatMap((m) => (m.kind === 'hero' ? [m.hero] : [])), [members])
  const party = useMemo(() => members.flatMap((m): PartyRow[] => (m.kind === 'group' ? [{ id: m.id, count: m.count, level: m.level }] : [])), [members])

  useDelayedEffect(1600, [added], () => {
    if (added) setAdded(null)
  })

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
