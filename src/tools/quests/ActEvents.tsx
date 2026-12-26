/** Случайные встречи акта: таблицы по местности, бросок общими 3D-костями и под таблицей — кто встретился, со статблоками */
import { useCallback, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CampaignAct, CampaignMeet, EventCheck, QuestCampaign } from '../../api/questCampaigns'
import type { FightCreature } from '../../api/quests'
import { parseDice, useCreatureDice } from '../../creature/dice'
import { rollDie } from '../../rollTable/core'
import { buttonClass, Checkbox, Select } from '../../ui/kit'
import { Room } from './ActView'
import { FightCard } from './DossierParts'
import { countsOf, rateFight } from './fight'
import { RollTable } from './RollTable'
import { checkRows, dieOf, splitRolls, type RollRow, type RollTable as Table } from './rolls'

const isTable = (x: string | Table): x is Table => typeof x !== 'string'
const isTables = (b: string[] | Table[]): b is Table[] => typeof b[0] !== 'string'
/** «Пляж:» перед таблицей — это её название, а не пояснение */
const nameOf = (t: Table) => (t.intro.length <= 40 && t.intro.endsWith(':') ? t.intro.slice(0, -1) : null)

const NAMED = /^([^.:;]{2,40}): (.+)$/s
/** Пояснение к строке таблицы: «Паломники: идут к святыне» */
const isAbout = (note: string, row: string) => {
  const name = NAMED.exec(note)?.[1]
  return !!name && row.toLowerCase().startsWith(name.toLowerCase())
}

/** «Горгульи: 2к4…» — название встречи выделяем, выпавшую подсвечиваем */
function Notes({ list, hit }: { list: string[]; hit?: string }) {
  if (list.length === 1) return <p className="qb-synopsis">{list[0]}</p>
  return (
    <ul className="qb-act-rows qb-roll-notes">
      {list.map((x) => {
        const m = NAMED.exec(x)
        return m ? (
          <li key={x} className={hit && isAbout(x, hit) ? 'is-hit' : undefined}>
            <b>{m[1]}</b>
            <span>{m[2]}</span>
          </li>
        ) : (
          <li key={x} className="is-wide">
            {x}
          </li>
        )
      })}
    </ul>
  )
}

/** к2 и к3 бросают на к6: таких 3D-костей нет */
const isSmall = (sides: number) => sides === 2 || sides === 3

interface Met {
  /** номер встречи: новая карточка не помнит, что раскрыли в прошлой */
  n: number
  row: RollRow
  meet: CampaignMeet
  variant: number
  creatures: FightCreature[]
}

/** Таблица, под ней пояснения к строкам и сама встреча */
export function Encounters({
  table,
  notes,
  label,
  c,
  act,
  meets = act.meets,
}: {
  table: Table
  notes?: string[]
  label: string
  c: QuestCampaign
  act: CampaignAct
  meets?: Record<string, CampaignMeet>
}) {
  const [hit, setHit] = useState('')
  const [met, setMet] = useState<Met | null>(null)
  const { rollGroups } = useCreatureDice()
  const turn = useRef(0)
  /** таблица длинная: если встреча оказалась ниже экрана, показываем её */
  const reveal = useCallback((el: HTMLDivElement | null) => {
    if (el && el.getBoundingClientRect().top > window.innerHeight * 0.6) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])
  const keys = Object.keys(meets ?? {})
  const meetOf = (text: string) => {
    const key = keys.filter((k) => text.startsWith(k)).sort((a, b) => b.length - a.length)[0]
    return key ? meets![key] : undefined
  }
  const show = async (row: RollRow, choice?: number) => {
    const n = ++turn.current
    const meet = meetOf(row.text)
    setHit(row.text)
    setMet(null)
    if (!meet) return
    let variant = choice ?? 0
    if (choice == null && meet.die) {
      const value = await rollDie(meet.die)
      variant = meet.variants.findIndex((v) => value <= v.to!)
    }
    const { foes } = meet.variants[variant]
    const groups = foes.flatMap((f) => parseDice(f.dice) ?? [])
    const dice = groups.length > 0 ? await rollGroups(groups.map((g) => ({ n: g.n, sides: isSmall(g.sides) ? 6 : g.sides }))) : []
    // пока катились кости, могли выбрать другую строку
    if (!dice || n !== turn.current) return
    setMet({
      n,
      row,
      meet,
      variant,
      creatures: countsOf(
        foes,
        dice.map((d, i) => (isSmall(groups[i].sides) ? d.map((x) => Math.ceil((x * groups[i].sides) / 6)) : d)),
      ),
    })
  }
  const v = met?.meet.variants[met.variant]
  const tactics = v?.tactics ?? met?.meet.tactics
  return (
    <>
      <RollTable rows={table.rows} label={label} context={`к${dieOf(table.rows)}`} onPick={(row) => void show(row)} canPick={(row) => !!meetOf(row.text)} />
      {notes && <Notes list={notes} hit={hit} />}
      {met && (
        <div className="qb-meet" key={met.n} ref={reveal}>
          {met.meet.room && (
            <ul className="qb-act-notes">
              <Room r={met.meet.room} fights={[]} place="" c={c} />
            </ul>
          )}
          {met.meet.variants.length > 1 && (
            <Select
              className="qb-roll-place"
              label="Кто именно"
              value={String(met.variant)}
              options={met.meet.variants.map((v, i) => ({ value: String(i), label: v.label }))}
              onChange={(v) => void show(met.row, Number(v))}
            />
          )}
          {tactics && <p className="qb-meet-tactics">{tactics}</p>}
          {met.creatures.length > 0 && (
            <ul className="qb-cards is-wide">
              <FightCard
                f={{
                  ...rateFight(met.creatures, c.acts.find((a) => a.n === v?.scene?.act)?.level ?? act.level, c.size),
                  calm: v?.calm,
                  scene: '',
                  at: '',
                  title: v?.scene ? v.label : (met.meet.room?.name ?? 'Случайная встреча'),
                }}
                place={v?.scene ? `Акт ${v.scene.act}` : label}
                edition={c.edition}
                showFirst
              />
            </ul>
          )}
          {v?.scene && (
            <Link
              className={buttonClass({ variant: 'link' })}
              to={{ search: new URLSearchParams({ a: String(v.scene.act), sc: v.scene.id }).toString() }}
              onClick={() => document.querySelector(`[data-scene="${v.scene!.id}"]`)?.scrollIntoView()}
            >
              Открыть сцену «{v.scene.title}», акт {v.scene.act}
            </Link>
          )}
        </div>
      )}
    </>
  )
}

/** Таблицы по местности: на экране та, где сейчас отряд */
function ByPlace({ tables, notes, c, act }: { tables: Table[]; notes?: string[]; c: QuestCampaign; act: CampaignAct }) {
  const [place, setPlace] = useState(0)
  return (
    <>
      <Select
        className="qb-roll-place"
        label="Где и когда"
        value={String(place)}
        options={tables.map((t, i) => ({ value: String(i), label: nameOf(t)! }))}
        searchable={false}
        onChange={(v) => setPlace(Number(v))}
      />
      <Encounters key={place} table={tables[place]} notes={notes} label={nameOf(tables[place])!} c={c} act={act} />
    </>
  )
}

/** Встретился ли кто-то: порог зависит от галочки */
function Check({ check }: { check: EventCheck }) {
  const [on, setOn] = useState(false)
  const from = on && check.when ? check.when.from : check.from
  return (
    <>
      <p className="qb-synopsis">{check.rule}</p>
      {check.when && (
        <Checkbox checked={on} onChange={setOn}>
          {check.when.label}
        </Checkbox>
      )}
      <RollTable key={from} rows={checkRows(check.die, from, check.low)} label="Есть ли встреча" />
    </>
  )
}

/** Соседние таблицы разных местностей — одним переключателем, соседние строки — одним списком */
export function ActEvents({ c, act }: { c: QuestCampaign; act: CampaignAct }) {
  const blocks: (string[] | Table[])[] = []
  for (const x of splitRolls(act.events ?? [])) {
    const last = blocks[blocks.length - 1]
    if (isTable(x)) {
      if (last && isTables(last) && nameOf(x) && nameOf(last[0])) last.push(x)
      else blocks.push([x])
    } else if (last && !isTables(last)) last.push(x)
    else blocks.push([x])
  }
  /** пояснения к строкам таблицы стоят вместе с ней, остальные списки – на своём месте */
  const notesOf = (i: number) => {
    const [b, next] = [blocks[i], blocks[i + 1]]
    if (!b || !next || !isTables(b) || isTables(next)) return undefined
    return next.some((x) => b.some((t) => t.rows.some((r) => isAbout(x, r.text)))) ? next : undefined
  }
  const list = blocks.map((b, i) => {
    if (notesOf(i - 1)) return null
    if (!isTables(b)) return <Notes key={i} list={b} />
    if (b.length > 1) return <ByPlace key={i} tables={b} notes={notesOf(i)} c={c} act={act} />
    return (
      <div key={i}>
        {b[0].intro && <p className="qb-synopsis">{b[0].intro}</p>}
        <Encounters table={b[0]} notes={notesOf(i)} label="Случайная встреча" c={c} act={act} />
      </div>
    )
  })
  return (
    <>
      {act.eventCheck && <Check check={act.eventCheck} />}
      {list}
    </>
  )
}
