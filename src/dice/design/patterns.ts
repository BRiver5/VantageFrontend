/**
 * Узоры: ар-деко, модерн, дварфийские, эльфийские, варварские и магические мотивы, вкрапления камня,
 * мотивы классов (ноты барда, кинжалы плута, энсо монаха, глаза колдуна, заклёпки и клинки воина,
 * полумесяц кровавого охотника, знаки стихий алхимика, огоньки неупокоенной души).
 * Рисуются процедурно в координатах грани (y вверх, единица — вписанный радиус)
 * и следуют её контуру: рамки повторяют форму грани, орнамент встаёт по углам.
 * Контекст уже обрезан по грани и настроен (цвет, толщина) — здесь только пути.
 *
 * Здесь — названия узоров и выбор рисующей функции. Сами узоры — по семействам в patterns/
 * (styles, peoples, classes, arcane, creatures), общие помощники — patterns/draw.ts.
 */
import { bounds, insetPoly, rng, type P2 } from './geom'
import type { PatternId, PatternLayer } from './types'
import { drawWrap, isWrap, type WrapFrame } from './wrap'
import type { Ctx, PatternDraws } from './patterns/draw'
import { STYLES } from './patterns/styles'
import { PEOPLES } from './patterns/peoples'
import { CLASSES } from './patterns/classes'
import { ARCANE } from './patterns/arcane'
import { GROVE } from './patterns/grove'

export const PATTERN_INFO: Record<PatternId, { title: string; group: string }> = {
  'deco-sunburst': { title: 'Солнечные лучи', group: 'Ар-деко' },
  'deco-fan': { title: 'Веера', group: 'Ар-деко' },
  'deco-steps': { title: 'Ступенчатые рамки', group: 'Ар-деко' },
  'deco-chevron': { title: 'Шевроны', group: 'Ар-деко' },
  'deco-lattice': { title: 'Решётка кругов и рамок', group: 'Ар-деко' },
  'nouveau-whiplash': { title: 'Удар бича', group: 'Модерн' },
  'nouveau-vine': { title: 'Лоза по краю', group: 'Модерн' },
  'nouveau-lily': { title: 'Лилия', group: 'Модерн' },
  'dwarf-knot': { title: 'Меандр', group: 'Дварфы' },
  'dwarf-hexes': { title: 'Соты', group: 'Дварфы' },
  'dwarf-runeband': { title: 'Рунная лента', group: 'Дварфы' },
  'elf-filigree': { title: 'Филигрань', group: 'Эльфы' },
  'elf-leaves': { title: 'Венок', group: 'Эльфы' },
  'elf-moon': { title: 'Луна и звёзды', group: 'Эльфы' },
  'barb-fangs': { title: 'Клыки по краю', group: 'Варвары' },
  'barb-claws': { title: 'Следы когтей', group: 'Варвары' },
  'barb-tribal': { title: 'Шипы', group: 'Варвары' },
  'arcane-circle': { title: 'Магический круг', group: 'Аркана' },
  'arcane-stars': { title: 'Созвездие', group: 'Аркана' },
  'stone-flecks': { title: 'Вкрапления', group: 'Камень' },
  'bard-notes': { title: 'Ноты', group: 'Классы' },
  'rogue-daggers': { title: 'Кинжалы по углам', group: 'Классы' },
  'monk-enso': { title: 'Энсо', group: 'Классы' },
  'warlock-eyes': { title: 'Глаза бездны', group: 'Классы' },
  'fighter-rivets': { title: 'Заклёпки', group: 'Классы' },
  'blades-cross': { title: 'Скрещённые клинки', group: 'Классы' },
  'fighter-shield': { title: 'Геральдический щит', group: 'Классы' },
  'monk-waves': { title: 'Волны сэйгайха', group: 'Классы' },
  'monk-seal': { title: 'Печать-ханко', group: 'Классы' },
  'wrap-sakura': { title: 'Ветви сакуры', group: 'Через грани' },
  'wrap-sakura-bloom': { title: 'Цветы сакуры', group: 'Через грани' },
  'wrap-staff': { title: 'Нотный стан', group: 'Через грани' },
  'wrap-smoke': { title: 'Струйки дыма', group: 'Через грани' },
  'wrap-tentacles': { title: 'Щупальца', group: 'Через грани' },
  'wrap-chain': { title: 'Цепь', group: 'Через грани' },
  'wrap-ivy': { title: 'Плющ', group: 'Через грани' },
  'wrap-rays': { title: 'Лучи света', group: 'Через грани' },
  'wrap-laurel': { title: 'Лавровая лента', group: 'Через грани' },
  'wrap-tracks': { title: 'Следы зверя', group: 'Через грани' },
  'wrap-contours': { title: 'Горизонтали карты', group: 'Через грани' },
  'wrap-lightning': { title: 'Молнии', group: 'Через грани' },
  'wrap-circuit': { title: 'Дорожки схемы', group: 'Через грани' },
  'artificer-gear': { title: 'Шестерня', group: 'Классы' },
  'wrap-glass': { title: 'Витраж: стёкла (плотность — группа 1–3)', group: 'Через грани' },
  'wrap-glass-lead': { title: 'Витраж: свинцовые перемычки', group: 'Через грани' },
  'wrap-kraken': { title: 'Око бездны: щупальца', group: 'Через грани' },
  'wrap-kraken-hatch': { title: 'Око бездны: штриховка', group: 'Через грани' },
  'wrap-kraken-eye': { title: 'Око бездны: глаз', group: 'Через грани' },
  'wrap-frieze': { title: 'Храмовый фриз: лента', group: 'Через грани' },
  'wrap-frieze-trim': { title: 'Храмовый фриз: кайма', group: 'Через грани' },
  'wrap-frieze-pearls': { title: 'Храмовый фриз: бусины', group: 'Через грани' },
  'wrap-frieze-suns': { title: 'Храмовый фриз: солнца', group: 'Через грани' },
  'monk-wheel': { title: 'Колесо дхармы', group: 'Классы' },
  'wrap-flames': { title: 'Пламя', group: 'Через грани' },
  'wrap-feathers': { title: 'Перья феникса', group: 'Через грани' },
  'wrap-marble': { title: 'Прожилки мрамора', group: 'Через грани' },
  'phoenix-crest': { title: 'Феникс', group: 'Стихии' },
  'dragon-eye': { title: 'Глаз дракона', group: 'Стихии' },
  'wrap-blood': { title: 'Брызги крови', group: 'Через грани' },
  'wrap-bubbles': { title: 'Пузыри зелья', group: 'Через грани' },
  'wrap-wisps': { title: 'Блуждающие огоньки', group: 'Через грани' },
  'hunter-moon': { title: 'Кровавый полумесяц', group: 'Классы' },
  'alch-sigil': { title: 'Знаки стихий', group: 'Классы' },
  'soul-flames': { title: 'Венец огоньков', group: 'Классы' },
  'ruby-orb': { title: 'Звёздная сфера', group: 'Стихии' },
  'ruby-moon': { title: 'Лунный серп', group: 'Стихии' },
  'bark-frame': { title: 'Кора по краю', group: 'Стихии' },
  'bark-pool': { title: 'Лужица под эмаль', group: 'Стихии' },
  'bark-grain': { title: 'Волокна коры', group: 'Стихии' },
  'bark-knots': { title: 'Срезы бревна', group: 'Стихии' },
  'bark-rings': { title: 'Годичные кольца', group: 'Стихии' },
}

/**
 * Узоры особых наборов: рисуются у наборов, где они есть, но в редакторе их не предложить —
 * такой набор нельзя просто повторить. Слой с таким узором (в копии набора) остаётся как есть.
 * Узоры будущих особых наборов — сюда же.
 */
export const SPECIAL_PATTERNS: ReadonlySet<PatternId> = new Set<PatternId>(['wrap-flames', 'wrap-feathers', 'phoenix-crest', 'dragon-eye', 'ruby-orb', 'ruby-moon',
  'bark-frame', 'bark-pool', 'bark-grain', 'bark-knots', 'bark-rings',
])


const DRAW: PatternDraws = { ...STYLES, ...PEOPLES, ...CLASSES, ...ARCANE, ...GROVE }

/** Нарисовать узор. poly — контур грани, frame — её положение в пространстве (для узоров через грани), ctx настроен (strokeStyle = fillStyle = краска) */
export function drawPattern(g: Ctx, layer: PatternLayer, poly: P2[], frame?: WrapFrame) {
  // «через грани»: рисунок на сфере вокруг кубика, проекция на грань
  if (isWrap(layer.pattern)) return drawWrap(g, layer, poly, frame)
  const b = bounds(poly)
  const R = b.r
  const d = Math.max(1, Math.round(layer.density))
  const w = layer.width
  const rand = rng(layer.seed)
  const edge = insetPoly(poly, layer.inset)
  g.lineWidth = w
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.save()
  g.rotate((layer.rot * Math.PI) / 180)
  DRAW[layer.pattern]?.(g, { layer, poly, b, R, d, w, rand, edge })
  g.restore()
}
