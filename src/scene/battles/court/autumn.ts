/** Осень: суд Дворцового округа, судья Хестер Барч у себя в кабинете, в камере ждёт Фенерус Стормкасл */
import { CELLS, court, folk, HALL, party, staff } from './place'

export default court({
  title: 'Суд Дворцового округа',
  street: 'I:patterns/normal/cobbles_1b',
  fighters: [
    ...party('-2.5,15.5 -2.5,16.5 -3.4,15.4 -3.4,16.8'),
    folk('Хестер Барч', 13.4, 3.5, HALL, 'Хестер Барч'),
    folk('Телохранитель', 9.7, 4.9, HALL, 'Рыцарь'),
    ...staff,
    folk('Фенерус Стормкасл', 3.6, 3.6, CELLS, 'Капитан разбойников'),
  ],
})
