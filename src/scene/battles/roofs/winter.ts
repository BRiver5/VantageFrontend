/** Зима: Веветта на обледеневшем коньке в 60 футах впереди, до театра пять раундов */
import { SNOWY } from '../alley/houses'
import type { Item } from '../plan'
import { DORMERS } from './furniture'
import { chase } from './place'

const caps: Item[] = DORMERS.map(([x, y, rot]) => ['S:roof_dormer_02snow', x, y, rot, { name: 'Снег на слуховом окне', z: 4, flat: true, size: [1.7, 1.9] }])
export default chase({
  title: 'По крышам: зима',
  darkness: 0.3,
  street: ['S:terrain/ch_snow_base', 'S:terrain/ch_snow_detail'],
  far: 'S:terrain/ch_snow_stonepath',
  roofs: SNOWY,
  thrown: 'Снежок',
  slippery: 'Лёд',
  goal: 'К театру',
  above: caps,
  fighters: [['Веветта Черноводная', 16.4, 3.4, 'enemies', { sheet: 'Сорвиголова' }]],
})
