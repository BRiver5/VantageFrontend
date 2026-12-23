/**
 * Какие места города созданы «Населить» и с тех пор не тронуты: зерно — из зерна города, а имя то же, что даст
 * набор. По ним «Убрать созданное» и «Другой план» отличают работу генератора от работы мастера.
 */
import type { CityPlace } from '../../../api/worldCities'
import { subSeed } from '../gen/seed'
import { inBatches, placeSet, templeName } from './article'

const names = new Map<string, Promise<string>>()
/** Имя, которое место получит от генератора; пусто — генератор не ответил */
export function madeName(p: CityPlace): Promise<string> {
  if (p.kind === 'board') return Promise.resolve('Доска объявлений')
  const key = JSON.stringify([p.kind, p.seed, p.theme, p.fixed, p.options])
  let hit = names.get(key)
  if (!hit) {
    hit =
      p.kind === 'temple' || p.kind === 'library'
        ? templeName(p)
        : placeSet(p).then((set) => {
            const v = set?.fields.find((f) => f.key === set.title_field)?.value
            return typeof v === 'string' ? v : ''
          })
    names.set(key, hit)
    // не ответил — в следующий раз спросить снова
    void hit.then((n) => n || names.delete(key))
  }
  return hit
}

const seeds = new Map<number, Set<number>>()
/** Все зёрна, которые «Населить» могло дать местам города с этим зерном: дом после перестройки носит другой номер */
function seedsOf(city: number): Set<number> {
  let s = seeds.get(city)
  if (!s) {
    s = new Set()
    for (let n = 0; n < 10; n++) s.add(subSeed(city, 'board', n))
    for (let w = 0; w < 400; w++) for (let b = 0; b < 250; b++) s.add(subSeed(city, 'place', `w${w}-${b}`))
    seeds.clear()
    seeds.set(city, s)
  }
  return s
}

const mayBeMade = (p: CityPlace, city: number) =>
  p.seed != null && !p.note && !p.page_id && Object.keys(p.fixed ?? {}).every((k) => k === 'kind') && seedsOf(city).has(p.seed)

/** id мест, которые можно убрать, не потеряв ничего сделанного руками */
export async function untouched(places: CityPlace[], city: number): Promise<Set<string>> {
  const list = places.filter((p) => mayBeMade(p, city))
  const got = await inBatches(list, 4, madeName)
  return new Set(list.filter((p, i) => !p.name || p.name === got[i]).map((p) => p.id))
}
