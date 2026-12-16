/** Общее книги заклинаний: заклинание листа, дарованное ли оно, подготовка, подписи кругов. */
import type { Spellcasting } from '../../types/character'

export type Known = Spellcasting['spells_known'][number]

export const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']
export const circleName = (n: number) => (n === 0 ? 'Заговоры' : `${n} круг`)

type GrantSnap = { granted?: string; uses?: string | null; note?: string | null }

/** Дарованное ли заклинание: snapshot отмечает расу, подкласс или способность движка */
export function grantedOrigin(sp: Known): 'race' | 'subclass' | 'engine' | null {
  const g = (sp.snapshot as GrantSnap | null)?.granted
  return g === 'race' || g === 'subclass' || g === 'engine' ? g : null
}

/** Подпись дарованного: «1/продолжительный отдых», «всегда подготовлено» */
export const grantNote = (sp: Known) => {
  const snap = sp.snapshot as GrantSnap | null
  return [snap?.uses, snap?.note].filter(Boolean).join(' · ') || null
}

export const ORIGIN_TAG: Record<string, string> = { race: 'раса', subclass: 'подкласс', engine: 'дар' }

/** Новое заклинание для книги или списка — из каталога */
export type SpellPick = { name: string; level: number; spell_id: string; spell_source: string | null }

/**
 * Подготовка заклинаний. book — волшебник: вписывает заклинания в книгу
 * (50 зм и 2 часа за круг) и готовит из неё; list — жрец, друид, паладин…:
 * готовят из всего списка класса. Заговоры и дарованные — всегда готовы.
 */
export interface SpellPrep {
  mode: 'book' | 'list'
  /** название класса (как в available_classes каталога) */
  className: string
  edition: '2014' | '2024'
  /** сколько можно подготовить; null — сервер не прислал */
  max: number | null
  /** самый высокий круг, который герой может сотворить */
  maxCircle: number
  /** золото в кошельке — для записи в книгу */
  gold: number
  /** кошелёк правит сам игрок (в комнате монеты выдаёт и забирает мастер) */
  canPay: boolean
  /** растёт — открыть режим подготовки (напоминание после продолжительного отдыха) */
  openSignal?: number
  onToggle: (name: string) => void
  onRemove: (name: string) => void
  onAdd: (spells: SpellPick[], costGp: number) => void
}

/** Ячейку подготовки занимает только своё заклинание круга 1+ */
export const countsForPrep = (sp: Known) => sp.level > 0 && !grantedOrigin(sp)
