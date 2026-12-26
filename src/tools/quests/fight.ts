/** Бой для четырёх героев по правилам 2014 года: сложность и опыт по составу противников */
import type { MeetFoe } from '../../api/questCampaigns'
import type { FightCreature, QuestFight } from '../../api/quests'
import { parseDice } from '../../creature/dice'
import { rateEncounter } from '../../rooms/gm/encounter'

export function rateFight(creatures: FightCreature[], level: number, party: number): Omit<QuestFight, 'scene' | 'title' | 'at'> {
  const r = rateEncounter(
    Array.from({ length: party }, () => level),
    creatures.flatMap((c) => Array.from({ length: c.count }, () => c.cr)),
  )
  const { easy, medium, hard, deadly } = r.thresholds
  return {
    difficulty: 'moderate',
    rating: r.difficulty,
    target: medium,
    xp: r.baseXp,
    adjusted: r.adjustedXp,
    scale: Object.entries({ easy, medium, hard, deadly }).map(([key, xp]) => ({ key, xp })),
    creatures,
  }
}

/** «3», «2к6+3», «=» (сколько предыдущих), «=+1»: сколько противников, если на костях выпало dice */
export function countsOf(foes: MeetFoe[], dice: number[][]): FightCreature[] {
  let at = 0
  let prev = 0
  const all = foes.map(({ dice: raw, ...creature }) => {
    const d = parseDice(raw)
    const count = d ? dice[at++].reduce((s, x) => s + x, 0) + d.bonus : raw.startsWith('=') ? prev + Number(raw.slice(1) || 0) : Number(raw)
    prev = count
    return { ...creature, count }
  })
  // «1к4−1 огров» может не дать ни одного
  return all.filter((x) => x.count > 0)
}
