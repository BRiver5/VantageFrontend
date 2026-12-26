/** Зима: гавань подо льдом, Агорн у матери, девять громил ждут за стенами, пока герои не выйдут */
import { mistshore, PARTY, row } from './place'
import { winterItems } from './furniture'

export default mistshore({
  title: 'Туманный Берег: мать Агорна',
  darkness: 0.3,
  sea: ['#cfe6f2', 'B:terrain/ch_greenwater_waves_light'],
  ice: true,
  land: 'I:patterns/normal/cobbles_1e',
  items: winterItems,
  fighters: [
    ...PARTY,
    ['Агорн', 12.9, 10.4, 'enemies', { sheet: 'Бард' }],
    ['Марта', 13.7, 9.9, 'neutral', { sheet: 'Обыватель' }],
    ['Рован', -8.6, 4.9, 'neutral', { sheet: 'Обыватель' }],
    ...row('Громила', 'Головорез', 'enemies', '14.9,9.6 15.7,9.6 14.9,10.6 15.7,10.5 16.9,8.3 16.8,7.2 17.6,6.4 18.6,7.4 11.4,11.6'),
    // дети на льду; под средним лёд треснет
    ['Нэт', 10.8, 3.8, 'neutral', { sheet: 'Обыватель' }],
    ['Дженкс', 11.4, 4.6, 'neutral', { sheet: 'Обыватель' }],
    ['Сквидли', 10.9, 5.4, 'neutral', { sheet: 'Обыватель' }],
  ],
})
