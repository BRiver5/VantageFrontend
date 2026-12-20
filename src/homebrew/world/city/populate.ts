/**
 * «Населить город»: таверны, лавки, храмы, библиотеки, гильдии, банды, жители, завязки и доска объявлений —
 * по размеру, достатку
 * и занятиям города, каждое в подходящем квартале (лавки — у рынка, банды — в трущобах и порту,
 * храм — в храмовом здании). Места хранятся списком (CityData.places): дом, вид, сид, тема и
 * закреплённое (у лавки шахтёров — «Горняцкий припас»); остальное набор генератора соберёт по сиду.
 * Уже стоящие места засчитываются: повторное нажатие добавляет только недостающее.
 *
 * Жители и завязки получают «местное» (options.local): у рыбаков — рыбацкие занятия и задания, у руин —
 * поход в руины. Доска объявлений — точка на площади, её задания собирает генератор квестов (/api/quests).
 */
import type { CityPlace, CityPlaceKind, CitySize, CityTrade, CityWealth } from '../../../api/worldCities'
import { subSeed } from '../gen/seed'
import { centroid, inside, rng, type Building, type CityPlan, type Ward, type WardKind } from './cityGen'
import type { CityProfile } from './profile'

type Target = Partial<Record<CityPlaceKind, number>>

const BASE: Record<CitySize, Target> = {
  village: { board: 1, tavern: 1, shop: 1, temple: 1, npc: 2, hook: 1 },
  town: { board: 1, tavern: 2, shop: 3, temple: 1, guild: 1, gang: 1, npc: 3, hook: 2 },
  city: { board: 1, tavern: 3, shop: 6, temple: 2, library: 1, guild: 2, gang: 2, npc: 4, hook: 2 },
  capital: { board: 2, tavern: 5, shop: 9, temple: 3, library: 2, guild: 3, gang: 3, npc: 6, hook: 3 },
}

/** Набор генератора для вида места (храм и библиотека — только название, доска — квесты) */
export const SET_OF: Partial<Record<CityPlaceKind, string>> = { tavern: 'tavern', shop: 'shop', gang: 'gang', guild: 'gang', npc: 'npc', hook: 'hook' }

/** Лавки и гильдии по занятиям: значения поля «Что продают» / «Кто это» в серверных пулах */
const TRADE_SHOPS: Partial<Record<CityTrade, string[]>> = {
  mining: ['Горняцкий припас', 'Кузнечная лавка'],
  fishing: ['Рыбный ряд'],
  harbor: ['Снасти и всё для моря', 'Карты и путеводители'],
  trade: ['Всякая всячина', 'Старьё и залог'],
  crafts: ['Кузнечная лавка'],
  farming: ['Пекарня', 'Мясная лавка и коптильня'],
  timber: ['Кожевник и шорник'],
  hunting: ['Охотник и траппер', 'Меха и тёплая одежда'],
  herding: ['Конский двор и упряжь', 'Караванный припас'],
  garrison: ['Оружие и доспехи'],
  court: ['Ювелир', 'Платье и шляпы'],
  faith: ['Храмовая лавка'],
}
const TRADE_GUILDS: Partial<Record<CityTrade, string>> = {
  mining: 'Ремесленный цех',
  crafts: 'Ремесленный цех',
  trade: 'Купеческая гильдия',
  harbor: 'Купеческая гильдия',
  hunting: 'Ложа охотников на чудовищ',
  garrison: 'Наёмная рота',
  court: 'Тайное общество знати',
  faith: 'Святой орден инквизиторов',
}
const TRADE_GANGS: Partial<Record<CityTrade, string>> = { harbor: 'Контрабандисты', fishing: 'Контрабандисты', timber: 'Разбойничья шайка' }

/** Где искать дом под место: виды кварталов по убыванию уместности */
const WARDS: Record<CityPlaceKind, WardKind[]> = {
  tavern: ['market', 'merchant', 'harbour', 'suburb', 'residential', 'fishing'],
  shop: ['market', 'merchant', 'craft', 'harbour'],
  temple: ['temple'],
  library: ['temple', 'merchant', 'castle', 'residential'],
  guild: ['craft', 'merchant', 'market', 'harbour'],
  gang: ['slum', 'harbour', 'fishing', 'suburb', 'residential'],
  npc: ['residential', 'craft', 'suburb', 'farm', 'fishing'],
  hook: ['market', 'residential', 'harbour', 'fishing'],
  board: ['market'],
  home: ['residential'],
  other: ['residential'],
}

/** Сколько мест каких видов нужно городу */
export function targets(size: CitySize, wealth: CityWealth): Target {
  const t = { ...BASE[size] }
  if (wealth === 'rich') t.shop = (t.shop ?? 0) + 2
  if (wealth === 'poor') {
    t.shop = Math.max(1, (t.shop ?? 0) - 1)
    t.gang = (t.gang ?? 0) + (size === 'village' ? 0 : 1)
  }
  return t
}

export function populate(plan: CityPlan, profile: CityProfile, size: CitySize, seed: number, existing: CityPlace[], newId: () => string): CityPlace[] {
  const r = rng(subSeed(seed, 'populate', existing.length))
  const used = new Set(existing.map((p) => p.building).filter(Boolean))
  const free = (b: Building) => !b.removed && !used.has(b.id)
  const wards = plan.wards.filter((w) => w.kind !== 'water' && w.kind !== 'wild')
  // сколько мест уже в квартале: следующие — в другие, чтобы город не толпился у рынка
  const crowd = new Map<string, number>()
  const wardOf = new Map<string, string>()
  for (const w of wards) for (const b of w.buildings) wardOf.set(b.id, w.id)
  for (const p of existing) if (p.building && wardOf.has(p.building)) crowd.set(wardOf.get(p.building)!, (crowd.get(wardOf.get(p.building)!) ?? 0) + 1)
  const shuffle = <T>(a: T[]) => {
    const out = a.slice()
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1))
      ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }
  // храм — в главном здании храмового квартала; прочим главное здание не отдаём
  const housesIn = (w: (typeof wards)[number], kind: CityPlaceKind) => {
    const list = w.buildings.filter(free)
    const big = list.filter((b) => b.big)
    // главное здание квартала — храму или библиотеке; статуя на площади — не дом
    if (w.kind === 'market' && plan.size > 1000) return []
    return (kind === 'temple' || kind === 'library') && big.length ? big : list.filter((b) => !b.big)
  }
  const pickHouse = (kind: CityPlaceKind): Building | null => {
    // квартал — с весом: уместнее и свободнее — вероятнее
    const pref = WARDS[kind]
    const cands = wards
      .map((w) => ({ w, rank: pref.indexOf(w.kind), n: housesIn(w, kind).length }))
      .filter((c) => c.rank >= 0 && c.n > 0)
      .map((c) => ({ ...c, weight: (pref.length - c.rank) / (1 + 2 * (crowd.get(c.w.id) ?? 0)) }))
    if (cands.length) {
      let t = r() * cands.reduce((s, c) => s + c.weight, 0)
      const c = cands.find((x) => (t -= x.weight) <= 0) ?? cands[cands.length - 1]
      crowd.set(c.w.id, (crowd.get(c.w.id) ?? 0) + 1)
      return shuffle(housesIn(c.w, kind))[0]
    }
    const any = wards.flatMap((w) => w.buildings).filter((b) => free(b) && !b.big)
    return any.length ? shuffle(any)[0] : null
  }

  const shops = [...new Set(profile.trades.flatMap((t) => TRADE_SHOPS[t] ?? []))]
  const guilds = [...new Set(profile.trades.flatMap((t) => (TRADE_GUILDS[t] ? [TRADE_GUILDS[t]!] : [])))]
  const gangs = [...new Set(profile.trades.flatMap((t) => (TRADE_GANGS[t] ? [TRADE_GANGS[t]!] : [])))]
  const have = (k: CityPlaceKind) => existing.filter((p) => p.kind === k).length
  const fixedOf = (k: CityPlaceKind, n: number): Record<string, string> => {
    // первые по счёту лавки и гильдии — под занятия города, остальные — как выпадет в теме
    if (k === 'shop' && n < shops.length) return { kind: shops[n] }
    if (k === 'guild' && n < guilds.length) return { kind: guilds[n] }
    if (k === 'gang' && n < gangs.length) return { kind: gangs[n] }
    return {}
  }

  // местное: жителям — две трети, завязкам — все, по кругу меток города
  const local = profile.local ?? []
  const localOf = (kind: CityPlaceKind, n: number): Record<string, string> | null => {
    if (!local.length || (kind !== 'npc' && kind !== 'hook')) return null
    if (kind === 'npc' && n % 3 === 2) return null
    return { local: local[n % local.length] }
  }
  const markets = plan.wards.filter((w) => w.kind === 'market')
  const out: CityPlace[] = []
  const want = targets(size, profile.wealth)
  for (const kind of Object.keys(want) as CityPlaceKind[]) {
    for (let n = have(kind); n < (want[kind] ?? 0); n++) {
      if (kind === 'board') {
        // доска — на площади, в стороне от статуи; нет площади — у середины города
        const m = markets[n % Math.max(1, markets.length)]
        const at = m ? boardSpot(m, n) : [plan.size / 2, plan.size / 2]
        const id = newId()
        out.push({ id, kind, name: 'Доска объявлений', x: at[0] / plan.size, y: at[1] / plan.size, seed: subSeed(seed, 'board', n), theme: profile.theme ?? 'none' })
        continue
      }
      const b = pickHouse(kind)
      if (!b) break
      used.add(b.id)
      const fixed = fixedOf(kind, n)
      out.push({
        id: newId(),
        building: b.id,
        kind,
        name: '',
        seed: subSeed(seed, 'place', b.id),
        theme: profile.theme ?? 'none',
        ...(Object.keys(fixed).length ? { fixed } : {}),
        ...(localOf(kind, n) ? { options: localOf(kind, n)! } : {}),
      })
    }
  }
  return out
}

/** Точка доски на площади: от статуи (первое «здание» площади) в сторону середины и дальше */
function boardSpot(m: Ward, n: number): [number, number] {
  const c = m.center
  const s = m.buildings[0] ? centroid(m.buildings[0].poly) : c
  let dx = c[0] - s[0]
  let dy = c[1] - s[1]
  let d = Math.hypot(dx, dy)
  if (d < 1) [dx, dy, d] = [1, 0.3, Math.hypot(1, 0.3)]
  const sign = n % 2 ? -1 : 1
  for (const r of [14, 9, 5]) {
    const p: [number, number] = [c[0] + (sign * dx * r) / d, c[1] + (sign * dy * r) / d]
    if (inside(p, m.poly)) return p
  }
  return [c[0], c[1]]
}
