/** Редактор карты мира: список клавиш в правой панели. */
import { TOOLS } from './painterTools'

const COMMON: [string, string][] = [
  ['Пробел + мышь', 'двигать карту'],
  ['Колесо, + −', 'ближе и дальше'],
  ['0', 'вся карта'],
  ['[ ]', 'размер кисти'],
  ['E', 'рисовать или стирать'],
  ['Правая кнопка', 'стереть'],
  ['Ctrl+Z', 'отменить'],
  ['Ctrl+Shift+Z', 'вернуть'],
  ['Delete', 'удалить выбранное'],
  ['Enter', 'править подпись на карте'],
  ['Esc', 'снять выбор'],
  ['Ctrl+S', 'сохранить'],
]

export function KeysPanel() {
  const rows = (list: [string, string][]) => (
    <dl className="wm-keys">
      {list.map(([k, t]) => (
        <div key={k}>
          <dt>
            <kbd>{k}</kbd>
          </dt>
          <dd>{t}</dd>
        </div>
      ))}
    </dl>
  )
  return (
    <>
      {rows(COMMON)}
      <h3>Инструменты</h3>
      {rows(TOOLS.map((t) => [t.key, t.id === 'sea' ? 'Стереть сушу' : t.id === 'spring' ? 'Река от истока' : t.id === 'river' ? 'Река вручную' : t.label]))}
    </>
  )
}
