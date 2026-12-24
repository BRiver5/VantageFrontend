/**
 * Стол: предметы на столешнице — жетоны существ и находки.
 */
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Gem, Backpack } from 'lucide-react'
import type { AnyCreature, RoomItem } from '../../../types/rooms'
import { isFullCreature } from '../../../types/rooms'
import { creatureArt, creatureHp, creatureName, Hex, itemArt, itemName, originFromEvent, seed, type Origin } from '../parts'
import { EffectSigils } from '../effects'
import { auraClass, creatureEffects, showEffect } from '../effectDefs'
import { Img } from '../../../media'
import { slideFrom } from './motion'

/* ---------- существо на столе ---------- */

export function Token({ c, count, onOpen }: { c: AnyCreature; count: number; onOpen: (o: Origin) => void }) {
  const hp = creatureHp(c)
  const dx = (seed(c.id, 1) * 26 - 13).toFixed(0)
  const dy = (seed(c.id, 2) * 22 - 11).toFixed(0)
  const r = (seed(c.id, 4) * 16 - 8).toFixed(1)
  const hidden = isFullCreature(c) && c.on_screen_only
  const fx = creatureEffects(c).map(showEffect)
  return (
    <button
      type="button"
      className={`tb-token${hp.ratio === 0 ? ' is-down' : ''}${hidden ? ' is-hidden' : ''}${count > 8 ? ' is-small' : ''} ${auraClass(fx)}`}
      style={{ '--dx': `${dx}`, '--dy': `${dy}`, '--r': `${r}deg` } as CSSProperties}
      onClick={(e) => onOpen(originFromEvent(e))}
      aria-label={`${creatureName(c)}: открыть карту`}
    >
      <Hex plain={creatureArt(c)} name={creatureName(c)} tone="enemy" />
      <EffectSigils effects={fx} size="sm" />
      <b>{creatureName(c)}</b>
    </button>
  )
}

/* ---------- предмет на столе ---------- */

export function Loot({ item, origin, onOpen }: { item: RoomItem; origin?: Origin; onOpen: (o: Origin) => void }) {
  const el = useRef<HTMLButtonElement>(null)
  const art = itemArt(item)
  const [broken, setBroken] = useState(false)
  const dx = (seed(item.id, 5) * 26 - 13).toFixed(0)
  const dy = (seed(item.id, 6) * 22 - 11).toFixed(0)
  const r = (seed(item.id, 7) * 20 - 10).toFixed(1)
  useLayoutEffect(() => {
    if (el.current && origin) slideFrom(el.current, origin)
    // только при появлении
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <button
      ref={el}
      type="button"
      className={`tb-loot${item.magic_item ? ' is-magic' : ''}`}
      style={{ '--dx': `${dx}`, '--dy': `${dy}`, '--r': `${r}deg` } as CSSProperties}
      data-loot={item.id}
      onClick={(e) => onOpen(originFromEvent(e))}
      aria-label={`${itemName(item)}${item.quantity > 1 ? `, ${item.quantity} шт.` : ''}: рассмотреть`}
    >
      <span className="tb-loot-art" data-art>
        {art && !broken ? <Img src={art} alt="" draggable={false} onError={() => setBroken(true)} /> : item.magic_item ? <Gem aria-hidden="true" /> : <Backpack aria-hidden="true" />}
      </span>
      <span className="tb-loot-tag">
        {itemName(item)}
        {item.quantity > 1 && <em> ×{item.quantity}</em>}
      </span>
    </button>
  )
}
