/** Акт, где играют одну цепочку сцен из нескольких: какую, решает ответ на решение кампании («кто злодей») */
import type { CampaignAct } from '../../api/questCampaigns'
import type { Chosen } from './NodeDetail'

/** Решение, от которого зависят сцены акта */
export const wayOf = (act: CampaignAct): string | undefined => act.timeline.scenes.find((s) => s.way)?.way?.decision

/** Тот же акт без чужих цепочек; ответа нет — все сцены на месте */
export function forWay(act: CampaignAct, chosen: Chosen): CampaignAct {
  const { scenes, edges, endings } = act.timeline
  const own = scenes.filter((s) => !s.way || (chosen[s.way.decision] ?? s.way.option) === s.way.option)
  if (own.length === scenes.length) return act
  const ids = new Set([...own, ...endings].map((x) => x.id))
  return { ...act, timeline: { ...act.timeline, scenes: own, edges: edges.filter((e) => ids.has(e.from) && ids.has(e.to)) } }
}
