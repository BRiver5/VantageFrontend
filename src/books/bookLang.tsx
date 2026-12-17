/**
 * Язык книги (её PDF): фильтр «все / русские / английские» и плашка на постере.
 */
import { useState } from 'react'
import type { Book } from '../api'
import { readString, removeKey, writeString } from '../lib/storage'

/** Язык самой книги (её PDF), из «Языков» в админке. */
export type BookLang = 'ru' | 'en'
export type LangFilterValue = 'all' | BookLang

const LABEL: Record<BookLang, string> = { ru: 'РУ', en: 'EN' }
const KEY = 'vantage.books.lang'

export function bookLangs(book: Book): BookLang[] {
  return (book.supported_languages ?? []).filter((l): l is BookLang => l === 'ru' || l === 'en')
}

/** Выбор языка помнится между страницами: главная и страница мира фильтруют одинаково. */
export function useLangFilter(books: Book[]) {
  const [value, setValue] = useState<LangFilterValue>(() => {
    const v = readString(KEY)
    return v === 'ru' || v === 'en' ? v : 'all'
  })
  const set = (v: LangFilterValue) => {
    setValue(v)
    if (v === 'all') removeKey(KEY)
    else writeString(KEY, v)
  }
  const present = new Set(books.flatMap(bookLangs))
  // переключатель нужен, только если в списке есть книги на обоих языках
  const useful = present.has('ru') && present.has('en')
  const active = useful ? value : 'all'
  const filtered = active === 'all' ? books : books.filter((b) => bookLangs(b).includes(active))
  return { value: active, set, useful, filtered }
}

export function LangFilter({ value, onChange }: { value: LangFilterValue; onChange: (v: LangFilterValue) => void }) {
  const options: [LangFilterValue, string][] = [
    ['all', 'Все'],
    ['ru', LABEL.ru],
    ['en', LABEL.en],
  ]
  return (
    <div className="lang-filter" role="radiogroup" aria-label="Язык книг">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          className={value === v ? 'is-on' : ''}
          onClick={() => onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/** Плашка языка в углу постера. */
export function LangBadge({ book }: { book: Book }) {
  const langs = bookLangs(book)
  if (!langs.length) return null
  return (
    <span className="lang-badge" title={langs.map((l) => (l === 'ru' ? 'На русском' : 'На английском')).join(', ')}>
      {langs.map((l) => LABEL[l]).join(' · ')}
    </span>
  )
}
