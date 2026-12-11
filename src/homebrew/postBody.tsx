/**
 * Тело поста. Текст — Markdown (тот же разбор, что в базе знаний); ссылка, стоящая отдельной строкой,
 * рисуется карточкой: запись сообщества, мир, книга, страница справочника или чужой сайт строкой с
 * доменом (превью чужих сайтов не загружаем). Фото и видео — галереей под текстом, фото открываются
 * на весь экран.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import {
  Award,
  Backpack,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Gem,
  Landmark,
  Shield,
  Skull,
  Sparkles,
  Swords,
  VenetianMask,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { getHomebrew, getOne, type Homebrew, type PostMedia, type Setting } from '../api'
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { MarkdownBody, type PageLookup } from '../rooms/kb/Markdown'
import { useFocusTrap } from '../ui/focusTrap'
import { SIZE_LABEL, crLabel } from './model'
import { RecordAtt } from './rows'

/* ---------- ссылки ---------- */

/** Ссылка на свой сайт — путём («/bestiary/…»), чужая — как есть */
export function normalizeLink(raw: string): string {
  try {
    const u = new URL(raw, window.location.origin)
    if (u.origin === window.location.origin) return `${u.pathname}${u.search}${u.hash}`
    return u.href
  } catch {
    return raw
  }
}

const CARD_LINE = /^\s*(https?:\/\/[^\s<>"']+|\/[\w-]+\/[^\s<>"']+)\s*$/i

/** Строка, в которой только ссылка, — адрес карточки; иначе null */
export function cardUrl(line: string): string | null {
  const m = CARD_LINE.exec(line)
  return m ? normalizeLink(m[1].replace(/[).,!?»]+$/, '')) : null
}

export type PostSegment = { t: 'md'; src: string } | { t: 'card'; url: string }

/** Текст поста по кускам: Markdown между карточками. Внутри ``` ссылки остаются текстом */
export function splitPost(text: string): PostSegment[] {
  const out: PostSegment[] = []
  let buf: string[] = []
  let fence = false
  const flush = () => {
    const src = buf.join('\n')
    if (src.trim()) out.push({ t: 'md', src })
    buf = []
  }
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence
    const url = fence ? null : cardUrl(line)
    if (url) {
      flush()
      out.push({ t: 'card', url })
    } else buf.push(line)
  }
  flush()
  return out
}

/** Адреса карточек в тексте по порядку */
export const cardsOf = (text: string) => splitPost(text).flatMap((s) => (s.t === 'card' ? [s.url] : []))

/* ---------- текст ---------- */

const NO_PAGES: PageLookup = { has: () => false, body: () => null, titles: [] }
const noop = () => undefined

/** Текст и карточки; без full длинный пост сворачивается, «ещё» раскрывает */
export function PostBody({ text, full = false }: { text: string; full?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(full)
  const [long, setLong] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || open) return
    const check = () => setLong(el.scrollHeight > el.clientHeight + 2)
    check()
    // карточки догружаются и меняют высоту
    const ro = new ResizeObserver(check)
    for (const c of Array.from(el.children)) ro.observe(c)
    return () => ro.disconnect()
  }, [text, open])
  const parts = splitPost(text)
  if (!parts.length) return null
  return (
    <div className="post-text">
      <div ref={ref} className={`post-body${open ? ' is-open' : long ? ' is-long' : ''}`}>
        {parts.map((s, i) =>
          s.t === 'card' ? (
            <UrlCard key={i} url={s.url} />
          ) : (
            <div key={i} className="post-md">
              <MarkdownBody src={s.src} pages={NO_PAGES} onOpen={noop} />
            </div>
          ),
        )}
      </div>
      {long && !open && (
        <button type="button" onClick={() => setOpen(true)}>
          ещё
        </button>
      )}
    </div>
  )
}

/* ---------- карточки ---------- */

/** Раздел справочника по первому куску пути: API, подпись карточки, значок */
const CATALOG: Record<string, { resource: string; label: string; icon: LucideIcon }> = {
  bestiary: { resource: 'creatures', label: 'Бестиарий', icon: Skull },
  spells: { resource: 'spells', label: 'Заклинание', icon: Sparkles },
  items: { resource: 'items', label: 'Магический предмет', icon: Gem },
  equipment: { resource: 'equipment', label: 'Снаряжение', icon: Backpack },
  feats: { resource: 'feats', label: 'Черта', icon: Award },
  backgrounds: { resource: 'backgrounds', label: 'Предыстория', icon: Landmark },
  races: { resource: 'races', label: 'Раса', icon: VenetianMask },
  subraces: { resource: 'subraces', label: 'Подраса', icon: VenetianMask },
  subclasses: { resource: 'subclasses', label: 'Подкласс', icon: Shield },
  classes: { resource: 'classes', label: 'Класс', icon: Swords },
  books: { resource: 'books', label: 'Книга', icon: BookOpen },
}

const UUID = /^[0-9a-f-]{36}$/i

/** Карточка по адресу; адрес — путь Vantage или чужая ссылка */
export function UrlCard({ url }: { url: string }) {
  if (!url.startsWith('/')) return <ExternalAtt url={url} />
  const [, section, id] = url.split(/[?#]/)[0].split('/')
  if (section === 'homebrew' && id && UUID.test(id)) return <HomebrewCard id={id} />
  if (section === 'settings' && id) return <SettingAtt url={url} id={id} />
  const known = CATALOG[section]
  if (known && id) return <CatalogAtt url={url} section={section} id={id} />
  return (
    <Link to={url} className="att att--link">
      <span className="att-domain">Vantage</span>
      <span className="att-url">{url}</span>
    </Link>
  )
}

/** Чужой сайт: домен и адрес строкой */
export function ExternalAtt({ url }: { url: string }) {
  let host = url
  try {
    host = new URL(url).hostname.replace(/^www\./, '')
  } catch {
    /* оставим как есть */
  }
  return (
    <a href={url} className="att att--link" target="_blank" rel="noopener noreferrer nofollow ugc">
      <span className="att-domain">{host}</span>
      <span className="att-url">{url.replace(/^https?:\/\/(www\.)?/, '')}</span>
      <ExternalLink className="att-ext" aria-hidden="true" />
    </a>
  )
}

/** Загрузка для карточки: undefined — грузится, null — нет или закрыто */
function useLoaded<T>(load: () => Promise<T>, key: string): T | null | undefined {
  const [state, setState] = useState<{ key: string; v: T | null } | null>(null)
  useEffect(() => {
    let alive = true
    load().then(
      (v) => alive && setState({ key, v }),
      () => alive && setState({ key, v: null }),
    )
    return () => {
      alive = false
    }
  }, [key])
  return state?.key === key ? state.v : undefined
}

/** Запись сообщества: та же карточка, что во вложении поста */
export function HomebrewCard({ id }: { id: string }) {
  const h = useLoaded<Homebrew | null>(() => getHomebrew(id).then((x) => (x.visibility === 'private' ? null : x)), id)
  if (h) return <RecordAtt h={h} />
  return <p className="att att--gone">{h === null ? 'Запись закрыта автором' : '…'}</p>
}

function SettingAtt({ url, id }: { url: string; id: string }) {
  const s = useLoaded(() => getOne<Setting>('settings', id), `settings:${id}`)
  const art = s?.settings_picture_urls?.[0]
  return (
    <Link to={url} className="att att--world">
      {art ? (
        <Img className="att-world-art" src={imageVariant(art, 'medium')} alt="" loading="lazy" />
      ) : (
        <span className="att-world-art is-blank" aria-hidden="true" />
      )}
      <small className="att-kind">Мир</small>
      <b className="att-name">{s ? s.settings_title : s === null ? url : '…'}</b>
      {s?.settings_description && <span className="att-line">{s.settings_description}</span>}
    </Link>
  )
}

type Rec = Record<string, unknown>

const str = (v: unknown) => (typeof v === 'string' && v !== '' ? v : null)

const recordName = (r: Rec) =>
  [r.name, r.spell_name, r.item_name, r.feat_name, r.background_name, r.race_name, r.subrace_name, r.subclass_name, r.class_name, r.equipment_name, r.title]
    .map(str)
    .find(Boolean) ?? ''

const recordImage = (r: Rec) => {
  for (const k of ['image_gallery', 'item_image_gallery', 'image_url']) {
    const v = r[k]
    if (Array.isArray(v) && typeof v[0] === 'string') return v[0] as string
  }
  return str(r.image) ?? str(r.image_url) ?? str(r.book_cover_url)
}

/** Ключевые числа строкой — как у записей сообщества */
function recordFacts(section: string, r: Rec): string[] {
  const out: unknown[] = []
  if (section === 'bestiary') {
    const size = str(r.size)
    out.push(
      [size && ((SIZE_LABEL as Record<string, string>)[size] ?? size), str(r.creature_type)?.toLowerCase()].filter(Boolean).join(' '),
      typeof r.challenge_rating === 'number' && `ПО ${crLabel(r.challenge_rating)}`,
      r.ac != null && `КД ${r.ac}`,
      r.hp != null && `${r.hp} хитов`,
    )
  } else if (section === 'spells') {
    out.push(
      r.spell_level === 0 ? 'заговор' : typeof r.spell_level === 'number' && `${r.spell_level} круг`,
      r.school,
      r.concentration && 'концентрация',
      r.ritual && 'ритуал',
    )
  } else if (section === 'items') {
    out.push(r.item_type, str(r.rarity)?.toLowerCase(), r.attunement_required && 'требует настройки')
  } else if (section === 'books') {
    out.push(r.author)
  }
  return out.filter((x): x is string => typeof x === 'string' && x !== '')
}

/** Страница справочника: картинка, раздел, название и строка чисел */
function CatalogAtt({ url, section, id }: { url: string; section: string; id: string }) {
  const meta = CATALOG[section]
  const rec = useLoaded(() => getOne<Rec>(meta.resource, id), `${meta.resource}:${id}`)
  const Icon = meta.icon
  const image = rec ? recordImage(rec) : null
  const facts = rec ? recordFacts(section, rec) : []
  return (
    <Link to={url} className={`att att--stat is-catalog${section === 'books' ? ' is-book' : ''}`}>
      <span className="att-pic" aria-hidden="true">
        {image ? <Img src={imageVariant(image, 'medium')} alt="" loading="lazy" /> : <Icon className="att-pic-glyph" />}
      </span>
      <span className="att-body">
        <small className="att-kind">{meta.label}</small>
        <b className="att-name">{rec ? recordName(rec) || url : rec === null ? url : '…'}</b>
        {facts.length > 0 && <span className="att-line">{facts.join(' · ')}</span>}
      </span>
    </Link>
  )
}

/* ---------- фото и видео ---------- */

/** Сетка вложений: одно — во всю ширину по своим пропорциям, два — рядом, три — большое и два, больше — 2×2 */
export function PostGallery({ media }: { media: PostMedia[] }) {
  const [view, setView] = useState<number | null>(null)
  if (!media.length) return null
  const shown = media.slice(0, 4)
  const rest = media.length - shown.length
  const one = media.length === 1 ? media[0] : null
  return (
    <div className={`pg pg--${Math.min(media.length, 4)}`}>
      {shown.map((m, i) => (
        <Tile
          key={m.url}
          m={m}
          ratio={one && one.width && one.height ? `${one.width} / ${one.height}` : undefined}
          onOpen={() => setView(i)}
          more={i === 3 && rest > 0 ? rest : 0}
        />
      ))}
      {view != null && <Lightbox media={media} start={view} onClose={() => setView(null)} />}
    </div>
  )
}

function Tile({ m, ratio, onOpen, more }: { m: PostMedia; ratio?: string; onOpen: () => void; more: number }) {
  if (m.kind === 'video' && !more)
    return (
      <span className="pg-cell" style={ratio ? { aspectRatio: ratio } : undefined}>
        <video src={m.url} controls preload="metadata" playsInline />
      </span>
    )
  return (
    <button type="button" className="pg-cell" style={ratio ? { aspectRatio: ratio } : undefined} onClick={onOpen} aria-label={more ? `Ещё ${more}` : 'Открыть'}>
      {m.kind === 'video' ? <video src={m.url} preload="metadata" muted playsInline /> : <Img src={imageVariant(m.url, 'medium')} alt="" loading="lazy" />}
      {more > 0 && <span className="pg-more">+{more}</span>}
    </button>
  )
}

/** Просмотр на весь экран: стрелки листают, Esc закрывает */
function Lightbox({ media, start, onClose }: { media: PostMedia[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start)
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref)
  const n = media.length
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') setI((x) => (x + 1) % n)
      else if (e.key === 'ArrowLeft') setI((x) => (x - 1 + n) % n)
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [n, onClose])
  const m = media[i]
  const nav = (d: number, icon: ReactNode, label: string) => (
    <button
      type="button"
      className={`lb-nav is-${d > 0 ? 'next' : 'prev'}`}
      onClick={(e) => {
        e.stopPropagation()
        setI((x) => (x + d + n) % n)
      }}
      aria-label={label}
    >
      {icon}
    </button>
  )
  return createPortal(
    <div className="lb" ref={ref} role="dialog" aria-modal="true" aria-label="Просмотр" onClick={onClose}>
      <div className="lb-stage" onClick={(e) => e.stopPropagation()}>
        {m.kind === 'video' ? <video key={m.url} src={m.url} controls autoPlay playsInline /> : <Img key={m.url} src={m.url} alt="" />}
      </div>
      {n > 1 && (
        <>
          {nav(-1, <ChevronLeft aria-hidden="true" />, 'Назад')}
          {nav(1, <ChevronRight aria-hidden="true" />, 'Дальше')}
          <span className="lb-count">
            {i + 1} / {n}
          </span>
        </>
      )}
      <button type="button" className="lb-close" onClick={onClose} aria-label="Закрыть">
        <X aria-hidden="true" />
      </button>
    </div>,
    document.body,
  )
}
