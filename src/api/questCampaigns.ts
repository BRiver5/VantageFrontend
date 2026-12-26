/**
 * Кампании доски заданий (сервер: /api/quests/campaigns). Не путать с кампаниями комнат (/api/campaigns).
 * Кампанию целиком собирает сервер по зерну: то же зерно и настройки дают ту же историю.
 */
import { request } from './http'
import type { FightCreature, Quest, QuestFight, QuestNotice, QuestParams, QuestPerson, QuestPlace, QuestReward, SceneRoom } from './quests'

export interface CampaignInfo {
  id: string
  label: string
  about: string
  acts: number
  /** сколько вечеров займёт: «12–16» */
  evenings: string
  /** сколько разных историй может выйти из одной заготовки */
  variants: number
}

/** Ответ героев на развилку; act — где решали */
export interface CampaignFlag {
  decision: string
  option: string
  act: number
  label: string
}

export interface CampaignDecision {
  id: string
  act: number
  question: string
  options: { id: string; label: string }[]
}

/** Встреча при `from` и выше, а с `low` – при `from` и ниже; `when` – обстоятельство, при котором порог другой */
export interface EventCheck {
  die: number
  from: number
  low?: boolean
  when?: { label: string; from: number }
  /** когда бросать и что с повторами */
  rule: string
}

export interface CampaignAct {
  n: number
  /** запись книги, если акт написан не по той, что у кампании */
  book?: string
  level: number
  /** у официальных кампаний акт длится несколько уровней: «3–5» */
  levels?: string
  title: string
  goal: string
  synopsis: string
  opening: string
  /** что в этом акте делает злодей и что случится, если герои медлят */
  move: string
  delay: string
  signs: string[]
  /** поручения жителей и случаи в пути: у официальных кампаний */
  jobs?: { who: string; task: string; pay: string }[]
  events?: string[]
  /** заголовок таблиц акта, если это не случайные встречи */
  eventsTitle?: string
  /** бросок «встретился ли кто-то» перед таблицей встреч */
  eventCheck?: EventCheck
  /** случайные встречи: начало строки таблицы → кто это */
  meets?: Record<string, CampaignMeet>
  /** обычный квест с доски и чем он связан с историей */
  side: { hook: string; notice: QuestNotice } | null
  /** у официальных кампаний наград и боёв нет: они в книге */
  reward: QuestReward | null
  fights: QuestFight[]
  timeline: Quest['timeline']
}

export interface MeetFoe extends Omit<FightCreature, 'count'> {
  /** '3', '1к4+1' или '=' — столько же, сколько у предыдущих */
  dice: string
}

export interface MeetVariant {
  label: string
  to?: number
  foes: MeetFoe[]
  tactics?: string
  /** бой уже описан сценой: куда перейти и на какой уровень он рассчитан */
  scene?: { act: number; level: number; id: string; title: string }
}

/** Случайная встреча: описание и противники. Вариантов бывает несколько: их выбирает кость die или мастер */
export interface CampaignMeet {
  room?: SceneRoom
  tactics?: string
  die?: number
  variants: MeetVariant[]
}

export interface CampaignPerson extends QuestPerson {
  arcs: { act: number; text: string }[]
}

/** Развилка замысла: кто предатель, чего хочет злодей */
export interface CampaignAxis {
  id: string
  option: string
  label: string
  answer: string
  reveal: string
  win: string
}

export interface QuestCampaign {
  id: string
  seed: number
  campaign: string
  level: number
  level_to: number
  size: number
  theme: string | null
  theme_label: string
  edition: Quest['edition']
  title: string
  /** запись книги на сайте: сцены ссылаются на её страницы */
  book?: string
  pitch: string
  premise: string
  truth: string
  axes: CampaignAxis[]
  decisions: CampaignDecision[]
  epilogue: { needs: CampaignFlag | null; text: string }[]
  acts: CampaignAct[]
  people: CampaignPerson[]
  places: QuestPlace[]
}

export const getCampaigns = () => request<{ campaigns: CampaignInfo[]; level_max: number }>('/quests/campaigns')

export const getCampaign = (p: QuestParams & { seed: number; campaign: string }) => request<QuestCampaign>('/quests/campaign', { method: 'POST', body: p })
