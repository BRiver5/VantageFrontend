/**
 * Трекер инициативы: герои и монстры в одной очереди ходов, хиты, раунды.
 * Живёт целиком в браузере (localStorage) — без комнаты и без сервера; бестиарий
 * и «Мои персонажи» только подставляют числа. Инициативу бросают общие 3D-кости.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Heart,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Shield,
  ShieldPlus,
  Skull,
  Swords,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import { formatCR, getSheet, imageVariant, listMyCharacters, type Character, type Creature } from '../api'
import { CreaturePicker } from '../tools/CreaturePicker'
import { creatureToCombatant, heroToCombatant, statblockHref } from '../tools/trackerBridge'
import { useAuth } from '../auth/AuthContext'
import { parsePortrait } from '../characters/portrait'
import { Img } from '../media'
import { Corners } from '../ornaments'
import { DiceShapeIcon } from '../dice/DiceShapeIcons'
import { rollDice } from '../dice/diceControl'
import {
  addCombatants,
  applyHp,
  applyRolls,
  concentrationDc,
  d20,
  endCombat,
  isDown,
  loadEncounter,
  nextTurn,
  parseInit,
  prevTurn,
  removeCombatant,
  removeDefeated,
  saveEncounter,
  setTemp,
  toggleSlot,
  turnOrder,
  updateCombatant,
  type Combatant,
  type Encounter,
} from './tracker'

type Update = (fn: (e: Encounter) => Encounter) => void

/** Сколько к20 катим на экране за раз; остальным — тихий бросок */
const MAX_3D = 12

/** n к20 общими 3D-костями; без сцены костей (или она занята) — обычный случайный бросок */
async function rollD20s(n: number): Promise<number[]> {
  if (n <= 0) return []
  const shown = Math.min(n, MAX_3D)
  let values: number[] = []
  try {
    values = (await rollDice(`${shown}d20`)).slice(0, shown)
  } catch {
    values = []
  }
  while (values.length < n) values.push(d20())
  return values
}

export default function InitiativePage() {
  const [enc, setEnc] = useState<Encounter>(loadEncounter)
  const update: Update = useCallback((fn) => setEnc((prev) => fn(prev)), [])
  const [rolling, setRolling] = useState(false)

  useEffect(() => saveEncounter(enc), [enc])

  const order = useMemo(() => turnOrder(enc.list), [enc.list])
  const started = enc.round > 0
  const monsters = enc.list.filter((c) => c.side === 'monster')
  const fallen = monsters.some(isDown)

  // N / → — следующий ход, когда фокус не в поле ввода
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t?.closest('input, textarea, select, [contenteditable="true"]') || e.ctrlKey || e.metaKey || e.altKey) return
      if (!started) return
      if (e.key === 'n' || e.key === 'т' || e.key === 'ArrowRight') update(nextTurn)
      else if (e.key === 'ArrowLeft') update(prevTurn)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [started, update])

  /** Бросок на экране для этих участников, потом — что сделать с боем */
  const roll = useCallback(
    async (who: Combatant[], then: (e: Encounter) => Encounter = (e) => e) => {
      if (rolling) return
      setRolling(true)
      try {
        const values = await rollD20s(who.length)
        const ids = who.map((c) => c.id)
        update((e) => then(applyRolls(e, ids, values)))
      } finally {
        setRolling(false)
      }
    },
    [rolling, update],
  )

  const start = () => void roll(enc.list.filter((c) => c.init === null), nextTurn)
  const clearAll = () => {
    if (enc.list.length && !window.confirm('Убрать всех участников и закончить бой?')) return
    update(() => ({ list: [], round: 0, turn: null }))
  }

  return (
    <section className="it-page">
      <header className="it-head">
        <h1 className="section-title gold-text">Трекер инициативы</h1>
        <p className="it-sub">Очередь ходов, хиты и раунды — для героев и монстров из бестиария</p>
      </header>

      <div className="it-layout">
        <AddPanel enc={enc} update={update} />

        <div className="it-main">
          <div className="it-bar vt-panel" role="toolbar" aria-label="Управление боем">
            {started ? (
              <>
                <span className="it-round" aria-live="polite">
                  <small>раунд</small>
                  <b>{enc.round}</b>
                </span>
                <button type="button" className="it-btn" onClick={() => update(prevTurn)} title="Предыдущий ход (←)">
                  <ChevronLeft aria-hidden="true" /> Назад
                </button>
                <button type="button" className="it-btn is-main" onClick={() => update(nextTurn)} title="Следующий ход (N или →)">
                  Следующий ход <ChevronRight aria-hidden="true" />
                </button>
                <button type="button" className="it-btn" onClick={() => update(endCombat)} title="Сбросить броски и раунды, хиты останутся">
                  Закончить бой
                </button>
              </>
            ) : (
              <button type="button" className="it-btn is-main" onClick={start} disabled={!enc.list.length || rolling} title="Кто ещё без инициативы — бросит кости">
                {rolling ? <Loader2 className="it-spin" aria-hidden="true" /> : <Swords aria-hidden="true" />} Начать бой
              </button>
            )}
            <span className="it-bar-gap" />
            <button type="button" className="it-btn" onClick={() => void roll(monsters)} disabled={!monsters.length || rolling} title="Перебросить инициативу всем монстрам">
              <DiceShapeIcon type={20} size={18} /> Монстрам
            </button>
            {fallen && (
              <button type="button" className="it-btn" onClick={() => update(removeDefeated)} title="Убрать монстров с 0 хитов">
                <Skull aria-hidden="true" /> Павших
              </button>
            )}
            <button type="button" className="it-btn is-danger" onClick={clearAll} disabled={!enc.list.length} title="Убрать всех">
              <Trash2 aria-hidden="true" />
            </button>
          </div>

          {enc.list.length ? (
            <ol className="it-list">
              {order.map((c) => (
                <Row key={c.id} c={c} active={c.id === enc.turn} update={update} rolling={rolling} onRoll={() => void roll([c])} />
              ))}
            </ol>
          ) : (
            <div className="it-empty vt-panel">
              <Corners size={16} gold />
              <Swords aria-hidden="true" />
              <p>Добавьте монстров из бестиария и героев слева — они встанут в очередь по инициативе.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/* ---------- строка участника ---------- */

function Row({ c, active, update, rolling, onRoll }: { c: Combatant; active: boolean; update: Update; rolling: boolean; onRoll: () => void }) {
  const [hpText, setHpText] = useState('')
  /** СЛ спасброска концентрации после последнего урона; null — проверки нет */
  const [concCheck, setConcCheck] = useState<number | null>(null)
  const [initText, setInitText] = useState(c.init === null ? '' : String(c.init))
  const rowRef = useRef<HTMLLIElement>(null)

  // бросок кнопкой или перестановка снаружи — поле показывает актуальное
  useEffect(() => setInitText(c.init === null ? '' : String(c.init)), [c.init])

  useEffect(() => {
    if (active) rowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [active])

  const set = (patch: Partial<Combatant> | ((x: Combatant) => Combatant)) => update((e) => updateCombatant(e, c.id, patch))
  const amount = () => Math.abs(Math.trunc(Number(hpText.replace('−', '-'))) || 0)
  const hp = (kind: 'damage' | 'heal' | 'temp') => {
    const n = amount()
    if (!n) return
    set((x) => (kind === 'temp' ? setTemp(x, n) : applyHp(x, kind === 'damage' ? -n : n)))
    // урон по концентрирующемуся — напомнить спасбросок; на 0 хитов концентрация и так оборвётся
    if (kind === 'damage' && c.concentration) setConcCheck(applyHp(c, -n).hp > 0 ? concentrationDc(n) : null)
    setHpText('')
  }
  const onHpKey = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    // «+5» лечит, просто число — урон
    if (hpText.trim().startsWith('+')) hp('heal')
    else hp('damage')
  }
  const commitInit = () => {
    const v = parseInit(initText)
    if (v !== c.init) set({ init: v })
  }

  const down = isDown(c)
  const ratio = c.maxHp > 0 ? Math.max(0, Math.min(1, c.hp / c.maxHp)) : 0
  const tone = down ? 'down' : ratio > 0.5 ? 'ok' : ratio > 0.25 ? 'hurt' : 'bad'
  const cls = ['it-row', `is-${c.side}`, active && 'is-active', down && 'is-down'].filter(Boolean).join(' ')
  const h = c.hero

  return (
    <li className={cls} ref={rowRef} aria-current={active ? 'true' : undefined}>
      <div className="it-init">
        <span className="it-init-hex">
          <input
            className="it-init-input"
            inputMode="numeric"
            value={initText}
            aria-label={`Инициатива: ${c.name}`}
            onChange={(e) => setInitText(e.target.value)}
            onBlur={commitInit}
            onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
          />
        </span>
        <button
          type="button"
          className="it-roll"
          onClick={onRoll}
          disabled={rolling}
          title={`Бросить к20 ${c.bonus >= 0 ? '+' : '−'} ${Math.abs(c.bonus)}`}
          aria-label={`Бросить инициативу: ${c.name}`}
        >
          <DiceShapeIcon type={20} size={28} />
        </button>
      </div>

      <span className={`it-avatar is-${c.side}`} aria-hidden="true">
        {c.image ? <Img src={imageVariant(c.image, 'low')} alt="" loading="lazy" /> : c.side === 'hero' ? <UserRound /> : <Skull />}
      </span>

      <div className="it-who">
        <span className="it-name-line">
          <input className="it-name" value={c.name} aria-label="Имя" onChange={(e) => set({ name: e.target.value })} />
          {c.creatureId && (
            <Link to={statblockHref(c.creatureId)} target="_blank" rel="noopener" className="it-link" title="Статблок в новой вкладке" aria-label="Статблок">
              <ExternalLink aria-hidden="true" />
            </Link>
          )}
        </span>
        <span className="it-meta">
          <label className="it-ac" title="Класс доспеха">
            <Shield aria-hidden="true" />
            <input inputMode="numeric" value={c.ac ?? ''} aria-label="Класс доспеха" onChange={(e) => set({ ac: parseInit(e.target.value) })} />
          </label>
          <label className="it-mod" title="Модификатор инициативы">
            иниц.
            <input inputMode="numeric" value={c.bonus} aria-label="Модификатор инициативы" onChange={(e) => set({ bonus: parseInit(e.target.value) ?? 0 })} />
          </label>
          {c.cr != null && <span title="Показатель опасности">ПО {formatCR(c.cr)}</span>}
          {h?.passive != null && <span title="Пассивная Внимательность">ПВ {h.passive}</span>}
          {h?.dc != null && <span title="СЛ спасброска от заклинаний">СЛ {h.dc}</span>}
          <button
            type="button"
            className={`it-conc${c.concentration ? ' is-on' : ''}`}
            aria-pressed={!!c.concentration}
            onClick={() => {
              set({ concentration: !c.concentration })
              setConcCheck(null)
            }}
            title={c.concentration ? 'Поддерживает концентрацию — нажмите, чтобы снять' : 'Отметить концентрацию на заклинании'}
          >
            <span className="it-conc-box" aria-hidden="true">
              {c.concentration && <Check />}
            </span>
            Концентрация
          </button>
        </span>
        {concCheck != null && c.concentration && (
          <span className="it-conc-check" role="status">
            <span title={`Чтобы удержать концентрацию — спасбросок Телосложения со СЛ ${concCheck}: 10 или половина урона, если больше`}>
              Спасбросок <b>Тел</b> СЛ <b>{concCheck}</b>
            </span>
            <button type="button" onClick={() => setConcCheck(null)}>
              Удержал
            </button>
            <button
              type="button"
              className="is-lost"
              onClick={() => {
                set({ concentration: false })
                setConcCheck(null)
              }}
            >
              Сбита
            </button>
          </span>
        )}
        {!!h?.slots?.length && (
          <span className="it-slots" aria-label="Ячейки заклинаний">
            {h.slots.map((s, pool) => (
              <span key={`${s.pact ? 'p' : 's'}${s.level}`} className={`it-slot${s.pact ? ' is-pact' : ''}`} title={`${s.pact ? 'Ячейки договора' : 'Ячейки'} ${s.level} круга: свободно ${s.max - s.used} из ${s.max}`}>
                <small>{roman(s.level)}</small>
                {Array.from({ length: s.max }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={i < s.used ? 'is-used' : ''}
                    aria-label={`${s.level} круг, ячейка ${i + 1}: ${i < s.used ? 'потрачена' : 'свободна'}`}
                    onClick={() => set((x) => toggleSlot(x, pool, i))}
                  />
                ))}
              </span>
            ))}
          </span>
        )}
      </div>

      <div className={`it-hp is-${tone}`}>
        <div className="it-hp-nums">
          {down && <Skull className="it-hp-skull" aria-hidden="true" />}
          <b>{c.hp}</b>
          <span>/</span>
          <input
            className="it-hp-max"
            inputMode="numeric"
            value={c.maxHp}
            aria-label="Максимум хитов"
            onChange={(e) => {
              const m = Math.max(0, parseInit(e.target.value) ?? 0)
              set((x) => ({ ...x, maxHp: m, hp: Math.min(x.hp, m) }))
            }}
          />
          {c.temp > 0 && (
            <button type="button" className="it-temp" onClick={() => set({ temp: 0 })} title="Временные хиты — нажмите, чтобы снять">
              +{c.temp}
            </button>
          )}
        </div>
        <span className="it-hp-bar" style={{ '--r': ratio } as CSSProperties} aria-hidden="true" />
      </div>

      <div className="it-hp-ctl">
        <input
          className="it-hp-input"
          inputMode="numeric"
          value={hpText}
          aria-label={`Хиты: ${c.name}. Число и Enter — урон, «+число» — лечение`}
          title="Число и Enter — урон, «+5» и Enter — лечение"
          onChange={(e) => setHpText(e.target.value)}
          onKeyDown={onHpKey}
        />
        <button type="button" className="it-icon-btn is-dmg" onClick={() => hp('damage')} title="Урон" aria-label="Урон">
          <Minus aria-hidden="true" />
        </button>
        <button type="button" className="it-icon-btn is-heal" onClick={() => hp('heal')} title="Лечение" aria-label="Лечение">
          <Heart aria-hidden="true" />
        </button>
        <button type="button" className="it-icon-btn is-temp" onClick={() => hp('temp')} title="Временные хиты" aria-label="Временные хиты">
          <ShieldPlus aria-hidden="true" />
        </button>
      </div>

      <button type="button" className="it-icon-btn it-remove" onClick={() => update((e) => removeCombatant(e, c.id))} title="Убрать из боя" aria-label={`Убрать ${c.name}`}>
        <X aria-hidden="true" />
      </button>
    </li>
  )
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']
const roman = (n: number) => ROMAN[n] ?? String(n)

/* ---------- добавление ---------- */

type Tab = 'bestiary' | 'hero' | 'custom'

function AddPanel({ enc, update }: { enc: Encounter; update: Update }) {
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

  useEffect(() => {
    if (!added) return
    const t = window.setTimeout(() => setAdded(null), 1600)
    return () => window.clearTimeout(t)
  }, [added])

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
