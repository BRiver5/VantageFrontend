/** Отряд за столом у официальной кампании: сколько героев и какого они уровня в каждом акте. Живёт в браузере, по кампаниям */
import { useMemo, useState } from 'react'
import type { QuestCampaign } from '../../api/questCampaigns'
import { clampInt } from '../../lib/math'
import { readJson, writeJson } from '../../lib/storage'
import { rateFight } from './fight'

export const PARTY_MAX = 8

export interface CampaignParty {
  size: number
  /** акт → уровень, если он не такой, как в книге */
  levels: Record<string, number>
}

const keyOf = (id: string) => `vantage.quests.party.${id}`

/** Сохранённое — в отряд; мусор и лишние акты отбрасываем */
export function cleanParty(raw: unknown, c: QuestCampaign): CampaignParty {
  const { size, levels } = (raw && typeof raw === 'object' ? raw : {}) as { size?: unknown; levels?: unknown }
  const own = Object.entries(levels && typeof levels === 'object' ? levels : {}).filter(
    ([n, v]) => typeof v === 'number' && c.acts.some((a) => String(a.n) === n && a.level !== v),
  )
  return {
    size: typeof size === 'number' ? clampInt(size, 1, PARTY_MAX) : c.size,
    levels: Object.fromEntries(own.map(([n, v]) => [n, clampInt(v as number, 1, 20)])),
  }
}

/** Та же кампания с боями, пересчитанными под отряд */
export function forParty(c: QuestCampaign, party: CampaignParty): QuestCampaign {
  if (party.size === c.size && Object.keys(party.levels).length === 0) return c
  return {
    ...c,
    size: party.size,
    acts: c.acts.map((a) => {
      const level = party.levels[a.n] ?? a.level
      return { ...a, level, fights: a.fights.map((f) => ({ ...f, ...rateFight(f.creatures, level, party.size) })) }
    }),
  }
}

export function useCampaignParty(book: QuestCampaign) {
  const [party, setParty] = useState(() => cleanParty(readJson(keyOf(book.id)), book))
  const change = (next: CampaignParty) => {
    const clean = cleanParty(next, book)
    setParty(clean)
    writeJson(keyOf(book.id), clean)
  }
  return {
    campaign: useMemo(() => forParty(book, party), [book, party]),
    setSize: (size: number) => change({ ...party, size }),
    setLevel: (act: number, level: number) => change({ ...party, levels: { ...party.levels, [act]: level } }),
  }
}

export type PartyControl = Omit<ReturnType<typeof useCampaignParty>, 'campaign'>
