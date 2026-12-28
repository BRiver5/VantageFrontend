/** Через час после взрыва или грома: Кирилл Стоянович, шесть вервольфов и девять волков перекрыли насыпь. */
import type { Fighter } from '../plan'
import { KEEPERS, tower } from './index'
import { GROUND } from './place'

type XY = [number, number]
const beasts = (name: string, at: XY[]): Fighter[] => at.map(([x, y], i) => [`${name} ${i + 1}`, x, y, 'enemies', { on: GROUND, sheet: name }])

export default tower({
  title: 'Башня ван Рихтена: стая на насыпи',
  darkness: 0.55,
  fighters: [
    ['Воин', 3.6, 13.9, 'party'],
    ['Плут', 1.2, 13.1, 'party'],
    ['Жрица', 2.2, 14.6, 'party'],
    ['Волшебник', 0.4, 11.9, 'party'],
    ...KEEPERS,
    ['Кирилл Стоянович', 25.4, 17.4, 'enemies', { on: GROUND, sheet: 'Кирилл Стоянович' }],
    ...beasts('Вервольф', [[23.6, 16.6], [23.8, 18.4], [27, 16], [27.2, 17.9], [29, 15.4], [29.4, 17]]), // prettier-ignore
    ...beasts('Волк', [[19.6, 16.5], [20.2, 18.4], [21.4, 17.2], [32, 14.2], [33, 15.8], [35.4, 13.4], [36.4, 15], [40, 13.2], [42.6, 14.8]]), // prettier-ignore
  ],
})
