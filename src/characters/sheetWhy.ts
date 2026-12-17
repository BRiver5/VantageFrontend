/**
 * «Откуда число»: вклады в значение листа (breakdown сервера) — строки поп-апа и текст
 * подсказки. Точка входа — `sheetView.ts` (реэкспорт).
 */
import type { Contribution } from '../types/character'

const OP_SIGN: Record<string, string> = { add: '+', mul: '×', set: '=', base: 'база', candidate: 'вариант', max: '≥', min: '≤', step: '↑' }

/** Подпись источника вклада: slug способности, race:…, item:…, form:…, override */
function sourceLabel(source: string, names?: Record<string, string>): string {
  if (source === 'override') return 'правка мастера'
  if (source === 'core') return 'правила'
  if (names?.[source]) return names[source]
  const [kind, rest] = source.includes(':') ? source.split(/:(.*)/s) : ['', source]
  const name = (rest || source).replace(/^[a-z0-9]+\./, '').replace(/[._]/g, ' ')
  const kinds: Record<string, string> = { race: 'раса', subrace: 'подраса', item: 'предмет', form: 'облик', class: 'класс', feat: 'черта', custom: 'своё' }
  return kind ? `${kinds[kind] ?? kind}: ${name}` : name
}

function formatValue(v: unknown): string {
  if (typeof v === 'number') return String(v)
  if (Array.isArray(v)) return v.join(', ')
  if (v && typeof v === 'object') return JSON.stringify(v)
  return String(v ?? '')
}

/** Вклад в число для поп-апа «откуда число» */
export interface WhyRow {
  /** race | subrace | class | background | feat | item | form | override | core | ability */
  kind: string
  label: string
  op: string
  /** число для add/mul/set…; null — значение не числовое (список, кубик) */
  value: number | null
  text: string
}

const SOURCE_KINDS = new Set(['race', 'subrace', 'class', 'subclass', 'background', 'feat', 'item', 'form', 'custom'])

/** Вклады в значение по пути — для поп-апа; пустой список — расшифровки нет */
export function contributionsOf(breakdown: Record<string, Contribution[]> | undefined, path: string, names?: Record<string, string>): WhyRow[] {
  return (breakdown?.[path] ?? []).map((c) => {
    const prefix = c.source.includes(':') ? c.source.split(':')[0] : ''
    const kind = c.source === 'override' ? 'override' : c.source === 'core' ? 'core' : SOURCE_KINDS.has(prefix) ? prefix : 'ability'
    const label = names?.[c.source] ?? sourceLabel(c.source, names)
    return {
      kind,
      label: label.charAt(0).toUpperCase() + label.slice(1),
      op: c.op,
      value: typeof c.value === 'number' ? c.value : null,
      text: formatValue(c.value),
    }
  })
}

/** Подсказка к числу из breakdown; undefined — расшифровки нет */
export function whyText(
  breakdown: Record<string, Contribution[]> | undefined,
  path: string,
  /** slug способности → название, иначе подпись из slug */
  names?: Record<string, string>,
): string | undefined {
  const parts = breakdown?.[path]
  if (!parts?.length) return undefined
  return parts
    .map((c) => {
      const op = OP_SIGN[c.op] ?? c.op
      return `${sourceLabel(c.source, names)}: ${op} ${formatValue(c.value)}`
    })
    .join('\n')
}
