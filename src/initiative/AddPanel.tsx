/** Добавление участников в трекер инициативы: из бестиария, свои герои и вручную. */
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Loader2, Plus, RefreshCw, UserRound } from 'lucide-react'
import { getSheet, imageVariant, listMyCharacters, type Character, type Creature } from '../api'
import { CreaturePicker } from '../tools/CreaturePicker'
import { creatureToCombatant, heroToCombatant } from '../tools/trackerBridge'
import { useAuth } from '../auth/AuthContext'
import { parsePortrait } from '../characters/portrait'
import { Img } from '../media'
import { Corners } from '../ornaments'
import { addCombatants, parseInit, updateCombatant, type Combatant, type Encounter } from './tracker'
import { useDelayedEffect } from '../hooks/useDelayedEffect'
import { useAsync } from '../hooks/useAsync'
import type { Update } from './InitiativeRow'

/* ---------- добавление ---------- */

type Tab = 'bestiary' | 'hero' | 'custom'

export function AddPanel({ enc, update }: { enc: Encounter; update: Update }) {
  const [tab, setTab] = useState<Tab>('bestiary')
  const tabs: { key: Tab; label: string }[] = [
    { key: 'bestiary', label: 'Бестиарий' },
    { key: 'hero', label: 'Герои' },
    { key: 'custom', label: 'Вручную' },
  ]
  return (
    <aside className="it-add vt-panel" aria-label="Добавить участников">
      <Corners size={16} gold />
      <div className="cw-tabs it-tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`cw-tab${tab === t.key ? ' is-on' : ''}`} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'bestiary' && <BestiaryPicker update={update} started={enc.round > 0} />}
      {tab === 'hero' && <HeroPicker enc={enc} update={update} />}
      {tab === 'custom' && (
        <div className="it-pane">
          <ManualForm update={update} />
        </div>
      )}
    </aside>
  )
}

function BestiaryPicker({ update, started }: { update: Update; started: boolean }) {
  const [rollHp, setRollHp] = useState(false)
  const [added, setAdded] = useState<string | null>(null)

  useDelayedEffect(1600, [added], () => {
    if (added) setAdded(null)
  })

  const add = (c: Creature, count: number) => {
    const items = Array.from({ length: count }, () => creatureToCombatant(c, { rollHp }))
    update((e) => addCombatants(e, items))
    setAdded(`${items[0].name}${count > 1 ? ` ×${count}` : ''}`)
  }

  return (
    <CreaturePicker
      onPick={add}
      options={
        <span className="it-seg" role="radiogroup" aria-label="Хиты монстров">
          <button type="button" role="radio" aria-checked={!rollHp} className={!rollHp ? 'is-on' : ''} onClick={() => setRollHp(false)} title="Средние хиты из статблока">
            Средние хиты
          </button>
          <button type="button" role="radio" aria-checked={rollHp} className={rollHp ? 'is-on' : ''} onClick={() => setRollHp(true)} title="Бросить хиты по формуле">
            Бросок
          </button>
        </span>
      }
      status={
        added && (
          <p className="it-added" role="status">
            Добавлено: {added}
            {started && ' — уже в очереди'}
          </p>
        )
      }
    />
  )
}

function HeroPicker({ enc, update }: { enc: Encounter; update: Update }) {
  const { user, ready } = useAuth()
  const [chars, setChars] = useState<Character[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [manual, setManual] = useState(false)

  useAsync(
    [user],
    () => {
      if (!user) return
      return listMyCharacters()
    },
    setChars,
    () => setError('Не удалось загрузить персонажей'),
  )

  const inFight = new Map(enc.list.filter((c) => c.characterId).map((c) => [c.characterId as string, c.id]))

  /** Новый герой — в бой; уже в бою — обновить числа из листа (хиты, КД, ячейки), бросок оставить */
  const add = async (ch: Character) => {
    setBusy(ch.id)
    setError(null)
    try {
      const fresh = heroToCombatant(ch, await getSheet(ch.id))
      const existing = inFight.get(ch.id)
      if (existing) update((e) => updateCombatant(e, existing, (x) => ({ ...x, ...fresh, init: x.init, name: x.name })))
      else update((e) => addCombatants(e, [fresh]))
    } catch {
      setError('Не удалось прочитать лист персонажа')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="it-pane">
      {!ready ? null : !user ? (
        <p className="it-note">
          <Link to="/login">Войдите</Link>, чтобы брать в бой своих персонажей: хиты, КД, инициатива и ячейки подтянутся из листа.
        </p>
      ) : error ? (
        <p className="it-note is-error">{error}</p>
      ) : !chars ? (
        <p className="it-note">Загружаем…</p>
      ) : !chars.length ? (
        <p className="it-note">
          Персонажей пока нет — <Link to="/characters/new">создать героя</Link>.
        </p>
      ) : (
        <ul className="it-results">
          {chars.map((ch) => {
            const img = parsePortrait(ch.avatar_url).src
            const here = inFight.has(ch.id)
            const level = ch.classes.reduce((n, cl) => n + (cl.level ?? 0), 0)
            return (
              <li key={ch.id}>
                <button type="button" className={`it-result${here ? ' is-here' : ''}`} onClick={() => void add(ch)} disabled={busy === ch.id} title={here ? 'Обновить хиты, КД и ячейки из листа' : 'В бой'}>
                  <span className="it-avatar is-hero" aria-hidden="true">
                    {img ? <Img src={imageVariant(img, 'low')} alt="" loading="lazy" /> : <UserRound />}
                  </span>
                  <span className="it-result-text">
                    <b>{ch.character_name || 'Без имени'}</b>
                    <small>{here ? 'в бою — обновить из листа' : level ? `${level} уровень` : 'герой'}</small>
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
      )}

      <button type="button" className={`it-more${manual ? ' is-open' : ''}`} onClick={() => setManual((v) => !v)} aria-expanded={manual}>
        Герой без листа <ChevronDown aria-hidden="true" />
      </button>
      {manual && <ManualForm update={update} side="hero" />}
    </div>
  )
}

/** Быстрое добавление вручную: имя, модификатор, хиты, КД */
function ManualForm({ update, side: fixedSide }: { update: Update; side?: Combatant['side'] }) {
  const [side, setSide] = useState<Combatant['side']>(fixedSide ?? 'monster')
  const [name, setName] = useState('')
  const [bonus, setBonus] = useState('')
  const [hp, setHp] = useState('')
  const [ac, setAc] = useState('')
  const [init, setInit] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const maxHp = Math.max(1, parseInit(hp) ?? 10)
    const b = parseInit(bonus) ?? 0
    const s = fixedSide ?? side
    update((enc) =>
      addCombatants(enc, [
        {
          name: name.trim() || (s === 'hero' ? 'Герой' : 'Существо'),
          side: s,
          init: parseInit(init),
          bonus: b,
          hp: maxHp,
          maxHp,
          temp: 0,
          ac: parseInit(ac),
        },
      ]),
    )
    setName('')
    setInit('')
  }

  return (
    <form className="it-form" onSubmit={submit}>
      {!fixedSide && (
        <span className="it-seg" role="radiogroup" aria-label="Сторона">
          <button type="button" role="radio" aria-checked={side === 'monster'} className={side === 'monster' ? 'is-on' : ''} onClick={() => setSide('monster')}>
            Монстр / НИП
          </button>
          <button type="button" role="radio" aria-checked={side === 'hero'} className={side === 'hero' ? 'is-on' : ''} onClick={() => setSide('hero')}>
            Герой
          </button>
        </span>
      )}
      <label className="it-field is-wide">
        <span>Имя</span>
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="it-field">
        <span>Инициатива</span>
        <input inputMode="numeric" value={init} onChange={(e) => setInit(e.target.value)} />
      </label>
      <label className="it-field">
        <span>Мод.</span>
        <input inputMode="numeric" value={bonus} onChange={(e) => setBonus(e.target.value)} />
      </label>
      <label className="it-field">
        <span>Хиты</span>
        <input inputMode="numeric" value={hp} onChange={(e) => setHp(e.target.value)} />
      </label>
      <label className="it-field">
        <span>КД</span>
        <input inputMode="numeric" value={ac} onChange={(e) => setAc(e.target.value)} />
      </label>
      <button type="submit" className="it-btn is-main it-form-submit">
        <Plus aria-hidden="true" /> Добавить
      </button>
    </form>
  )
}
