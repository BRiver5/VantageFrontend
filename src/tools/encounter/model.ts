/** Сложность боя: состав партии и противника, хранение в браузере, подписи. */
import type { Creature } from '../../api'
import type { HeroSnapshot, Spend } from '../combatSim'
import { clampInt } from '../../lib/math'
import { readJson } from '../../lib/storage'

export const STORAGE_KEY = 'vantage.encounter.v1'
export const MAX_COUNT = 99

export interface PartyRow {
  id: string
  count: number
  level: number
}

export interface MonsterEntry {
  creature: Creature
  count: number
}

/** Участник партии: безымянные герои одного уровня или герой из листа — один список в порядке добавления */
export type Member = ({ kind: 'group' } & PartyRow) | { kind: 'hero'; hero: HeroSnapshot }

export interface Saved {
  members?: Member[]
  /** прежний формат: группы и герои из листов отдельно */
  party?: PartyRow[]
  heroes?: HeroSnapshot[]
  monsters: MonsterEntry[]
  /** прогноз: тратить ресурсы экономно или всё на этот бой */
  spend?: Spend
}

export const newId = () => Math.random().toString(36).slice(2, 10)
export const defaultMembers = (): Member[] => [{ kind: 'group', id: newId(), count: 4, level: 3 }]
export const memberKey = (m: Member) => (m.kind === 'hero' ? `c:${m.hero.characterId}` : `g:${m.id}`)

export const asGroup = (r: Partial<PartyRow> | null | undefined): Member | null =>
  r && typeof r === 'object'
    ? { kind: 'group', id: typeof r.id === 'string' ? r.id : newId(), count: clampInt(Number(r.count), 1, 20), level: clampInt(Number(r.level), 1, 20) }
    : null
export const asHero = (h: HeroSnapshot | null | undefined): Member | null =>
  h && typeof h === 'object' && typeof h.characterId === 'string' && typeof h.hp === 'number' && Array.isArray(h.weapons) ? { kind: 'hero', hero: h } : null
export const known = <T,>(x: T | null): x is T => x !== null

export function load(): { members: Member[]; monsters: MonsterEntry[]; spend: Spend } {
  try {
    const raw = readJson(STORAGE_KEY) as Partial<Saved> | null
    if (!raw || typeof raw !== 'object') return { members: defaultMembers(), monsters: [], spend: 'half' }
    const members = Array.isArray(raw.members)
      ? raw.members.map((m) => (m?.kind === 'hero' ? asHero(m.hero) : m?.kind === 'group' ? asGroup(m) : null)).filter(known)
      : [...(Array.isArray(raw.heroes) ? raw.heroes.map(asHero) : []), ...(Array.isArray(raw.party) ? raw.party.map(asGroup) : [])].filter(known)
    const monsters = Array.isArray(raw.monsters)
      ? raw.monsters
          .filter((m) => m && typeof m === 'object' && m.creature && typeof m.creature.id === 'string')
          .map((m) => ({ creature: m.creature, count: clampInt(m.count, 1, MAX_COUNT) }))
      : []
    return { members: members.length ? members : defaultMembers(), monsters, spend: raw.spend === 'all' ? 'all' : 'half' }
  } catch {
    return { members: defaultMembers(), monsters: [], spend: 'half' }
  }
}

export const heroesWord = (n: number) => {
  const d = n % 10
  const h = n % 100
  if (d === 1 && h !== 11) return 'герой'
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return 'героя'
  return 'героев'
}

export const pct = (n: number, max: number) => `${Math.max(0, Math.min(100, (n / max) * 100))}%`
