/**
 * Адрес задания: зерно в пути, настройки — в строке запроса. Задание с доски города несёт и названия с карты:
 * h — город, ht — его таверны, hs — лавки и храмы, hn — соседи («ruin:Старый Камень|town:Белый Брод»), hw — достаток.
 */
import type { QuestLocal, QuestNotice } from '../../api/quests'
import { wishQuery } from './wish'

export const HUB = '/tools/quests'
export const NONE = 'none'
/** Сложность в адресе: k=hard — сложные ваншоты, без него — обычные задания */
export const HARD = 'hard'

const HOMES = ['village', 'town', 'city', 'capital']
const SPOTS = ['shop', 'temple', 'library']
const WEALTH = ['poor', 'modest', 'rich'] as const
const NEAR = [...HOMES, 'ruin', 'dungeon', 'castle']

/** Название для адреса и сервера: без служебных знаков и не длиннее 80 */
export const mapName = (s: string) => s.replace(/[{}|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80).trim()

const pack = (xs: { kind: string; name: string }[]) => xs.map((x) => `${x.kind}:${x.name}`).join('|')
const unpack = (raw: string | null, kinds: string[], max: number) =>
  (raw ?? '')
    .split('|')
    .map((x) => ({ kind: x.slice(0, x.indexOf(':')), name: mapName(x.slice(x.indexOf(':') + 1)) }))
    .filter((x) => kinds.includes(x.kind) && x.name)
    .slice(0, max)

export const localQuery = (l: QuestLocal | undefined): Record<string, string> =>
  l
    ? {
        h: pack([l.home]),
        ...(l.taverns.length ? { ht: l.taverns.join('|') } : {}),
        ...(l.spots.length ? { hs: pack(l.spots) } : {}),
        ...(l.near.length ? { hn: pack(l.near) } : {}),
        ...(l.wealth && l.wealth !== 'modest' ? { hw: l.wealth } : {}),
      }
    : {}

export function localFrom(p: URLSearchParams): QuestLocal | undefined {
  const [home] = unpack(p.get('h'), HOMES, 1)
  if (!home) return undefined
  const taverns = (p.get('ht') ?? '').split('|').map(mapName).filter(Boolean).slice(0, 6)
  const wealth = WEALTH.find((x) => x === p.get('hw'))
  return { home, taverns, spots: unpack(p.get('hs'), SPOTS, 6), near: unpack(p.get('hn'), NEAR, 10), ...(wealth ? { wealth } : {}) } as QuestLocal
}

/** Настройки и тема задания плюс зерно и тема доски — чтобы «Доска» вернула ту же доску */
export function questQuery(
  n: Pick<QuestNotice, 'level' | 'size' | 'theme' | 'edition' | 'foes' | 'loot'> & { local?: QuestLocal },
  board?: { seed?: number; theme?: string; hard: boolean; tags?: string[] },
): string {
  const p = new URLSearchParams({
    l: String(n.level),
    n: String(n.size),
    t: n.theme ?? NONE,
    ed: n.edition,
    ...wishQuery({ ...n, tags: board?.tags }),
    ...localQuery(n.local),
  })
  if (board) {
    if (board.seed != null) p.set('s', String(board.seed))
    if (board.theme) p.set('bt', board.theme)
    if (board.hard) p.set('k', HARD)
  }
  return p.toString()
}
