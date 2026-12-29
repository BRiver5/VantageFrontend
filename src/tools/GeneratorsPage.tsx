/**
 * Генераторы: слева список инструментов, посередине открытый — сразу с результатом, справа его настройки.
 * Каталога-главной нет: адрес без генератора открывает последний, с которым работали. Всё генерирует сервер
 * (/api/namegen). Избранное — общее для сайта (в аккаунте), последний выбор и отложенное — в браузере.
 */
import { useEffect, useState } from 'react'
import { Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom'

import type { NamegenCatalog } from '../api/namegen'
import { NamesTool } from './generators/NamesTool'
import { Rail } from './generators/Rail'
import { Saved } from './generators/Saved'
import { SetTool } from './generators/SetTool'
import { readLast, rememberPlace, useCatalog, useFavorites, useMigrateOldFavs } from './generators/state'
import { fromOldCatalog, genHref, placeOf, startOf, toolsOf } from './generators/tools'
import { Failed, Pending } from './generators/ui'

/** Адрес без генератора: ссылка на раздел старого каталога, иначе — последний открытый, иначе — первый в списке */
function home(catalog: NamegenCatalog, params: URLSearchParams): string {
  const cat = params.get('cat')
  const last = readLast().at
  return (cat && fromOldCatalog(catalog, cat, params.get('g'))) || (last && placeOf(catalog, last) ? last : startOf(toolsOf(catalog)[0]))
}

export default function GeneratorsPage() {
  const { genId } = useParams()
  const [params] = useSearchParams()
  const location = useLocation()
  const fav = useFavorites()
  const load = useCatalog()
  const catalog = load.state === 'ok' ? load.data : null
  useMigrateOldFavs(fav, catalog)
  // ссылки старого каталога: ?q=… — поиск, ?cat=saved — отложенные; переход на генератор может пересоздать страницу, поэтому их несёт и state
  const from = (location.state ?? {}) as { keepScroll?: boolean; q?: string; saved?: boolean }
  const [query, setQuery] = useState(from.q || (genId ? '' : (params.get('q') ?? '')))
  const [saved, setSaved] = useState(!!from.saved || (!genId && params.get('cat') === 'saved'))

  const place = catalog && genId ? placeOf(catalog, genId) : null
  useEffect(() => {
    if (place && genId) rememberPlace(place, genId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [genId, !!place])
  useEffect(() => {
    // смена настройки (окрас дракона) — та же страница: прокрутка на месте
    if (!from.keepScroll) window.scrollTo({ top: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [genId])

  if (!catalog)
    return (
      <section className="it-page gen-page">
        {load.state === 'error' ? <Failed retry={load.retry} text="Не удалось загрузить генераторы." /> : <Pending />}
      </section>
    )
  if (!genId) return <Navigate to={genHref(home(catalog, params))} state={{ q: params.get('q') ?? '', saved: params.get('cat') === 'saved' }} replace />

  return (
    <section className="it-page gen-page gen-layout">
      <Rail catalog={catalog} id={genId} tool={place?.tool} fav={fav} query={query} onQuery={setQuery} onSaved={() => setSaved(true)} />
      {place?.set ? (
        <SetTool key={place.set.id} catalog={catalog} place={place} meta={place.set} fav={fav} />
      ) : place?.gen ? (
        <NamesTool key={place.tool.id} catalog={catalog} place={place} def={place.gen} fav={fav} />
      ) : (
        <p className="gen-wait gen-stage">Такого генератора нет.</p>
      )}
      {saved && <Saved catalog={catalog} onClose={() => setSaved(false)} />}
    </section>
  )
}
