/**
 * Официальные кампании: пересказ своими словами, разложенный по той же схеме, что и собранные кампании.
 * Заготовка пишется коротко, buildOfficial превращает её в QuestCampaign, и экран у всех кампаний один.
 */
import type { CampaignAxis, CampaignMeet, CampaignPerson, EventCheck, MeetVariant, QuestCampaign } from '../../../api/questCampaigns'
import type {
  BookArt,
  EndingReward,
  QuestFight,
  QuestPlace,
  SceneIf,
  SceneKind,
  SceneRoom,
  SceneTalk,
  Sex,
  StatblockRef,
  TimelineEdge,
  TimelineScene,
} from '../../../api/quests'
import { xpForCr } from '../../../rooms/gm/encounter'
import { rateFight } from '../fight'
import { dieOf, splitRolls } from '../rolls'
import { calmOf } from './calm'

const REWARD_LABEL: Record<EndingReward, string> = { full: 'Лучший исход', half: 'Исход с потерями', none: 'Худший исход', alt: 'Другой путь' }

export type Foes = [name: string, count: number][]
type Check = [skill: string, dc: number, text: string]
type If = [when: string, then: string]
/** рисунок книги; 'map' — карта мастера, четыре числа — какую часть показать. Размеры печатает scripts/official/book.mjs art */
type Art = [page: number, w: number, h: number, title: string, kind?: 'map' | number | NonNullable<BookArt['cut']>]

/** Число противников: '3', '1к4+1' или '=' — столько же, сколько у предыдущих ('=+1' — на одного больше) */
type MeetFoes = [name: string, dice: string][]

/** Случайная встреча из таблицы акта. Варианты выбирает кость die или сам мастер */
export interface OfficialMeet {
  /** имя комнаты любого акта, где встреча описана */
  room?: string
  /** название боя любой сцены этого акта: встреча дерётся так же */
  fight?: string
  /** строка ведёт в сцены любых актов: враги, тактика и ссылка берутся из их боёв */
  scenes?: string[]
  foes?: MeetFoes
  die?: number
  variants?: { label: string; to?: number; foes: MeetFoes }[]
}

export interface OfficialRoom {
  /** номер на плане: 7, 'K84', 'C3a' или сразу несколько, 'K31–K33' */
  n?: number | string
  name: string
  text: string
  /** номера соседних комнат этого же места; проход должен быть записан у обеих */
  to?: (number | string)[]
  foes?: Foes
  /** как дерутся, отступают и сдаются враги комнаты */
  tactics?: string
  checks?: Check[]
  loot?: string[]
  /** страница PDF книги */
  page?: number
  /** врезка для чтения вслух, своими словами */
  read?: string
  /** «если герои…» → что будет */
  ifs?: If[]
  art?: Art[]
}

export interface OfficialScene {
  id: string
  kind: SceneKind
  at: string
  title: string
  /** абзацы разделяет пустая строка */
  text: string
  /** страница PDF книги */
  page?: number
  read?: string
  people?: string[]
  gm?: string
  talks?: SceneTalk[]
  ifs?: If[]
  art?: Art[]
  /** только при этом ответе, «решение:ответ»: в шапке акта появится переключатель */
  way?: string
  /** боевая карта из src/scene/battles и этаж, с которого её открыть; seasons — карта у каждого злодея своя, вместо id */
  battle?: { id: string; floor?: string; seasons?: [label: string, id: string][] }
  /** бои места: название, противники по именам из бестиария и тактика */
  fights?: [title: string, foes: Foes, tactics?: string][]
  /** сложность 0 — встречная проверка, против чего она, сказано в самом навыке */
  checks?: Check[]
  rooms?: ([name: string, text: string] | OfficialRoom)[]
  loot?: string[]
  /** «решение:ответ» → что изменилось */
  echoes?: Record<string, string>
}

export interface OfficialAct {
  title: string
  /** запись книги на сайте, если кампания собрана из двух: страницы и рисунки акта берутся из неё */
  book?: string
  levels: string
  goal: string
  synopsis: string
  opening: string
  move: string
  delay: string
  signs: string[]
  jobs?: [who: string, task: string, pay: string][]
  events?: string[]
  /** заголовок таблиц акта, если это не случайные встречи */
  eventsTitle?: string
  /** бросок «встретился ли кто-то» перед таблицей встреч */
  eventCheck?: EventCheck
  /** начало строки таблицы из events → кто встретился */
  meets?: Record<string, OfficialMeet>
  /** то же для таблиц внутри сцен: «id сцены/имя комнаты» → начало строки → кто встретился */
  roomMeets?: Record<string, Record<string, OfficialMeet>>
  scenes: OfficialScene[]
  /** «откуда > куда | выбор» */
  edges: string[]
  endings: { id: string; title: string; text: string; then: string; reward: EndingReward }[]
}

export type Sheets = Record<string, { id: string; cr: number; image?: string }>

export interface OfficialSource {
  id: string
  title: string
  pitch: string
  premise: string
  truth: string
  axes: Omit<CampaignAxis, 'option'>[]
  acts: OfficialAct[]
  /** name — для людей и чудовищ, у которых есть лист в бестиарии, как в нём; sheet — если лист зовётся иначе */
  people: {
    key: string
    label: string
    name: string
    title: string
    people: string
    sex: Sex
    want: string
    secret: string
    arcs: Record<number, string>
    sheet?: string
  }[]
  places: Record<string, [name: string, what: string]>
  /** планы подземелий: место → номера, которые есть на карте книги ('1–8', 'K1–K88, N1–N4'). Тест сверяет их с комнатами */
  plans?: Record<string, string>
  /** листы чудовищ, файл собирает scripts/official/sheets.mjs */
  sheets: Sheets
  decisions: { id: string; act: number; question: string; options: Record<string, string> }[]
  /** needs — «решение:ответ» */
  epilogue: { needs?: string; text: string }[]
}

const PARTY = 4

/** Средний уровень акта, при ничьей меньший: '2–4' → 3, '5–8' → 6 */
export const midLevel = (levels: string) => {
  const [from, to = from] = levels.split('–').map(Number)
  return Math.floor((from + to) / 2)
}

/** Номера через запятую и тире: '1–3, K7' → ['1', '2', '3', 'K7'] */
export const roomCodes = (raw: number | string): string[] =>
  String(raw)
    .split(/,\s*/)
    .flatMap((x) => {
      const m = x.match(/^(\D*)(\d+)[–-]\1(\d+)$/)
      return m ? Array.from({ length: Number(m[3]) - Number(m[2]) + 1 }, (_, i) => `${m[1]}${Number(m[2]) + i}`) : [x]
    })

function edge(raw: string): TimelineEdge {
  const [way, choice = ''] = raw.split(' | ')
  const [from, to] = way.split(' > ')
  return { from, to, choice, sets: [], requires: [], twist: false }
}

const checksOf = (checks?: Check[]) => checks?.map(([skill, dc, text]) => ({ skill, dc, text }))

const ifsOf = (ifs?: If[]): SceneIf[] | undefined => ifs?.map(([when, then]) => ({ when, then }))

const artOf = (art?: Art[]): BookArt[] | undefined =>
  art?.map(([page, w, h, title, kind]) => ({
    page,
    w,
    h,
    title,
    map: kind === 'map',
    ...(Array.isArray(kind) && { cut: kind }),
    ...(typeof kind === 'number' && { nth: kind }),
  }))

const roomsOf = (s: OfficialScene): OfficialRoom[] => (s.rooms ?? []).map((r) => (Array.isArray(r) ? { name: r[0], text: r[1] } : r))

const roomOf = ({ foes: _, tactics: __, checks, ifs, art, ...r }: OfficialRoom): SceneRoom => ({
  ...r,
  checks: checksOf(checks),
  ifs: ifsOf(ifs),
  art: artOf(art),
})

const allFights = (sheets: Sheets, s: OfficialScene, level: number): QuestFight[] => [
  ...(s.fights ?? []).map(([title, foes, tactics]) => ({ ...fightOf(sheets, s, title, foes, level), tactics })),
  ...roomsOf(s).flatMap((r) => (r.foes ? [{ ...fightOf(sheets, s, r.name, r.foes, level), room: r.n, tactics: r.tactics }] : [])),
]

/** Бои сцены; кто первым не нападает, записано в calm.ts */
const fightsOf = (src: OfficialSource, s: OfficialScene, level: number): QuestFight[] => {
  const calm = calmOf(src.id)
  return allFights(src.sheets, s, level).map((f) => ({ ...f, calm: calm.fight(s.id, f.title) }))
}

function creatureOf(sheets: Sheets, name: string) {
  const sheet = sheets[name]
  if (!sheet) throw new Error(`Нет листа: ${name}. Запусти scripts/official/sheets.mjs`)
  return { ...sheet, slug: '', name, xp: xpForCr(sheet.cr) }
}

/** Бой для четырёх героев среднего уровня акта */
function fightOf(sheets: Sheets, s: OfficialScene, title: string, foes: Foes, level: number): QuestFight {
  const creatures = foes.map(([name, count]) => ({ ...creatureOf(sheets, name), count }))
  return { scene: s.id, title, at: s.at, ...rateFight(creatures, level, PARTY) }
}

/** Все бои сцены как варианты встречи */
function sceneVariants(src: OfficialSource, id: string): MeetVariant[] {
  const act = src.acts.findIndex((a) => a.scenes.some((s) => s.id === id))
  const s = src.acts[act]?.scenes.find((x) => x.id === id)
  const level = s ? midLevel(src.acts[act].levels) : 0
  const fights = s ? fightsOf(src, s, level) : []
  if (!s || !fights.length) throw new Error(`Нет боёв в сцене встречи: ${id}`)
  return fights.map((f) => ({
    label: `${s.title}: ${f.room ? `${f.room} ` : ''}${f.title}`,
    foes: f.creatures.map(({ count, ...x }) => ({ ...x, dice: String(count) })),
    tactics: f.tactics,
    calm: f.calm,
    scene: { act: act + 1, id, title: s.title },
  }))
}

/** Встречи акта: описание берём из комнаты с этим именем, а если её нет — из строки «Горгульи: …» под таблицей */
function meetsOf(src: OfficialSource, act: OfficialAct, meets = act.meets): Record<string, CampaignMeet> | undefined {
  if (!meets) return undefined
  const foes = (list: MeetFoes = []) => list.map(([name, dice]) => ({ ...creatureOf(src.sheets, name), dice }))
  const rooms = src.acts.flatMap((a) => a.scenes.flatMap(roomsOf))
  const calm = calmOf(src.id)
  const n = src.acts.indexOf(act) + 1
  return Object.fromEntries(
    Object.entries(meets).map(([key, m]) => {
      const found = m.room ? rooms.find((r) => r.name === m.room) : undefined
      if (m.room && !found) throw new Error(`Нет описания встречи: ${m.room}`)
      const fight = act.scenes.flatMap((s) => s.fights ?? []).find(([title]) => title === m.fight)
      if (m.fight && !fight) throw new Error(`Нет боя для встречи: ${m.fight}`)
      const note = act.events?.find((x) => x.toLowerCase().startsWith(`${key.toLowerCase()}: `))
      return [
        key,
        {
          room: found ? roomOf(found) : note ? { name: note.slice(0, key.length), text: note.slice(key.length + 2) } : undefined,
          tactics: found?.tactics ?? fight?.[2],
          die: m.die,
          variants:
            m.scenes?.flatMap((id) => sceneVariants(src, id)) ??
            (m.variants ?? [{ label: '', foes: m.foes }]).map((v) => ({
              label: v.label,
              to: 'to' in v ? v.to : undefined,
              foes: foes(v.foes),
              calm: calm.meet(n, key, v.label),
            })),
        },
      ]
    }),
  )
}

/** Таблицы комнаты: свои встречи или варианты встречи акта, которая на эту комнату ссылается */
function roomMeetsOf(src: OfficialSource, act: OfficialAct, s: OfficialScene, r: OfficialRoom): SceneRoom['meets'] {
  const own = act.roomMeets?.[`${s.id}/${r.name}`]
  if (own) return meetsOf(src, act, own)
  const [key, meet] = Object.entries(act.meets ?? {}).find(([, m]) => m.room === r.name && m.die) ?? []
  if (!key || !meet?.variants) return undefined
  const table = splitRolls(r.text.split('\n\n')).find((t) => typeof t !== 'string' && dieOf(t.rows) === meet.die)
  if (!table || typeof table === 'string') return undefined
  const { variants } = meetsOf(src, act, { [key]: meet })![key]
  return Object.fromEntries(table.rows.flatMap((row) => variants.filter((v) => v.to === row.to && v.foes.length).map((v) => [row.text, { variants: [v] }])))
}

const splitFlag = (flag: string) => flag.split(':') as [string, string]

export function buildOfficial(src: OfficialSource, levels: [number, number], book?: string): QuestCampaign {
  const flag = (raw: string) => {
    const [decision, option] = splitFlag(raw)
    const d = src.decisions.find((x) => x.id === decision)
    return { decision, option, act: d?.act ?? 0, label: d?.options[option] ?? '' }
  }
  const scenes = src.acts.flatMap((a) => a.scenes)
  const sheet = (name: string): StatblockRef | null => (src.sheets[name] ? { ...src.sheets[name], name } : null)
  const people: CampaignPerson[] = src.people.map(({ arcs, sheet: sheetName, ...p }) => ({
    ...p,
    arcs: Object.entries(arcs).map(([act, text]) => ({ act: Number(act), text })),
    statblock: sheet(sheetName ?? p.name),
    scenes: scenes.filter((s) => s.people?.includes(p.key)).map((s) => s.id),
  }))
  const places: QuestPlace[] = Object.entries(src.places).map(([key, [name, what]]) => ({
    key,
    kind: 'place',
    name,
    what,
    set: null,
    scenes: scenes.filter((s) => s.at === key).map((s) => s.id),
  }))
  return {
    id: src.id,
    seed: 0,
    campaign: src.id,
    level: levels[0],
    level_to: levels[1],
    size: PARTY,
    theme: null,
    theme_label: '',
    edition: '2014',
    title: src.title,
    book,
    pitch: src.pitch,
    premise: src.premise,
    truth: src.truth,
    axes: src.axes.map((a) => ({ ...a, option: a.id })),
    decisions: src.decisions.map((d) => ({ ...d, options: Object.entries(d.options).map(([id, label]) => ({ id, label })) })),
    epilogue: src.epilogue.map((e) => ({ needs: e.needs ? flag(e.needs) : null, text: e.text })),
    people,
    places,
    acts: src.acts.map((a, i) => ({
      n: i + 1,
      book: a.book,
      level: midLevel(a.levels),
      levels: a.levels,
      title: a.title,
      goal: a.goal,
      synopsis: a.synopsis,
      opening: a.opening,
      move: a.move,
      delay: a.delay,
      signs: a.signs,
      side: null,
      reward: null,
      jobs: a.jobs?.map(([who, task, pay]) => ({ who, task, pay })),
      events: a.events,
      eventsTitle: a.eventsTitle,
      eventCheck: a.eventCheck,
      meets: meetsOf(src, a),
      fights: a.scenes.flatMap((s) => fightsOf(src, s, midLevel(a.levels))),
      timeline: {
        start: a.scenes[0].id,
        scenes: a.scenes.map((full): TimelineScene => {
          const { fights, checks, rooms, ifs, art, way, ...s } = full
          const [decision, option] = splitFlag(way ?? '')
          return {
            ...s,
            ...(way && { way: { decision, option } }),
            checks: checksOf(checks),
            ifs: ifsOf(ifs),
            art: artOf(art),
            rooms: rooms && roomsOf(full).map((r) => ({ ...roomOf(r), meets: roomMeetsOf(src, a, full, r) })),
            people: s.people ?? [],
            echoes: Object.entries(s.echoes ?? {}).map(([f, text]) => ({ ...flag(f), text })),
            fight: !!fights?.length || roomsOf(full).some((r) => r.foes),
            twist: false,
          }
        }),
        edges: a.edges.map(edge),
        endings: a.endings.map((e) => ({ ...e, reward_label: REWARD_LABEL[e.reward], twist: false })),
      },
    })),
  }
}
