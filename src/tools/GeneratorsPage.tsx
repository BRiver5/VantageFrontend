/**
 * Генераторы для мастера: имена, НИП, таверны. Всё считается в браузере
 * (src/tools/generators.ts), история — только в памяти страницы.
 */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Beer, Check, Copy, Dices, History, ScrollText, UserRound } from 'lucide-react'
import { Corners } from '../ornaments'
import {
  NPC_FIELDS,
  PEOPLE_KEYS,
  generateNames,
  generateNpc,
  generateTavern,
  npcFieldText,
  npcToText,
  peopleLabel,
  rerollNpcField,
  rerollTavernField,
  tavernToText,
  type GenderChoice,
  type GeneratedName,
  type Npc,
  type NpcField,
  type People,
  type Tavern,
  type TavernField,
} from './generators'

type Tab = 'names' | 'npc' | 'tavern'

const TABS: { key: Tab; label: string; icon: ReactNode }[] = [
  { key: 'names', label: 'Имена', icon: <ScrollText aria-hidden="true" /> },
  { key: 'npc', label: 'НИП', icon: <UserRound aria-hidden="true" /> },
  { key: 'tavern', label: 'Таверна', icon: <Beer aria-hidden="true" /> },
]

const HISTORY_SIZE = 6

const GENDERS: { key: GenderChoice; label: string }[] = [
  { key: 'm', label: 'Мужские' },
  { key: 'f', label: 'Женские' },
  { key: 'any', label: 'Любые' },
]

export default function GeneratorsPage() {
  const [tab, setTab] = useState<Tab>('names')
  return (
    <section className="it-page gen-page">
      <header className="it-head">
        <h1 className="section-title gold-text">Генераторы</h1>
        <p className="it-sub">Имена, персонажи и таверны — когда игроки свернули не туда</p>
      </header>

      <div className="cw-tabs gen-tabs" role="tablist" aria-label="Генератор">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`gen-tab-${t.key}`}
            aria-controls={`gen-panel-${t.key}`}
            aria-selected={tab === t.key}
            className={`cw-tab gen-tab${tab === t.key ? ' is-on' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      <div className="gen-panel" role="tabpanel" id={`gen-panel-${tab}`} aria-labelledby={`gen-tab-${tab}`}>
        {tab === 'names' && <NamesGen />}
        {tab === 'npc' && <NpcGen />}
        {tab === 'tavern' && <TavernGen />}
      </div>
    </section>
  )
}

/* ---------- общее ---------- */

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // старые браузеры / http: через временное поле
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

/** Копирование с коротким «Скопировано» */
function useCopy() {
  const [copied, setCopied] = useState<string | null>(null)
  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(null), 1500)
    return () => window.clearTimeout(t)
  }, [copied])
  const copy = (text: string, label = 'Скопировано') => {
    void writeClipboard(text).then((ok) => setCopied(ok ? label : 'Не удалось скопировать'))
  }
  return { copied, copy }
}

function pushHistory<T>(list: T[], item: T): T[] {
  return [item, ...list].slice(0, HISTORY_SIZE)
}

function CopiedNote({ text }: { text: string | null }) {
  return (
    <p className="gen-status" role="status" aria-live="polite">
      {text && <span className="it-added">{text}</span>}
    </p>
  )
}

function HistoryList<T>({ items, label, onPick }: { items: T[]; label: (x: T) => string; onPick: (x: T) => void }) {
  if (!items.length) return null
  return (
    <div className="gen-history">
      <h3 className="gen-history-title">
        <History aria-hidden="true" /> Недавние
      </h3>
      <ul>
        {items.map((x, i) => (
          <li key={i}>
            <button type="button" className="gen-history-item" onClick={() => onPick(x)} title="Вернуть этот результат">
              {label(x)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { key: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <span className="it-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.key} type="button" role="radio" aria-checked={value === o.key} className={value === o.key ? 'is-on' : ''} onClick={() => onChange(o.key)}>
          {o.label}
        </button>
      ))}
    </span>
  )
}

function PeopleChips({ value, onChange, withAny }: { value: People | 'any'; onChange: (p: People | 'any') => void; withAny?: boolean }) {
  const keys: (People | 'any')[] = withAny ? ['any', ...PEOPLE_KEYS] : PEOPLE_KEYS
  return (
    <div className="gen-chips" role="radiogroup" aria-label="Народ">
      {keys.map((k) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} className={`gen-chip${value === k ? ' is-on' : ''}`} onClick={() => onChange(k)}>
          {k === 'any' ? 'Любой' : peopleLabel(k)}
        </button>
      ))}
    </div>
  )
}

function RerollBtn({ onClick, what }: { onClick: () => void; what: string }) {
  return (
    <button type="button" className="it-icon-btn gen-reroll" onClick={onClick} title={`Перебросить: ${what}`} aria-label={`Перебросить: ${what}`}>
      <Dices aria-hidden="true" />
    </button>
  )
}

/* ---------- имена ---------- */

interface NameBatch {
  people: People
  names: GeneratedName[]
}

function NamesGen() {
  const [people, setPeople] = useState<People>('human')
  const [gender, setGender] = useState<GenderChoice>('any')
  const [family, setFamily] = useState(true)
  const [batch, setBatch] = useState<NameBatch>(() => ({ people: 'human', names: generateNames('human', 'any', 10) }))
  const [history, setHistory] = useState<NameBatch[]>([])
  const { copied, copy } = useCopy()

  const roll = (p = people, g = gender, f = family) => {
    setHistory((h) => pushHistory(h, batch))
    setBatch({ people: p, names: generateNames(p, g, 10, Math.random, f) })
  }

  return (
    <div className="gen-card vt-panel">
      <Corners size={16} gold />
      <div className="gen-opts">
        <PeopleChips
          value={people}
          onChange={(p) => {
            if (p === 'any') return
            setPeople(p)
            roll(p)
          }}
        />
        <div className="gen-opts-row">
          <Seg
            value={gender}
            options={GENDERS}
            label="Пол"
            onChange={(g) => {
              setGender(g)
              roll(people, g)
            }}
          />
          <label className="gen-check">
            <input
              type="checkbox"
              checked={family}
              onChange={(e) => {
                setFamily(e.target.checked)
                roll(people, gender, e.target.checked)
              }}
            />
            Фамилия, клан или прозвище
          </label>
        </div>
      </div>

      <ul className="gen-names">
        {batch.names.map((n, i) => (
          <li key={`${n.full}-${i}`}>
            <button type="button" className="gen-name" onClick={() => copy(n.full, `Скопировано: ${n.given}`)} title="Скопировать">
              <span className="gen-name-given">{n.given}</span>
              {n.family && <span className="gen-name-family">{n.family}</span>}
              <span className="gen-name-sex" aria-label={n.sex === 'm' ? 'мужское' : 'женское'}>
                {n.sex === 'm' ? '♂' : '♀'}
              </span>
              <Copy className="gen-name-copy" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>

      <div className="gen-actions">
        <button type="button" className="it-btn is-main" onClick={() => roll()}>
          <Dices aria-hidden="true" /> Ещё
        </button>
        <button type="button" className="it-btn" onClick={() => copy(batch.names.map((n) => n.full).join('\n'), 'Все имена скопированы')}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать все
        </button>
      </div>
      <CopiedNote text={copied} />
      <p className="it-note">Нажмите на имя, чтобы скопировать его.</p>

      <HistoryList
        items={history}
        label={(b) => `${peopleLabel(b.people)}: ${b.names.slice(0, 3).map((n) => n.given).join(', ')}…`}
        onPick={(b) => {
          setHistory((h) => pushHistory(h.filter((x) => x !== b), batch))
          setBatch(b)
        }}
      />
    </div>
  )
}

/* ---------- НИП ---------- */

function NpcGen() {
  const [people, setPeople] = useState<People | 'any'>('any')
  const [gender, setGender] = useState<GenderChoice>('any')
  const [npc, setNpc] = useState<Npc>(() => generateNpc())
  const [history, setHistory] = useState<Npc[]>([])
  const { copied, copy } = useCopy()

  const roll = (p = people, g = gender) => {
    setHistory((h) => pushHistory(h, npc))
    setNpc(generateNpc({ people: p, gender: g }))
  }
  const reroll = (f: NpcField) => setNpc((n) => rerollNpcField(n, f))

  return (
    <div className="gen-card vt-panel">
      <Corners size={16} gold />
      <div className="gen-opts">
        <PeopleChips
          withAny
          value={people}
          onChange={(p) => {
            setPeople(p)
            roll(p)
          }}
        />
        <div className="gen-opts-row">
          <Seg
            value={gender}
            options={GENDERS}
            label="Пол"
            onChange={(g) => {
              setGender(g)
              roll(people, g)
            }}
          />
        </div>
      </div>

      <dl className="gen-sheet">
        {NPC_FIELDS.map((f) => (
          <div key={f.key} className={`gen-line${f.key === 'name' ? ' is-title' : ''}`}>
            <dt>{f.label}</dt>
            <dd>{npcFieldText(npc, f.key)}</dd>
            <RerollBtn what={f.label.toLowerCase()} onClick={() => reroll(f.key)} />
          </div>
        ))}
      </dl>

      <div className="gen-actions">
        <button type="button" className="it-btn is-main" onClick={() => roll()}>
          <Dices aria-hidden="true" /> Ещё
        </button>
        <button type="button" className="it-btn" onClick={() => copy(npcToText(npc))}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать
        </button>
      </div>
      <CopiedNote text={copied} />

      <HistoryList
        items={history}
        label={(n) => `${n.name} — ${n.occupation}`}
        onPick={(n) => {
          setHistory((h) => pushHistory(h.filter((x) => x !== n), npc))
          setNpc(n)
        }}
      />
    </div>
  )
}

/* ---------- таверна ---------- */

function TavernGen() {
  const [tavern, setTavern] = useState<Tavern>(() => generateTavern())
  const [history, setHistory] = useState<Tavern[]>([])
  const { copied, copy } = useCopy()

  const roll = () => {
    setHistory((h) => pushHistory(h, tavern))
    setTavern(generateTavern())
  }
  const reroll = (f: TavernField) => setTavern((t) => rerollTavernField(t, f))

  return (
    <div className="gen-card vt-panel">
      <Corners size={16} gold />
      <div className="gen-tavern-head">
        <h2 className="gen-tavern-name">{tavern.name}</h2>
        <RerollBtn what="название" onClick={() => reroll('name')} />
      </div>

      <dl className="gen-sheet">
        <div className="gen-line">
          <dt>{tavern.owner.sex === 'm' ? 'Хозяин' : 'Хозяйка'}</dt>
          <dd>
            {tavern.owner.name} <span className="gen-muted">({peopleLabel(tavern.owner.people).toLowerCase()})</span>
          </dd>
          <RerollBtn what="владельца" onClick={() => reroll('owner')} />
        </div>
        <div className="gen-line">
          <dt>Особенность</dt>
          <dd>{tavern.feature}</dd>
          <RerollBtn what="особенность" onClick={() => reroll('feature')} />
        </div>
        <div className="gen-line">
          <dt>Меню</dt>
          <dd>
            <ul className="gen-menu">
              {tavern.menu.map((m) => (
                <li key={m.name}>
                  <span>{m.name}</span>
                  <span className="gen-menu-dots" aria-hidden="true" />
                  <b>{m.price}</b>
                </li>
              ))}
            </ul>
          </dd>
          <RerollBtn what="меню" onClick={() => reroll('menu')} />
        </div>
        <div className="gen-line">
          <dt>Слух</dt>
          <dd className="gen-rumor">{tavern.rumor}</dd>
          <RerollBtn what="слух" onClick={() => reroll('rumor')} />
        </div>
      </dl>

      <div className="gen-actions">
        <button type="button" className="it-btn is-main" onClick={roll}>
          <Dices aria-hidden="true" /> Ещё
        </button>
        <button type="button" className="it-btn" onClick={() => copy(tavernToText(tavern))}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать
        </button>
      </div>
      <CopiedNote text={copied} />
      <p className="it-note">Цены: зм — золотые, см — серебряные, мм — медные монеты.</p>

      <HistoryList
        items={history}
        label={(t) => t.name}
        onPick={(t) => {
          setHistory((h) => pushHistory(h.filter((x) => x !== t), tavern))
          setTavern(t)
        }}
      />
    </div>
  )
}
