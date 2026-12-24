/**
 * Сторож наслоения стилей. Запускать из корня VantageFrontend или его worktree.
 *
 *   node <путь>/styles.mjs check [база]   новые строки CSS и TSX против базы (по умолчанию HEAD, вместе с незакоммиченным).
 *                                         Ошибки — код 1; замечания только печатаются.
 *   node <путь>/styles.mjs where <имя>    где описан класс (.card-name) или префикс (card-): файл, слой, строка, свойства
 *   node <путь>/styles.mjs color <цвет>   токены, равные цвету или близкие к нему (#c49a3c, "196 154 60")
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const ROOT = process.cwd()
if (!fs.existsSync(path.join(ROOT, 'src/styles/tokens.css'))) {
  console.error('Запусти из корня VantageFrontend (нет src/styles/tokens.css)')
  process.exit(2)
}
const postcss = createRequire(path.join(ROOT, 'package.json'))('postcss')
const [mode = 'check', arg] = process.argv.slice(2)

const BREAKPOINTS = new Set([360, 480, 560, 640, 760, 900, 1000, 1100, 1180, 1280, 1440])
const TOKENS = 'src/styles/tokens.css'
const PALETTE = new Set([TOKENS, 'src/styles/ui/skins.css'])
const SKIP = /^src\/(print|dev)\/|^src\/styles\/print\.css$/
const LOOK = /^(color|background(-color|-image)?|border(-(top|right|bottom|left))?(-color|-style)?|border-radius|box-shadow|font-family|font|fill|stroke)$/

/* ---------- все правила ---------- */
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]))
const layers = {}
for (const m of fs.readFileSync('src/index.css', 'utf8').matchAll(/@import '\.\/(.+?)'(?: layer\((\w+)\))?/g)) layers[`src/${m[1]}`] = m[2] ?? 'без слоя'

/** порядок каскада: сначала победитель (слой, порядок импорта, строка) */
const RANK = ['legacy', 'components', 'utilities', 'без слоя']
const ORDER = Object.keys(layers)
const wins = (a, b) => RANK.indexOf(b.layer) - RANK.indexOf(a.layer) || ORDER.indexOf(b.file) - ORDER.indexOf(a.file) || b.line - a.line

const context = (node) => {
  const out = []
  for (let p = node.parent; p && p.type !== 'root'; p = p.parent) if (p.type === 'atrule') out.unshift(`@${p.name} ${p.params}`)
  return out.join(' ')
}
const decls = []
const parsed = {}
for (const file of walk('src').filter((f) => f.endsWith('.css'))) {
  const root = (parsed[file] = postcss.parse(fs.readFileSync(file, 'utf8'), { from: file }))
  root.walkDecls((d) => {
    const rule = d.parent
    if (rule?.type !== 'rule' || /keyframes/.test(rule.parent?.name ?? '')) return
    const ctx = context(rule)
    for (const s of rule.selectors) decls.push({ file, layer: layers[file] ?? 'не подключён', line: d.source.start.line, ruleLine: rule.source.start.line, ctx, sel: s.replace(/\s+/g, ' ').trim(), prop: d.prop, value: d.value, rule })
  })
}

/* ---------- токены ---------- */
const rgbOf = (s) => {
  const h = /^#([0-9a-f]{3,8})$/i.exec(s.trim())?.[1]
  if (h) {
    const f = h.length < 6 ? [...h].map((c) => c + c).join('') : h
    return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16))
  }
  const n = s.match(/[\d.]+/g)?.map(Number)
  return n && n.length >= 3 ? n.slice(0, 3) : null
}
const tokens = []
parsed[TOKENS].walkDecls(/^--/, (d) => {
  if (/^(#[0-9a-f]{3,8}|\d+ \d+ \d+)$/i.test(d.value)) tokens.push({ name: d.prop, rgb: rgbOf(d.value) })
})
const nearest = (rgb, max) =>
  tokens
    .map((t) => ({ ...t, d: Math.hypot(...t.rgb.map((v, i) => v - rgb[i])) }))
    .filter((t) => t.d <= max)
    .sort((a, b) => a.d - b.d)

/* ---------- color ---------- */
if (mode === 'color') {
  const rgb = rgbOf(arg ?? '')
  if (!rgb) throw new Error('цвет: #c49a3c или "196 154 60"')
  const hits = nearest(rgb, 30).slice(0, 8)
  for (const t of hits) console.log(`${t.d === 0 ? 'равен  ' : `Δ ${t.d.toFixed(0).padStart(2)}   `} ${t.name.padEnd(24)} ${t.rgb.join(' ')}`)
  if (!hits.length) console.log('близких токенов нет')
  process.exit(0)
}

/* ---------- where ---------- */
if (mode === 'where') {
  const name = (arg ?? '').replace(/^\./, '')
  if (!name) throw new Error('where <класс или префикс->')
  const re = new RegExp(`\\.${name.replace(/[^\w-]/g, '')}${name.endsWith('-') ? '[\\w-]*' : '(?![\\w-])'}`)
  const rules = new Map()
  for (const d of decls) {
    if (!re.test(d.sel)) continue
    const k = `${d.file}:${d.ruleLine}`
    const r = rules.get(k) ?? rules.set(k, { ...d, sels: new Set(), props: new Set() }).get(k)
    r.sels.add(d.sel)
    r.props.add(d.prop)
  }
  const list = [...rules.values()]
  const LIMIT = 80
  for (const r of list.slice(0, LIMIT)) console.log(`${r.file}:${r.ruleLine} [${r.layer}] ${[...r.sels].slice(0, 2).join(', ')}${r.ctx ? `  ${r.ctx}` : ''}  { ${[...r.props].join(', ')} }`)
  if (list.length > LIMIT) console.log(`… ещё ${list.length - LIMIT} правил — уточни имя`)
  const files = {}
  for (const r of list) files[r.file] = (files[r.file] ?? 0) + 1
  console.log(list.length ? `\nправил ${list.length}: ${Object.entries(files).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f} ${n}`).join(', ')}` : 'не описан: имя свободно')
  process.exit(0)
}
if (mode !== 'check') throw new Error('режимы: check, where, color')

/* ---------- check: какие строки новые ---------- */
const base = arg ?? 'HEAD'
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'ignore'] })
const added = {}
let cur
for (const l of git('-c', 'core.quotepath=off', 'diff', '-U0', '--no-color', '--no-ext-diff', '--src-prefix=a/', '--dst-prefix=b/', base, '--', 'src').split('\n')) {
  if (l.startsWith('+++ ')) cur = l.startsWith('+++ b/') ? l.slice(6).trim() : null
  const h = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(l)
  if (h && cur) for (let i = 0; i < Number(h[2] ?? 1); i++) (added[cur] ??= new Set()).add(Number(h[1]) + i)
}
for (const f of git('ls-files', '--others', '--exclude-standard', 'src').split('\n').filter((f) => /\.(css|tsx)$/.test(f)))
  added[f] = new Set(fs.readFileSync(f, 'utf8').split('\n').map((_, i) => i + 1))
const isNew = (file, line) => added[file]?.has(line)

const errors = new Set()
const notes = new Set()
const at = (d) => `${d.file}:${d.line}`

/** чей это класс: файл, где у него больше всего правил, не считая новых строк */
const owners = {}
const lastClass = (sel) => /\.([a-z][\w-]*)/i.exec(sel.split(/[\s>+~]+/).pop() ?? '')?.[1]
for (const d of decls) {
  const c = lastClass(d.sel)
  if (c && !isNew(d.file, d.line)) ((owners[c] ??= {})[d.file] ??= new Set()).add(d.ruleLine)
}
const byKey = new Map()
for (const d of decls) {
  const k = `${d.ctx}|${d.sel}|${d.prop}`
  if (byKey.has(k)) byKey.get(k).push(d)
  else byKey.set(k, [d])
}

for (const d of decls) {
  if (!isNew(d.file, d.line) || SKIP.test(d.file)) continue
  const { sel, prop, value } = d
  if (d.layer === 'не подключён' && !/leaflet/.test(d.file)) errors.add(`${d.file}: файл не подключён в src/index.css`)

  // то же свойство того же селектора уже задано в другом правиле
  if (!prop.startsWith('--')) {
    const others = byKey.get(`${d.ctx}|${sel}|${prop}`).filter((o) => o.rule !== d.rule)
    const old = others.filter((o) => !isNew(o.file, o.line))
    const twin = (old.length ? old : others.filter((o) => wins(d, o) >= 0)).sort(wins)[0]
    if (twin) errors.add(`${at(d)} наслоение: «${sel}» { ${prop} } уже задано, действует ${at(twin)}${old.length > 1 ? ` (всего мест: ${old.length})` : ''} — правь там`)
  }
  // класс живёт в другом файле
  const c = lastClass(sel)
  const own = c && !/^(ui|is|has)-/.test(c) && owners[c] && Object.entries(owners[c]).sort((a, b) => b[1].size - a[1].size)
  if (own && !owners[c][d.file]) notes.add(`${d.file}:${d.ruleLine} .${c} описан в ${own[0][0]} — новое правило скорее всего туда же`)
  // вид контролов — только кит и шкурки
  const last = sel.split(/[\s>+~]+/).pop() ?? ''
  if (LOOK.test(prop) && !/^(none|0|transparent|inherit)$/.test(value) && d.file !== 'src/styles/ui/kit.css' && !PALETTE.has(d.file)) {
    if (/\.ui-/.test(last)) errors.add(`${at(d)} «${sel}» перекрашивает кит (${prop}) — возьми variant, tone или шкурку; здесь только раскладка`)
    else if (/^(button|input|select|textarea)\b/.test(last)) errors.add(`${at(d)} «${sel}» оформляет контрол через родителя (${prop}) — возьми компонент из src/ui/kit`)
  }
  if (d.important ?? d.rule.nodes.some((n) => n.prop === prop && n.important)) errors.add(`${at(d)} !important: у важных правил порядок слоёв обратный`)
  if (prop === 'border-radius' && /[1-9]\d*(\.\d+)?(px|rem)/.test(value)) errors.add(`${at(d)} скругление числом (${value}) — var(--radius-*), у контролов углы прямые`)
  if (prop === 'z-index' && Number(value) >= 20) notes.add(`${at(d)} z-index ${value}: поверх страницы — var(--z-*); число годится только внутри своего блока`)
  // цвет мимо токенов
  if (!PALETTE.has(d.file) && !/mask|content/.test(prop))
    for (const lit of value.replace(/url\([^)]*\)/g, '').match(/#[0-9a-f]{3,8}\b|(?:rgba?|hsla?)\(\s*[\d.][^)]*\)/gi) ?? []) {
      const rgb = /^hsl/i.test(lit) ? null : rgbOf(lit)
      if (rgb && (rgb.every((v) => v === 0) || rgb.every((v) => v === 255))) continue
      const near = rgb && nearest(rgb, 12)[0]
      const hint = near ? `${near.d === 0 ? 'равен' : 'близок к'} ${near.name}` : 'похожего токена нет'
      if (prop.startsWith('--')) notes.add(`${at(d)} своя краска ${prop}: ${lit} (${hint}) — допустимо только для материала раздела`)
      else errors.add(`${at(d)} цвет ${lit} мимо токенов (${hint})`)
    }
}
for (const [file, root] of Object.entries(parsed)) {
  if (SKIP.test(file)) continue
  root.walkAtRules('media', (m) => {
    if (!isNew(file, m.source.start.line)) return
    for (const w of m.params.matchAll(/max-width:\s*(\d+)px/g)) if (!BREAKPOINTS.has(Number(w[1]))) errors.add(`${file}:${m.source.start.line} точка перелома ${w[1]} — только ${[...BREAKPOINTS].join(', ')}`)
  })
  if (layers[file] === 'legacy') {
    const fresh = new Set()
    root.walkRules((r) => { if (isNew(file, r.source.start.line)) fresh.add(r.source.start.line) })
    if (fresh.size) notes.add(`${file}: новых правил в слое legacy — ${fresh.size}. Новому блоку место в styles/components/, legacy проигрывает киту`)
  }
}
for (const [file, lines] of Object.entries(added)) {
  if (!file.endsWith('.tsx') || SKIP.test(file) || file.startsWith('src/ui/') || !fs.existsSync(file)) continue
  fs.readFileSync(file, 'utf8').split('\n').forEach((l, i) => {
    if (!lines.has(i + 1)) return
    const where = `${file}:${i + 1}`
    if (/<select[\s>]/.test(l)) errors.add(`${where} системный <select> — Select из src/ui/kit`)
    if (/<(button|textarea)[\s>]|<input[\s>]/.test(l)) notes.add(`${where} голый контрол — компонент из src/ui/kit, если это не карточка или строка списка`)
    if (/style=\{\{[^}]*(color|background|border|boxShadow|fontFamily)\w*:\s*['"`](?!var\()/.test(l)) errors.add(`${where} вид в style={{…}} — класс и токены; в style только вычисляемое`)
  })
}

const show = (title, set) => {
  if (!set.size) return
  console.log(`${title}: ${set.size}`)
  for (const m of [...set].slice(0, 60)) console.log(`  ${m}`)
  if (set.size > 60) console.log(`  … ещё ${set.size - 60}`)
}
show('ОШИБКИ', errors)
show('Замечания', notes)
console.log(`styles: файлов с правками ${Object.keys(added).length}, ошибок ${errors.size}, замечаний ${notes.size}`)
process.exit(errors.size ? 1 : 0)
