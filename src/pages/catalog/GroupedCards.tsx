/** Каталог: группы карточек по книгам (с подгруппами) и листалка. */
import type { Dispatch, ReactNode, SetStateAction } from 'react'
import { Link } from 'react-router-dom'
import { BookMarked, ChevronLeft, ChevronRight } from 'lucide-react'

import { splitTitle, type Book } from '../../api'
import { subgroups } from './catalogGroups'

export function BookGroups<T>({
  groups,
  loading,
  subgroupBy,
  renderCard,
}: {
  groups: { id: string; book: Book | undefined; items: T[] }[]
  loading: boolean
  subgroupBy: ((item: T) => string | null | undefined) | undefined
  renderCard: (item: T) => ReactNode
}) {
  return (
    <div className="catalog-groups" data-loading={loading || undefined}>
      {groups.map((group) => {
        const { ru, en } = group.book ? splitTitle(group.book.title) : { ru: 'Прочие источники', en: null }
        const plate = (
          <>
            <BookMarked aria-hidden="true" />
            {ru}
            {group.book?.book_code && <i>{group.book.book_code}</i>}
            <b>{group.items.length}</b>
          </>
        )
        return (
          <section className="catalog-group" key={group.id || 'none'}>
            <header className="catalog-group-head">
              <span className="catalog-group-rule" aria-hidden="true" />
              {group.book ? (
                <Link
                  to={`/books/${group.book.id}`}
                  className="catalog-group-plate catalog-group-plate--link"
                  title={en ? `${en} — открыть том` : 'Открыть том'}
                >
                  {plate}
                </Link>
              ) : (
                <span className="catalog-group-plate">{plate}</span>
              )}
              <span className="catalog-group-rule" aria-hidden="true" />
            </header>
            {(() => {
              const subs = subgroupBy ? subgroups(group.items, subgroupBy) : null
              if (!subs) return <div className="card-grid">{group.items.map(renderCard)}</div>
              return subs.map((sg) => (
                <div className="catalog-subgroup" key={sg.label || 'none'}>
                  <h3 className="catalog-subgroup-head">
                    <span>{sg.label || 'Прочие'}</span>
                    <b>{sg.items.length}</b>
                  </h3>
                  <div className="card-grid">{sg.items.map(renderCard)}</div>
                </div>
              ))
            })()}
          </section>
        )
      })}
    </div>
  )
}

export function Pager({ page, pages, setPage }: { page: number; pages: number; setPage: Dispatch<SetStateAction<number>> }) {
  return (
    <nav className="pager" aria-label="Страницы">
      <button type="button" className="car-arrow pager-arrow" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="Назад">
        <span>
          <ChevronLeft />
        </span>
      </button>
      <span className="pager-label">
        лист <b className="gold-text">{page + 1}</b> из {pages}
      </span>
      <button type="button" className="car-arrow pager-arrow" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} aria-label="Вперёд">
        <span>
          <ChevronRight />
        </span>
      </button>
    </nav>
  )
}
