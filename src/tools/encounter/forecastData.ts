/** Сложность боя: прогноз — сбор данных для симуляции и подписи вероятностей. */
import { splitTitle, type Creature } from '../../api'
import { attackAvg, heroUnit, monsterUnit, simulate, typicalHero, verdict, type HeroSnapshot, type SimResult, type Spend } from '../combatSim'
import { seededRandom } from '../../lib/random'
import { heroesWord, type MonsterEntry, type PartyRow } from './model'

/* ---------- прогноз боя ---------- */

export interface HeroLine {
  key: string
  name: string
  sub: string
  fromSheet: boolean
  /** учтённые способности */
  features: string[]
  dpr: number
  /** раундов, чтобы в одиночку свалить среднего противника */
  toKill: number | null
  down: number
  hpLeft: number
}

export interface ForecastData {
  result: SimResult
  verdict: ReturnType<typeof verdict>
  heroes: HeroLine[]
  enemyAc: number
  enemyHp: number
  estimated: number
  monsters: number
}

export const avgOf = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

export function buildForecast(
  heroes: HeroSnapshot[],
  party: PartyRow[],
  monsters: MonsterEntry[],
  full: Record<string, Creature>,
  spend: Spend,
): ForecastData | null {
  const mUnits = monsters.flatMap((m) => {
    const c = full[m.creature.id] ?? m.creature
    return Array.from({ length: m.count }, (_, i) => monsterUnit(c, `${c.id}#${i}`, splitTitle(c.name).ru))
  })
  const generic = party.flatMap((r) => Array.from({ length: r.count }, (_, i) => ({ r, unit: typicalHero(r.level, `g:${r.id}#${i}`, `Герой ${r.level} ур.`) })))
  if (!mUnits.length || (!heroes.length && !generic.length)) return null
  const enemyAc = avgOf(mUnits.map((u) => u.ac))
  const enemyHp = avgOf(mUnits.map((u) => u.hp))
  const sheetUnits = heroes.map((h) => heroUnit(h, `c:${h.characterId}`, enemyAc, spend))
  const hUnits = [...sheetUnits, ...generic.map((g) => g.unit)]
  // больше бойцов — меньше прогонов, чтобы не подвешивать страницу
  const n = hUnits.length + mUnits.length
  const runs = Math.max(200, Math.min(2000, Math.floor(120000 / (n * n))))
  const result = simulate(hUnits, mUnits, runs, seededRandom(n * 7919 + Math.round(enemyHp)))
  const byKey = new Map(result.heroes.map((h) => [h.key, h]))
  const toKill = (dpr: number) => (dpr > 0 ? Math.ceil(enemyHp / dpr) : null)

  const lines: HeroLine[] = heroes.map((h, i) => {
    const u = sheetUnits[i]
    const o = byKey.get(u.key)
    const dpr = o?.dpr ?? 0
    const atk = u.attacks[0]
    const how = atk ? `${u.attacks.length > 1 ? `${u.attacks.length}×` : ''}${atk.bonus >= 0 ? '+' : ''}${atk.bonus}, ~${Math.round(attackAvg(atk))} урона` : ''
    return {
      key: u.key,
      name: h.name,
      sub: `${h.level} ур. · КД ${h.ac} · ${h.hp} хитов${how ? ` · ${how}` : ''}`,
      fromSheet: true,
      features: u.features,
      dpr,
      toKill: toKill(dpr),
      down: o?.down ?? 0,
      hpLeft: o?.hpLeft ?? 1,
    }
  })
  for (const r of party) {
    const group = generic.filter((g) => g.r.id === r.id)
    if (!group.length) continue
    const outs = group.map((g) => byKey.get(g.unit.key))
    const u = group[0].unit
    const dpr = avgOf(outs.map((o) => o?.dpr ?? 0))
    lines.push({
      key: `g:${r.id}`,
      name: r.count > 1 ? `${r.count} ${heroesWord(r.count)} ${r.level} ур.` : `Герой ${r.level} ур.`,
      sub: `типичный: КД ${u.ac} · ${u.hp} хитов`,
      fromSheet: false,
      features: [],
      dpr,
      toKill: toKill(dpr),
      down: avgOf(outs.map((o) => o?.down ?? 0)),
      hpLeft: avgOf(outs.map((o) => o?.hpLeft ?? 1)),
    })
  }
  return { result, verdict: verdict(result), heroes: lines, enemyAc, enemyHp, estimated: mUnits.filter((u) => !u.parsed).length, monsters: mUnits.length }
}

export const percent = (x: number) => `${Math.round(x * 100)}%`
/** для подписи: крайние значения не округляем до «0%» и «100%» — так не бывает */
export const chance = (x: number) => (x <= 0 ? '0%' : x < 0.01 ? '<1%' : x >= 1 ? '100%' : x > 0.99 ? '>99%' : percent(x))
export const one = (x: number) => x.toLocaleString('ru-RU', { maximumFractionDigits: 1 })

/** Риск для одного героя словами */
export function riskLabel(down: number): { label: string; tone: 1 | 2 | 3 | 4 } {
  if (down < 0.1) return { label: 'в безопасности', tone: 1 }
  if (down < 0.35) return { label: 'может упасть', tone: 2 }
  if (down < 0.65) return { label: 'в опасности', tone: 3 }
  return { label: 'скорее всего упадёт', tone: 4 }
}
