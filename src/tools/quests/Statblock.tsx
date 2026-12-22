/**
 * Статблок прямо в досье задания: всё, что нужно мастеру за столом, без перехода в бестиарий.
 * Данные — запись бестиария (useOne кэширует: повторное раскрытие мгновенное).
 */
import { Shield, Heart, Footprints, Loader2 } from 'lucide-react'
import { creatureTypeRu, formatCR, sizeRu, type Creature, type CreatureTrait } from '../../api'
import { Rich, Traits } from '../../pages/details/shared'
import { useOne } from '../../pages/details/hooks'

const ABILITY: [keyof Creature, string, string][] = [
  ['strenght', 'СИЛ', 'strength'],
  ['dexterity', 'ЛОВ', 'dexterity'],
  ['constitution', 'ТЕЛ', 'constitution'],
  ['intelligence', 'ИНТ', 'intelligence'],
  ['wisdom', 'МДР', 'wisdom'],
  ['charisma', 'ХАР', 'charisma'],
]
const SAVE_RU: Record<string, string> = {
  strength: 'Сил',
  strenght: 'Сил',
  dexterity: 'Лов',
  constitution: 'Тел',
  intelligence: 'Инт',
  wisdom: 'Мдр',
  charisma: 'Хар',
}

const mod = (score: number | null) => (score == null ? '' : `${score >= 10 ? '+' : '−'}${Math.abs(Math.floor((score - 10) / 2))}`)
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n)}`
/** В записях dnd.su описание приёма начинается с его же названия («Укус. Укус. …») — убираем повтор */
function clean(list: CreatureTrait[] | null | undefined): CreatureTrait[] | null {
  if (!list) return null
  return list.map((t) => {
    const name = String(t.name ?? t.title ?? '').trim()
    const desc = String(t.description ?? t.desc ?? '').trimStart()
    if (!name || !desc.startsWith(name)) return { ...t, name }
    return { ...t, name, description: desc.slice(name.length).replace(/^\s*\.\s*/, '') }
  })
}

const list = (xs: string[] | null | undefined) => (xs && xs.length ? xs.join(', ') : null)

function speedOf(c: Creature): string {
  const parts = [c.speed != null ? `${c.speed} фт.` : null]
  if (c.flight_speed) parts.push(`полёт ${c.flight_speed} фт.`)
  if (c.swim_speed) parts.push(`плавание ${c.swim_speed} фт.`)
  if (c.climb_speed) parts.push(`лазание ${c.climb_speed} фт.`)
  if (c.burrow_speed) parts.push(`копание ${c.burrow_speed} фт.`)
  return parts.filter(Boolean).join(', ')
}

function sensesOf(c: Creature): string | null {
  const parts = [
    c.night_vision ? `тёмное зрение ${c.night_vision} фт.` : null,
    c.blind_vision ? `слепое зрение ${c.blind_vision} фт.` : null,
    c.true_vision ? `истинное зрение ${c.true_vision} фт.` : null,
  ]
  const perception = c.skills?.['Восприятие']
  const passive = 10 + (perception ?? Math.floor(((c.wisdom ?? 10) - 10) / 2))
  parts.push(`пассивное Восприятие ${passive}`)
  return parts.filter(Boolean).join(', ')
}

export function QuestStatblock({ id }: { id: string }) {
  const { data: c, error } = useOne<Creature>('creatures', id)
  if (error) return <p className="qb-sb-msg">Не удалось загрузить статблок.</p>
  if (!c)
    return (
      <p className="qb-sb-msg">
        <Loader2 className="it-spin" aria-hidden="true" /> Загружаем статблок…
      </p>
    )
  const kind = [sizeRu(c.size) ?? c.size, creatureTypeRu(c.creature_type) ?? c.creature_type].filter(Boolean).join(' ')
  const saves = c.saving_throws ? Object.entries(c.saving_throws).map(([k, v]) => `${SAVE_RU[k] ?? k} ${signed(v)}`) : []
  const skills = c.skills ? Object.entries(c.skills).map(([k, v]) => `${k} ${signed(v)}`) : []
  const rows: [string, string | null][] = [
    ['Спасброски', saves.join(', ') || null],
    ['Навыки', skills.join(', ') || null],
    ['Уязвимость', list(c.damage_vulnerabilities)],
    ['Сопротивление', list(c.damage_resistances)],
    ['Иммунитет к урону', list(c.damage_imunities)],
    ['Иммунитет к состояниям', list(c.condition_imunities)],
    ['Чувства', sensesOf(c)],
    ['Языки', list(c.languages) ?? '—'],
  ]
  return (
    <div className="qb-sb">
      <header className="qb-sb-head">
        <b>{c.name}</b>
        <span>{[kind, c.alignment].filter(Boolean).join(', ')}</span>
      </header>
      <div className="qb-sb-vitals">
        <span title="Класс доспеха">
          <Shield aria-hidden="true" /> <b>{c.ac}</b>
          {c.ac_source ? <small>{c.ac_source}</small> : null}
        </span>
        <span title="Хиты">
          <Heart aria-hidden="true" /> <b>{c.hp}</b>
          {c.hp_formula ? <small>{c.hp_formula.trim()}</small> : null}
        </span>
        <span title="Скорость">
          <Footprints aria-hidden="true" /> {speedOf(c)}
        </span>
        <span className="qb-sb-cr" title="Опасность">
          ПО <b>{formatCR(c.challenge_rating)}</b>
          {c.proficiency_bonus != null ? <small>мастерство +{c.proficiency_bonus}</small> : null}
        </span>
      </div>
      <dl className="qb-sb-abil">
        {ABILITY.map(([k, label]) => {
          const v = c[k] as number | null
          return (
            <div key={k}>
              <dt>{label}</dt>
              <dd>
                {v ?? '—'} <small>{mod(v)}</small>
              </dd>
            </div>
          )
        })}
      </dl>
      <dl className="qb-sb-rows">
        {rows
          .filter(([, v]) => v)
          .map(([label, v]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      {c.features?.length ? (
        <div className="qb-sb-block">
          <Traits list={clean(c.features)} />
        </div>
      ) : null}
      {c.actions?.length || c.actions_description ? (
        <div className="qb-sb-block">
          <h5>Действия</h5>
          <Rich text={c.actions_description} />
          <Traits list={clean(c.actions)} />
        </div>
      ) : null}
      {c.bonus_actions?.length ? (
        <div className="qb-sb-block">
          <h5>Бонусные действия</h5>
          <Traits list={clean(c.bonus_actions)} />
        </div>
      ) : null}
      {c.reactions?.length ? (
        <div className="qb-sb-block">
          <h5>Реакции</h5>
          <Traits list={clean(c.reactions)} />
        </div>
      ) : null}
      {c.legendary_actions?.length || c.legendary_description ? (
        <div className="qb-sb-block">
          <h5>Легендарные действия</h5>
          <Rich text={c.legendary_description} />
          <Traits list={clean(c.legendary_actions)} />
        </div>
      ) : null}
    </div>
  )
}
