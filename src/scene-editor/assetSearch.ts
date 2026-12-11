/**
 * Разбор поискового запроса по ассетам: слова приводятся к основе («деревья» → «дерев», «barrels» → «barrel»),
 * у частых слов есть перевод (ассеты библиотеки бывают подписаны только по-английски), находка должна
 * содержать каждое слово запроса — основой или переводом, в любом порядке. Сервер ищет одну подстроку,
 * поэтому ему уходит самое длинное слово (и его переводы отдельными запросами), остальное фильтруется здесь.
 */

/** окончания русских слов — от длинных к коротким; основа не короче трёх букв */
const RU_ENDINGS = [
  'иями',
  'ями',
  'ами',
  'ого',
  'его',
  'ому',
  'ему',
  'ыми',
  'ими',
  'ая',
  'яя',
  'ое',
  'ее',
  'ые',
  'ие',
  'ий',
  'ый',
  'ой',
  'ей',
  'ам',
  'ям',
  'ах',
  'ях',
  'ов',
  'ев',
  'ом',
  'ем',
  'ия',
  'ья',
  'ье',
  'ью',
  'а',
  'я',
  'о',
  'е',
  'ы',
  'и',
  'у',
  'ю',
  'ь',
  'й',
]

export const normalize = (s: string) => s.toLowerCase().replace(/ё/g, 'е').trim()

/** основа слова: русское окончание или английское множественное число долой */
export function stem(word: string): string {
  const w = normalize(word)
  if (/[а-я]/.test(w)) {
    for (const e of RU_ENDINGS) if (w.endsWith(e) && w.length - e.length >= 3) return w.slice(0, -e.length)
    return w
  }
  if (w.length > 4 && /(ches|shes|xes|ses)$/.test(w)) return w.slice(0, -2)
  if (w.length > 3 && w.endsWith('ies')) return `${w.slice(0, -3)}y`
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1)
  return w
}

/** переводы частых слов: основа → что ещё искать (обе стороны — основы) */
const SYNONYMS: [string[], string[]][] = [
  [['дерев'], ['tree']],
  [['дуб'], ['oak']],
  [
    ['сосн', 'ель'],
    ['pine', 'spruce', 'fir'],
  ],
  [['берез'], ['birch']],
  [['ива', 'ивы'], ['willow']],
  [['пальм'], ['palm']],
  [['куст'], ['bush', 'shrub']],
  [['трав'], ['grass']],
  [['цвет', 'цветок', 'цветк'], ['flower']],
  [['гриб'], ['mushroom']],
  [['папоротн', 'папоротник'], ['fern']],
  [['пен', 'пень'], ['stump']],
  [['бревн'], ['log']],
  [
    ['камн', 'камен', 'камень'],
    ['rock', 'stone'],
  ],
  [['валун'], ['boulder']],
  [
    ['бочк', 'бочон', 'бочонк'],
    ['barrel', 'keg'],
  ],
  [['ящик'], ['crate', 'box']],
  [['сундук'], ['chest']],
  [['стол'], ['table', 'desk']],
  [['стул'], ['chair']],
  [['скамь', 'лавк'], ['bench']],
  [['кроват'], ['bed']],
  [['полк'], ['shelf', 'shelve']],
  [['шкаф'], ['cabinet', 'wardrobe', 'cupboard']],
  [['книг'], ['book']],
  [
    ['ковр', 'ковер'],
    ['rug', 'carpet'],
  ],
  [['факел'], ['torch']],
  [
    ['ламп', 'фонар'],
    ['lamp', 'lantern'],
  ],
  [['свеч'], ['candle']],
  [
    ['костр', 'костер', 'огон', 'огн'],
    ['campfire', 'fire', 'bonfire'],
  ],
  [['колодц', 'колодец'], ['well']],
  [['стату'], ['statue']],
  [['забор', 'ограда', 'изгород'], ['fence']],
  [['мост'], ['bridge']],
  [['лодк'], ['boat']],
  [
    ['телег', 'повозк'],
    ['cart', 'wagon'],
  ],
  [['палатк', 'шатр', 'шатер'], ['tent']],
  [
    ['мешк', 'мешок'],
    ['sack', 'bag'],
  ],
  [['корзин'], ['basket']],
  [['ведр'], ['bucket']],
  [['лестниц'], ['ladder', 'stair']],
  [['двер'], ['door']],
  [['окн', 'окон'], ['window']],
  [['кост'], ['bone']],
  [['череп'], ['skull']],
  [['меч'], ['sword']],
  [['оруж'], ['weapon']],
  [['щит'], ['shield']],
  [['алтар'], ['altar']],
  [['трон'], ['throne']],
  [['колонн'], ['column', 'pillar']],
  [
    ['руин', 'развалин', 'обломк'],
    ['ruin', 'rubble', 'debris'],
  ],
  [
    ['вод', 'пруд', 'озер'],
    ['water', 'pond', 'lake'],
  ],
  [['паутин'], ['web', 'cobweb']],
  [['кристалл'], ['crystal']],
  [
    ['золот', 'монет'],
    ['gold', 'coin'],
  ],
  [
    ['еда', 'хлеб'],
    ['food', 'bread'],
  ],
  [
    ['посуд', 'тарелк', 'кружк'],
    ['dish', 'plate', 'mug'],
  ],
  [
    ['котел', 'котл'],
    ['cauldron', 'pot'],
  ],
  [['наковальн'], ['anvil']],
  [['клетк'], ['cage']],
  [
    ['гроб', 'саркофаг'],
    ['coffin', 'sarcophagus'],
  ],
  [
    ['могил', 'надгроб'],
    ['grave', 'tomb', 'gravestone'],
  ],
  [
    ['камин', 'печ'],
    ['fireplace', 'stove', 'oven'],
  ],
  [['цеп'], ['chain']],
  [['верстак'], ['workbench']],
  [['инструмент'], ['tool']],
  [
    ['тростник', 'камыш'],
    ['reed', 'cattail'],
  ],
  [
    ['причал', 'пирс'],
    ['pier', 'dock'],
  ],
  [
    ['прилавок', 'прилавк'],
    ['stall', 'counter'],
  ],
  [['сух', 'мертв'], ['dead']],
  [['мох'], ['moss']],
  [
    ['листв', 'лист'],
    ['leaf', 'leaves'],
  ],
  [
    ['флаг', 'знам'],
    ['flag', 'banner'],
  ],
  [['сено', 'стог'], ['hay']],
  [
    ['зель', 'склянк'],
    ['potion', 'flask', 'bottle'],
  ],
  [['свит'], ['scroll']],
  [['жаровн'], ['brazier']],
]

const ALT = new Map<string, string[]>()
for (const [ru, en] of SYNONYMS) {
  for (const r of ru) ALT.set(r, [...new Set([...(ALT.get(r) ?? []), ...en])])
  for (const e of en) ALT.set(e, [...new Set([...(ALT.get(e) ?? []), ...ru])])
}

/** слово запроса: основа и её переводы */
export type Term = { stem: string; alts: string[] }

export function parseQuery(q: string): Term[] {
  return normalize(q)
    .split(/[\s,.;/]+/)
    .filter(Boolean)
    .map((w) => {
      const s = stem(w)
      return { stem: s, alts: [s, ...(ALT.get(s) ?? [])] }
    })
}

/** находка: каждое слово запроса есть в тексте — основой или переводом */
export function matches(text: string, terms: readonly Term[]): boolean {
  const t = normalize(text)
  return terms.every((w) => w.alts.some((a) => t.includes(a)))
}

/** что спросить у сервера: самое длинное слово и его переводы — по запросу на каждый */
export function serverTerms(terms: readonly Term[]): string[] {
  if (!terms.length) return []
  const main = [...terms].sort((a, b) => b.stem.length - a.stem.length)[0]
  return main.alts
}
