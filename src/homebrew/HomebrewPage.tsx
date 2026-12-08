/**
 * Свой контент: /homebrew — библиотека своих монстров, заклинаний, предметов, а также рас,
 * подклассов, черт и предысторий для своих героев (их можно выбрать в конструкторе).
 * Вид записи — в адресе (?kind=creature), поиск по названию — прямо в браузере.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Award, FlaskConical, Gem, GitBranch, Globe, Link2, Lock, LogIn, Plus, ScrollText, Search, ServerCrash, Skull, Sparkles, VenetianMask, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { ApiError, listHomebrew, type Homebrew, type HomebrewKind } from '../api'
import { imageVariant } from '../api/media'
import { Img } from '../media'
import { plural } from '../lib/plural'
import { FavoriteStar } from '../favorites/FavoriteStar'
import { HOMEBREW_KINDS, KIND_LABEL, isHomebrewKind, subtitleOf } from './model'

const KIND_ICON: Record<HomebrewKind, LucideIcon> = {
  creature: Skull,
  spell: Sparkles,
  item: Gem,
  race: VenetianMask,
  subclass: GitBranch,
  feat: Award,
  background: ScrollText,
}

/** Короткие подписи кнопок «Создать: + Монстр» */
const KIND_CREATE: Record<HomebrewKind, string> = {
  creature: 'Монстр',
  spell: 'Заклинание',
  item: 'Предмет',
  race: 'Раса',
  subclass: 'Подкласс',
  feat: 'Черта',
  background: 'Предыстория',
}

const EMPTY_TEXT: Record<HomebrewKind | 'all', string> = {
  all: 'Здесь будут ваши монстры, заклинания, магические предметы, а также расы, подклассы, черты и предыстории для героев. Создайте первую запись — монстра можно добавить в трекер инициативы, расу выбрать в конструкторе героя, а любую запись открыть друзьям по ссылке.',
  creature: 'Своих монстров пока нет. Соберите статблок — и выставляйте его в трекер инициативы, как монстра из бестиария.',
  spell: 'Своих заклинаний пока нет. Придумайте заклинание для своего волшебника или злодея.',
  item: 'Своих предметов пока нет. Опишите артефакт, который найдут ваши игроки.',
  race: 'Своих рас пока нет. Придумайте народ — его можно выбрать при создании героя.',
  subclass: 'Своих подклассов пока нет. Опишите особенности по уровням — подкласс появится при создании и повышении уровня героя.',
  feat: 'Своих черт пока нет. Черту можно взять в конструкторе героя или при повышении уровня вместо увеличения характеристик.',
  background: 'Своих предысторий пока нет. Навыки, инструменты и умение предыстории — и её можно выбрать в конструкторе героя.',
}

const NO_API = 'Сервер ещё не обновлён — раздел заработает после выкладки.'

const errorText = (e: unknown) =>
  e instanceof ApiError && (e.status === 404 || e.status === 405) ? NO_API : e instanceof Error ? e.message : 'Не удалось загрузить свой контент'

const dateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })
const shortDate = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : dateFmt.format(d)
}

export default function HomebrewPage() {
  const { user, ready } = useAuth()
  const [params, setParams] = useSearchParams()
  const kindParam = params.get('kind')
  const kind: HomebrewKind | null = isHomebrewKind(kindParam) ? kindParam : null
  const [items, setItems] = useState<Homebrew[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')

  const userId = user?.id ?? null
  useEffect(() => {
    if (!userId) return
    let alive = true
    setItems(null)
    setError(null)
    listHomebrew()
      .then((list) => alive && setItems([...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at))))
      .catch((e: unknown) => alive && setError(errorText(e)))
    return () => {
      alive = false
    }
  }, [userId])

  const counts = useMemo(() => {
    const c: Record<HomebrewKind | 'all', number> = { all: 0, creature: 0, spell: 0, item: 0, race: 0, subclass: 0, feat: 0, background: 0 }
    for (const h of items ?? []) {
      c.all++
      c[h.kind]++
    }
    return c
  }, [items])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (items ?? []).filter((h) => (!kind || h.kind === kind) && (!needle || h.name.toLowerCase().includes(needle)))
  }, [items, kind, q])

  const pickKind = (k: HomebrewKind | null) => {
    const next = new URLSearchParams(params)
    if (k) next.set('kind', k)
    else next.delete('kind')
    setParams(next, { replace: true })
  }

  if (!ready) return null

  const head = (
    <header className="it-head">
      <h1 className="section-title gold-text">Свой контент</h1>
      <p className="it-sub">Монстры, заклинания и предметы, придуманные вами: для своих приключений, трекера и друзей</p>
    </header>
  )

  if (!user)
    return (
      <section className="hb-page hb-library">
        {head}
        <div className="it-empty hb-guest">
          <FlaskConical aria-hidden="true" />
          <p>
            Здесь мастер собирает свой контент: монстров со статблоком, заклинания и магические предметы. Записи видите только вы, а при желании
            открываете их по ссылке; монстров можно сразу выставить в трекер инициативы.
          </p>
          <Link to="/login" className="it-btn is-main">
            <LogIn aria-hidden="true" /> Войти, чтобы начать
          </Link>
        </div>
      </section>
    )

  const tabs: { value: HomebrewKind | null; label: string; count: number }[] = [
    { value: null, label: 'Все', count: counts.all },
    ...HOMEBREW_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k].many, count: counts[k] })),
  ]
  const createKinds = kind ? [kind] : HOMEBREW_KINDS

  return (
    <section className="hb-page hb-library">
      {head}

      <div className="hb-create" role="group" aria-label="Создать" data-tour="hb-create">
        <span className="hb-create-label">Создать:</span>
        {HOMEBREW_KINDS.map((k) => (
          <Link key={k} to={`/homebrew/new/${k}`} className={`it-btn${kind === k ? ' is-main' : ''}`} title={KIND_LABEL[k].new}>
            <Plus aria-hidden="true" /> {KIND_CREATE[k]}
          </Link>
        ))}
      </div>

      <div className="hb-tools">
        <div className="it-seg hb-tabs" role="tablist" aria-label="Вид записей" data-tour="hb-tabs">
          {tabs.map((t) => (
            <button
              key={t.value ?? 'all'}
              type="button"
              role="tab"
              aria-selected={kind === t.value}
              className={kind === t.value ? 'is-on' : undefined}
              onClick={() => pickKind(t.value)}
            >
              {t.label}
              {items && <small>{t.count}</small>}
            </button>
          ))}
        </div>
        {!!items?.length && (
          <label className="it-search hb-search">
            <Search aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти по названию" aria-label="Поиск по своему контенту" />
            {q && (
              <button type="button" className="hb-search-clear" onClick={() => setQ('')} aria-label="Очистить поиск">
                <X aria-hidden="true" />
              </button>
            )}
          </label>
        )}
      </div>

      {error && (
        <div className="it-empty hb-error" role="alert">
          <ServerCrash aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      {!items && !error && <p className="it-note">Загружаем…</p>}

      {items && !shown.length && (
        <div className="it-empty">
          {(() => {
            const Icon = kind ? KIND_ICON[kind] : FlaskConical
            return <Icon aria-hidden="true" />
          })()}
          {q.trim() && (kind ? counts[kind] : counts.all) ? (
            <p>По запросу «{q.trim()}» ничего не нашлось.</p>
          ) : (
            <>
              <p>{EMPTY_TEXT[kind ?? 'all']}</p>
              <div className="hb-create">
                {createKinds.map((k) => (
                  <Link key={k} to={`/homebrew/new/${k}`} className="it-btn is-main">
                    <Plus aria-hidden="true" /> {KIND_LABEL[k].new}
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {!!shown.length && (
        <>
          <p className="hb-count">
            {shown.length} {plural(shown.length, ['запись', 'записи', 'записей'])}
          </p>
          <ul className="hb-grid-cards">
            {shown.map((h) => (
              <li key={h.id}>
                <HomebrewCard h={h} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

/** Видимость записи: значок и подпись на карточке */
const VISIBILITY_BADGE = {
  private: { icon: Lock, label: 'только я' },
  link: { icon: Link2, label: 'по ссылке' },
  public: { icon: Globe, label: 'в профиле' },
} as const

export function HomebrewCard({ h, showVisibility = true }: { h: Homebrew; showVisibility?: boolean }) {
  const Icon = KIND_ICON[h.kind]
  const image = h.data.image ?? null
  const subtitle = subtitleOf(h)
  const vis = VISIBILITY_BADGE[h.visibility] ?? VISIBILITY_BADGE.private
  const VisIcon = vis.icon
  const date = shortDate(h.updated_at)
  return (
    <Link to={`/homebrew/${h.id}`} className={`hb-card is-${h.kind}`}>
      <span className="hb-card-art" aria-hidden="true">
        {image ? <Img src={imageVariant(image, 'low')} alt="" loading="lazy" /> : <Icon />}
      </span>
      <span className="hb-card-body">
        <span className="hb-card-kind">
          <Icon aria-hidden="true" /> {KIND_LABEL[h.kind].one}
        </span>
        <b className="hb-card-name">{h.name || 'Без названия'}</b>
        {subtitle && <span className="hb-card-sub">{subtitle}</span>}
        <span className="hb-card-meta">
          {showVisibility && (
            <span className={`hb-badge${h.visibility !== 'private' ? ' is-link' : ''}`}>
              <VisIcon aria-hidden="true" />
              {vis.label}
            </span>
          )}
          {date && <time dateTime={h.updated_at}>{date}</time>}
        </span>
      </span>
      <FavoriteStar compact className="hb-card-star" target={{ kind: 'homebrew', id: h.id, title: h.name, subtitle, image }} />
    </Link>
  )
}
