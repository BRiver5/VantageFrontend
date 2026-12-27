/** Днём: спикер и клерк за работой, стража внизу играет в карты, у фигуры плачет Белая Дама */
import { GUARDS, hall, PARTY } from './place'

export default hall({
  title: 'Ратуша Восточной Гавани',
  darkness: 0.3,
  fighters: [
    ...PARTY,
    ['Белая Дама', 27, 13.9, 'enemies', { sheet: 'Привидение' }],
    ['Спикер Вэйлин', 11.8, 3, 'neutral', { sheet: 'Обыватель' }],
    ['Пруденс', 16.6, 12.15, 'neutral', { sheet: 'Шпион' }],
    ...GUARDS,
  ],
})
