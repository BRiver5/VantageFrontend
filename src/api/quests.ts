/**
 * Доска заданий (сервер: /api/quests). Квест целиком собирает сервер по зерну и тропу —
 * та же ссылка открывает тот же квест; здесь только запросы и типы.
 */
import { request } from './http'
import type { Edition } from '../editions/edition'
import type { NpcRef, SetField } from './namegen'
import type { CampaignMeet } from './questCampaigns'

export type Sex = 'm' | 'f'
export type FightDiff = 'low' | 'moderate' | 'high'
export type EndingReward = 'full' | 'half' | 'none' | 'alt'
/** Сила врагов и вид награды, которые попросили на доске */
export type QuestFoes = 'weak' | 'normal' | 'strong'
export type QuestLoot = 'any' | 'coins' | 'item' | 'potion' | 'scroll' | 'favor' | 'rich'
/** Кем НИП мастера приходится заданию */
export type GuestRole = 'client' | 'victim' | 'leader'
/** НИП из генераторов, вокруг которого собрано задание */
export interface QuestGuest {
  as: GuestRole
  npc: NpcRef
}
export type SceneKind = 'social' | 'explore' | 'combat' | 'finale'

/** Вещь в награду: магический предмет, снаряжение или свиток (id — заклинание) */
export interface RewardItem {
  kind: 'item' | 'equipment' | 'scroll'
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
  /** сколько штук: зелья */
  count?: number
  /** откуда вещь и чем странная */
  story?: string
  /** добыча: вещь у главаря, в объявлении её не называют */
  trophy?: boolean
}

export interface QuestReward {
  coins: number
  item: RewardItem | null
  /** остальные вещи: второй свиток */
  more?: RewardItem[]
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

/** Метка задания: чем заняты герои и настроение. Разгадку не выдаёт — её видят игроки */
export interface QuestTag {
  id: string
  label: string
}

/** Город доски и его округа с карты мира: места задания берут названия оттуда */
export interface QuestLocal {
  home: { kind: 'village' | 'town' | 'city' | 'capital'; name: string }
  taverns: string[]
  spots: { kind: 'shop' | 'temple' | 'library'; name: string }[]
  /** достаток города: в бедном меньше монет, зато зелья, вещи и услуги */
  wealth?: 'poor' | 'modest' | 'rich'
  near: { kind: 'village' | 'town' | 'city' | 'capital' | 'ruin' | 'dungeon' | 'castle'; name: string }[]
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
  paper?: Paper | null
  tags?: QuestTag[]
  foes?: QuestFoes
  loot?: QuestLoot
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
  /** лицо и ссылка на этого же человека в генераторе НИП; у чудовищ и старых заданий нет */
  look?: Record<string, string>
  face?: number | null
  npc?: NpcRef
  statblock: StatblockRef | null
  scenes: string[]
  /** подозреваемый в детективе: тайна заменена тайной расследования */
  suspect?: boolean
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
  fields?: SetField[]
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
  /** номер комнаты, если бой привязан к плану места */
  room?: number | string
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
  /** как враги дерутся, отступают и сдаются */
  tactics?: string
  /** первыми не нападут: бой случится, только если его начнут герои */
  calm?: boolean
}

export type PuzzleFamily = 'cipher' | 'logic' | 'riddle'
export type PuzzleDifficulty = 'easy' | 'medium' | 'hard'

/** Раздатка для игроков: что именно положить на стол */
export type PuzzleHandout =
  | { type: 'text'; text: string; note: string }
  | { type: 'lines'; lines: string[]; note: string }
  | { type: 'poem'; lines: string[]; note: string }
  | { type: 'runes'; font: string; text: string; known: [string, string][]; note: string }
  | { type: 'lock'; items: string[]; lines: string[]; note: string }
  | { type: 'logic'; people: string[]; rooms: string[]; items: string[]; lines: string[]; note: string }
  | { type: 'riddle'; text: string; note: string }
  | { type: 'scraps'; pieces: string[]; note: string }
  | { type: 'ledger'; lines: string[]; note: string }
  | { type: 'compare'; reference: string[]; items: { label: string; lines: string[] }[]; note: string }

/** Шифр или головоломка: раздатка, ключ, ответ, ход решения и три подсказки */
export interface Puzzle {
  id: string
  kind: string
  kind_label: string
  family: PuzzleFamily
  about: string
  difficulty: PuzzleDifficulty
  difficulty_label: string
  dc: number
  title: string
  handout: PuzzleHandout
  key: string
  solution: string
  steps: string
  hints: string[]
  check: string
  fail?: string
  /** где героям найти раздатку — в квесте */
  found?: string
  table?: [string, string][]
  grid?: string[][]
  source?: { title: string; lines: string[] }
  answer?: { who: string; room: string; item: string }[]
  culprit?: string
  seed?: number
}

export interface PuzzleKind {
  id: string
  label: string
  family: PuzzleFamily
  difficulty: PuzzleDifficulty
  about: string
}

export interface SceneCheck {
  skill: string
  dc: number
  text: string
}

/** hint — намёк на правду или осложнение в сложном ваншоте */
export type ClueKind = 'physical' | 'document' | 'testimony' | 'puzzle' | 'herring' | 'hint'

export interface Clue {
  text: string
  kind: ClueKind
  kind_label: string
  site: string
  scene: string | null
  check?: string
  /** на какой вывод указывает: «Кто», «Как», «Почему» — или имя того, на кого ложный след */
  points?: string
}

export interface Suspect {
  key: string
  name: string
  title: string
  mark: string
  claim: string
  claim_room: string
  true_room: string
  lies: boolean
  culprit: boolean
  secret: string
  truth: string
}

/** Детектив: виновный, три вывода с уликами, ложные следы и ночь преступления */
export interface Investigation {
  culprit: string
  culprit_name: string
  room: string
  room_in: string
  motive: { label: string; text: string }
  method: { label: string }
  suspects: Suspect[]
  conclusions: { label: string; answer: string; clues: Clue[] }[]
  herrings: { suspect: string; name: string; text: string; truth: string; site: string; scene: string | null }[]
  night: { time: string; text: string }[]
}

/** Ответ сцены на решение героев: «Казначей жив» → что изменилось */
export interface SceneEcho {
  decision: string
  option: string
  act: number
  label: string
  text: string
}

/** Комната на плане места: куда из неё ведут проходы, что проверять и что лежит */
/** Разговор: кто, как держится и что расскажет. who — ключ человека кампании или имя */
export interface SceneTalk {
  who: string
  how: string
  knows: string[]
  /** реплики, которые можно произнести как есть */
  lines?: string[]
}

/** Развилка внутри сцены: «если герои шумят» → что будет */
export interface SceneIf {
  when: string
  then: string
}

/** Рисунок из PDF книги: страница и размер в пикселях, по которому он там находится */
export interface BookArt {
  page: number
  w: number
  h: number
  title: string
  /** карта мастера: с номерами комнат, ловушками и тайными дверями */
  map?: boolean
  /** какую часть рисунка показать: x, y, ширина, высота в его пикселях; пустые куски станут белыми, как бумага */
  cut?: [x: number, y: number, w: number, h: number]
  /** на странице несколько рисунков такого размера: какой по счёту взять */
  nth?: number
}

export interface SceneRoom {
  /** номер на плане: 7, «K84», «C3a» или сразу несколько, «K31–K33» */
  n?: number | string
  name: string
  text: string
  /** номера соседних комнат */
  to?: (number | string)[]
  checks?: SceneCheck[]
  loot?: string[]
  /** страница книги */
  page?: number
  /** врезка для чтения вслух */
  read?: string
  ifs?: SceneIf[]
  art?: BookArt[]
  /** начало строки таблицы из text → кто встретился */
  meets?: Record<string, CampaignMeet>
}

export interface TimelineScene {
  id: string
  kind: SceneKind
  title: string
  at: string
  text: string
  /** врезка для чтения вслух */
  read?: string
  /** заметка мастеру */
  gm?: string
  /** страница книги, если у кампании она есть */
  page?: number
  art?: BookArt[]
  /** сцена играется только при этом ответе на решение кампании: у каждого злодея своя цепочка */
  way?: { decision: string; option: string }
  /** боевая карта сцены (src/scene/battles) и этаж, с которого её открыть */
  battle?: { id: string; floor?: string; seasons?: [label: string, id: string][] }
  talks?: SceneTalk[]
  ifs?: SceneIf[]
  checks?: SceneCheck[]
  puzzle?: Puzzle | null
  clues?: Clue[]
  /** комнаты и участки места: что где находится */
  rooms?: SceneRoom[]
  /** что здесь можно найти */
  loot?: string[]
  /** в кампании: как сцена отвечает на решения прошлых актов */
  echoes?: SceneEcho[]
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
  /** в кампании: решения, без которых пути нет */
  needs?: { decision: string; option: string; label: string }[]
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
    | 'id'
    | 'seed'
    | 'trope'
    | 'trope_label'
    | 'level'
    | 'size'
    | 'tier'
    | 'theme'
    | 'theme_label'
    | 'edition'
    | 'terrain'
    | 'terrain_label'
    | 'tags'
    | 'foes'
    | 'loot'
  >
  /** у заданий, сохранённых раньше, меток нет */
  tags?: QuestTag[]
  foes?: QuestFoes
  loot?: QuestLoot
  local?: QuestLocal
  guest?: QuestGuest
  synopsis: string
  /** холодное начало: сцена посреди действия, с которой стартует вечер */
  opening?: string
  /** что происходит вокруг: город, дорога или подземелье */
  color?: { title: string; items: { kind: string; label: string; text: string }[] } | null
  twist: { id: string; label: string; reveal: string } | null
  people: QuestPerson[]
  places: QuestPlace[]
  things: QuestThing[]
  fights: QuestFight[]
  timeline: { start: string; scenes: TimelineScene[]; edges: TimelineEdge[]; endings: TimelineEnding[] }
  investigation?: Investigation | null
  /** вид листка на доске */
  paper?: Paper | null
  /** сложный ваншот: правило игры (расписание дня, счёт огня) и осложнения этой сборки */
  hard?: boolean
  pitch?: string
  rule?: { title: string; text: string; rows: { label: string; text: string }[] }
  events?: { id: string; label: string; scene: string }[]
}

export type Paper = 'parchment' | 'wanted' | 'letter' | 'decree' | 'scrap'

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
  foes?: QuestFoes
  loot?: QuestLoot
  local?: QuestLocal
  /** НИП мастера: заказчик, попавший в беду или главарь */
  guest?: QuestGuest
}

/** spirit — занятия города доски и что рядом: задания в его духе; hard — сложные ваншоты вместо обычных заданий; tags — метки из getQuestMeta */
export const getQuestBoard = (p: QuestParams & { seed?: number; spirit?: string[]; hard?: boolean; tags?: string[] }) =>
  request<QuestBoard>('/quests/board', { method: 'POST', body: p })

export const getQuest = (p: QuestParams & { seed: number; trope: string }) => request<Quest>('/quests/quest', { method: 'POST', body: p })

export const getQuestMeta = () => request<{ themes: { id: string; label: string }[]; tags?: { id: string; label: string; tags: QuestTag[] }[] }>('/quests/meta')

export const getPuzzleKinds = () => request<{ kinds: PuzzleKind[]; scripts: { id: string; font: string; label: string }[] }>('/quests/puzzles')

export const getPuzzle = (p: { kind: string; seed?: number; difficulty?: PuzzleDifficulty; message?: string; script?: string }) =>
  request<Puzzle>('/quests/puzzle', { method: 'POST', body: p })
