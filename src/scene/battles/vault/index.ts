/** Первый приход: в трещине мозаики ждёт чёрная слизь, внизу Барок Молотозвон метёт золото */
import { party, TEMPLE, VAULT, vault } from './place'

export default vault('Хранилище Драконов', [
  ...party('19.6,30.8 20.8,30.8 19.6,32 20.8,32'),
  ['Чёрная слизь', 7.2, 12.9, 'enemies', { on: TEMPLE, sheet: 'Чёрная слизь', size: 2, hidden: true }],
  ['Барок Молотозвон', 16.9, 15.9, 'neutral', { on: VAULT, sheet: 'Ауринакс' }],
])
