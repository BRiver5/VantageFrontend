/** Решения героев в кампании: что открыто, что закрыто и где откликнется. Хранятся в браузере по кампании. */
import type { CampaignDecision, QuestCampaign } from '../../api/questCampaigns'
import type { Chosen } from './NodeDetail'

export const choiceKey = (id: string) => `vantage.quests.campaign.${id}`

/** Сохранённые решения: чужие и устаревшие ключи отбрасываем */
export function cleanChosen(raw: unknown, decisions: CampaignDecision[]): Chosen {
  if (!raw || typeof raw !== 'object') return {}
  const out: Chosen = {}
  for (const d of decisions) {
    const v = (raw as Record<string, unknown>)[d.id]
    if (typeof v === 'string' && d.options.some((o) => o.id === v)) out[d.id] = v
  }
  return out
}

/** Подходит ли строка к решениям: решение ещё не принято — подходит любая */
export const fits = (need: { decision: string; option: string } | null, chosen: Chosen) =>
  !need || !chosen[need.decision] || chosen[need.decision] === need.option

/** В каких актах отзовётся решение */
export function echoActs(c: QuestCampaign, decision: string): number[] {
  return c.acts
    .filter(
      (a) =>
        a.timeline.scenes.some((s) => s.echoes?.some((e) => e.decision === decision)) ||
        a.timeline.edges.some((e) => e.needs?.some((n) => n.decision === decision)),
    )
    .map((a) => a.n)
}

/** Улики кампании: где лежит, что говорит и на кого указывает */
export function cluesOf(c: QuestCampaign) {
  return c.acts.flatMap((a) => a.timeline.scenes.flatMap((s) => (s.clues ?? []).map((clue) => ({ act: a.n, scene: s.id, title: s.title, clue }))))
}
