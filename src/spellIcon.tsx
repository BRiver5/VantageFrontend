/**
 * Значок заклинания: рисунок из базы (icon_url) — белый силуэт на чёрном, цвет даёт стихия или школа.
 * Рисунка нет (своё заклинание) — значок школы.
 */
import type { CSSProperties } from 'react'
import { textureUrl } from './api/devMedia'
import { SchoolGlyph } from './characters/spellbook/SchoolGlyph'
import { spellSchoolKey } from './spellSchools'

export type Tone = 'steel' | 'fire' | 'cold' | 'lightning' | 'arcane' | 'nature' | 'heal' | 'shadow' | 'radiant'

/** Силуэт game-icons на самосветящемся фоне */
export function Glyph({ src, tone = 'steel' }: { src: string; tone?: Tone }) {
  return <span className={`gl-ico is-${tone}`} style={{ '--glyph': `url("${textureUrl(src)}")` } as CSSProperties} aria-hidden="true" />
}

const DAMAGE_TONE: Record<string, Tone> = {
  fire: 'fire',
  cold: 'cold',
  lightning: 'lightning',
  thunder: 'lightning',
  acid: 'nature',
  poison: 'nature',
  necrotic: 'shadow',
  radiant: 'radiant',
  psychic: 'arcane',
  force: 'arcane',
}
const SCHOOL_TONE: Record<string, Tone> = {
  ограждение: 'steel',
  вызов: 'nature',
  прорицание: 'radiant',
  очарование: 'heal',
  воплощение: 'arcane',
  иллюзия: 'arcane',
  некромантия: 'shadow',
  преобразование: 'lightning',
}
/** как стихию пишут в описании: «урона огнём», «урон холодом» */
const TEXT_TONE: [RegExp, Tone][] = [
  [/урон[а-я]*\s+(?:от\s+)?огн/, 'fire'],
  [/урон[а-я]*\s+холод/, 'cold'],
  [/урон[а-я]*\s+(?:электр|молни|звук)/, 'lightning'],
  [/урон[а-я]*\s+(?:кислот|яд)/, 'nature'],
  [/некротическ[а-я]*\s+(?:энерги|урон)|урон[а-я]*\s+некро/, 'shadow'],
  [/урон[а-я]*\s+излуч/, 'radiant'],
  [/урон[а-я]*\s+(?:психич|силов)/, 'arcane'],
  [/восстанавлива[а-я]*[^.]{0,40}хит|получает[^.]{0,30}временн[а-я]*\s+хит/, 'heal'],
]

export interface IconSpell {
  icon_url?: string | null
  school?: string | null
  damage_types?: string[] | null
  description?: string | null
  mechanics?: { damage: { type: string | null }[]; heal?: unknown } | null
}

/** Стихия урона; без урона — лечение или школа */
export function spellTone(s: IconSpell): Tone {
  const own = (s.mechanics?.damage[0]?.type ?? s.damage_types?.[0]) || ''
  if (DAMAGE_TONE[own]) return DAMAGE_TONE[own]
  if (s.mechanics?.heal) return 'heal'
  const text = (s.description ?? '').toLowerCase()
  const said = TEXT_TONE.map(([re, tone]) => ({ at: text.search(re), tone }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)[0]
  return said?.tone ?? SCHOOL_TONE[spellSchoolKey(s.school) ?? ''] ?? 'arcane'
}

/** Место под значок — родитель или className; без рисунка — школа магии */
export function SpellIcon({ spell, className = '' }: { spell: IconSpell | null | undefined; className?: string }) {
  if (!spell?.icon_url) return <SchoolGlyph school={spell?.school} className={className || undefined} />
  return (
    <span className={`gl-box${className ? ` ${className}` : ''}`}>
      <Glyph src={spell.icon_url} tone={spellTone(spell)} />
    </span>
  )
}
