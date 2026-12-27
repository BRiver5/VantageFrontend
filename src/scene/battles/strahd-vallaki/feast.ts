/** Пир св. Андрала: полночь, церковь полна людей, вампиры ждут снаружи, мыши и Страд входят через колокольню. */
import type { Fighter } from '../plan'
import { CX, CY } from './place'
import { foe, GATE, local, party, PATROL, vallaki } from './town'

const IN = (x: number, y: number): [number, number] => [x + CX, y + CY]
/** прихожане на скамьях, двое у стены */
const FLOCK = [
  [1.8, 2.2],
  [3, 2.2],
  [4.2, 2.2],
  [8, 2.2],
  [9.2, 2.2],
  [10.4, 2.2],
  [1.8, 3.28],
  [3.2, 3.28],
  [8.2, 3.28],
  [9.6, 3.28],
  [2.4, 4.4],
  [10, 4.4],
] as const
const PACK = [
  [2.6, 10.8],
  [9.6, 10.8],
  [-1, 2.6],
  [13, 2.6],
  [1.2, 6.4],
  [11, 6.4],
] as const
export default vallaki({
  title: 'Валлаки: пир св. Андрала',
  darkness: 0.75,
  items: [],
  fighters: [
    ...party(IN(5.5, 5.4), IN(6.5, 5.4), IN(5.5, 6.6), IN(6.5, 6.6)),
    ...GATE,
    ...PATROL,
    local('Отец Лукьян', ...IN(4.2, 1.1), 'Священник'),
    local('Йеска', ...IN(1.6, 1)),
    ...FLOCK.map(([x, y], i): Fighter => local(i === 0 ? 'Виллемина' : i > 8 ? `Ребёнок ${i - 8}` : `Прихожанин ${i}`, ...IN(x, y))),
    ...PACK.map(([x, y], i): Fighter => foe(`Вампир ${i + 1}`, ...IN(x, y), 'Порождение вампира', { hidden: true })),
    ...(
      [
        [5.4, -0.4],
        [6.7, -0.4],
        [5.3, 0.4],
        [6.8, 0.4],
      ] as const
    ).map(([x, y], i): Fighter => foe(`Рой мышей ${i + 1}`, ...IN(x, y), 'Рой летучих мышей', { hidden: true })),
    foe('Страд', ...IN(6, -0.05), 'Страд фон Зарович', { hidden: true }),
  ],
})
