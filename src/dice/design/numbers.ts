/**
 * Системы чисел: как значение грани превращается в знак.
 * Арабские, римские, точки, буквы трёх алфавитов, руны Старшего футарка,
 * цифры письменностей D&D (шрифт выбирается отдельно) и свои рисунки.
 */
import type { NumberSystem } from './types'

export const SYSTEM_TITLES: Record<NumberSystem, string> = {
  arabic: 'Арабские цифры',
  roman: 'Римские',
  pips: 'Точки',
  latin: 'Латиница',
  cyrillic: 'Кириллица',
  greek: 'Греческие буквы',
  runes: 'Руны футарка',
  script: 'Письмена D&D',
  custom: 'Свои знаки',
}

const LATIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const CYRILLIC = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ'
const GREEK = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'
// Старший футарк: 24 руны
const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ'

function roman(n: number): string {
  if (n === 0) return 'N'
  const table: [number, string][] = [
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ]
  let out = ''
  for (const [v, s] of table) while (n >= v) ((out += s), (n -= v))
  return out
}

/** Номер буквы/руны для значения; у d100 (tens) значения 00…90 идут десятками: 1…10 */
const ordinal = (label: string, tens: boolean) => (tens ? (label === '00' ? 10 : Number(label) / 10) : Number(label))

/** Текст знака для системы, которая пишется шрифтом; null — точки или свой рисунок */
export function glyphText(system: NumberSystem, label: string, tens = false): string | null {
  const n = Number(label)
  const ordinalOf = (l: string) => ordinal(l, tens)
  switch (system) {
    case 'arabic':
    case 'script':
      return label
    case 'roman':
      return label === '00' ? 'N' : roman(n)
    case 'latin':
      return LATIN[(ordinalOf(label) - 1 + LATIN.length) % LATIN.length]
    case 'cyrillic':
      return CYRILLIC[(ordinalOf(label) - 1 + CYRILLIC.length) % CYRILLIC.length]
    case 'greek':
      return GREEK[(ordinalOf(label) - 1 + GREEK.length) % GREEK.length]
    case 'runes':
      return RUNES[(ordinalOf(label) - 1 + RUNES.length) % RUNES.length]
    default:
      return null
  }
}

/** Нужна ли метка под 6 и 9 (у симметричных систем) */
export const needsMark = (system: NumberSystem, text: string) => (system === 'arabic' || system === 'script') && (text === '6' || text === '9')

/**
 * Точки: раскладка для значения в квадрате [-1, 1]. До 9 — как на d6 (3×3),
 * дальше — кольцами: так даже 20 точек остаются считаемыми.
 */
export function pipLayout(label: string, tens = false): { pts: [number, number][]; r: number } {
  // d100: 00…90 → 0…9 точек
  const n = tens ? (label === '00' ? 0 : Number(label) / 10) : Number(label)
  const grid: Record<number, [number, number][]> = {
    0: [],
    1: [[0, 0]],
    2: [
      [-1, 1],
      [1, -1],
    ],
    3: [
      [-1, 1],
      [0, 0],
      [1, -1],
    ],
    4: [
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, -1],
    ],
    5: [
      [-1, 1],
      [1, 1],
      [0, 0],
      [-1, -1],
      [1, -1],
    ],
    6: [
      [-1, 1],
      [1, 1],
      [-1, 0],
      [1, 0],
      [-1, -1],
      [1, -1],
    ],
    7: [
      [-1, 1],
      [1, 1],
      [-1, 0],
      [0, 0],
      [1, 0],
      [-1, -1],
      [1, -1],
    ],
    8: [
      [-1, 1],
      [0, 1],
      [1, 1],
      [-1, 0],
      [1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
    ],
    9: [
      [-1, 1],
      [0, 1],
      [1, 1],
      [-1, 0],
      [0, 0],
      [1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
    ],
  }
  if (n <= 9) return { pts: (grid[n] ?? []).map(([x, y]) => [x * 0.62, y * 0.62]), r: 0.2 }
  // кольца: внешнее до 12 точек, остальное внутри
  const outer = Math.min(n, 12)
  const inner = n - outer
  const pts: [number, number][] = []
  for (let i = 0; i < outer; i++) {
    const a = (i / outer) * Math.PI * 2 + Math.PI / 2
    pts.push([Math.cos(a) * 0.82, Math.sin(a) * 0.82])
  }
  for (let i = 0; i < inner; i++) {
    const a = (i / Math.max(inner, 1)) * Math.PI * 2 + Math.PI / 2
    pts.push(inner === 1 ? [0, 0] : [Math.cos(a) * 0.4, Math.sin(a) * 0.4])
  }
  return { pts, r: n > 15 ? 0.12 : 0.14 }
}
