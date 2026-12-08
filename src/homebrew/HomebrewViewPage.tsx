/** Своя запись: /homebrew/:id — видит автор, а открытую по ссылке или в профиле — любой */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Copy, FlaskConical, Globe, Link2, Lock, Pencil, Swords, Trash2 } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import {
  copyHomebrew,
  deleteHomebrew,
  getHomebrew,
  updateHomebrew,
  type Homebrew,
  type HomebrewBackgroundData,
  type HomebrewCreatureData,
  type HomebrewFeatData,
  type HomebrewItemData,
  type HomebrewRaceData,
  type HomebrewSpellData,
  type HomebrewSubclassData,
  type HomebrewTrait,
} from '../api'
import { Img } from '../media'
import { FavoriteStar } from '../favorites/FavoriteStar'
import { useRecordRecent } from '../recent/store'
import { addToTracker } from '../tools/trackerBridge'
import { UserLink } from '../users/UserLink'
import { userPath } from '../users/paths'
import type { HomebrewVisibility } from '../api'
import { ABILITIES, CHARACTER_KINDS, KIND_LABEL, SIZE_LABEL, abilityMod, crLabel, heroAbilityLabel, proficiencyForCr, signed, skillLabel, subtitleOf, toCreature } from './model'

const VISIBILITY = [
  { value: 'private', icon: Lock, label: 'Только я', hint: 'Запись видите только вы' },
  { value: 'link', icon: Link2, label: 'По ссылке', hint: 'Откроет любой, у кого есть ссылка; в профиле не видна' },
  { value: 'public', icon: Globe, label: 'В профиле', hint: 'Открывается по ссылке и видна всем в вашем профиле' },
] as const

export default function HomebrewViewPage() {
  const { id = '' } = useParams<{ id: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [h, setH] = useState<Homebrew | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  useRecordRecent(h ? { kind: 'homebrew', id: h.id, title: h.name, subtitle: subtitleOf(h), image: h.data.image ?? null } : null)

  useEffect(() => {
    let alive = true
    setH(null)
    setError(null)
    getHomebrew(id)
      .then((x) => alive && setH(x))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Запись не найдена'))
    return () => {
      alive = false
    }
  }, [id, user?.id])

  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 2200)
    return () => window.clearTimeout(t)
  }, [notice])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setBusy(false)
    }
  }

  const link = `${window.location.origin}/homebrew/${id}`
  const share = (visibility: HomebrewVisibility) =>
    run(async () => {
      if (!h || h.visibility === visibility) return
      const next = await updateHomebrew(h.id, { visibility })
      setH(next)
      if (next.visibility === 'private') return setNotice('Теперь запись видите только вы')
      if (h.visibility === 'private') await navigator.clipboard?.writeText(link).catch(() => undefined)
      setNotice(
        next.visibility === 'public'
          ? `Запись в вашем профиле${h.visibility === 'private' ? ' — ссылка скопирована' : ''}`
          : `Доступ по ссылке открыт${h.visibility === 'private' ? ' — ссылка скопирована' : ''}`,
      )
    })
  const copyLink = () => navigator.clipboard?.writeText(link).then(() => setNotice('Ссылка скопирована'), () => setNotice(link))
  const remove = () => {
    if (!h || !window.confirm(`Удалить «${h.name}»? Вернуть не получится.`)) return
    void run(async () => {
      await deleteHomebrew(h.id)
      navigate('/homebrew', { replace: true })
    })
  }
  const copyToMine = () =>
    run(async () => {
      const mine = await copyHomebrew(id)
      navigate(`/homebrew/${mine.id}`)
    })
  const toTracker = () => {
    if (h?.kind !== 'creature') return
    addToTracker([toCreature(h.id, h.data)])
    setNotice('Добавлено в трекер инициативы')
  }

  if (error && !h)
    return (
      <section className="hb-page">
        <Link to="/homebrew" className="back-link">
          <ArrowLeft aria-hidden="true" /> к своему контенту
        </Link>
        <div className="it-empty">
          <Lock aria-hidden="true" />
          <p>{error}</p>
        </div>
      </section>
    )
  if (!h) return <p className="status-line">Открываем…</p>

  const image = h.data.image ?? null

  return (
    <section className="hb-page hb-view">
      <div className="detail-topline">
        <Link to={h.is_mine ? '/homebrew' : '/'} className="back-link">
          <ArrowLeft aria-hidden="true" /> {h.is_mine ? 'к своему контенту' : 'на главную'}
        </Link>
        <span className="detail-topline-end">
          <FavoriteStar target={{ kind: 'homebrew', id: h.id, title: h.name, subtitle: subtitleOf(h), image }} />
        </span>
      </div>

      <header className="hb-hero">
        <span className="hb-hero-art" aria-hidden="true">
          {image ? <Img src={image} alt="" /> : <FlaskConical />}
        </span>
        <div className="hb-hero-text">
          <span className="setting-kicker">
            {KIND_LABEL[h.kind].one} · своё
            {!h.is_mine && h.owner_name && (
              <>
                {' · автор '}
                <UserLink nickname={h.owner_nickname} className="hb-author">
                  {h.owner_name}
                </UserLink>
              </>
            )}
          </span>
          <h1 className="book-title gold-text">{h.name}</h1>
          <p className="hb-sub">{subtitleOf(h)}</p>
          <div className="hb-toolbar">
            {h.is_mine ? (
              <>
                <Link to={`/homebrew/${h.id}/edit`} className="it-btn is-main">
                  <Pencil aria-hidden="true" /> Править
                </Link>
                <span className="hb-vis" role="group" aria-label="Кто видит запись">
                  {VISIBILITY.map(({ value, icon: Icon, label, hint }) => (
                    <button
                      key={value}
                      type="button"
                      className={`it-btn${h.visibility === value ? ' is-on' : ''}`}
                      aria-pressed={h.visibility === value}
                      onClick={() => void share(value)}
                      disabled={busy}
                      title={hint}
                    >
                      <Icon aria-hidden="true" /> {label}
                    </button>
                  ))}
                </span>
                {h.visibility === 'public' && user && (
                  <Link to={userPath(user.nickname)} className="it-btn" title="Как запись видна в вашем профиле">
                    <Globe aria-hidden="true" /> Профиль
                  </Link>
                )}
                {h.visibility !== 'private' && (
                  <button type="button" className="it-btn" onClick={copyLink}>
                    <Link2 aria-hidden="true" /> Ссылка
                  </button>
                )}
                <button type="button" className="it-btn" onClick={copyToMine} disabled={busy}>
                  <Copy aria-hidden="true" /> Дублировать
                </button>
              </>
            ) : user ? (
              <button type="button" className="it-btn is-main" onClick={copyToMine} disabled={busy}>
                <Copy aria-hidden="true" /> Забрать себе
              </button>
            ) : (
              <Link to="/login" className="it-btn">
                Войдите, чтобы забрать себе
              </Link>
            )}
            {h.kind === 'creature' && (
              <button type="button" className="it-btn" onClick={toTracker}>
                <Swords aria-hidden="true" /> В трекер инициативы
              </button>
            )}
            {h.is_mine && (
              <button type="button" className="it-btn is-danger" onClick={remove} disabled={busy}>
                <Trash2 aria-hidden="true" /> Удалить
              </button>
            )}
          </div>
          {notice && (
            <p className="it-added" role="status">
              <Check aria-hidden="true" /> {notice}
            </p>
          )}
          {error && <p className="fav-note is-error">{error}</p>}
        </div>
      </header>

      {h.kind === 'creature' && <CreatureBlock d={h.data} />}
      {h.kind === 'spell' && <SpellBlock d={h.data} />}
      {h.kind === 'item' && <ItemBlock d={h.data} />}
      {h.kind === 'race' && <RaceBlock d={h.data} />}
      {h.kind === 'subclass' && <SubclassBlock d={h.data} />}
      {h.kind === 'feat' && <FeatBlock d={h.data} />}
      {h.kind === 'background' && <BackgroundBlock d={h.data} />}
      {(CHARACTER_KINDS as readonly string[]).includes(h.kind) && (
        <p className="hb-note">
          {h.is_mine
            ? 'Эту запись можно выбрать в конструкторе героя и при повышении уровня — она появится в списке первой, с пометкой «своё».'
            : 'Заберите запись себе — и её можно будет выбрать в конструкторе своего героя.'}{' '}
          {h.is_mine && <Link to="/characters/new">Создать героя</Link>}
        </p>
      )}
    </section>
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

function CreatureBlock({ d }: { d: HomebrewCreatureData }) {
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
