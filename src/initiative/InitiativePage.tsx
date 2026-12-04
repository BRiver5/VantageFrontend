/**
 * Трекер инициативы: герои и монстры в одной очереди ходов, хиты, раунды.
 * Живёт целиком в браузере (localStorage) — без комнаты и без сервера; бестиарий
 * и «Мои персонажи» только подставляют числа.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  Dices,
  ExternalLink,
  Heart,
  Loader2,
  Minus,
  Plus,
  Search,
  Shield,
  ShieldPlus,
  Skull,
  Swords,
  Trash2,
  UserRound,
  X,
} from 'lucide-react'
import { fetchPage, formatCR, getSheet, imageVariant, listMyCharacters, realImage, splitTitle, type Character, type Creature } from '../api'
import { useAuth } from '../auth/AuthContext'
import { valuesOf } from '../characters/sheetView'
import { parsePortrait } from '../characters/portrait'
import { Img } from '../media'
import {
  abilityMod,
  addCombatants,
  applyHp,
  d20,
  endCombat,
  isDown,
  loadEncounter,
  nextTurn,
  parseInit,
  prevTurn,
  removeCombatant,
  removeDefeated,
  rollFormula,
  rollInitiative,
  saveEncounter,
  setTemp,
  turnOrder,
  updateCombatant,
  type Combatant,
  type Encounter,
} from './tracker'

type Update = (fn: (e: Encounter) => Encounter) => void

export default function InitiativePage() {
  const [enc, setEnc] = useState<Encounter>(loadEncounter)
  const update: Update = useCallback((fn) => setEnc((prev) => fn(prev)), [])

  useEffect(() => saveEncounter(enc), [enc])

  const order = useMemo(() => turnOrder(enc.list), [enc.list])
  const started = enc.round > 0
  const heroes = enc.list.filter((c) => c.side === 'hero').length
  const monsters = enc.list.length - heroes
  const fallen = enc.list.some((c) => c.side === 'monster' && isDown(c))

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

  const start = () => update((e) => nextTurn(rollInitiative(e, 'missing')))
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
          <div className="it-bar" role="toolbar" aria-label="Управление боем">
            {started ? (
              <>
                <span className="it-round" aria-live="polite">
                  Раунд <b>{enc.round}</b>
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
              <button type="button" className="it-btn is-main" onClick={start} disabled={!enc.list.length} title="Кто ещё без инициативы — бросит автоматически">
                <Swords aria-hidden="true" /> Начать бой
              </button>
            )}
            <span className="it-bar-gap" />
            <button type="button" className="it-btn" onClick={() => update((e) => rollInitiative(e, 'monsters'))} disabled={!monsters} title="Перебросить инициативу всем монстрам">
              <Dices aria-hidden="true" /> Монстрам
            </button>
            {fallen && (
              <button type="button" className="it-btn" onClick={() => update(removeDefeated)} title="Убрать монстров с 0 хитов">
                <Skull aria-hidden="true" /> Убрать павших
              </button>
            )}
            <button type="button" className="it-btn is-danger" onClick={clearAll} disabled={!enc.list.length}>
              <Trash2 aria-hidden="true" /> Очистить
            </button>
          </div>

          {enc.list.length ? (
            <>
              <p className="it-count">
                Героев: {heroes} · Монстров: {monsters}
                {!started && ' · у кого нет инициативы, бросит при начале боя'}
              </p>
              <ol className="it-list">
                {order.map((c) => (
                  <Row key={c.id} c={c} active={c.id === enc.turn} update={update} />
                ))}
              </ol>
            </>
          ) : (
            <div className="it-empty">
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

function Row({ c, active, update }: { c: Combatant; active: boolean; update: Update }) {
  const [hpText, setHpText] = useState('')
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

  return (
    <li className={cls} ref={rowRef} aria-current={active ? 'true' : undefined}>
      <div className="it-init">
        <input
          className="it-init-input"
          inputMode="numeric"
          value={initText}
          placeholder="—"
          aria-label={`Инициатива: ${c.name}`}
          onChange={(e) => setInitText(e.target.value)}
          onBlur={commitInit}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        />
        <button type="button" className="it-icon-btn" onClick={() => set({ init: d20() + c.bonus })} title={`Бросить к20 ${c.bonus >= 0 ? '+' : '−'} ${Math.abs(c.bonus)}`} aria-label="Бросить инициативу">
          <Dices aria-hidden="true" />
        </button>
      </div>

      <span className="it-avatar" aria-hidden="true">
        {c.image ? <Img src={imageVariant(c.image, 'low')} alt="" loading="lazy" /> : c.side === 'hero' ? <UserRound /> : <Skull />}
      </span>

      <div className="it-who">
        <input className="it-name" value={c.name} aria-label="Имя" onChange={(e) => set({ name: e.target.value })} />
        <span className="it-meta">
          <span className={`it-side is-${c.side}`}>{c.side === 'hero' ? 'Герой' : 'Монстр'}</span>
          <label className="it-ac" title="Класс доспеха">
            <Shield aria-hidden="true" />
            <input
              inputMode="numeric"
              value={c.ac ?? ''}
              placeholder="—"
              aria-label="Класс доспеха"
              onChange={(e) => set({ ac: parseInit(e.target.value) })}
            />
          </label>
          <span className="it-mod" title="Модификатор инициативы">
            иниц.{' '}
            <input
              inputMode="numeric"
              value={c.bonus}
              aria-label="Модификатор инициативы"
              onChange={(e) => set({ bonus: parseInit(e.target.value) ?? 0 })}
            />
          </span>
          {c.cr != null && <span className="it-cr">ПО {formatCR(c.cr)}</span>}
          {c.creatureId && (
            <Link to={`/bestiary/${c.creatureId}`} target="_blank" rel="noopener" className="it-link" title="Статблок в новой вкладке">
              статблок <ExternalLink aria-hidden="true" />
            </Link>
          )}
        </span>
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
          placeholder="±"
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

/* ---------- добавление ---------- */

type Tab = 'bestiary' | 'hero' | 'custom'

function AddPanel({ enc, update }: { enc: Encounter; update: Update }) {
  const [tab, setTab] = useState<Tab>('bestiary')
  const tabs: { key: Tab; label: string }[] = [
    { key: 'bestiary', label: 'Бестиарий' },
    { key: 'hero', label: 'Герои' },
    { key: 'custom', label: 'Своё' },
  ]
  return (
    <aside className="it-add" aria-label="Добавить участников">
      <div className="it-tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`it-tab${tab === t.key ? ' is-on' : ''}`} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'bestiary' && <BestiaryPicker update={update} started={enc.round > 0} />}
      {tab === 'hero' && <HeroPicker enc={enc} update={update} />}
      {tab === 'custom' && <ManualForm update={update} />}
    </aside>
  )
}

function BestiaryPicker({ update, started }: { update: Update; started: boolean }) {
  const [q, setQ] = useState('')
  const [items, setItems] = useState<Creature[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [count, setCount] = useState(1)
  const [rollHp, setRollHp] = useState(false)
  const [added, setAdded] = useState<string | null>(null)

  useEffect(() => {
    const query = q.trim()
    if (query.length < 2) {
      setItems(null)
      setError(null)
      return
    }
    let alive = true
    setLoading(true)
    const t = window.setTimeout(() => {
      fetchPage<Creature>('creatures', { q: query, limit: 15, view: 'card' })
        .then((page) => alive && (setItems(page.items), setError(null)))
        .catch(() => alive && setError('Не удалось загрузить бестиарий'))
        .finally(() => alive && setLoading(false))
    }, 250)
    return () => {
      alive = false
      window.clearTimeout(t)
    }
  }, [q])

  useEffect(() => {
    if (!added) return
    const t = window.setTimeout(() => setAdded(null), 1600)
    return () => window.clearTimeout(t)
  }, [added])

  const add = (c: Creature) => {
    const name = splitTitle(c.name).ru
    const bonus = abilityMod(c.dexterity)
    const image = realImage(c.image_gallery) ?? realImage(c.image_url)
    const items = Array.from({ length: count }, () => {
      const hp = (rollHp ? rollFormula(c.hp_formula) : null) ?? c.hp ?? 1
      return {
        name,
        side: 'monster' as const,
        // монстрам бросаем сразу — мастер обычно не вводит их вручную
        init: d20() + bonus,
        bonus,
        hp,
        maxHp: hp,
        temp: 0,
        ac: c.ac ?? null,
        creatureId: c.id,
        image,
        cr: c.challenge_rating,
      }
    })
    update((e) => addCombatants(e, items))
    setAdded(`${name}${count > 1 ? ` ×${count}` : ''}`)
  }

  return (
    <div className="it-pane">
      <label className="it-search">
        <Search aria-hidden="true" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Гоблин, дракон, нежить…" aria-label="Поиск в бестиарии" autoFocus />
        {loading && <Loader2 className="it-spin" aria-hidden="true" />}
      </label>

      <div className="it-opts">
        <span className="it-stepper" aria-label="Сколько добавить">
          <button type="button" onClick={() => setCount((n) => Math.max(1, n - 1))} aria-label="Меньше">
            <Minus aria-hidden="true" />
          </button>
          <b>×{count}</b>
          <button type="button" onClick={() => setCount((n) => Math.min(20, n + 1))} aria-label="Больше">
            <Plus aria-hidden="true" />
          </button>
        </span>
        <span className="it-seg" role="radiogroup" aria-label="Хиты монстров">
          <button type="button" role="radio" aria-checked={!rollHp} className={!rollHp ? 'is-on' : ''} onClick={() => setRollHp(false)} title="Средние хиты из статблока">
            Средние хиты
          </button>
          <button type="button" role="radio" aria-checked={rollHp} className={rollHp ? 'is-on' : ''} onClick={() => setRollHp(true)} title="Бросить хиты по формуле">
            Бросок
          </button>
        </span>
      </div>

      {added && (
        <p className="it-added" role="status">
          Добавлено: {added}
          {started && ' — уже в очереди'}
        </p>
      )}
      {error && <p className="it-note is-error">{error}</p>}
      {items === null && !error && <p className="it-note">Введите хотя бы две буквы названия.</p>}
      {items?.length === 0 && <p className="it-note">Ничего не нашлось.</p>}

      {!!items?.length && (
        <ul className="it-results">
          {items.map((c) => {
            const img = realImage(c.image_gallery) ?? realImage(c.image_url)
            const { ru, en } = splitTitle(c.name)
            return (
              <li key={c.id}>
                <button type="button" className="it-result" onClick={() => add(c)} title={`Добавить ${ru}${count > 1 ? ` ×${count}` : ''}`}>
                  <span className="it-avatar" aria-hidden="true">
                    {img ? <Img src={imageVariant(img, 'low')} alt="" loading="lazy" /> : <Skull />}
                  </span>
                  <span className="it-result-text">
                    <b>{ru}</b>
                    <small>
                      ПО {formatCR(c.challenge_rating)} · КД {c.ac ?? '—'} · {c.hp} хитов{c.hp_formula ? ` (${c.hp_formula})` : ''}
                      {en && <i> · {en}</i>}
                    </small>
                  </span>
                  <Plus className="it-result-add" aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function HeroPicker({ enc, update }: { enc: Encounter; update: Update }) {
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

  const inFight = new Set(enc.list.map((c) => c.characterId).filter(Boolean))

  const add = async (ch: Character) => {
    setBusy(ch.id)
    setError(null)
    try {
      const { num } = valuesOf(await getSheet(ch.id))
      const maxHp = num('char.hp.max', 1)
      update((e) =>
        addCombatants(e, [
          {
            name: ch.character_name || 'Герой',
            side: 'hero',
            init: null,
            bonus: num('char.init'),
            hp: Math.min(maxHp, num('char.hp.current', maxHp)),
            maxHp,
            temp: num('char.hp.temp'),
            ac: num('char.ac', 10),
            characterId: ch.id,
            image: parsePortrait(ch.avatar_url).src,
          },
        ]),
      )
    } catch {
      setError('Не удалось прочитать лист персонажа')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="it-pane">
      <ManualForm update={update} side="hero" />
      <h3 className="it-pane-title">Мои персонажи</h3>
      {!ready ? null : !user ? (
        <p className="it-note">
          <Link to="/login">Войдите</Link>, чтобы добавлять своих персонажей с их хитами и КД.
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
            return (
              <li key={ch.id}>
                <button type="button" className="it-result" onClick={() => add(ch)} disabled={here || busy === ch.id}>
                  <span className="it-avatar" aria-hidden="true">
                    {img ? <Img src={imageVariant(img, 'low')} alt="" loading="lazy" /> : <UserRound />}
                  </span>
                  <span className="it-result-text">
                    <b>{ch.character_name || 'Без имени'}</b>
                    <small>{here ? 'уже в бою' : 'хиты, КД и инициатива — из листа'}</small>
                  </span>
                  {busy === ch.id ? <Loader2 className="it-spin" aria-hidden="true" /> : !here && <Plus className="it-result-add" aria-hidden="true" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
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
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={fixedSide === 'hero' || side === 'hero' ? 'Арагорн' : 'Бандит'} />
      </label>
      <label className="it-field">
        <span>Инициатива</span>
        <input inputMode="numeric" value={init} onChange={(e) => setInit(e.target.value)} placeholder="к20" />
      </label>
      <label className="it-field">
        <span>Мод.</span>
        <input inputMode="numeric" value={bonus} onChange={(e) => setBonus(e.target.value)} placeholder="+0" />
      </label>
      <label className="it-field">
        <span>Хиты</span>
        <input inputMode="numeric" value={hp} onChange={(e) => setHp(e.target.value)} placeholder="10" />
      </label>
      <label className="it-field">
        <span>КД</span>
        <input inputMode="numeric" value={ac} onChange={(e) => setAc(e.target.value)} placeholder="—" />
      </label>
      <button type="submit" className="it-btn is-main it-form-submit">
        <Plus aria-hidden="true" /> Добавить
      </button>
    </form>
  )
}
