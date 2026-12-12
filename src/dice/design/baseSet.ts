/**
 * Базовый набор Vantage: им катятся кубики у всех, кто ещё не выбрал свой набор или материал,
 * и с него начинается новый набор в редакторе. Как логотип: матовое золото, белые знаки
 * антиквой, на месте крита (20 у d20) — «V».
 */
import { defaultDesign, defaultNumbers, type DiceDesign } from './types'

/** Меняется вместе с видом набора: по ней обновляется тема у тех, кто его уже загрузил */
export const BASE_SET_VERSION = '1'

export function baseSet(): DiceDesign {
  const d = defaultDesign()
  d.name = 'Vantage'
  d.body = {
    kind: 'linear',
    angle: 120,
    stops: [
      { at: 0, color: '#efd486' },
      { at: 1, color: '#c9a04a' },
    ],
  }
  d.edge = '#a98236'
  d.finish = 'matte'
  d.numbers = { ...defaultNumbers(), font: 'cinzel', paint: { kind: 'solid', color: '#fffaf0' }, outline: { color: '#7a5a1c', width: 0.035 } }
  d.dice.d20.labels = { '20': 'V' }
  return d
}
