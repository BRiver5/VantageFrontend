/** Панели комнаты с данными: сумка героя, состояния, короткий лист напарника */
import { useState } from 'react'
import type { Currency } from '../../../api'
import { CoinImg } from '../../../coins'
import { toggleWorn } from '../../../characters/wear'
import type { InventoryItemInstance } from '../../../types/character'
import type { CharacterCard } from '../../../types/rooms'
import { dropToTable, TransferCoinsDialog, TransferItemDialog } from '../../Items'
import { useRoom } from '../../RoomProvider'
import { patchInventoryItem, transferItem } from '../../roomsApi'
import type { HeroKit } from '../battle/heroKit'
import { cardEffects, describeEffect } from '../effectDefs'
import { relayArt, relayKey } from '../parts'
import { useEffectControl } from '../useEffects'
import { BagPanel } from './BagPanel'
import { HeroBrief } from './HeroBrief'
import { bagOf, BLANKS, invArt, invName, STATE_CHOICES, stateOf } from './heroView'
import { StatePicker } from './StatePicker'

const COINS: [Currency, string][] = [
  ['pp', 'Платина'],
  ['gp', 'Золото'],
  ['ep', 'Электрум'],
  ['sp', 'Серебро'],
  ['cp', 'Медь'],
]

/** Передать предмет: один — сразу, из стопки — спросить сколько */
export function useGive(heroId: string | null, run: (fn: () => Promise<unknown>) => void) {
  const { roomId } = useRoom()
  const [asking, setAsking] = useState<InventoryItemInstance | null>(null)
  const give = (item: InventoryItemInstance | undefined, to: string) => {
    if (!item || !heroId) return
    if (item.quantity > 1) return setAsking(item)
    const art = invArt(item)
    if (art) relayArt.set(relayKey(heroId, to, invName(item)), art)
    run(() => transferItem(roomId, heroId, item.instance_id, { to_character_id: to }))
  }
  return { give, dialog: asking && heroId ? <TransferItemDialog characterId={heroId} item={asking} onClose={() => setAsking(null)} /> : null }
}

export function BagHost({
  card,
  art,
  kit,
  mates,
  run,
  onUse,
  onGive,
  onClose,
}: {
  card: CharacterCard
  art: string | null
  kit: HeroKit
  mates: { id: string; name: string; art: string | null }[]
  run: (fn: () => Promise<unknown>) => void
  onUse: (inst: string) => void
  onGive: (item: InventoryItemInstance | undefined, to: string) => void
  onClose: () => void
}) {
  const { roomId } = useRoom()
  const [coins, setCoins] = useState(false)
  const items = kit.doc?.inventory.items ?? []
  const purse = kit.doc?.inventory.currency
  const wear = (id: string) => {
    // доспех и щит — по одному: вместе с новым снимается прежний
    const next = toggleWorn(items, id)
    const changed = next.filter((x) => items.find((o) => o.instance_id === x.instance_id)?.equipped !== x.equipped)
    run(async () => {
      for (const x of changed.sort((a, b) => Number(a.equipped) - Number(b.equipped)))
        await patchInventoryItem(roomId, card.id, x.instance_id, { equipped: x.equipped })
      kit.reload()
    })
  }
  return (
    <>
      <BagPanel
        name={card.name}
        art={art}
        items={bagOf(items)}
        blanks={BLANKS}
        coins={COINS.map(([key, label]) => ({ key, label, art: <CoinImg currency={key} size={18} />, n: purse?.[key] ?? 0 }))}
        capacity={(Number(kit.sheet?.values['char.abilities.str.score']) || 10) * 15}
        mates={mates}
        onWear={wear}
        onUse={onUse}
        onGive={(id, to) =>
          onGive(
            items.find((x) => x.instance_id === id),
            to,
          )
        }
        onDrop={(id) => {
          const it = items.find((x) => x.instance_id === id)
          if (it) run(() => dropToTable(roomId, card.id, it).then(kit.reload))
        }}
        onCoins={mates.length ? () => setCoins(true) : undefined}
        onClose={onClose}
      />
      {coins && purse && <TransferCoinsDialog characterId={card.id} purse={purse} onClose={() => setCoins(false)} />}
    </>
  )
}

export function StateHost({ card, run, onClose }: { card: CharacterCard; run: (fn: () => Promise<unknown>) => void; onClose: () => void }) {
  const { apply, remove } = useEffectControl({ card })
  const now = cardEffects(card).map((e) => ({ e, s: stateOf(e) }))
  return (
    <StatePicker
      name={card.name}
      all={STATE_CHOICES}
      on={now.map((x) => x.s.code)}
      onToggle={(code) => {
        const was = now.find((x) => x.s.code === code)
        const pick = STATE_CHOICES.find((x) => x.code === code)
        if (was) run(() => remove(describeEffect(was.e.label, { id: was.e.id, code: was.e.code })))
        else if (pick) run(() => apply({ label: pick.label, code, expires: 'never', rounds_left: null, concentration: false }))
      }}
      onClose={onClose}
    />
  )
}

export function BriefHost({ card, art, player, onClose }: { card: CharacterCard; art: string | null; player?: string; onClose: () => void }) {
  const row = (label: string, v: number | null | undefined): [string, string][] => (v == null ? [] : [[label, String(v)]])
  return (
    <HeroBrief
      hero={{
        name: card.name,
        line: [`${card.level} уровень`, player].filter(Boolean).join(' · '),
        art,
        hp: card.hp.current,
        max: card.hp.max,
        stats: [],
        rows: [
          ['Класс доспеха', String(card.ac)],
          ...row('Внимательность', card.passive_perception),
          ...row('Проницательность', card.passive_insight),
          ...row('Анализ', card.passive_investigation),
          ...cardEffects(card).map((e): [string, string] => {
            const s = stateOf(e)
            return [s.label, s.rounds ? `${s.rounds} р.` : '']
          }),
        ],
      }}
      onClose={onClose}
    />
  )
}
