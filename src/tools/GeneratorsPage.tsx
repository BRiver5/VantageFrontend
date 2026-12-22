/**
 * Генераторы для мастера: каталог из сотен генераторов имён и названий, плюс готовые наборы
 * «НИП» и «Таверна». Всё генерирует сервер (/api/namegen) — здесь только показ.
 * Избранное — общее для сайта (в аккаунте), недавние и «Мой список имён» — в браузере.
 */
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

import { Corners } from '../ornaments'
import { presetsOf } from './generators/catalogData'
import { rememberRecent, useCatalog, useFavorites, useMigrateOldFavs } from './generators/state'
import { HUB } from './generators/tree'
import { Failed, Pending, ViewHead } from './generators/ui'
import { GenNav } from './generators/GenNav'
import { Hub } from './generators/Hub'
import { GeneratorView } from './generators/GeneratorView'
import { SetGen } from './generators/SetGen'
import { buttonClass } from '../ui/kit'

/* ---------- страница ---------- */

export default function GeneratorsPage() {
  const { genId } = useParams()
  const fav = useFavorites()
  const catalog = useCatalog()
  useMigrateOldFavs(fav, catalog.state === 'ok' ? catalog.data : null)
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const navType = useNavigationType()

  useEffect(() => {
    if (genId) rememberRecent(genId)
    // переключение варианта (окрас дракона) остаётся на месте — это та же страница
    if (!(location.state as { keepScroll?: boolean } | null)?.keepScroll) window.scrollTo({ top: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [genId])

  // поиск — в верхней панели, общей для каталога и страницы генератора
  const [query, setQuery] = useState(() => params.get('q') ?? '')
  // «Назад»/«Вперёд» меняют запрос в адресе — подтянуть его в поле (свой ввод не трогаем: адрес отстаёт от поля)
  useEffect(() => {
    if (navType === 'POP') setQuery(params.get('q') ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key])
  const onQuery = (q: string) => {
    setQuery(q)
    if (genId) {
      if (q.trim()) navigate(`${HUB}?q=${encodeURIComponent(q)}`)
      return
    }
    const p = new URLSearchParams(params)
    if (q.trim()) p.set('q', q)
    else p.delete('q')
    setParams(p, { replace: true })
  }

  const presets = presetsOf(catalog.state === 'ok' ? catalog.data : null)
  const preset = presets.find((p) => p.id === genId)
  const def = catalog.state === 'ok' && genId ? catalog.data.generators.find((g) => g.id === genId) : undefined
  const cat = genId ? (def?.category ?? null) : params.get('cat')

  return (
    <section className="it-page gen-page">
      {catalog.state === 'ok' && <GenNav catalog={catalog.data} cat={cat} favs={fav.favs} query={query} onQuery={onQuery} />}
      {preset ? (
        <div className="gen-view">
          <ViewHead title={preset.title} id={preset.id} fav={fav} />
          <SetGen key={preset.id} meta={preset} themes={catalog.state === 'ok' ? catalog.data.themes : []} />
        </div>
      ) : catalog.state === 'loading' ? (
        <Pending text="Загружаем генераторы…" />
      ) : catalog.state === 'error' ? (
        <Failed retry={catalog.retry} text="Не удалось загрузить генераторы." />
      ) : !genId ? (
        <Hub fav={fav} catalog={catalog.data} query={query} onQuery={onQuery} />
      ) : def ? (
        <div className="gen-view is-wide">
          <GeneratorView def={def} fav={fav} catalog={catalog.data} />
        </div>
      ) : (
        <div className="it-empty vt-panel">
          <Corners size={16} gold />
          <p>Такого генератора нет.</p>
          <Link to={HUB} className={buttonClass({ size: 'sm' })}>
            <ArrowLeft aria-hidden="true" /> Все генераторы
          </Link>
        </div>
      )}
    </section>
  )
}
