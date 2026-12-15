/**
 * Доска заданий (сервер: /api/quests). Квест целиком собирает сервер по зерну и тропу —
 * та же ссылка открывает тот же квест; здесь только запросы и типы.
 */
import { request } from './http'
import type { Edition } from '../editions/edition'

export type Sex = 'm' | 'f'
export type FightDiff = 'low' | 'moderate' | 'high'
export type EndingReward = 'full' | 'half' | 'none' | 'alt'
export type SceneKind = 'social' | 'explore' | 'combat' | 'finale'

/** Вещь в награду: магический предмет (сокровищница) или снаряжение (кузница) */
export interface RewardItem {
  kind: 'item' | 'equipment'
  id: string
  name: string
  rarity: string | null
  rarity_label: string | null
  attune: boolean
  image?: string | null
  type?: string
  desc?: string
  /** свойства снаряжения: «КД 16», «1к8 рубящий», «вес 55 фнт.» */
  stats?: string[]
  /** цена снаряжения: «75 зм» */
  cost?: string
}

export interface QuestReward {
  coins: number
  item: RewardItem | null
  document: string | null
  favor: string | null
  text: string
}

export interface QuestClient {
  name: string
  title: string
  people: string
  sex: Sex
}

/** Объявление на доске: то, что видят игроки */
export interface QuestNotice {
  id: string
  seed: number
  trope: string
  trope_label: string
  level: number
  size: number
  tier: number
  theme: string | null
  theme_label: string
  edition: Edition
  terrain: string
  terrain_label: string
  title: string
  goal: string
  body: string
  client: QuestClient | null
  reward: QuestReward
  deadline: string
}

export interface StatblockRef {
  id: string
  name: string
  cr: number
  image?: string | null
}

export interface QuestPerson {
  key: string
  label: string
  name: string
  title: string
  people: string
  sex: Sex
  does?: string
  price?: string
  appearance?: string
  trait?: string
  mannerism?: string
  want?: string
  secret?: string
  voice?: string
  statblock: StatblockRef | null
  scenes: string[]
}

/** Предмет сюжета: груз, который везут, или вещь, которую крадут */
export interface QuestThing {
  key: string
  name: string
  note?: string
}

export interface QuestPlace {
  key: string
  kind: 'settlement' | 'tavern' | 'place'
  name: string
  what: string
  set: { kind: string; seed: number; theme: string | null } | null
  /** весь набор генератора — у поселения и таверны */
  fields?: { key: string; label: string; value: string | string[] }[]
  scenes: string[]
}

export interface FightCreature {
  id: string
  slug: string
  name: string
  cr: number
  xp: number
  count: number
  image?: string | null
}

export interface QuestFight {
  scene: string
  title: string
  at: string
  difficulty: FightDiff
  /** сложность по правилам редакции: low…beyond (2024) или trivial…deadly (2014) */
  rating: string
  target: number
  xp: number
  adjusted: number
  /** пороги сложности партии: easy…deadly (2014, сравнивать с adjusted) или low…high (2024, с xp) */
  scale?: { key: string; xp: number }[]
  creatures: FightCreature[]
}

export interface TimelineScene {
  id: string
  kind: SceneKind
  title: string
  at: string
  text: string
  people: string[]
  fight: boolean
  twist: boolean
}

export interface TimelineEdge {
  from: string
  to: string
  choice: string
  sets: string[]
  requires: string[]
  twist: boolean
}

export interface TimelineEnding {
  id: string
  title: string
  text: string
  then: string
  reward: EndingReward
  reward_label: string
  twist: boolean
}

export interface Quest {
  id: string
  seed: number
  trope: string
  trope_label: string
  level: number
  size: number
  tier: number
  theme: string | null
  theme_label: string
  edition: Edition
  terrain: string
  terrain_label: string
  faction: { id: string; label: string; name: string }
  notice: Omit<
    QuestNotice,
    'id' | 'seed' | 'trope' | 'trope_label' | 'level' | 'size' | 'tier' | 'theme' | 'theme_label' | 'edition' | 'terrain' | 'terrain_label'
  >
  synopsis: string
  twist: { id: string; label: string; reveal: string } | null
  people: QuestPerson[]
  places: QuestPlace[]
  things: QuestThing[]
  fights: QuestFight[]
  timeline: { start: string; scenes: TimelineScene[]; edges: TimelineEdge[]; endings: TimelineEnding[] }
}

export interface QuestBoard {
  seed: number
  level: number
  size: number
  theme: string | null
  theme_label: string
  edition: Edition
  notices: QuestNotice[]
}

export interface QuestParams {
  level: number
  size: number
  theme: string
  edition: Edition
}

export const getQuestBoard = (p: QuestParams & { seed?: number }) => request<QuestBoard>('/quests/board', { method: 'POST', body: p })

export const getQuest = (p: QuestParams & { seed: number; trope: string }) => request<Quest>('/quests/quest', { method: 'POST', body: p })
