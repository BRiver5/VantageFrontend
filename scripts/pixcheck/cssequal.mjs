/**
 * Замена литералов на токены без изменения вида: стили до и после одинаковы, если подставить вместо
 * токенов их значения. Сверяется каждое объявление каждого правила, по порядку.
 *
 * Запуск: node scripts/pixcheck/cssequal.mjs [ветка или коммит, по умолчанию HEAD]
 * NEAR=0.02 — допуск по цвету (OKLab): для сведения почти одинаковых цветов; остальное должно совпасть точно.
 * Печатает расхождения и имена токенов, которые где-то переопределены ниже :root: внутри такого блока
 * var(--имя) даёт другой цвет, и подставлять его там нельзя.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import postcss from 'postcss'

const REF = process.argv[2] ?? 'HEAD'
const TOKENS = 'src/styles/tokens.css'
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1e9 })
const before = git('ls-tree', '-r', '--name-only', REF, 'src')
  .split('\n')
  .filter((f) => f.endsWith('.css'))
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]))
const after = walk('src').filter((f) => f.endsWith('.css'))

const hex = (h) => {
  const s = h.length < 6 ? [...h.slice(1)].map((c) => c + c).join('') : h.slice(1)
  return `rgb(${[0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)).join(' ')} / ${s.length === 8 ? parseInt(s.slice(6), 16) / 255 : 1})`
}
/** Палитра файла: правило `:root { --…: …; }` только из переменных. Само правило в сверке пропускается, значения подставляются. */
const isPalette = (n) => n.type === 'rule' && n.selector === ':root' && n.nodes.every((d) => d.type === 'comment' || d.prop?.startsWith('--'))
function reader(css, sheets) {
  const raw = {}
  postcss.parse(css).walkDecls(/^--/, (d) => (raw[d.prop] = d.value))
  for (const s of sheets) postcss.parse(s).each((n) => void (isPalette(n) && n.walkDecls((d) => void (raw[d.prop] = d.value))))
  const expand = (v) => {
    for (let i = 0; i < 9; i++) {
      const next = v.replace(/var\((--[\w-]+)\)/g, (all, n) => raw[n] ?? all)
      if (next === v) break
      v = next
    }
    return v
      .replace(/#[0-9a-f]{3,8}\b/gi, hex)
      .replace(
        /rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*([\d.]+)(%?)\s*)?\)/g,
        (_, r, g, b, a, p) => `rgb(${r} ${g} ${b} / ${a === undefined ? 1 : p ? a / 100 : Number(a)})`,
      )
      .replace(/\s+/g, ' ')
  }
  return { raw, expand }
}
const rest = (list) => list.filter((f) => f !== TOKENS)
const old = reader(
  git('show', `${REF}:${TOKENS}`),
  rest(before).map((f) => git('show', `${REF}:${f}`)),
)
const now = reader(
  fs.readFileSync(TOKENS, 'utf8'),
  rest(after).map((f) => fs.readFileSync(f, 'utf8')),
)
let bad = 0
/** Тот же текст, а цвета отличаются не больше допуска. Прозрачность — точно */
const NEAR = Number(process.env.NEAR ?? 0)
let near = 0
let worst = 0
const COLOR = /rgb\((\d+) (\d+) (\d+) \//g
const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
function oklab(rgb) {
  const [r, g, b] = rgb.map(lin)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
function isNear(a, b) {
  if (!NEAR || !a || !b || a.replace(COLOR, 'rgb(') !== b.replace(COLOR, 'rgb(')) return false
  const [x, y] = [a, b].map((t) => [...t.matchAll(COLOR)].map((m) => oklab(m.slice(1, 4).map(Number))))
  const d = Math.max(...x.map((c, i) => Math.hypot(...c.map((v, k) => v - y[i][k]))))
  if (d > NEAR) return false
  near++
  worst = Math.max(worst, d)
  return true
}
const fail = (s) => {
  if (bad++ < 40) console.log(s)
}
for (const [k, v] of Object.entries(old.raw)) if (old.expand(v) !== now.expand(now.raw[k] ?? '')) fail(`токен ${k}: ${v} → ${now.raw[k]}`)

function decls(css, { expand }) {
  const out = []
  postcss.parse(css).walk((n) => {
    if (isPalette(n) || (n.type === 'decl' && isPalette(n.parent))) return
    if (n.type === 'decl')
      out.push([
        `${n.parent.selector ?? n.parent.name} { ${n.prop}: ${expand(n.value)}${n.important ? ' !important' : ''} }`.replace(/\s+/g, ' '),
        n.source.start.line,
      ])
    else if (n.type === 'rule' || n.type === 'atrule')
      out.push([`${n.type === 'rule' ? n.selector : `@${n.name} ${n.params}`}`.replace(/\s+/g, ' '), n.source.start.line])
  })
  return out
}
let total = 0
for (const f of new Set([...before, ...after])) {
  if (f === TOKENS) continue
  if (!before.includes(f) || !after.includes(f)) fail(`${f}: файл ${after.includes(f) ? 'новый' : 'удалён'}`)
  else {
    const [a, b] = [decls(git('show', `${REF}:${f}`), old), decls(fs.readFileSync(f, 'utf8'), now)]
    total += b.length
    for (let i = 0; i < Math.max(a.length, b.length); i++)
      if (a[i]?.[0] !== b[i]?.[0] && !isNear(a[i]?.[0], b[i]?.[0])) {
        fail(`${f}:${b[i]?.[1]}\n  было  ${a[i]?.[0]}\n  стало ${b[i]?.[0]}`)
        if (a.length !== b.length) break
      }
  }
}
const shadow = new Map()
for (const f of after)
  if (f !== TOKENS)
    postcss.parse(fs.readFileSync(f, 'utf8')).walkDecls(/^--/, (d) => {
      if (d.prop in now.raw && !isPalette(d.parent)) shadow.set(d.prop, [...(shadow.get(d.prop) ?? []), `${f.slice(4)}:${d.source.start.line}`])
    })
console.log(`сверено ${total}, расхождений ${bad}${NEAR ? `, близких ${near}, наибольшее расстояние ${worst.toFixed(4)}` : ''}`)
for (const [k, v] of shadow) console.log(`переопределён ${k}: ${v.join(', ')}`)
process.exit(bad ? 1 : 0)
