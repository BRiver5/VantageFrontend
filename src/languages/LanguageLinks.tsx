/**
 * Языки в списках каталога («Языки: Общий, Первичный (Акван)», «понимает язык Бездны»):
 * названия становятся ссылками на страницы языков. Сопоставление — по написаниям,
 * которые отдаёт сервер (`names`), длинные раньше коротких: «Общий жестовый» — не «Общий».
 */
import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { loadLanguages, type LanguageSummary } from './api'

interface Matcher {
  regex: RegExp
  bySlug: Map<string, LanguageSummary>
  byName: Map<string, string>
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function buildMatcher(items: LanguageSummary[]): Matcher | null {
  const byName = new Map<string, string>()
  for (const l of items) for (const n of l.names ?? [l.title]) byName.set(n.toLowerCase(), l.slug)
  const names = [...byName.keys()].sort((a, b) => b.length - a.length)
  if (!names.length) return null
  return {
    regex: new RegExp(`(?<![\\p{L}\\d])(${names.map(esc).join('|')})(?![\\p{L}\\d])`, 'giu'),
    bySlug: new Map(items.map((l) => [l.slug, l])),
    byName,
  }
}

let matcher: Matcher | null = null
let pending: Promise<Matcher | null> | null = null
function useMatcher(): Matcher | null {
  const [m, setM] = useState(matcher)
  useEffect(() => {
    if (matcher) return
    pending ??= loadLanguages().then((r) => (matcher = r ? buildMatcher(r.items) : null))
    let on = true
    void pending.then((x) => on && setM(x))
    return () => {
      on = false
    }
  }, [])
  return m
}

/** Строка списка с языками-ссылками; без совпадений — как есть */
export function LanguageText({ text }: { text: string }) {
  const m = useMatcher()
  if (!m || !text) return <>{text}</>
  const out: ReactNode[] = []
  let last = 0
  for (const hit of text.matchAll(m.regex)) {
    const at = hit.index ?? 0
    const slug = m.byName.get(hit[0].toLowerCase())
    const lang = slug ? m.bySlug.get(slug) : undefined
    if (!lang) continue
    if (at > last) out.push(<Fragment key={`t${last}`}>{text.slice(last, at)}</Fragment>)
    out.push(
      <Link key={`l${at}`} to={`/languages/${lang.slug}`} className="term-link lang-link">
        {hit[0]}
        <span className="term-tip" role="tooltip">
          <b>{lang.title}</b>
          {lang.short}
        </span>
      </Link>,
    )
    last = at + hit[0].length
  }
  if (last < text.length) out.push(<Fragment key={`t${last}`}>{text.slice(last)}</Fragment>)
  return <>{out}</>
}
