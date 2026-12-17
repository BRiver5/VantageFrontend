/**
 * Бой: заставки входа в бой и конца боя.
 */
import { useDelayedEffect } from '../../../hooks/useDelayedEffect'

/** Заставка входа в бой: два удара клинком и надпись */
export function BattleIntro({ onDone }: { onDone: () => void }) {
  useDelayedEffect(1650, [onDone], () => {
    onDone()
  })
  return (
    <div className="bt-intro" aria-hidden="true">
      <span className="bt-slash is-a" />
      <span className="bt-slash is-b" />
      <b>К бою!</b>
    </div>
  )
}

/** Заставка конца боя */
export function BattleOutro({ onDone }: { onDone: () => void }) {
  useDelayedEffect(1300, [onDone], () => {
    onDone()
  })
  return (
    <div className="bt-outro" aria-hidden="true">
      <b>Бой окончен</b>
    </div>
  )
}
