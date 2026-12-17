/**
 * Данные детали класса: списки подклассов (с кэшем для морфа и подклассами 2014 у класса 2024),
 * подкласс, с которого вернулись, и статья класса (варианты умений, владения, таблица развития).
 * Хуки вызываются в ClassDetailView в прежнем порядке — порядок хуков React не меняется.
 */
import { useEffect, useMemo, useState } from 'react'
import { cacheEntity, getSubList } from '../../../api'
import type { GameClass, Subclass } from '../../../api'
import { parseClassTable, stripClassTable } from '../../../classTable'
import { injectClassOptions, type ClassResource } from '../../../classOptions'
import { isHtmlDescription } from '../../../classArticleHtml'
import { parseClassProficiencies } from '../../../classProficiencies'
import type { Edition } from '../../../editions/edition'
import { useDelayedEffect } from '../../../hooks/useDelayedEffect'
import { useAsync } from '../../../hooks/useAsync'

/** Список подклассов класса кэшируем — чтобы при возврате соты были на месте
 *  СРАЗУ (иначе перелёт-морф не находит цель, пока идёт запрос). */
const subclassListCache = new Map<string, Subclass[]>()

/** Подклассы класса в его редакции и (у класса 2024) подклассы 2014, которых в 2024 нет или которые переработаны. */
export function useClassSubclasses(id: string, edition: Edition, ready: boolean) {
  const listKey = `${id}:${edition}`
  // из кэша — чтобы при возврате с подкласса соты были на месте сразу (для морфа)
  const [subclasses, setSubclasses] = useState<Subclass[]>(() => subclassListCache.get(listKey) || [])

  // пока класса нет, его редакция неизвестна — ждём, чтобы не спросить не ту
  useEffect(() => {
    if (!ready) return
    setSubclasses(subclassListCache.get(listKey) ?? [])
    getSubList<Subclass>('classes', id, 'subclasses', edition)
      .then((list) => {
        subclassListCache.set(listKey, list)
        // деталь подкласса откроется мгновенно (с обложкой) — нужно для морфа
        list.forEach((s) => cacheEntity('subclasses', s.id, s))
        setSubclasses(list)
      })
      .catch(() => {})
  }, [id, edition, listKey, ready])

  // у класса 2024 — ещё подклассы 2014, которых в 2024 нет или которые там переработаны
  const [legacySubs, setLegacySubs] = useState<Subclass[]>([])
  useAsync(
    [id, edition, ready],
    () => {
      setLegacySubs([])
      if (!ready || edition !== '2024') return
      return getSubList<Subclass>('classes', id, 'subclasses', '2014')
    },
    (list) => {
      list.forEach((s) => cacheEntity('subclasses', s.id, s))
      setLegacySubs(list)
    },
    () => {},
  )
  const legacy = useMemo(() => {
    const ids = new Set(subclasses.map((s) => s.id))
    // пара 2024 ссылается на подкласс 2014 через variant_group (= его id)
    const renamed = new Map(subclasses.filter((s) => s.variant_group).map((s) => [s.variant_group!, s.subclass_name]))
    const list = legacySubs.filter((s) => !ids.has(s.id))
    const key = (s: Subclass) => s.variant_group || s.id
    // сначала те, которых в 2024 нет, потом переработанные
    list.sort((a, b) => Number(renamed.has(key(a))) - Number(renamed.has(key(b))))
    return {
      list,
      missing: list.filter((s) => !renamed.has(key(s))).length,
      pairs: list.filter((s) => renamed.has(key(s))).map((s) => [s.subclass_name, renamed.get(key(s))!] as const),
    }
  }, [legacySubs, subclasses])

  return { subclasses, legacy }
}

export type LegacySubclasses = ReturnType<typeof useClassSubclasses>['legacy']

/** Подкласс, с которого вернулись (морф-перелёт в его соту); имя гаснет через ~1.5 c. */
export function useReturningSubclass(locationState: unknown) {
  const [returningSub, setReturningSub] = useState<string | undefined>(() => (locationState as { returningSubclass?: string } | null)?.returningSubclass)
  useEffect(() => {
    const fromState = (locationState as { returningSubclass?: string } | null)?.returningSubclass
    if (fromState) setReturningSub(fromState)
  }, [locationState])
  useDelayedEffect(1500, [returningSub], () => {
    if (returningSub) setReturningSub(undefined)
  })
  return returningSub
}

/** Статья класса: HTML со вписанными вариантами умений или старый текст с таблицей развития. */
export function useClassArticle(c: GameClass | null | undefined, id: string, edition: Edition, ready: boolean) {
  // варианты умений (метамагия, воззвания): в статьях 2024 их нет — таблицы собираем из ресурсов класса
  const [resources, setResources] = useState<ClassResource[]>([])
  useAsync(
    [id, edition, ready],
    () => {
      setResources([])
      if (!ready) return
      return getSubList<ClassResource>('classes', id, 'resources', edition)
    },
    setResources,
    () => {},
  )

  const isHtml = useMemo(() => isHtmlDescription(c?.description), [c?.description])
  const article = useMemo(() => (isHtml && c?.description ? injectClassOptions(c.description, resources) : null), [isHtml, c?.description, resources])
  const proficiencies = useMemo(() => (isHtml && c?.description ? parseClassProficiencies(c.description) : {}), [isHtml, c?.description])
  const table = useMemo(() => (isHtml ? null : parseClassTable(c?.description)), [c?.description, isHtml])
  const descText = useMemo(() => (isHtml ? '' : stripClassTable(c?.description)), [c?.description, isHtml])
  return { isHtml, article, proficiencies, table, descText }
}

export type ClassArticleData = ReturnType<typeof useClassArticle>
