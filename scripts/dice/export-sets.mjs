/**
 * Заготовки со стола алхимика (src/dice/design/presets.ts) → официальные наборы на
 * страницах справочника (vantageserver/data/dice_sets/<id>.json).
 *
 *   node scripts/dice/export-sets.mjs bard rogue      — только эти наборы
 *   node scripts/dice/export-sets.mjs                 — все из SETS
 *
 * Страницы — id классов обеих редакций (2014 и 2024) из /api/classes; у классов только из 2014 — один id.
 * Перезапуск перезаписывает файл набора (id слоёв меняются — это нормально).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = path.resolve(ROOT, '../vantageserver/data/dice_sets')

const classes = (...ids) => ids.map((ref) => ({ kind: 'classes', ref }))
/** заготовка → id набора и страницы, где он лежит */
const SETS = {
  bard: { id: 'bard-cherry-ballad', pages: classes('5243b396-3c6b-4af3-b59f-f4591b444731', '44d0da28-cceb-4dd1-8a49-95cc086a563b') },
  rogue: { id: 'rogue-alley-shadow', pages: classes('cc80f560-57e0-4159-83cc-985917b9749b', '72d31c98-e545-4964-89e3-f3d9d8c11ed5') },
  monk: { id: 'monk-open-palm', pages: classes('e3abb503-14cf-40d0-b577-c6c94abac0ee', '8d8893e4-4fab-4ad0-b590-7faab98c753d') },
  warlock: { id: 'warlock-abyss-pact', pages: classes('cb0e0687-5cf8-4609-a990-916042685131', '76d64259-d675-4ed5-a73a-7cb549353be1') },
  fighter: { id: 'fighter-steel-honor', pages: classes('6c10cfa6-6c69-4f56-83b4-547679afe44c', 'd551d6dc-4c19-4843-b7c5-7f6d926669e4') },
  druid: { id: 'druid-grove-heart', pages: classes('4417bc3d-4eff-48bd-a55d-f34b245635b4', '5725a414-b7c6-4ba3-96a7-da706b0df9b2') },
  cleric: { id: 'cleric-light-of-faith', pages: classes('656699d4-ee18-4c1d-93e5-a9054ea25982', '5651d426-0b2b-4691-a305-aafcfa308bb8') },
  paladin: { id: 'paladin-oath-of-light', pages: classes('3adfa90a-44f7-40b7-b6a5-2618b1e6586c', 'e3703cc9-f85b-4063-a4dc-007fcaa13bee') },
  ranger: { id: 'ranger-wild-trail', pages: classes('d2fe2dd0-37cc-4cf6-b5dd-3ee78e4ba544', 'b2913da0-763c-4e29-adad-91e87a510e11') },
  sorcerer: { id: 'sorcerer-wild-spark', pages: classes('7389ad9d-a2ed-477a-a84d-2aa380a0ac2b', '8d384f2b-aa0c-4d4e-a851-7cf7e765fd52') },
  artificer: { id: 'artificer-mechanism', pages: classes('fef6a764-55ae-44f6-9c81-6134011abb59', '0f989890-d22a-4c2f-a910-f7d14d5a43d9') },
  // классы только из 2014
  'blood-hunter': { id: 'blood-hunter-blood-oath', pages: classes('6e9eda64-a02c-43c9-996c-16aea09fa468') },
  alchemist: { id: 'alchemist-poison-flask', pages: classes('e5be5eb0-d64b-474d-a3d0-4b2be00055bf') },
  'undying-soul': { id: 'undying-soul-wisp', pages: classes('c8091053-b9e5-4ce4-9b48-e623989d963f') },
}

// presets.ts — TypeScript с импортами без расширений: грузим его тем же Vite, что и сайт
const vite = await createServer({ root: ROOT, configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' })
const { PRESETS } = await vite.ssrLoadModule('/src/dice/design/presets.ts')

const wanted = process.argv.slice(2)
for (const [presetId, set] of Object.entries(SETS)) {
  if (wanted.length && !wanted.includes(presetId)) continue
  const preset = PRESETS.find((p) => p.id === presetId)
  if (!preset) throw new Error(`нет заготовки ${presetId}`)
  const data = preset.make()
  const file = path.join(OUT, `${set.id}.json`)
  // отступ в один пробел — как у остальных файлов в data/dice_sets
  fs.writeFileSync(file, JSON.stringify({ id: set.id, name: data.name, pages: set.pages, data }, null, 1) + '\n')
  console.log(set.id, '←', presetId, `(${data.name})`)
}
await vite.close()
