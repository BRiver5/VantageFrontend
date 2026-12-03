import { describe, expect, it } from 'vitest'
import { classCatalogs, optionRow, optionsHtml, type ClassResource } from './classOptions'

const metamagic: ClassResource = {
  resource_key: 'metamagic',
  resource_name: 'Метамагия',
  subclass_source: null,
  collection_catalog: [
    { entry_name: 'Аккуратное заклинание', level_required: 1, description: 'Стоимость: 1 Очко чародейства\nКогда вы сотворяете заклинание, требующее спасбросок…' },
    { entry_name: 'Ускоренное заклинание', level_required: 1, description: 'Стоимость: 2 Очка чародейства\nВремя сотворения — Бонусное действие.' },
  ],
}

describe('варианты умений класса', () => {
  it('стоимость — в отдельный столбец, остальное — описание', () => {
    expect(optionRow(metamagic.collection_catalog![1])).toEqual({
      name: 'Ускоренное заклинание',
      meta: '2 Очка чародейства',
      body: 'Время сотворения — Бонусное действие.',
      level: 1,
    })
  })

  it('схема артефактора: только «Настройка»', () => {
    expect(optionRow({ entry_name: 'Верёвка лазания', level_required: 2, description: 'Схема магического предмета «Верёвка лазания». Настройка: нет.' })).toMatchObject({
      meta: 'нет',
      body: '',
    })
  })

  it('таблица метамагии: заголовок, столбцы, якорь для ссылки', () => {
    const html = optionsHtml(metamagic)
    expect(html).toContain('id="options.metamagic"')
    expect(html).toContain('Варианты метамагии')
    expect(html).toContain('<td>Стоимость</td>')
    expect(html).not.toContain('<td>Уровень</td>') // у всех вариантов один уровень
    expect(html).toContain('2 Очка чародейства')
  })

  it('подклассовые каталоги (приёмы мастера боевых искусств) на странице класса не показываем', () => {
    expect(classCatalogs([metamagic, { ...metamagic, resource_key: 'maneuvers', subclass_source: 'x' }]).map((r) => r.resource_key)).toEqual(['metamagic'])
  })
})
