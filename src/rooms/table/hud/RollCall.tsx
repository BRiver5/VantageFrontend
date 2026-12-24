/**
 * Проверка посреди экрана: название, Сл и крупный d20. Мастер попросил — ждёт нажатия;
 * свой бросок (auto) катится сразу. Кубик катит onRoll — общие 3D-кости сайта.
 */
import { useEffect, useRef, useState } from 'react'
import type { RollMode } from './CheckFan'
import { signed } from './signed'

export interface Call {
  title: string
  ability: string
  bonus: number
  /** Сл; null — мастер скрыл или её нет */
  dc?: number | null
  mode?: RollMode
  auto?: boolean
}

const HEX = 'M50 3 L92 27 V75 L50 99 L8 75 V27 Z'
const FACETS = 'M50 3 L25 36 L8 27 M50 3 L75 36 L92 27 M25 36 H75 L50 78 Z M25 36 L8 75 L50 78 L92 75 L75 36 M50 78 V99'

export function RollCall({
  call,
  onRoll,
  onDone,
  onClose,
}: {
  call: Call
  onRoll: (dice: number) => Promise<number[]>
  onDone?: (total: number, ok: boolean | null) => void
  onClose: () => void
}) {
  const [dice, setDice] = useState<number[] | null>(null)
  const [rolling, setRolling] = useState(false)
  const started = useRef(false)
  const picked = dice && (call.mode === 'dis' ? Math.min(...dice) : Math.max(...dice))
  const total = picked == null ? null : picked + call.bonus
  const ok = total == null || call.dc == null ? null : total >= call.dc

  const roll = async () => {
    if (started.current) return
    started.current = true
    setRolling(true)
    const got = await onRoll(call.mode ? 2 : 1).catch(() => null)
    // бросок не удался: причину показывает экран, здесь просто закрыться
    if (!got) return onClose()
    // дать разглядеть грань, прежде чем кость сменится итогом
    await new Promise((r) => setTimeout(r, 700))
    const v = call.mode === 'dis' ? Math.min(...got) : Math.max(...got)
    setDice(got)
    setRolling(false)
    onDone?.(v + call.bonus, call.dc == null ? null : v + call.bonus >= call.dc)
  }
  const rollRef = useRef(roll)
  useEffect(() => {
    if (!call.auto) return
    const id = setTimeout(() => void rollRef.current(), 60)
    return () => clearTimeout(id)
  }, [call.auto])
  // итог гаснет сам
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!dice) return
    const id = setTimeout(() => close.current(), 4500)
    return () => clearTimeout(id)
  }, [dice])

  return (
    <section
      className={`bh-call${rolling ? ' is-rolling' : ''}${dice ? ' is-done' : ''}${ok === true ? ' is-ok' : ok === false ? ' is-fail' : ''}`}
      aria-label={call.title}
      aria-live="polite"
    >
      <i className="bh-call-ability">{call.title.startsWith(call.ability) ? null : call.ability}</i>
      <h2>{call.title}</h2>
      {call.dc != null && <span className="bh-call-dc">Сл {call.dc}</span>}
      <button type="button" className="bh-call-die" onClick={dice ? onClose : () => void roll()} aria-label={dice ? `Итог: ${total}` : 'Бросить d20'}>
        <svg viewBox="0 0 100 102" aria-hidden="true">
          <path className="bh-call-body" d={HEX} />
          <path className="bh-call-facets" d={FACETS} />
        </svg>
        <b className={picked === 20 ? 'is-crit' : picked === 1 ? 'is-fumble' : ''}>{total ?? 20}</b>
      </button>
      <span className="bh-call-sum">
        {dice
          ? dice.map((d, i) => (
              <i key={i} className={dice.length > 1 && i !== dice.indexOf(picked!) ? 'is-off' : ''}>
                {d}
              </i>
            ))
          : call.mode && <i>{call.mode === 'adv' ? 'Преимущество' : 'Помеха'}</i>}
        <b>{signed(call.bonus)}</b>
      </span>
      {ok != null && <strong className="bh-call-end">{ok ? 'Успех' : 'Провал'}</strong>}
    </section>
  )
}
