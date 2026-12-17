/** Строка участника в трекере инициативы: портрет, инициатива, хиты, КД, состояния, ячейки и меню. */
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { Check, ExternalLink, Heart, Minus, Shield, ShieldPlus, Skull, UserRound, X } from 'lucide-react'
import { formatCR, imageVariant } from '../api'
import { statblockHref } from '../tools/trackerBridge'
import { Img } from '../media'
import { DiceShapeIcon } from '../dice/DiceShapeIcons'
import { applyHp, concentrationDc, isDown, parseInit, removeCombatant, setTemp, toggleSlot, updateCombatant, type Combatant, type Encounter } from './tracker'

export type Update = (fn: (e: Encounter) => Encounter) => void

export function Row({ c, active, update, rolling, onRoll }: { c: Combatant; active: boolean; update: Update; rolling: boolean; onRoll: () => void }) {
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
