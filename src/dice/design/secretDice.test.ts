import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PRESETS } from './presets'

/** docs/SECRET_DICE.md — список готовых, но пока не выданных наборов */
const doc = readFileSync(new URL('../../../docs/SECRET_DICE.md', import.meta.url), 'utf8')
const table = doc.slice(doc.indexOf('## Список'), doc.indexOf('## Новый секретный набор'))

describe('docs/SECRET_DICE.md', () => {
  for (const p of PRESETS.filter((x) => x.secret))
    it(`секретный набор «${p.title}» (${p.id}) есть в списке`, () => {
      expect(table).toContain(`| \`${p.id}\` | ${p.title} |`)
    })

  it('в списке нет наборов, которые уже не секретные', () => {
    const listed = [...table.matchAll(/^\| `([\w-]+)` \|/gm)].map((m) => m[1])
    for (const id of listed) expect(PRESETS.find((p) => p.id === id)?.secret, id).toBe(true)
  })
})
