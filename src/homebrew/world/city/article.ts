/**
 * «Заполнить статью» города: Markdown для вики мира из профиля (чем живёт, достаток, народ), набора
 * «поселение» (глава, особенность, беда, слух — в теме города) и мест города (названия, хозяева,
 * особенности — из их наборов по сиду). Статья создаётся только по кнопке и дальше — обычный текст.
 */
import type { CityPlace, CitySize } from '../../../api/worldCities'
import { generateNames, generateSet, type GeneratedSet } from '../../../api/namegen'
import { REALM_KIND_LABEL } from '../map/cultures'
import type { RealmKind } from '../../../api/homebrewTypes'
import { subSeed } from '../gen/seed'
import { rng } from './cityGen'
import { PLACE_LOOK } from './cityDraw'
import { SET_OF } from './populate'
import { TRADE_LABEL, WEALTH_LABEL, type CityProfile } from './profile'

const SIZE_WORD: Record<CitySize, string> = { village: 'Деревня', town: 'Городок', city: 'Город', capital: 'Столица' }
/** Размер для набора «поселение»: по нему глава нужного масштаба */
const SIZE_SET: Record<CitySize, [string, number, number]> = {
  village: ['Деревня', 80, 400],
  town: ['Городок', 800, 4000],
  city: ['Город', 8000, 20000],
  capital: ['Город', 25000, 60000],
}

export interface ArticleInput {
  name: string
  size: CitySize
  seed: number
  profile: CityProfile
  realm: string | null
  people: RealmKind | null
  places: CityPlace[]
}

const str = (s: GeneratedSet | null, key: string) => {
  const v = s?.fields.find((f) => f.key === key)?.value
  return typeof v === 'string' ? v : Array.isArray(v) ? v.join(', ') : ''
}

/** Набор места по его сиду, теме и закреплённому — тот же, что в панели места */
export function placeSet(p: CityPlace): Promise<GeneratedSet | null> {
  const kind = SET_OF[p.kind]
  if (!kind || p.seed == null) return Promise.resolve(null)
  return generateSet(kind, { seed: p.seed, fixed: p.fixed ?? {}, ...(p.options ? { options: p.options } : {}), ...(p.theme ? { theme: p.theme } : {}) }).catch(
    () => null,
  )
}

/** Название места без набора (храм, библиотека): из генератора зданий */
export async function templeName(p: CityPlace): Promise<string> {
  try {
    const r = await generateNames(p.kind === 'library' ? 'buildings-library' : 'buildings-temple', {
      count: 1,
      gender: 'any',
      family: false,
      seed: p.seed ?? 1,
    })
    return r.items[0]?.text ?? ''
  } catch {
    return ''
  }
}

/** По нескольку запросов разом: город на 40 мест — не 40 запросов подряд и не 40 сразу */
export async function inBatches<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await fn(items[i])
      }
    }),
  )
  return out
}

/** Текст статьи. sets — наборы мест в том же порядке, что places (null — без набора) */
export function articleText(a: ArticleInput, town: GeneratedSet | null, sets: (GeneratedSet | null)[], names: string[]): string {
  const trades = a.profile.trades.map((t) => TRADE_LABEL[t])
  const head = [SIZE_WORD[a.size], a.realm ? `королевство [[${a.realm}]]` : null, a.people ? REALM_KIND_LABEL[a.people] : null].filter(Boolean).join(' · ')
  const lines = [
    `*${head}*`,
    '',
    `**Чем живёт:** ${trades.join(', ')}. **Достаток:** ${WEALTH_LABEL[a.profile.wealth]}.`,
    `**Жителей:** ${str(town, 'size')
      .replace(/^[^,]*,\s*/, '')
      .replace(/\s*жителей$/, '')}`,
    `**Правит:** ${str(town, 'ruler')}`,
    '',
    `**Особенность.** ${str(town, 'feature')}`,
    '',
    `**Беда.** ${str(town, 'trouble')}`,
    '',
    `**Слух.** ${str(town, 'rumor')}`,
  ]
  const order: CityPlace['kind'][] = ['temple', 'library', 'tavern', 'shop', 'guild', 'gang', 'npc', 'hook', 'board', 'home', 'other']
  const rows = a.places.map((p, i) => ({ p, s: sets[i], name: names[i] || p.name }))
  const groups = order.map((k) => rows.filter((r) => r.p.kind === k)).filter((g) => g.length)
  if (groups.length) {
    lines.push('', '## Места')
    for (const g of groups) {
      lines.push('', `### ${PLACE_LOOK[g[0].p.kind].label}`)
      for (const { p, s, name } of g) {
        const bits = details(p.kind, s)
        lines.push(`- **${name || PLACE_LOOK[p.kind].label}**${bits.length ? ` — ${bits.join('; ')}` : ''}`)
      }
    }
  }
  return lines.join('\n')
}

/** Строка о месте: что это, кто держит, чем примечательно — у каждого набора свои поля */
function details(kind: CityPlace['kind'], s: GeneratedSet | null): string[] {
  const f = (k: string) => str(s, k)
  const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)
  const parts =
    kind === 'tavern'
      ? [f('owner') && `держит ${f('owner')}`, f('feature')]
      : kind === 'shop'
        ? [lower(f('kind')), f('owner') && `хозяин ${f('owner')}`, f('feature')]
        : kind === 'guild' || kind === 'gang'
          ? [lower(f('kind')), f('leader') && `во главе ${f('leader')}`, f('goal')]
          : kind === 'npc'
            ? [f('occupation'), f('want') && `хочет: ${f('want')}`]
            : kind === 'hook'
              ? [f('client') && `заказчик — ${f('client')}`, f('twist') && `подвох: ${f('twist')}`]
              : []
  return parts.filter(Boolean)
}

/** Набор «поселение» этого города: правитель, беда, слух — одни и те же в статье и в редакторе */
export function townSet(a: Pick<ArticleInput, 'name' | 'size' | 'seed' | 'profile'>): Promise<GeneratedSet | null> {
  const [word, lo, hi] = SIZE_SET[a.size]
  const r = rng(subSeed(a.seed, 'article'))
  const n = Math.round((lo + r() * (hi - lo)) / 10) * 10
  return generateSet('settlement', {
    seed: subSeed(a.seed, 'article'),
    theme: a.profile.theme ?? 'none',
    fixed: {
      name: a.name,
      size: `${word}, около ${n.toLocaleString('ru-RU').replace(/\u00a0/g, ' ')} жителей`,
      trade: a.profile.trades.map((t) => TRADE_LABEL[t]).join(', '),
    },
  }).catch(() => null)
}

/** Собрать статью: набор «поселение» и наборы мест — с сервера, текст — здесь */
export async function buildArticle(a: ArticleInput): Promise<string> {
  const town = await townSet(a)
  const places = a.places.slice(0, 40)
  const sets = await inBatches(places, 4, placeSet)
  const names = await inBatches(places, 4, async (p) => p.name || (p.kind === 'temple' || p.kind === 'library' ? await templeName(p) : ''))
  return articleText(
    { ...a, places },
    town,
    sets,
    names.map((nm, i) => nm || str(sets[i], sets[i]?.title_field ?? 'name')),
  )
}
