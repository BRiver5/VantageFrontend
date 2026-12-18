/**
 * Примеры имён для полей с генератором: один запрос на генератор за вкладку, сколько бы полей его ни показывало.
 */
import { useEffect, useState } from 'react'
import { generateNames } from '../../api/namegen'
import { HUB } from './tree'

const EXAMPLES = 12
const MORE = 10

/** Имена с цифрами («1462-й год от…», «около 70 зм») в подсказке смотрятся чужими — берём их, только если других нет */
export function cleanNames(list: string[]): string[] {
  const all = list.map((s) => s.trim()).filter(Boolean)
  const clean = all.filter((s) => !/\d/.test(s))
  return clean.length ? clean : all
}

const pending = new Map<string, Promise<string[]>>()
const examples = new Map<string, string[]>()
const fresh = new Map<string, string[]>()

const ask = (gen: string, count: number, exclude?: string[]) =>
  generateNames(gen, { count, gender: 'any', family: false, exclude }).then((r) => cleanNames(r.items.map((x) => x.text)))

function loadExamples(gen: string): Promise<string[]> {
  let p = pending.get(gen)
  if (!p) {
    p = ask(gen, EXAMPLES).then(
      (list) => {
        examples.set(gen, list)
        return list
      },
      () => {
        pending.delete(gen) // сеть подвела — следующее поле попробует снова
        return []
      },
    )
    pending.set(gen, p)
  }
  return p
}

/** Свежее имя для 🎲: не из тех, что уже стоят в подсказках */
export async function rollName(gen: string): Promise<string | null> {
  let queue = fresh.get(gen)
  if (!queue?.length) {
    queue = await ask(gen, MORE, examples.get(gen))
    fresh.set(gen, queue)
  }
  return queue.shift() ?? null
}

/** Ссылка на страницу генератора */
export const genUrl = (gen: string) => `${HUB}/${encodeURIComponent(gen)}`

/** Пример из генератора для placeholder; slot — номер поля в списке, чтобы у строк были разные примеры */
export function useGenExample(gen: string | null | undefined, slot = 0): string | null {
  const [got, setGot] = useState<{ gen: string; list: string[] } | null>(() => (gen && examples.has(gen) ? { gen, list: examples.get(gen)! } : null))
  useEffect(() => {
    if (!gen) return
    let alive = true
    void loadExamples(gen).then((list) => alive && setGot({ gen, list }))
    return () => {
      alive = false
    }
  }, [gen])
  if (!gen || got?.gen !== gen || !got.list.length) return null
  return got.list[slot % got.list.length]
}

/** Номер примера по id записи: у разных статей — разные примеры, у одной — всегда тот же */
export function slotOf(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0
  return Math.abs(h)
}
