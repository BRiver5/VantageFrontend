/**
 * Трекер инициативы: герои и монстры в одной очереди ходов, хиты, раунды.
 * Живёт целиком в браузере (localStorage) — без комнаты и без сервера; бестиарий
 * и «Мои персонажи» только подставляют числа. Инициативу бросают общие 3D-кости.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Loader2, Skull, Swords, Trash2 } from 'lucide-react'
import { Corners } from '../ornaments'
import { DiceShapeIcon } from '../dice/DiceShapeIcons'
import { rollDice } from '../dice/diceControl'
import {
  applyRolls,
  d20,
  endCombat,
  isDown,
  loadEncounter,
  nextTurn,
  prevTurn,
  removeDefeated,
  saveEncounter,
  turnOrder,
  type Combatant,
  type Encounter,
} from './tracker'
import { Row, type Update } from './InitiativeRow'
import { AddPanel } from './AddPanel'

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
