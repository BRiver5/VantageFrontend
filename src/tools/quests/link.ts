/**
 * Адрес задания: зерно в пути, настройки — в строке запроса. Задание с доски города несёт и названия с карты:
 * h — город, ht — его таверны, hs — лавки и храмы, hn — соседи («ruin:Старый Камень|town:Белый Брод»), hw — достаток.
 * Задание с готовым НИП: as — кто он в задании, npc — ссылка на него (как у генератора НИП).
 */
import type { GuestRole, QuestGuest, QuestLocal, QuestNotice } from '../../api/quests'
import { refFrom, refQuery } from '../../npc/npcRef'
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

const ROLES: GuestRole[] = ['client', 'victim', 'leader']

export const guestQuery = (g: QuestGuest | undefined): Record<string, string> => (g ? { as: g.as, npc: refQuery(g.npc).toString() } : {})

export function guestFrom(p: URLSearchParams): QuestGuest | undefined {
  const as = ROLES.find((x) => x === p.get('as'))
  const npc = refFrom(new URLSearchParams(p.get('npc') ?? ''))
  if (!as || npc?.seed == null) return undefined
  return { as, npc: { ...npc, seed: npc.seed, theme: npc.theme ?? NONE } }
}

/** Настройки и тема задания плюс зерно и тема доски — чтобы «Доска» вернула ту же доску */
export function questQuery(
  n: Pick<QuestNotice, 'level' | 'size' | 'theme' | 'edition' | 'foes' | 'loot'> & { local?: QuestLocal; guest?: QuestGuest },
  board?: { seed?: number; theme?: string; hard: boolean; tags?: string[] },
): string {
  const p = new URLSearchParams({
    l: String(n.level),
    n: String(n.size),
    t: n.theme ?? NONE,
    ed: n.edition,
    ...wishQuery({ ...n, tags: board?.tags }),
    ...localQuery(n.local),
    ...guestQuery(n.guest),
  })
  if (board) {
    if (board.seed != null) p.set('s', String(board.seed))
    if (board.theme) p.set('bt', board.theme)
    if (board.hard) p.set('k', HARD)
  }
  return p.toString()
}
