/**
 * Культуры от местности (часть E3 плана). Тип народа решает место, где выросла столица: пустыня и
 * голая степь — кочевники, высоко и в горах — горцы, тайга, тундра, снег и болота — охотники,
 * морской берег — мореходы, озеро — озёрный народ, река — речной, иначе — обычный.
 *
 * Тип влияет на то, как королевство расширяется: мореходы легко переходят море, кочевники быстро
 * идут по пустыне и степи и вязнут в лесу, горцы не боятся гор, охотники — леса и болот. Земли
 * делятся одним проходом Дейкстры от всех столиц сразу: клетка достаётся тому, кто дошёл дешевле.
 *
 * И на названия: генератор города берётся из набора культур мира, а в нём — подходящий типу.
 */
import type { RealmKind } from '../../../api/homebrewTypes'
import type { Grid } from './settle'

export type { RealmKind }

export const REALM_KIND_LABEL: Record<RealmKind, string> = {
  nomad: 'кочевники',
  highland: 'горцы',
  naval: 'мореходы',
  lake: 'озёрный народ',
  river: 'речной народ',
  hunter: 'охотники',
  generic: 'оседлый народ',
}

/** Поля, по которым решается тип: всё на сетке заселения */
export interface KindFields {
  g: Grid
  /** расстояние до моря и до реки, клеток */
  dSea: Float32Array
  dRiver: Float32Array
  /** клетка — озеро (вода, не связанная с морем) */
  lake: Uint8Array
}

/**
 * Тип народа по его земле (owner[i] === k): доли пустыни, гор, леса, снега и болот, высоко ли,
 * много ли берега, рек и озёр. Столицы стоят у воды почти всегда — поэтому решает вся земля, а не
 * окрестность столицы; вода — только если суша вокруг ничем не примечательна.
 */
export function realmKinds(f: KindFields, owner: Int16Array, count: number): RealmKind[] {
  const { g } = f
  const z = () => new Float64Array(count)
  const [n, desert, forest, snow, swamp, mountain, high, coast, river, lake] = [z(), z(), z(), z(), z(), z(), z(), z(), z(), z()]
  for (let i = 0; i < owner.length; i++) {
    const k = owner[i]
    if (k < 0 || g.z[i] <= 0) continue
    n[k]++
    desert[k] += g.desert[i]
    forest[k] += g.forest[i]
    snow[k] += g.snow[i]
    swamp[k] += g.swamp[i]
    mountain[k] += g.mountain[i]
    high[k] += g.z[i] > 900 ? 1 : 0
    coast[k] += f.dSea[i] <= 1 ? 1 : 0
    river[k] += f.dRiver[i] <= 0 ? 1 : 0
    const x = i % g.w
    const y = (i - x) / g.w
    if ((x > 0 && f.lake[i - 1]) || (x < g.w - 1 && f.lake[i + 1]) || (y > 0 && f.lake[i - g.w]) || (y < g.h - 1 && f.lake[i + g.w])) lake[k]++
  }
  return Array.from({ length: count }, (_, k) => {
    const m = n[k]
    if (!m) return 'generic'
    const [d, fo, sn, sw, mt, hi, co, rv, lk] = [desert[k], forest[k], snow[k], swamp[k], mountain[k], high[k], coast[k], river[k], lake[k]].map((v) => v / m)
    if (d > 0.3 || (d > 0.12 && fo < 0.1)) return 'nomad'
    if (hi > 0.35 || mt > 0.22) return 'highland'
    if (sn > 0.2 || sw > 0.2 || fo > 0.5) return 'hunter'
    // берег против размера земли: квадрат с одним берегом — 1, остров — 4; мореходы — острова и узкие побережья
    if ((co * m) / Math.sqrt(m) > 1.4) return 'naval'
    if (lk > 0.02) return 'lake'
    if (rv > 0.05) return 'river'
    return 'generic'
  })
}

/** Цена шага в клетку j для народа kind: вода, горы, пустыня, лес, болото */
export function stepCost(f: KindFields, kind: RealmKind, j: number): number {
  const { g } = f
  if (g.z[j] <= 0) {
    // озеро для озёрных — как суша; море — дорога мореходам и почти стена остальным
    if (f.lake[j]) return kind === 'lake' || kind === 'naval' ? 1.2 : 6
    return kind === 'naval' ? 1.5 : 40
  }
  const m = g.mountain[j]
  const d = g.desert[j]
  const fo = g.forest[j]
  const sw = g.swamp[j]
  const sn = g.snow[j]
  let c = 1
  // горы: горцам почти даром
  c += (kind === 'highland' ? 0.5 : 4) * m
  // кочевникам открытая земля дешевле, лес дорог; остальным дорога пустыня
  c += kind === 'nomad' ? 3 * fo - 0.4 * (1 - fo) : 1.5 * d
  // лес, болото, снег: охотникам — свои места
  c += kind === 'hunter' ? 0.2 * fo + 0.5 * sw + 0.5 * sn : 0.8 * fo + 3 * sw + 3 * sn
  if (kind === 'river' && f.dRiver[j] <= 1) c *= 0.6
  if (kind === 'naval' && f.dSea[j] <= 2) c *= 0.7
  return Math.max(0.3, c)
}

/**
 * Земли королевств: owner[i] — номер королевства (индекс в caps) или −1 (ничья). maxCost — как далеко
 * от столицы народ ещё держит землю (в «удобных» клетках). Вода не достаётся никому.
 */
export function expand(f: KindFields, caps: { i: number; kind: RealmKind }[], maxCost: number): Int16Array {
  const { g } = f
  const n = g.w * g.h
  const owner = new Int16Array(n).fill(-1)
  // Float64: цена в куче и в массиве должна совпадать до бита, иначе клетка пропускается
  const cost = new Float64Array(n).fill(Infinity)
  const heap = new Heap()
  caps.forEach((c, k) => {
    cost[c.i] = 0
    heap.push(0, c.i, k)
  })
  const done = new Uint8Array(n)
  while (heap.size) {
    const [c, i, k] = heap.pop()
    if (done[i] || c > cost[i]) continue
    done[i] = 1
    owner[i] = k
    const x = i % g.w
    const y = (i - x) / g.w
    for (let o = 0; o < 4; o++) {
      const xx = x + (o === 0 ? 1 : o === 1 ? -1 : 0)
      const yy = y + (o === 2 ? 1 : o === 3 ? -1 : 0)
      if (xx < 0 || yy < 0 || xx >= g.w || yy >= g.h) continue
      const j = yy * g.w + xx
      if (done[j]) continue
      const nc = c + stepCost(f, caps[k].kind, j)
      if (nc < cost[j] && nc <= maxCost) {
        cost[j] = nc
        heap.push(nc, j, k)
      }
    }
  }
  for (let i = 0; i < n; i++) if (g.z[i] <= 0) owner[i] = -1
  return owner
}

/** Двоичная куча по цене: [цена, клетка, королевство] */
class Heap {
  private c: number[] = []
  private i: number[] = []
  private k: number[] = []
  get size() {
    return this.c.length
  }
  push(c: number, i: number, k: number) {
    this.c.push(c)
    this.i.push(i)
    this.k.push(k)
    let p = this.c.length - 1
    while (p > 0) {
      const q = (p - 1) >> 1
      if (this.c[q] <= this.c[p]) break
      this.swap(p, q)
      p = q
    }
  }
  pop(): [number, number, number] {
    const top: [number, number, number] = [this.c[0], this.i[0], this.k[0]]
    const last = this.c.length - 1
    this.swap(0, last)
    this.c.pop()
    this.i.pop()
    this.k.pop()
    let p = 0
    for (;;) {
      const a = 2 * p + 1
      const b = a + 1
      let m = p
      if (a < this.c.length && this.c[a] < this.c[m]) m = a
      if (b < this.c.length && this.c[b] < this.c[m]) m = b
      if (m === p) break
      this.swap(p, m)
      p = m
    }
    return top
  }
  private swap(a: number, b: number) {
    ;[this.c[a], this.c[b]] = [this.c[b], this.c[a]]
    ;[this.i[a], this.i[b]] = [this.i[b], this.i[a]]
    ;[this.k[a], this.k[b]] = [this.k[b], this.k[a]]
  }
}

/** Наборы культур мира: из них берутся генераторы названий городов */
export const CULTURE_SETS: Record<string, { label: string; cultures: string[] }> = {
  european: {
    label: 'Европейский набор',
    cultures: ['settlements-germanic', 'settlements-celtic', 'settlements-slavic', 'settlements-nordic', 'settlements-mediterranean'],
  },
  antique: {
    label: 'Античный набор',
    cultures: ['settlements-antique', 'settlements-mediterranean', 'settlements-eastern', 'settlements-celtic', 'settlements-steppe'],
  },
  eastern: { label: 'Восточный набор', cultures: ['settlements-eastern', 'settlements-far-east', 'settlements-steppe', 'settlements-cathay'] },
  highfantasy: {
    label: 'Высокое фэнтези',
    cultures: ['settlements-elf', 'settlements-dwarf', 'settlements-fantasy', 'settlements-elf-markov', 'settlements-halfling'],
  },
  darkfantasy: { label: 'Тёмное фэнтези', cultures: ['settlements-slavic', 'settlements-germanic', 'settlements-orc', 'settlements-goblin'] },
  mixed: {
    label: 'Всё вперемешку',
    cultures: [
      'settlements-germanic',
      'settlements-celtic',
      'settlements-slavic',
      'settlements-nordic',
      'settlements-mediterranean',
      'settlements-antique',
      'settlements-eastern',
      'settlements-far-east',
      'settlements-steppe',
      'settlements-elf',
      'settlements-dwarf',
      'settlements-orc',
      'settlements-fantasy',
    ],
  },
}

/** Каким культурам какой народ подходит больше (по порядку) */
export const KIND_CULTURES: Record<RealmKind, string[]> = {
  nomad: ['settlements-steppe', 'settlements-eastern', 'settlements-orc', 'settlements-cathay'],
  highland: ['settlements-dwarf', 'settlements-celtic', 'settlements-nordic', 'settlements-gnome'],
  naval: ['settlements-nordic', 'settlements-mediterranean', 'settlements-antique', 'settlements-celtic', 'settlements-far-east'],
  lake: ['settlements-slavic', 'settlements-celtic', 'settlements-elf', 'settlements-elf-markov'],
  river: ['settlements-germanic', 'settlements-slavic', 'settlements-mediterranean', 'settlements-antique', 'settlements-cathay', 'settlements-halfling'],
  hunter: ['settlements-nordic', 'settlements-slavic', 'settlements-elf', 'settlements-elf-markov', 'settlements-goblin'],
  generic: [],
}

/**
 * Культура k-го королевства из набора pool: подходящая типу (если в наборе такие есть), иначе — по кругу.
 * Подходящих несколько — королевства одного типа берут разные.
 */
export function cultureFor(pool: string[], kind: RealmKind | null | undefined, k: number): string {
  const i = Math.max(0, k)
  // по порядку подходящести народу: горцам сперва дварфийская, потом кельтская…
  const fit = kind ? KIND_CULTURES[kind].filter((c) => pool.includes(c)) : []
  return fit.length ? fit[i % fit.length] : pool[i % pool.length]
}
