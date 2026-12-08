/**
 * Карточки заклинаний для печати: 63 × 88 мм, по 9 на лист A4. Здесь только
 * чистая раскладка — какой шрифт взять и где разрезать длинный текст. Высоту
 * текста считаем оценкой: средняя ширина буквы и межстрочный интервал известны,
 * переносим слова «жадно», как браузер. Оценка намеренно с запасом: лучше
 * мелкий шрифт с пустой строкой внизу, чем обрезанный конец.
 */
import type { Spell } from '../api'
import { normSpellName } from '../spellIndex'
import type { SpellKnown } from '../types/character'

/** Размер карточки и её полей, мм */
export const CARD = { width: 63, height: 88, padding: 3 } as const

/** Кегли текста от крупного к мелкому, pt */
export const FONT_STEPS = [8, 7.5, 7, 6.5, 6, 5.5] as const

/** Высота текстового поля, мм: у первой карточки — под шапкой с фактами, у продолжения — почти вся */
export const TEXT_HEIGHT = { first: 56, rest: 72 } as const

const PT_MM = 0.3528
/** средняя ширина буквы (кириллица, гротеск) в долях кегля — с запасом */
const CHAR_EM = 0.55
const LINE_HEIGHT = 1.18
/** красная строка абзаца — в буквах */
const INDENT_CHARS = 2

export const charsPerLine = (pt: number, widthMm = CARD.width - 2 * CARD.padding) =>
  Math.max(10, Math.floor(widthMm / (pt * PT_MM * CHAR_EM)))

export const linesPerBox = (pt: number, heightMm: number) => Math.max(1, Math.floor(heightMm / (pt * PT_MM * LINE_HEIGHT)))

/** Абзац карточки: lead — жирное начало («На больших уровнях.») */
export interface CardParagraph {
  lead?: string
  text: string
}

/**
 * Перенос абзаца по словам: строки абзаца как списки слов. Слово длиннее строки
 * режется. lead входит в первую строку как обычные слова.
 */
export function wrapParagraph(p: CardParagraph, perLine: number): string[][] {
  const words = `${p.lead ? `${p.lead} ` : ''}${p.text}`.split(/\s+/).filter(Boolean)
  const lines: string[][] = []
  let cur: string[] = []
  let len = INDENT_CHARS
  const push = () => {
    lines.push(cur)
    cur = []
    len = 0
  }
  for (let w of words) {
    while (w.length > perLine) {
      if (cur.length) push()
      cur.push(w.slice(0, perLine))
      push()
      w = w.slice(perLine)
    }
    const need = cur.length ? len + 1 + w.length : len + w.length
    if (need > perLine && cur.length) {
      push()
      cur.push(w)
      len = w.length
    } else {
      cur.push(w)
      len = need
    }
  }
  if (cur.length || !lines.length) lines.push(cur)
  return lines
}

/** Сколько строк займут абзацы этим кеглем */
export function countLines(paras: CardParagraph[], pt: number): number {
  const per = charsPerLine(pt)
  return paras.reduce((n, p) => n + wrapParagraph(p, per).length, 0)
}

/** Данные одного заклинания для карточки — уже очищенный текст */
export interface SpellCardSource {
  name: string
  level: number
  school?: string | null
  castingTime?: string | null
  range?: string | null
  components?: string | null
  material?: string | null
  duration?: string | null
  concentration?: boolean
  ritual?: boolean
  /** описание без HTML, абзацы через \n */
  text: string
  higherLevels?: string | null
  /** подпись под названием: «раса», «1/продолжительный отдых» */
  note?: string | null
  prepared?: boolean
}

export interface SpellCard {
  key: string
  title: string
  /** «3 круг · воплощение · ритуал» */
  kicker: string
  /** только у первой карточки заклинания */
  facts: [string, string][] | null
  paragraphs: CardParagraph[]
  fontPt: number
  /** номер части и сколько всего, если текст не влез в одну карточку */
  part: number
  parts: number
  note?: string | null
}

/** «3 круг · воплощение» / «заговор · иллюзия» */
export function spellKicker(s: Pick<SpellCardSource, 'level' | 'school' | 'ritual'>): string {
  return [s.level === 0 ? 'заговор' : `${s.level} круг`, s.school?.trim().toLocaleLowerCase('ru'), s.ritual ? 'ритуал' : null]
    .filter(Boolean)
    .join(' · ')
}

/** Текст описания → абзацы: без markdown-звёздочек и пустых строк */
export function toParagraphs(text: string | null | undefined): CardParagraph[] {
  return (text ?? '')
    .replace(/\*{2,3}([^*]+)\*{2,3}/g, '$1')
    .split(/\n+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((t) => ({ text: t }))
}

/** Абзацы карточки: материал, описание и усиление ячейкой выше */
export function cardParagraphs(s: SpellCardSource): CardParagraph[] {
  const out: CardParagraph[] = []
  if (s.material?.trim()) out.push({ lead: 'Материал:', text: s.material.trim() })
  out.push(...toParagraphs(s.text))
  const hl = toParagraphs(s.higherLevels)
  if (hl.length) {
    // строка уже может начинаться с заголовка
    const first = hl[0].text.replace(/^на (более высоких|больших) уровнях\.?\s*/i, '')
    hl[0] = { lead: s.level === 0 ? 'Усиление заговора.' : 'На больших уровнях.', text: first }
    out.push(...hl)
  }
  return out
}

/** Строки фактов первой карточки */
export function cardFacts(s: SpellCardSource): [string, string][] {
  const dash = (v: string | null | undefined) => v?.trim() || '—'
  return [
    ['Время', dash(s.castingTime)],
    ['Дистанция', dash(s.range)],
    ['Компоненты', dash(s.components)],
    ['Длительность', `${s.concentration && !/концентрац/i.test(s.duration ?? '') ? 'Концентрация, ' : ''}${dash(s.duration)}`],
  ]
}

/** Абзацы из набора строк — после разрезания по строкам */
function linesToParagraphs(chunk: { para: number; words: string[]; lead?: string }[]): CardParagraph[] {
  const out: (CardParagraph & { para: number })[] = []
  for (const line of chunk) {
    const last = out[out.length - 1]
    if (last && last.para === line.para) last.text = `${last.text} ${line.words.join(' ')}`.trim()
    else out.push({ para: line.para, lead: line.lead, text: line.words.join(' ') })
  }
  return out.map((p) => {
    // lead пришёл первыми словами строки — отделяем его обратно
    if (p.lead && p.text.startsWith(p.lead)) return { lead: p.lead, text: p.text.slice(p.lead.length).trim() }
    return { text: p.text }
  })
}

/**
 * Карточки одного заклинания. Шрифт — самый крупный, при котором текст влезает
 * в первую карточку; не влезает и мельчайшим — текст режется по строкам на
 * карточки-продолжения тем же мелким кеглем.
 */
export function layoutSpellCards(s: SpellCardSource, key = s.name): SpellCard[] {
  const paras = cardParagraphs(s)
  const base = { title: s.name, kicker: spellKicker(s), note: s.note ?? null }
  for (const pt of FONT_STEPS) {
    if (countLines(paras, pt) <= linesPerBox(pt, TEXT_HEIGHT.first)) {
      return [{ ...base, key, facts: cardFacts(s), paragraphs: paras, fontPt: pt, part: 1, parts: 1 }]
    }
  }
  const pt = FONT_STEPS[FONT_STEPS.length - 1]
  const per = charsPerLine(pt)
  const lines = paras.flatMap((p, para) =>
    wrapParagraph(p, per).map((words, i) => ({ para, words, lead: i === 0 ? p.lead : undefined })),
  )
  const chunks: (typeof lines)[] = []
  let at = 0
  while (at < lines.length) {
    const cap = linesPerBox(pt, chunks.length === 0 ? TEXT_HEIGHT.first : TEXT_HEIGHT.rest)
    chunks.push(lines.slice(at, at + cap))
    at += cap
  }
  return chunks.map((chunk, i) => ({
    ...base,
    key: `${key}#${i + 1}`,
    facts: i === 0 ? cardFacts(s) : null,
    paragraphs: linesToParagraphs(chunk),
    fontPt: pt,
    part: i + 1,
    parts: chunks.length,
  }))
}

/** Карточки по 9 на лист */
export function pagesOf<T>(cards: T[], perPage = 9): T[][] {
  const pages: T[][] = []
  for (let i = 0; i < cards.length; i += perPage) pages.push(cards.slice(i, i + perPage))
  return pages
}

/* ---------- заклинание героя → запись каталога ---------- */

/**
 * Поиск записи каталога для заклинания героя: по spell_id из снимка, иначе по
 * названию — сначала в редакции героя, потом в любой.
 */
export function spellLookup(catalog: Spell[], heroEdition: string) {
  const byId = new Map(catalog.map((s) => [s.id, s]))
  const own = new Map<string, Spell>()
  const any = new Map<string, Spell>()
  for (const s of catalog) {
    const key = normSpellName(s.spell_name)
    const eds = s.editions?.length ? s.editions : ['2014']
    if (eds.includes(heroEdition) && !own.has(key)) own.set(key, s)
    if (!any.has(key)) any.set(key, s)
  }
  return (sp: Pick<SpellKnown, 'name' | 'snapshot'>): Spell | null => {
    const id = (sp.snapshot as { spell_id?: string } | null)?.spell_id
    const key = normSpellName(sp.name)
    return (id ? byId.get(id) : undefined) ?? own.get(key) ?? any.get(key) ?? null
  }
}

/** «В, С, М» из компонентов каталога */
export function componentsText(c: Spell['components']): string {
  return [c?.verbal && 'В', c?.somatic && 'С', c?.material && 'М'].filter(Boolean).join(', ')
}

/** Подпись дарованного заклинания: «раса», «1/продолжительный отдых» */
export function grantedNote(sp: SpellKnown): string | null {
  const snap = sp.snapshot as { granted?: string; uses?: string | null; note?: string | null } | null
  if (!snap?.granted) return null
  const extra = [snap.uses, snap.note].filter(Boolean).join(' · ')
  if (extra) return extra
  return snap.granted === 'race' ? 'расовая магия' : snap.granted === 'subclass' ? 'от подкласса' : 'дарованное'
}
