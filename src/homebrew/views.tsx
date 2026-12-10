/**
 * Отрисовка своих записей по видам: страница записи и живое превью редактора рисуют одно и то же.
 * Книга — оглавление и главы, мир — вики со страницами и [[ссылками]]; текст — Markdown базы знаний.
 */
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, ChevronLeft, ChevronRight, Map as MapIcon } from 'lucide-react'
import type {
  Homebrew,
  HomebrewBackgroundData,
  HomebrewBookData,
  HomebrewCreatureData,
  HomebrewFeatData,
  HomebrewItemData,
  HomebrewRaceData,
  HomebrewSettingData,
  HomebrewSpellData,
  HomebrewSubclassData,
  HomebrewTrait,
} from '../api'
import { Img } from '../media'
import { MarkdownBody, type PageLookup } from '../rooms/kb/Markdown'
import { ABILITIES, SIZE_LABEL, abilityMod, crLabel, heroAbilityLabel, proficiencyForCr, signed, skillLabel } from './model'

/** Тело записи по её виду */
export function HomebrewBody({ h }: { h: Homebrew }) {
  switch (h.kind) {
    case 'creature':
      return <CreatureBlock d={h.data} />
    case 'spell':
      return <SpellBlock d={h.data} />
    case 'item':
      return <ItemBlock d={h.data} />
    case 'race':
      return <RaceBlock d={h.data} />
    case 'subclass':
      return <SubclassBlock d={h.data} />
    case 'feat':
      return <FeatBlock d={h.data} />
    case 'background':
      return <BackgroundBlock d={h.data} />
    case 'book':
      return <BookBlock d={h.data} />
    case 'setting':
      return <SettingBlock d={h.data} />
  }
}

/* ---------- отрисовка ---------- */

/** Абзацы из текста с переносами строк */
function Para({ text }: { text: string | null | undefined }) {
  if (!text?.trim()) return null
  return (
    <>
      {text
        .split(/\n{2,}|\r?\n/)
        .filter((p) => p.trim())
        .map((p, i) => (
          <p key={i}>{p}</p>
        ))}
    </>
  )
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  if (children == null || children === '' || children === false) return null
  return (
    <div className="hb-line">
      <b>{label}</b> <span>{children}</span>
    </div>
  )
}

function TraitSection({ title, list }: { title?: string; list: HomebrewTrait[] | undefined }) {
  if (!list?.length) return null
  return (
    <section className="hb-section">
      {title && <h2>{title}</h2>}
      {list.map((t, i) => (
        <div key={i} className="hb-trait-view">
          <b>{t.name}.</b> <span>{t.description}</span>
        </div>
      ))}
    </section>
  )
}

const joinList = (list: string[] | null | undefined) => (list?.length ? list.join(', ') : null)

export function CreatureBlock({ d }: { d: HomebrewCreatureData }) {
  const speeds = [
    d.speed != null ? `${d.speed} фт.` : null,
    d.flight_speed ? `летая ${d.flight_speed} фт.` : null,
    d.swim_speed ? `плавая ${d.swim_speed} фт.` : null,
    d.climb_speed ? `лазая ${d.climb_speed} фт.` : null,
    d.burrow_speed ? `копая ${d.burrow_speed} фт.` : null,
  ].filter(Boolean)
  const senses = [
    d.night_vision ? `тёмное зрение ${d.night_vision} фт.` : null,
    d.blind_vision ? `слепое зрение ${d.blind_vision} фт.` : null,
    d.true_vision ? `истинное зрение ${d.true_vision} фт.` : null,
    `пассивная Внимательность ${10 + abilityMod(d.wisdom)}`,
  ].filter(Boolean)
  return (
    <article className="hb-statblock">
      <p className="hb-statblock-kind">
        {[SIZE_LABEL[d.size] ?? d.size, d.creature_type, d.alignment].filter(Boolean).join(', ')}
      </p>
      <div className="hb-lines">
        <Line label="Класс доспеха">
          {d.ac}
          {d.ac_source ? ` (${d.ac_source})` : ''}
        </Line>
        <Line label="Хиты">
          {d.hp}
          {d.hp_formula ? ` (${d.hp_formula})` : ''}
        </Line>
        <Line label="Скорость">{speeds.join(', ')}</Line>
      </div>
      <div className="hb-abilities is-view">
        {ABILITIES.map(([key, label]) => (
          <div key={key} className="hb-ability">
            <span>{label}</span>
            <b>{d[key]}</b>
            <small>{signed(abilityMod(d[key]))}</small>
          </div>
        ))}
      </div>
      <div className="hb-lines">
        <Line label="Сопротивление урону">{joinList(d.damage_resistances)}</Line>
        <Line label="Иммунитет к урону">{joinList(d.damage_imunities)}</Line>
        <Line label="Уязвимость к урону">{joinList(d.damage_vulnerabilities)}</Line>
        <Line label="Иммунитет к состояниям">{joinList(d.condition_imunities)}</Line>
        <Line label="Чувства">{senses.join(', ')}</Line>
        <Line label="Языки">{joinList(d.languages) ?? '—'}</Line>
        <Line label="Опасность">
          {crLabel(d.challenge_rating)} (бонус мастерства {signed(d.proficiency_bonus ?? proficiencyForCr(d.challenge_rating))})
        </Line>
      </div>
      <TraitSection list={d.features} />
      <TraitSection title="Действия" list={d.actions} />
      <TraitSection title="Бонусные действия" list={d.bonus_actions} />
      <TraitSection title="Реакции" list={d.reactions} />
      <TraitSection title="Легендарные действия" list={d.legendary_actions} />
      {d.description && (
        <section className="hb-section hb-lore">
          <h2>Описание</h2>
          <Para text={d.description} />
        </section>
      )}
    </article>
  )
}

function SpellBlock({ d }: { d: HomebrewSpellData }) {
  const comps = [d.components.verbal && 'В', d.components.somatic && 'С', d.components.material && 'М'].filter(Boolean).join(', ')
  return (
    <article className="hb-statblock">
      <div className="hb-lines">
        <Line label="Время накладывания">
          {d.casting_time}
          {d.ritual ? ' (ритуал)' : ''}
        </Line>
        <Line label="Дистанция">{d.range}</Line>
        <Line label="Компоненты">
          {comps || '—'}
          {d.components.material && d.material_components ? ` (${d.material_components})` : ''}
        </Line>
        <Line label="Длительность">
          {d.concentration && !/концентрац/i.test(d.duration ?? '') ? 'Концентрация, ' : ''}
          {d.duration}
        </Line>
        <Line label="Классы">{joinList(d.available_classes)}</Line>
        <Line label="Урон">{joinList(d.damage_types)}</Line>
      </div>
      <section className="hb-section">
        <Para text={d.description} />
      </section>
      {d.higher_levels && (
        <section className="hb-section">
          <h2>На более высоких кругах</h2>
          <Para text={d.higher_levels} />
        </section>
      )}
    </article>
  )
}

/** 7 → «7 мм», 250 → «2 зм 5 см», 0 → «бесплатно» */
function coins(cp: number): string {
  if (cp <= 0) return 'бесплатно'
  const gp = Math.floor(cp / 100)
  const sp = Math.floor((cp % 100) / 10)
  const mm = cp % 10
  return [gp && `${gp.toLocaleString('ru-RU')} зм`, sp && `${sp} см`, mm && `${mm} мм`].filter(Boolean).join(' ')
}

function ItemBlock({ d }: { d: HomebrewItemData }) {
  const cost = d.cost_copper != null ? coins(d.cost_copper) : null
  const base = d.base_kind && d.base_ref ? `/${d.base_kind === 'equipment' ? 'equipment' : 'items'}/${d.base_ref}` : null
  return (
    <article className="hb-statblock">
      <div className="hb-lines">
        {base && (
          <Line label="Основа">
            <Link to={base}>{d.base_name || 'предмет справочника'}</Link>
            {(d.base_qty ?? 1) > 1 ? ` ×${d.base_qty}` : ''} — игрок получит его с правилами из справочника
          </Line>
        )}
        <Line label="Редкость">{d.rarity}</Line>
        <Line label="Настройка">{d.attunement_required ? `требуется${d.attunement_by ? ` (${d.attunement_by})` : ''}` : 'не требуется'}</Line>
        <Line label="Вес">{d.weight != null ? `${d.weight} фнт.` : null}</Line>
        <Line label="Цена">{cost}</Line>
      </div>
      <section className="hb-section">
        <Para text={d.description} />
      </section>
      <p className="hb-note">Выдать игроку: в комнате, «Добыча» → вкладка «Своё».</p>
    </article>
  )
}

/* ---------- раса, подкласс, черта, предыстория ---------- */

/** «Ловкость +2, Мудрость +1» */
const bonusText = (b: Partial<Record<string, number>>) =>
  Object.entries(b)
    .filter(([, v]) => v)
    .map(([k, v]) => `${heroAbilityLabel(k)} ${signed(v!)}`)
    .join(', ')

const choiceText = (n: number, one: string) => (n > 0 ? `${one} на выбор: ${n}` : null)

function RaceBlock({ d }: { d: HomebrewRaceData }) {
  const speeds = [
    `${d.speed} фт.`,
    d.flight_speed ? `летая ${d.flight_speed} фт.` : null,
    d.swim_speed ? `плавая ${d.swim_speed} фт.` : null,
    d.climb_speed ? `лазая ${d.climb_speed} фт.` : null,
  ].filter(Boolean)
  const asi = [bonusText(d.ability_bonuses), d.flexible_asi ? '+2 и +1 (или +1, +1 и +1) на выбор' : null].filter(Boolean).join('; ')
  const skills = [joinList(d.skill_proficiencies.map(skillLabel)), choiceText(d.skill_choices, 'навыков')].filter(Boolean).join('; ')
  return (
    <article className="hb-statblock">
      <div className="hb-lines">
        <Line label="Увеличение характеристик">{asi || null}</Line>
        <Line label="Размер">{SIZE_LABEL[d.size] ?? d.size}</Line>
        <Line label="Скорость">{speeds.join(', ')}</Line>
        <Line label="Тёмное зрение">{d.darkvision ? `${d.darkvision} фт.` : null}</Line>
        <Line label="Языки">{[joinList(d.languages), choiceText(d.language_choices, 'языков')].filter(Boolean).join('; ') || null}</Line>
        <Line label="Навыки">{skills || null}</Line>
        <Line label="Инструменты">{joinList(d.tool_proficiencies)}</Line>
      </div>
      <TraitSection title="Особенности" list={d.traits} />
      {d.description && (
        <section className="hb-section hb-lore">
          <h2>Описание</h2>
          <Para text={d.description} />
        </section>
      )}
    </article>
  )
}

function SubclassBlock({ d }: { d: HomebrewSubclassData }) {
  const levels = [...new Set(d.features.map((f) => f.level))].sort((a, b) => a - b)
  return (
    <article className="hb-statblock">
      <div className="hb-lines">
        <Line label="Класс">{d.parent_class_id ? <Link to={`/classes/${d.parent_class_id}`}>{d.parent_class_name || 'класс'}</Link> : null}</Line>
        <Line label="Выбирается на">{`${d.level_available} уровне`}</Line>
        <Line label="Заклинания подкласса">
          {d.spells.length ? d.spells.map((s) => `${s.name} (${s.level} ур.)`).join(', ') : null}
        </Line>
      </div>
      {d.description && (
        <section className="hb-section">
          <Para text={d.description} />
        </section>
      )}
      {levels.map((lvl) => (
        <TraitSection key={lvl} title={`${lvl} уровень`} list={d.features.filter((f) => f.level === lvl)} />
      ))}
    </article>
  )
}

function FeatBlock({ d }: { d: HomebrewFeatData }) {
  return (
    <article className="hb-statblock">
      <div className="hb-lines">
        <Line label="Требование">{d.prerequisite}</Line>
        <Line label="Уровень">{d.level_required ? `${d.level_required} или выше` : null}</Line>
        <Line label="Вид">{d.category === 'origin' ? 'черта происхождения' : null}</Line>
        <Line label="Повышение характеристики">
          {d.ability_options.length ? `+1 к одной: ${d.ability_options.map(heroAbilityLabel).join(', ')} (не выше 20)` : null}
        </Line>
        <Line label="Повторяемость">{d.repeatable ? 'можно взять несколько раз' : null}</Line>
      </div>
      <section className="hb-section">
        <Para text={d.description} />
      </section>
    </article>
  )
}

function BackgroundBlock({ d }: { d: HomebrewBackgroundData }) {
  return (
    <article className="hb-statblock">
      <div className="hb-lines">
        <Line label="Характеристики">
          {d.ability_options.length ? `${d.ability_options.map(heroAbilityLabel).join(', ')} — +2 и +1 или +1 ко всем трём` : null}
        </Line>
        <Line label="Черта">{d.origin_feat_id ? d.origin_feat_name || 'черта происхождения' : null}</Line>
        <Line label="Навыки">{joinList(d.skill_proficiencies.map(skillLabel))}</Line>
        <Line label="Инструменты">{joinList(d.tool_proficiencies)}</Line>
        <Line label="Языки">{joinList(d.languages)}</Line>
        <Line label="Снаряжение">{d.equipment}</Line>
      </div>
      {(d.feature_name || d.feature_description) && (
        <section className="hb-section">
          <h2>{d.feature_name || 'Умение предыстории'}</h2>
          <Para text={d.feature_description} />
        </section>
      )}
      {d.description && (
        <section className="hb-section hb-lore">
          <h2>Описание</h2>
          <Para text={d.description} />
        </section>
      )}
    </article>
  )
}

/* ---------- книга и мир ---------- */

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Главы или страницы как «страницы» базы знаний: [[ссылки]] и ![[встраивания]] между ними */
function lookupOf(parts: { id: string; title: string; body: string }[]): PageLookup {
  return {
    has: (t) => parts.some((p) => same(p.title, t)),
    body: (t) => parts.find((p) => same(p.title, t))?.body ?? null,
    titles: parts.map((p) => p.title),
    byId: (id) => {
      const p = parts.find((x) => x.id === id)
      return p ? { title: p.title, body: p.body } : null
    },
  }
}

export function BookBlock({ d }: { d: HomebrewBookData }) {
  const chapters = useMemo(() => d.chapters ?? [], [d.chapters])
  const [at, setAt] = useState(0)
  const lookup = useMemo(() => lookupOf(chapters), [chapters])
  const i = Math.min(at, Math.max(0, chapters.length - 1))
  const ch = chapters[i]
  const open = (title: string) => {
    const k = chapters.findIndex((c) => same(c.title, title))
    if (k >= 0) {
      setAt(k)
      document.querySelector('.hb-book-main')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
  return (
    <article className="hb-book">
      {d.description && (
        <div className="hb-book-lead">
          <Para text={d.description} />
        </div>
      )}
      {!chapters.length ? (
        <p className="hb-note">В книге пока нет глав.</p>
      ) : (
        <div className="hb-book-layout">
          <nav className="hb-book-toc" aria-label="Оглавление">
            <b>
              <BookOpen aria-hidden="true" /> Оглавление
            </b>
            <ol>
              {chapters.map((c, k) => (
                <li key={c.id} className={k < i ? 'is-done' : k === i ? 'is-on' : undefined}>
                  <button type="button" aria-current={k === i ? 'page' : undefined} onClick={() => setAt(k)}>
                    <span className="hb-toc-node" aria-hidden="true">
                      <i>{k + 1}</i>
                    </span>
                    <span className="hb-toc-title">{c.title || `Глава ${k + 1}`}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <section className="hb-book-main">
            {ch.image && <Img className="hb-book-art" src={ch.image} alt="" />}
            <h2 className="hb-book-title">{ch.title || `Глава ${i + 1}`}</h2>
            <div className="kb-page hb-md">
              <MarkdownBody src={ch.body} pages={lookup} onOpen={open} linkHint={(p, exists) => (exists ? `Глава «${p}»` : `Главы «${p}» в книге нет`)} />
            </div>
            <footer className="hb-book-pager">
              <button type="button" className="it-btn" disabled={i === 0} onClick={() => setAt(i - 1)}>
                <ChevronLeft aria-hidden="true" /> {i > 0 ? chapters[i - 1].title : 'Начало'}
              </button>
              <span>
                {i + 1} / {chapters.length}
              </span>
              <button type="button" className="it-btn" disabled={i >= chapters.length - 1} onClick={() => setAt(i + 1)}>
                {i < chapters.length - 1 ? chapters[i + 1].title : 'Конец'} <ChevronRight aria-hidden="true" />
              </button>
            </footer>
          </section>
        </div>
      )}
    </article>
  )
}

export function SettingBlock({ d }: { d: HomebrewSettingData }) {
  const pages = useMemo(() => d.pages ?? [], [d.pages])
  const [openId, setOpenId] = useState<string | null>(null)
  const [tag, setTag] = useState<string | null>(null)
  const lookup = useMemo(() => lookupOf(pages), [pages])
  const page = pages.find((p) => p.id === openId) ?? null
  const tags = useMemo(() => [...new Set(pages.flatMap((p) => p.tags ?? []))].sort((a, b) => a.localeCompare(b, 'ru')), [pages])
  const shown = tag ? pages.filter((p) => p.tags?.includes(tag)) : pages
  const openTitle = (title: string) => {
    const p = pages.find((x) => same(x.title, title))
    if (p) setOpenId(p.id)
  }
  const backlinks = page ? pages.filter((p) => p.id !== page.id && p.body.toLowerCase().includes(`[[${page.title.toLowerCase()}`)) : []

  if (page)
    return (
      <article className="hb-world">
        <button type="button" className="back-link hb-world-back" onClick={() => setOpenId(null)}>
          <ChevronLeft aria-hidden="true" /> Весь мир
        </button>
        <div className="hb-world-page">
          {page.image && <Img className="hb-book-art" src={page.image} alt="" />}
          <h2 className="hb-book-title">{page.title}</h2>
          {!!page.tags?.length && (
            <p className="hb-world-tags">
              {page.tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  className="hb-tag"
                  onClick={() => {
                    setTag(t)
                    setOpenId(null)
                  }}
                >
                  #{t}
                </button>
              ))}
            </p>
          )}
          <div className="kb-page hb-md">
            <MarkdownBody src={page.body} pages={lookup} onOpen={openTitle} onTag={setTag} linkHint={(p, exists) => (exists ? `Страница «${p}»` : `Страницы «${p}» пока нет`)} />
          </div>
          {!!backlinks.length && (
            <footer className="hb-world-back-links">
              <b>Упоминается на страницах:</b>{' '}
              {backlinks.map((p, k) => (
                <span key={p.id}>
                  {k > 0 && ', '}
                  <button type="button" className="hb-link" onClick={() => setOpenId(p.id)}>
                    {p.title}
                  </button>
                </span>
              ))}
            </footer>
          )}
        </div>
      </article>
    )

  return (
    <article className="hb-world">
      {d.description && (
        <div className="hb-book-lead">
          <Para text={d.description} />
        </div>
      )}
      {d.map_image && (
        <figure className="hb-world-map">
          <Img src={d.map_image} alt="Карта мира" />
          <figcaption>
            <MapIcon aria-hidden="true" /> Карта
          </figcaption>
        </figure>
      )}
      {!!tags.length && (
        <p className="hb-world-tags">
          <button type="button" className={`hb-tag${!tag ? ' is-on' : ''}`} onClick={() => setTag(null)}>
            все
          </button>
          {tags.map((t) => (
            <button key={t} type="button" className={`hb-tag${tag === t ? ' is-on' : ''}`} onClick={() => setTag(tag === t ? null : t)}>
              #{t}
            </button>
          ))}
        </p>
      )}
      {!pages.length ? (
        <p className="hb-note">В мире пока нет страниц.</p>
      ) : (
        <ul className="hb-world-grid">
          {shown.map((p) => (
            <li key={p.id}>
              <button type="button" className="hb-world-card" onClick={() => setOpenId(p.id)}>
                {p.image ? <Img src={p.image} alt="" loading="lazy" /> : <span className="hb-world-card-blank" aria-hidden="true" />}
                <b>{p.title}</b>
                {!!p.tags?.length && <small>{p.tags.map((t) => `#${t}`).join(' ')}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
