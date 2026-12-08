import { describe, expect, it } from 'vitest'
import type { Spell } from '../api'
import {
  FONT_STEPS,
  TEXT_HEIGHT,
  cardFacts,
  cardParagraphs,
  charsPerLine,
  countLines,
  grantedNote,
  layoutSpellCards,
  linesPerBox,
  pagesOf,
  spellKicker,
  spellLookup,
  toParagraphs,
  wrapParagraph,
  type SpellCardSource,
} from './spellCards'

const base: SpellCardSource = {
  name: 'Огненный шар',
  level: 3,
  school: 'Воплощение',
  castingTime: '1 действие',
  range: '150 футов',
  components: 'В, С, М',
  material: 'крошечный шарик из гуано летучей мыши и серы',
  duration: 'Мгновенная',
  text: 'Яркий луч вылетает из вашего указательного пальца.',
  higherLevels: 'Если вы накладываете это заклинание, используя ячейку 4 круга или выше, урон увеличивается на 1к6.',
}

const words = (n: number) => Array.from({ length: n }, (_, i) => `слово${i % 10}`).join(' ')

describe('перенос строк', () => {
  it('короткий абзац — одна строка', () => {
    expect(wrapParagraph({ text: 'три коротких слова' }, 40)).toEqual([['три', 'коротких', 'слова']])
  })

  it('строки не длиннее ширины, красная строка учтена', () => {
    const lines = wrapParagraph({ text: words(60) }, 30)
    expect(lines.length).toBeGreaterThan(1)
    lines.forEach((l, i) => expect(l.join(' ').length + (i === 0 ? 2 : 0)).toBeLessThanOrEqual(30))
    expect(lines.flat()).toHaveLength(60)
  })

  it('слово длиннее строки режется', () => {
    const lines = wrapParagraph({ text: 'а'.repeat(25) }, 10)
    expect(lines.map((l) => l.join(''))).toEqual(['а'.repeat(10), 'а'.repeat(10), 'а'.repeat(5)])
  })

  it('мельче кегль — больше букв в строке и строк в поле', () => {
    expect(charsPerLine(6)).toBeGreaterThan(charsPerLine(8))
    expect(linesPerBox(6, 50)).toBeGreaterThan(linesPerBox(8, 50))
  })
})

describe('текст карточки', () => {
  it('убирает markdown и пустые строки', () => {
    expect(toParagraphs('**Жирно** начало\n\n  второй   абзац ')).toEqual([{ text: 'Жирно начало' }, { text: 'второй абзац' }])
  })

  it('материал впереди, усиление — с заголовком в конце', () => {
    const p = cardParagraphs(base)
    expect(p[0]).toEqual({ lead: 'Материал:', text: base.material })
    expect(p[p.length - 1].lead).toBe('На больших уровнях.')
  })

  it('дублирующий заголовок усиления не повторяется', () => {
    const p = cardParagraphs({ ...base, higherLevels: 'На более высоких уровнях. Урон растёт.' })
    expect(p[p.length - 1]).toEqual({ lead: 'На больших уровнях.', text: 'Урон растёт.' })
  })

  it('у заговора — «Усиление заговора»', () => {
    const p = cardParagraphs({ ...base, level: 0, higherLevels: 'Урон растёт на 5 уровне.' })
    expect(p[p.length - 1].lead).toBe('Усиление заговора.')
  })

  it('подпись круга и школы, концентрация в длительности', () => {
    expect(spellKicker(base)).toBe('3 круг · воплощение')
    expect(spellKicker({ level: 0, school: 'Иллюзия', ritual: false })).toBe('заговор · иллюзия')
    expect(spellKicker({ level: 1, school: null, ritual: true })).toBe('1 круг · ритуал')
    const facts = Object.fromEntries(cardFacts({ ...base, concentration: true, duration: 'до 1 минуты' }))
    expect(facts['Длительность']).toBe('Концентрация, до 1 минуты')
    const already = Object.fromEntries(cardFacts({ ...base, concentration: true, duration: 'Концентрация, до 1 минуты' }))
    expect(already['Длительность']).toBe('Концентрация, до 1 минуты')
  })
})

describe('раскладка карточек', () => {
  it('короткое заклинание — одна карточка крупным шрифтом', () => {
    const cards = layoutSpellCards(base)
    expect(cards).toHaveLength(1)
    expect(cards[0].fontPt).toBe(FONT_STEPS[0])
    expect(cards[0].facts).not.toBeNull()
    expect(cards[0].parts).toBe(1)
  })

  it('длиннее — шрифт мельче, но карточка одна', () => {
    const per8 = charsPerLine(8)
    // строк ровно на одну больше, чем помещается кеглем 8
    const lines = linesPerBox(8, TEXT_HEIGHT.first) + 3
    const text = Array.from({ length: lines }, () => 'б'.repeat(per8 - 3)).join('\n')
    const cards = layoutSpellCards({ ...base, material: null, higherLevels: null, text })
    expect(cards).toHaveLength(1)
    expect(cards[0].fontPt).toBeLessThan(8)
    expect(countLines(cards[0].paragraphs, cards[0].fontPt)).toBeLessThanOrEqual(linesPerBox(cards[0].fontPt, TEXT_HEIGHT.first))
  })

  it('очень длинное — продолжение на следующих карточках без потери слов', () => {
    const text = Array.from({ length: 12 }, (_, i) => `Абзац ${i}. ${words(70)}`).join('\n')
    const cards = layoutSpellCards({ ...base, text })
    expect(cards.length).toBeGreaterThan(1)
    const min = FONT_STEPS[FONT_STEPS.length - 1]
    cards.forEach((c, i) => {
      expect(c.fontPt).toBe(min)
      expect(c.part).toBe(i + 1)
      expect(c.parts).toBe(cards.length)
      expect(c.facts === null).toBe(i > 0)
      const cap = linesPerBox(min, i === 0 ? TEXT_HEIGHT.first : TEXT_HEIGHT.rest)
      expect(countLines(c.paragraphs, min)).toBeLessThanOrEqual(cap + c.paragraphs.length)
    })
    const all = (ps: { lead?: string; text: string }[]) => ps.flatMap((p) => `${p.lead ?? ''} ${p.text}`.split(/\s+/).filter(Boolean))
    expect(cards.flatMap((c) => all(c.paragraphs))).toEqual(all(cardParagraphs({ ...base, text })))
    expect(new Set(cards.map((c) => c.key)).size).toBe(cards.length)
  })

  it('по 9 карточек на лист', () => {
    expect(pagesOf(Array.from({ length: 20 }, (_, i) => i)).map((p) => p.length)).toEqual([9, 9, 2])
    expect(pagesOf([])).toEqual([])
  })
})

describe('поиск в справочнике', () => {
  const spell = (id: string, name: string, editions: string[]): Spell =>
    ({ id, spell_name: name, spell_level: 1, editions }) as unknown as Spell
  const catalog = [spell('a14', 'Щит [Shield]', ['2014']), spell('a24', 'Щит [Shield]', ['2024']), spell('x', 'Свет', ['2014'])]

  it('по spell_id из снимка', () => {
    expect(spellLookup(catalog, '2024')({ name: 'что угодно', snapshot: { spell_id: 'a14' } })?.id).toBe('a14')
  })

  it('по названию — в редакции героя, иначе в любой', () => {
    const find = spellLookup(catalog, '2024')
    expect(find({ name: 'щит' })?.id).toBe('a24')
    expect(find({ name: 'Свет' })?.id).toBe('x')
    expect(find({ name: 'Нет такого' })).toBeNull()
  })

  it('подпись дарованного', () => {
    expect(grantedNote({ name: 'x', level: 1, prepared: true, snapshot: { granted: 'race' } })).toBe('расовая магия')
    expect(grantedNote({ name: 'x', level: 1, prepared: true, snapshot: { granted: 'engine', uses: '1/день' } })).toBe('1/день')
    expect(grantedNote({ name: 'x', level: 1, prepared: true })).toBeNull()
  })
})
