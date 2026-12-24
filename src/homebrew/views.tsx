/**
 * Отрисовка своих записей по видам: страница записи и живое превью редактора рисуют одно и то же.
 * Книга — оглавление и главы, мир — вики со страницами и [[ссылками]]; текст — Markdown базы знаний.
 */
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, ChevronLeft, ChevronRight } from 'lucide-react'
import type {
  Homebrew,
  HomebrewBackgroundData,
  HomebrewBookData,
  HomebrewCreatureData,
  HomebrewFeatData,
  HomebrewItemData,
  HomebrewQuestData,
  HomebrewRaceData,
  HomebrewSpellData,
  HomebrewSubclassData,
  HomebrewTrait,
} from '../api'
import { Img } from '../media'
import { MarkdownBody } from '../rooms/kb/Markdown'
import { WorldView } from './world/WorldView'
import { Dossier } from '../tools/quests/Dossier'
import { QuestTeaser } from '../tools/quests/QuestTeaser'
import { useSpoiler } from '../tools/quests/spoiler'
import { questQuery } from '../tools/quests/link'
import { lookupOf, same } from './lookup'
import { ABILITIES, SIZE_LABEL, abilityMod, crLabel, heroAbilityLabel, proficiencyForCr, signed, skillLabel } from './model'
import { Button } from '../ui/kit'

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
      return <WorldView h={h} />
    case 'quest':
      return <QuestRecord d={h.data} mine={h.is_mine} />
  }
}

/** Сохранённое задание: заметки мастера над досье; «Открыть на доске» ведёт к тому же заданию. Чужое — без спойлеров, пока их не откроют */
function QuestRecord({ d, mine }: { d: HomebrewQuestData; mine: boolean }) {
  const [open, setOpen] = useSpoiler(d.quest?.id ?? '')
  if (!d.quest) return null
  if (!mine && !open)
    return (
      <div className="qb-page qb-saved">
        <QuestTeaser quest={d.quest} onOpen={() => setOpen(true)} />
      </div>
    )
  const q = questQuery({ ...d.quest, level: d.level, size: d.size, theme: d.theme || null, edition: d.edition })
  return (
    <div className="qb-page qb-saved">
      {d.description?.trim() && (
        <div className="qb-gm-notes">
          <h2 className="qb-h">Заметки мастера</h2>
          <Para text={d.description} />
        </div>
      )}
      <Dossier quest={d.quest} back={`/tools/quests/${d.quest.id}?${q}`} backLabel="Открыть на доске" saved onHide={mine ? undefined : () => setOpen(false)} />
    </div>
  )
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
              <Button size="sm" icon={<ChevronLeft aria-hidden="true" />} disabled={i === 0} onClick={() => setAt(i - 1)}>
                {i > 0 ? chapters[i - 1].title : 'Начало'}
              </Button>
              <span>
                {i + 1} / {chapters.length}
              </span>
              <Button size="sm" disabled={i >= chapters.length - 1} onClick={() => setAt(i + 1)}>
                {i < chapters.length - 1 ? chapters[i + 1].title : 'Конец'} <ChevronRight aria-hidden="true" />
              </Button>
            </footer>
          </section>
        </div>
      )}
    </article>
  )
}
