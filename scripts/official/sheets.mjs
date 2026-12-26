/**
 * Листы чудовищ для официальной кампании: имена из исходника → id, опасность и портрет из бестиария сайта.
 *
 *   node scripts/official/sheets.mjs find <часть имени>   поискать в бестиарии по-русски или по-английски
 *   node scripts/official/sheets.mjs <id кампании>        пересобрать src/tools/quests/official/<id>.sheets.json
 *
 * Имена берутся из foes и fights (`['Гоблин', 4]`), из `sheet: '…'` и из `name: '…'` людей. Если под одним именем
 * несколько листов, берётся лист 2014 года; чтобы выбрать другой, впиши его id в файл — скрипт его сохранит.
 * В прод уходят только GET. Бестиарий запоминается на сутки во временной папке.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const API = 'https://vantage-api-production-0324.up.railway.app/api/creatures'
const DIR = 'src/tools/quests/official'
const CACHE = path.join(os.tmpdir(), 'vantage-creatures.json')

async function creatures() {
  if (fs.existsSync(CACHE) && Date.now() - fs.statSync(CACHE).mtimeMs < 864e5) return JSON.parse(fs.readFileSync(CACHE, 'utf8'))
  const page = async (skip) => {
    for (let i = 0; ; i++) {
      const r = await fetch(`${API}?limit=50&skip=${skip}`)
      if (r.ok) return r.json()
      if (i === 3) throw new Error(`бестиарий: ${r.status}`)
      await new Promise((ok) => setTimeout(ok, 500 * (i + 1)))
    }
  }
  const first = await page(0)
  const out = [...first.items]
  const rest = Array.from({ length: Math.ceil(first.total / 50) - 1 }, (_, i) => (i + 1) * 50)
  const next = async () => {
    while (rest.length) out.push(...(await page(rest.shift())).items)
  }
  await Promise.all([next(), next(), next(), next()])
  const slim = out.map((c) => ({
    id: c.id,
    name: c.name,
    en: c.name_en,
    cr: c.challenge_rating,
    editions: c.editions,
    image: (c.image_gallery ?? []).find((x) => String(x).includes('/media/')),
  }))
  const tmp = `${CACHE}.${process.pid}`
  fs.writeFileSync(tmp, JSON.stringify(slim))
  fs.renameSync(tmp, CACHE)
  return slim
}

const arg = process.argv[2]
if (!arg) {
  console.log('Команды: find <имя>, <id кампании>. Примеры — в начале файла.')
  process.exit(1)
}
const all = await creatures()

if (arg === 'find') {
  const q = process.argv.slice(3).join(' ').toLowerCase()
  for (const c of all.filter((x) => `${x.name} ${x.en ?? ''}`.toLowerCase().includes(q)).slice(0, 40))
    console.log(`${c.name} | ${c.en ?? ''} | ПО ${c.cr} | ${(c.editions ?? []).join(',')} | ${c.id}`)
} else {
  const files = [
    `${DIR}/${arg}.ts`,
    ...(fs.existsSync(`${DIR}/${arg}`)
      ? fs
          .readdirSync(`${DIR}/${arg}`)
          .filter((f) => f.endsWith('.ts'))
          .map((f) => `${DIR}/${arg}/${f}`)
      : []),
  ]
  const src = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n')
  const pick = (re) => [...src.matchAll(re)].map((m) => m[1])
  const must = new Set([...pick(/\[\s*'([^\d'\n][^'\n]*)',\s*(?:\d+|'(?:\d+(?:к\d+)?|=)(?:[+-]\d+)?'),?\s*\]/g), ...pick(/\bsheet: '([^']+)'/g), ...pick(/\bone\('([^']+)'/g)])
  const names = new Set([...must, ...pick(/\bname: '([^']+)'/g)])
  // во встречах имена приходят через короткие помощники: берём все строки файла, лишние отсеет бестиарий
  for (const f of files.filter((x) => x.endsWith('meets.ts'))) for (const m of fs.readFileSync(f, 'utf8').matchAll(/'([А-ЯЁ][^'\n]*)'/g)) names.add(m[1])
  const to = `${DIR}/${arg}.sheets.json`
  const old = fs.existsSync(to) ? JSON.parse(fs.readFileSync(to, 'utf8')) : {}
  const out = {}
  const lost = []
  for (const name of [...names].sort((a, b) => a.localeCompare(b, 'ru'))) {
    const same = all.filter((c) => c.name === name)
    const y14 = same.filter((c) => c.editions?.includes('2014'))
    const c = same.find((x) => x.id === old[name]?.id) ?? y14[0] ?? same[0]
    if (!c) {
      if (must.has(name)) lost.push(name)
      continue
    }
    if (y14.length > 1 && new Set(y14.map((x) => x.cr)).size > 1)
      console.log(`несколько листов «${name}»: ${y14.map((x) => `ПО ${x.cr} ${x.id}`).join('; ')}; взят ${c.id}`)
    out[name] = { id: c.id, cr: c.cr, ...(c.image && { image: c.image }) }
  }
  fs.writeFileSync(to, `${JSON.stringify(out, null, 2)}\n`)
  console.log(`${Object.keys(out).length} листов → ${to}`)
  if (lost.length) {
    console.log(`НЕТ В БЕСТИАРИИ: ${lost.join(', ')}`)
    process.exitCode = 1
  }
}
