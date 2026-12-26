import { expect, it } from 'vitest'
import type { GeneratedSet } from '../api/namegen'
import { parsePage, stripSecrets } from '../rooms/kb/mdparse'
import { npcPage } from './npcPage'

const fields = Object.entries({
  name: 'Хорута',
  people: 'Полуорк / орк, женщина',
  occupation: 'сборщица тел',
  appearance: 'Тощая старая полуорчанка',
  trait: 'недоверчива',
  mannerism: 'шепчет',
  want: 'участок посуше',
  secret: 'вырыла могилу себе',
  voice: 'тихий',
}).map(([key, value]) => ({ key, label: key, value }))

it('игроки не видят характера, желания и тайны НИП', () => {
  const page = npcPage({ fields } as GeneratedSet, '/media/a.webp')
  expect(page).toMatchObject({ title: 'Хорута', page_type: 'npc', npc: { role: 'сборщица тел', portrait: '/media/a.webp' } })
  const seen = stripSecrets(parsePage(page.body).body, [])
  expect(seen).toContain('Тощая старая полуорчанка')
  expect(seen).toContain('тихий')
  for (const hidden of ['недоверчива', 'участок посуше', 'могилу']) expect(seen).not.toContain(hidden)
})
