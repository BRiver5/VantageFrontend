/**
 * Таблица развития класса из HTML dnd.su (table.class_table) и сборка общей
 * таблицы мультикласса: строка — уровень персонажа, в ней класс, который этот
 * уровень получил, его умения и умения подкласса, бонус мастерства (по общему
 * уровню), хиты и ячейки мультиклассового заклинателя.
 */
import type { Edition } from '../editions/edition'
import type { FeatureEntry } from '../classArticleHtml'
import {
  casterKind,
  casterLevelOf,
  hitDieAverage,
  multiclassSlots,
  proficiencyBonus,
  type CasterKind,
} from './rules'

/* ---------- Разбор таблицы одного класса ---------- */

export interface ProgressionFeature {
  name: string
  /** id якоря умения в статье класса (из href="#feature.…"), если есть */
  target: string | null
}

export interface ProgressionRow {
  level: number
  features: ProgressionFeature[]
  /** классовые столбцы-ресурсы: «Ярость» → «3», «Скрытая атака» → «2к6» */
  resources: Record<string, string>
}

export interface ClassProgression {
  /** подписи столбцов-ресурсов в порядке таблицы */
  resourceLabels: string[]
  rows: Map<number, ProgressionRow>
}

const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()

/** Подпись столбца: полная форма (.long) — без сокращения (.short), <br> → пробел. */
function headerLabel(td: Element): string {
  const long = td.querySelector('.long')
  if (long) {
    const clone = long.cloneNode(true) as Element
    clone.querySelectorAll('br').forEach((br) => br.replaceWith(' '))
    return clean(clone.textContent)
  }
  return clean(td.textContent)
}

type ColumnKind = 'level' | 'prof' | 'feat' | 'slot' | 'pact' | 'resource'

const isDash = (v: string) => !v || /^[—–-]+$/.test(v)

/**
 * Разбирает таблицу развития. null — таблицы в описании нет (классы без HTML).
 * Ячейки заклинаний и Магию договора не берём: их считает rules.ts по уровням,
 * иначе мультикласс сложил бы несовместимые таблицы.
 */
export function parseProgression(html: string | null | undefined): ClassProgression | null {
  if (!html || typeof DOMParser === 'undefined') return null
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const table = doc.querySelector('table.class_table')
  if (!table) return null
  const trs = Array.from(table.querySelectorAll('tr'))
  const header = trs.find((tr) => tr.classList.contains('table_header'))
  if (!header) return null

  // разворачиваем шапку: colspan у «Ячеек» — по столбцу на круг
  const kinds: ColumnKind[] = []
  const labels: string[] = []
  Array.from(header.children).forEach((td, i) => {
    const label = headerLabel(td)
    const span = Number(td.getAttribute('colspan') ?? '1') || 1
    const low = label.toLocaleLowerCase('ru')
    let kind: ColumnKind
    if (span > 1) kind = 'slot'
    else if (i === 0) kind = 'level'
    else if (low.startsWith('бонус')) kind = 'prof'
    else if (low === 'умения') kind = 'feat'
    else if (low.includes('ячейк') || low.startsWith('уровень ячеек')) kind = 'pact'
    else kind = 'resource'
    for (let k = 0; k < span; k++) {
      kinds.push(kind)
      labels.push(label)
    }
  })

  const resourceLabels = labels.filter((_, i) => kinds[i] === 'resource')
  const rows = new Map<number, ProgressionRow>()
  for (const tr of trs) {
    if (tr.classList.contains('table_header')) continue
    const cells = Array.from(tr.children)
    const level = parseInt(clean(cells[0]?.textContent), 10)
    if (!Number.isFinite(level) || level < 1 || level > 20) continue
    const row: ProgressionRow = { level, features: [], resources: {} }
    cells.forEach((cell, i) => {
      const kind = kinds[i]
      if (kind === 'feat') {
        const links = Array.from(cell.querySelectorAll('a'))
        if (links.length) {
          for (const a of links) {
            const name = clean(a.textContent)
            if (!name) continue
            const href = a.getAttribute('href') ?? ''
            row.features.push({ name, target: href.startsWith('#') ? decodeURIComponent(href.slice(1)) : null })
          }
        } else {
          for (const part of clean(cell.textContent).split(',')) {
            const name = clean(part)
            if (name && !isDash(name)) row.features.push({ name, target: null })
          }
        }
      } else if (kind === 'resource') {
        const v = clean(cell.textContent)
        if (!isDash(v)) row.resources[labels[i]] = v
      }
    })
    rows.set(level, row)
  }
  return rows.size ? { resourceLabels, rows } : null
}

/* ---------- Сборка общей таблицы ---------- */

/** Класс в составе персонажа — всё, что нужно для расчёта (без React). */
export interface BuildClass {
  /** стабильный ключ слота — префикс якорей умений */
  key: string
  name: string
  edition: Edition
  hitDie: number
  isCaster: boolean
  subclassIsCaster: boolean
  subclassName: string | null
  level: number
  progression: ClassProgression | null
  classFeatures: FeatureEntry[]
  subFeatures: FeatureEntry[]
}

export type LevelOrder = 'sequential' | 'alternate'

export interface TimelineFeature {
  name: string
  origin: 'class' | 'subclass'
  /** id якоря в собранной статье умений (уже с префиксом слота) */
  anchor: string | null
}

export interface TimelineRow {
  characterLevel: number
  /** индекс класса в составе (0 — первый, основной) */
  slot: number
  classLevel: number
  profBonus: number
  /** хиты за этот уровень: на 1-м уровне персонажа — максимум кости, дальше среднее */
  hpGain: number
  hpFirst: boolean
  features: TimelineFeature[]
  /** ресурсы класса, изменившиеся на этом уровне класса */
  resources: { label: string; value: string }[]
  /** ячейки 1–9 кругов персонажа ПОСЛЕ этого уровня */
  slots: number[]
  /** Магия договора после этого уровня */
  pact: PactSlots | null
}

export interface PactSlots {
  count: number
  circle: number
}

/** Ячейки Магии договора колдуна по уровню колдуна (одинаковы в 2014 и 2024). */
export function pactSlots(warlockLevel: number): PactSlots | null {
  if (warlockLevel < 1) return null
  const count = warlockLevel >= 17 ? 4 : warlockLevel >= 11 ? 3 : warlockLevel >= 2 ? 2 : 1
  const circle = Math.min(5, Math.ceil(warlockLevel / 2))
  return { count, circle }
}

/**
 * Порядок, в котором классы получают уровни. «Подряд» — основной класс до
 * конца, потом следующий; «поочерёдно» — по уровню каждому классу по кругу.
 * Первый уровень персонажа всегда у основного класса.
 */
export function levelSequence(levels: number[], order: LevelOrder): number[] {
  const seq: number[] = []
  if (order === 'sequential') {
    levels.forEach((n, slot) => {
      for (let i = 0; i < n; i++) seq.push(slot)
    })
    return seq
  }
  const left = [...levels]
  while (left.some((n) => n > 0)) {
    left.forEach((n, slot) => {
      if (n > 0) {
        seq.push(slot)
        left[slot] = n - 1
      }
    })
  }
  return seq
}

/** Уровень заклинателя одного класса-заклинателя: его собственная таблица = общая на округлённом вверх уровне. */
function singleCasterLevel(kind: CasterKind, level: number): number {
  switch (kind) {
    case 'full':
      return level
    case 'half':
      return level < 2 ? 0 : Math.ceil(level / 2)
    case 'halfUp':
      return Math.ceil(level / 2)
    case 'third':
      return level < 3 ? 0 : Math.ceil(level / 3)
    default:
      return 0
  }
}

/**
 * Ячейки персонажа по уровням его классов. Один класс с «Использованием
 * заклинаний» — ячейки по его собственной таблице; несколько — по таблице
 * мультиклассового заклинателя. Колдун считается отдельно (Магия договора).
 */
export function spellSlotsFor(classes: { kind: CasterKind; level: number }[]): number[] {
  // у класса уже есть «Использование заклинаний» (паладин 2014 получает его только на 2-м уровне)
  const casters = classes.filter((c) => singleCasterLevel(c.kind, c.level) > 0)
  if (casters.length === 0) return []
  if (casters.length === 1) return multiclassSlots(singleCasterLevel(casters[0].kind, casters[0].level))
  return multiclassSlots(casters.reduce((n, c) => n + casterLevelOf(c.kind, c.level), 0))
}

export const anchorFor = (slotKey: string, id: string) => `mc-${slotKey}-${id}`

/** Имя умения → ключ сравнения (без регистра, кавычек и уточнений в скобках). */
const featKey = (s: string) =>
  s
    .toLocaleLowerCase('ru')
    .replace(/\(.*?\)/g, '')
    .replace(/[«»"']/g, '')
    .replace(/\s+/g, ' ')
    .trim()

export function buildTimeline(classes: BuildClass[], order: LevelOrder): TimelineRow[] {
  const kinds = classes.map((c) => casterKind(c.name, c.edition, c.isCaster, c.subclassIsCaster))
  const reached = classes.map(() => 0)
  const seq = levelSequence(
    classes.map((c) => c.level),
    order,
  )
  const rows: TimelineRow[] = []

  seq.forEach((slot, i) => {
    const cls = classes[slot]
    reached[slot] += 1
    const classLevel = reached[slot]
    const characterLevel = i + 1

    // умения класса — по таблице развития (там видно усиления «(к8)»); якорь — если текст умения есть в статье
    const anchors = new Map(cls.classFeatures.map((f) => [f.anchorId, f]))
    const byName = new Map(cls.classFeatures.map((f) => [featKey(f.name), f]))
    const features: TimelineFeature[] = []
    const progRow = cls.progression?.rows.get(classLevel)
    if (progRow) {
      for (const f of progRow.features) {
        const entry = (f.target && anchors.get(f.target)) || byName.get(featKey(f.name))
        features.push({ name: f.name, origin: 'class', anchor: entry ? anchorFor(cls.key, entry.anchorId) : null })
      }
    } else {
      for (const f of cls.classFeatures.filter((e) => e.level === classLevel)) {
        features.push({ name: f.name, origin: 'class', anchor: anchorFor(cls.key, f.anchorId) })
      }
    }
    for (const f of cls.subFeatures.filter((e) => e.level === classLevel)) {
      features.push({ name: f.name, origin: 'subclass', anchor: anchorFor(`${cls.key}s`, f.anchorId) })
    }

    // ресурсы — только изменившиеся с прошлого уровня класса
    const resources: { label: string; value: string }[] = []
    if (progRow && cls.progression) {
      const prev = cls.progression.rows.get(classLevel - 1)
      for (const label of cls.progression.resourceLabels) {
        const v = progRow.resources[label]
        if (v && v !== prev?.resources[label]) resources.push({ label, value: v })
      }
    }

    const state = classes.map((_, s) => ({ kind: kinds[s], level: reached[s] }))
    const warlock = state.find((s) => s.kind === 'pact')
    rows.push({
      characterLevel,
      slot,
      classLevel,
      profBonus: proficiencyBonus(characterLevel),
      hpGain: characterLevel === 1 ? cls.hitDie : hitDieAverage(cls.hitDie),
      hpFirst: characterLevel === 1,
      features,
      resources,
      slots: spellSlotsFor(state),
      pact: warlock ? pactSlots(warlock.level) : null,
    })
  })
  return rows
}
