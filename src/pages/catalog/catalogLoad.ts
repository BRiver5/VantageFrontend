/** Каталог: загрузка листа раздела — с сервера постранично или из полного списка редакции. */
import { applySmartSearch, smartSearchRanks } from '../../search/sectionSearch'
import { fetchAll, fetchPage } from '../../api'
import type { BookMap } from '../../api'
import { otherEditionOf, preferredEditionFirst, type Edition } from '../../editions/edition'
import { applySort, parseSort, type CatalogConfig } from './config'

/** Поле названия записи раздела — для локального совпадения умного поиска */
export const NAME_FIELD: Record<string, string> = {
  classes: 'class_name',
  races: 'race_name',
  feats: 'feat_name',
  backgrounds: 'background_name',
  spells: 'spell_name',
  creatures: 'name',
  termins: 'name',
  equipment: 'equipment_name',
  items: 'item_name',
}

/** Полный список раздела в редакции — один запрос на время сессии (поиск по нему идёт часто) */
export const allCache = new Map<string, Promise<unknown[]>>()
export function allOfEdition<T>(resource: string, edition: string): Promise<T[]> {
  const key = `${resource}:${edition}`
  let p = allCache.get(key)
  if (!p) {
    p = fetchAll<T>(resource, { edition: edition as '2014' | '2024', view: 'card' }).catch((e: unknown) => {
      allCache.delete(key)
      throw e
    })
    allCache.set(key, p)
  }
  return p as Promise<T[]>
}

/**
 * Один лист раздела. Без сортировки, фильтров и поиска — страница с сервера; иначе — полный список
 * редакции (сервер их не поддерживает), обработанный на клиенте. Книги для фильтров и сортировки
 * берутся в момент ответа (bookMap()), как и раньше.
 */
export function loadCatalog<T>({
  resource,
  sorts,
  filters,
  noPaging,
  page,
  pageSize,
  query,
  sortKey,
  defaultSort,
  filterSel,
  edition,
  bookMap,
}: {
  resource: string
  sorts: CatalogConfig<T>['sorts']
  filters: CatalogConfig<T>['filters']
  noPaging: boolean | undefined
  page: number
  pageSize: number
  query: string
  sortKey: string
  defaultSort: string
  filterSel: Record<string, string[]>
  edition: Edition
  bookMap: () => BookMap
}): Promise<{ items: T[]; all: T[]; total: number }> {
  const { key: sortName, reverse } = parseSort(sortKey)
  // при поиске сортировка по умолчанию уступает порядку релевантности; выбранная вручную — нет
  const activeSort = query && sortKey === defaultSort ? undefined : sorts?.find((s) => s.key === sortName)
  const groups = filters ?? []
  const activeGroups = groups.filter((g) => (filterSel[g.key]?.length ?? 0) > 0)

  if (!noPaging && !activeSort && activeGroups.length === 0 && !query) {
    // поиск находит и записи другой редакции — после записей выбранной, с подписью
    return fetchPage<T>(resource, { skip: page * pageSize, limit: pageSize, q: query || undefined, edition, otherEditions: true, view: 'card' }).then(
      (res) => ({
        items: res.items,
        all: res.items,
        total: res.total,
      }),
    )
  } else {
    // ни сортировка, ни фильтры не поддерживаются сервером — тянем весь список
    // и обрабатываем на клиенте, иначе фильтр видел бы только текущую страницу
    // поиск — умный, как на главной (опечатки, неверная раскладка, части слов), но по разделу:
    // сервер даёт порядок релевантности, записи берутся из полного списка редакции;
    // записи другой редакции (по подстроке) — после своих, с подписью
    const nameOf = (it: T) => String((it as Record<string, unknown>)[NAME_FIELD[resource] ?? 'name'] ?? '')
    const idOf = (it: T) => String((it as { id?: string }).id ?? '')
    return Promise.all([
      allOfEdition<T>(resource, edition),
      query ? smartSearchRanks(resource, query) : Promise.resolve(null),
      query ? fetchAll<T>(resource, { q: query, edition, otherEditions: true, view: 'card' }).catch(() => [] as T[]) : Promise.resolve([] as T[]),
    ]).then(([base, ranks, byText]) => {
      const own = new Set(base.map(idOf))
      const others = byText.filter((it) => otherEditionOf(it) && !own.has(idOf(it)))
      const all = query ? [...applySmartSearch(base, query, ranks, idOf, nameOf), ...others] : base
      const bm = bookMap()
      // группы складываются по И, варианты внутри группы — по ИЛИ
      let list = activeGroups.length ? all.filter((it) => activeGroups.every((g) => g.match(it, filterSel[g.key], bm))) : all
      if (activeSort) list = applySort(list, activeSort, reverse, bm)
      // сортировка не смешивает редакции: записи другой (поиск) — всё равно после своих
      list = preferredEditionFirst(list)
      return { all, total: list.length, items: noPaging ? list : list.slice(page * pageSize, page * pageSize + pageSize) }
    })
  }
}
