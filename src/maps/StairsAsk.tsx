/** Жетон встал на лестницу: перейти на другой этаж или остаться. Без ответа он не переходит. */
import { Button } from '../ui/kit'
import type { StairsOffer } from './types'

export function StairsAsk({ offer, onGo, onStay }: { offer: StairsOffer; onGo: () => void; onStay: () => void }) {
  return (
    <div className="rl-warn is-ask is-stairs" role="alertdialog" aria-label="Лестница">
      <span>
        {offer.up ? 'Подняться' : 'Спуститься'}: <b>{offer.name || 'другой этаж'}</b>?
      </span>
      <Button variant="frame" size="sm" onClick={onGo}>
        {offer.up ? 'Подняться' : 'Спуститься'}
      </Button>
      <Button variant="quiet" onClick={onStay}>
        Остаться
      </Button>
    </div>
  )
}
