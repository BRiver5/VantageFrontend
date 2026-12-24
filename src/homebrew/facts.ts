/** Ключевые числа записи — одна строка под названием: вложение в пост, раздел, таблица Мастерской */
import type { Homebrew } from '../api'
import { count, worldStats } from './browseText'
import { SIZE_LABEL, crLabel, skillLabel } from './model'

/** Ключевые числа записи одной строкой: «ПО 5 · средний нежить · КД 14 · 58 хитов» */
export function factsOf(h: Homebrew): string[] {
  const out: unknown[] = []
  switch (h.kind) {
    case 'setting':
      out.push(...worldStats(h))
      break
    case 'creature': {
      const d = h.data
      out.push(
        `ПО ${crLabel(d.challenge_rating)}`,
        [SIZE_LABEL[d.size] ?? d.size, d.creature_type].filter(Boolean).join(' ').toLowerCase(),
        d.ac != null && `КД ${d.ac}`,
        d.hp != null && count(Number(d.hp), ['хит', 'хита', 'хитов']),
        d.speed != null && `скорость ${d.speed} фт.`,
      )
      break
    }
    case 'spell': {
      const d = h.data
      out.push(
        d.spell_level === 0 ? 'заговор' : d.spell_level != null && `${d.spell_level} круг`,
        d.school,
        d.casting_time,
        d.range,
        d.concentration && 'концентрация',
        d.ritual && 'ритуал',
      )
      break
    }
    case 'item': {
      const d = h.data
      out.push(d.item_type, d.rarity, d.attunement_required && 'требует настройки')
      break
    }
    case 'race': {
      const d = h.data
      out.push(SIZE_LABEL[d.size] ?? d.size, `скорость ${d.speed} фт.`, d.darkvision && `тёмное зрение ${d.darkvision} фт.`)
      break
    }
    case 'feat': {
      const d = h.data
      out.push(d.category === 'origin' ? 'черта происхождения' : 'общая черта', d.prerequisite && `условие: ${d.prerequisite}`)
      break
    }
    case 'background': {
      const d = h.data
      out.push(d.skill_proficiencies?.length ? d.skill_proficiencies.map(skillLabel).join(', ') : null, d.feature_name)
      break
    }
    case 'subclass': {
      const d = h.data
      out.push(d.parent_class_name, d.level_available != null && `с ${d.level_available} уровня`, d.spell_count ? count(d.spell_count, ['заклинание', 'заклинания', 'заклинаний']) : null)
      break
    }
    case 'book': {
      const d = h.data
      const n = d.chapter_count ?? d.chapters?.length ?? 0
      out.push(d.level_range && `уровни ${d.level_range}`, n > 0 && count(n, ['глава', 'главы', 'глав']), d.setting_name)
      break
    }
    case 'quest': {
      const d = h.data
      out.push(d.trope_label, d.level != null && `уровень ${d.level}`, d.size != null && `героев: ${d.size}`)
      break
    }
  }
  return out.filter((x): x is string => typeof x === 'string' && x.trim() !== '')
}
