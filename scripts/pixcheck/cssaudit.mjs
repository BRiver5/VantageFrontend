/**
 * Опись литералов в CSS: что совпадает с токенами styles/tokens.css, что близко, что своё (план, задача 5.0).
 *
 * Запуск: node scripts/pixcheck/cssaudit.mjs            — итоги и таблица по файлам (markdown)
 *         node scripts/pixcheck/cssaudit.mjs --count    — одна строка со счётчиками: для журнала плана, расти не должны
 *         node scripts/pixcheck/cssaudit.mjs <файл.css> — каждый литерал файла: строка, свойство, чем заменить
 *         node scripts/pixcheck/cssaudit.mjs --json     — всё целиком
 *
 * «Равен» — тот же пиксель: тот же RGB (и канал для полупрозрачных). «Канал» — цвет токена, но полупрозрачный, а канала
 * `--…-rgb` у токена нет: завести канал — и тот же пиксель. «Ч/б» — чистые чёрный и белый (тени, блики): при смене
 * палитры они остаются, менять их на токен незачем. «Близок» — расстояние в OKLab до 0,02:
 * глазом почти не видно, но пиксель другой. Не считаются: печать (мм и чёрное по белому), маски (там цвет — это
 * прозрачность), содержимое url(…), сами tokens.css.
 */
import fs from 'node:fs'
import path from 'node:path'
import postcss from 'postcss'

const TOKENS = 'src/styles/tokens.css'
const NEAR = 0.02
const walk = (d) =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = `${d}/${e.name}`
    return e.isDirectory() ? walk(p) : p.endsWith('.css') ? [p] : []
  })

/* ---------- токены ---------- */
const raw = {}
postcss.parse(fs.readFileSync(TOKENS, 'utf8')).walkDecls(/^--/, (d) => (raw[d.prop] = d.value))
const hexRgb = (h) => {
  const s = h.length < 6 ? [...h.slice(1)].map((c) => c + c).join('') : h.slice(1)
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)).concat(s.length === 8 ? parseInt(s.slice(6), 16) / 255 : 1)
}
const colors = [] // непрозрачные: [имя, rgb]
const channels = [] // каналы для полупрозрачных
for (const [k, v] of Object.entries(raw)) {
  if (/^#[0-9a-f]{3,8}$/i.test(v)) colors.push([k, hexRgb(v).slice(0, 3)])
  else if (/^\d+ \d+ \d+/.test(v)) channels.push([k, v.split(' ').slice(0, 3).map(Number)])
}
const scale = (re) => Object.entries(raw).flatMap(([k, v]) => (re.test(k) && /^[\d.]+(px|s)?$/.test(v) ? [[k, v]] : []))
const radii = scale(/^--radius/)
const layers = scale(/^--z-/)
const durs = scale(/^--dur/)
const spaces = scale(/^--space/)

const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
function oklab([r, g, b]) {
  ;[r, g, b] = [lin(r), lin(g), lin(b)]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
const dist = (a, b) => Math.hypot(...oklab(a).map((x, i) => x - oklab(b)[i]))
function matchColor(rgb, alpha) {
  const set = alpha < 1 ? channels : colors.concat(channels.map(([k, v]) => [k, v]))
  const same = set.find(([, t]) => t.every((x, i) => x === rgb[i]))
  if (same) return [/black|white/.test(same[0]) ? 'ч/б' : 'равен', same[0]]
  const noChannel = alpha < 1 && colors.find(([, t]) => t.every((x, i) => x === rgb[i]))
  if (noChannel) return ['канал', noChannel[0]]
  const [name, d] = set.map(([k, t]) => [k, dist(rgb, t)]).sort((a, b) => a[1] - b[1])[0]
  return d <= NEAR ? ['близок', name] : ['свой', '']
}
const matchScale = (set, v) => {
  const hit = set.find(([, t]) => t === v)
  return hit ? ['равен', hit[0]] : ['свой', '']
}

/* ---------- литералы одного файла ---------- */
const KINDS = ['hex', 'rgba', 'radius', 'z', 'dur', 'space', 'shadow', 'font']
function audit(file) {
  const src = fs.readFileSync(file, 'utf8')
  const root = postcss.parse(src, { from: file })
  const out = { file, lines: src.split('\n').length, rules: 0, media: [], items: [], own: 0, important: 0 }
  root.walkRules((r) => void (r.parent.name?.endsWith('keyframes') || out.rules++))
  root.walkAtRules('media', (a) => out.media.push(a.params.replace(/\s+/g, ' ')))
  const add = (d, kind, value, [state, token]) =>
    out.items.push({ line: d.source.start.line, prop: d.prop, kind, value, state, token, local: d.prop.startsWith('--') })
  root.walkDecls((d) => {
    if (d.important) out.important++
    if (d.prop.startsWith('--')) out.own++
    const v = d.value.replace(/url\([^)]*\)/g, '')
    if (!/mask/.test(d.prop)) {
      for (const m of v.matchAll(/#[0-9a-f]{3,8}\b/gi)) {
        const [r, g, b, a] = hexRgb(m[0])
        add(d, 'hex', m[0].toLowerCase(), matchColor([r, g, b], a))
      }
      for (const m of v.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)/g)) {
        const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : Number(m[4])
        add(d, 'rgba', m[0].replace(/\s+/g, ' '), matchColor([m[1], m[2], m[3]].map(Number), a))
      }
    }
    if (/^border(-\w+)*-radius$/.test(d.prop)) for (const m of v.matchAll(/(?<![\w.-])[\d.]+px/g)) add(d, 'radius', m[0], matchScale(radii, m[0]))
    if (d.prop === 'z-index' && /^-?\d+$/.test(v)) add(d, 'z', v, matchScale(layers, v))
    if (/^(transition|animation)/.test(d.prop))
      for (const m of v.matchAll(/(?<![\w.-])(\d*\.?\d+)(ms|s)\b/g)) {
        const s = Number(m[1]) / (m[2] === 'ms' ? 1000 : 1)
        if (s) add(d, 'dur', m[0], matchScale(durs, `${s}s`))
      }
    if (/^(padding|margin|gap|row-gap|column-gap)/.test(d.prop))
      for (const m of v.matchAll(/(?<![\w.-])[\d.]+px/g)) add(d, 'space', m[0], matchScale(spaces, m[0]))
    if (d.prop === 'box-shadow' && v !== 'none' && !/^var\([^)]*\)$/.test(v)) add(d, 'shadow', v.replace(/\s+/g, ' '), ['свой', ''])
    if (d.prop === 'font-size' && /[\d.]+(px|rem|em)/.test(v)) add(d, 'font', v, ['свой', ''])
  })
  return out
}

const args = process.argv.slice(2)
const one = args.find((a) => a.endsWith('.css'))
const files = (one ? [path.posix.normalize(one.replace(/\\/g, '/'))] : walk('src').sort()).filter((f) => f !== TOKENS && (one || !f.startsWith('src/print/')))
const res = files.map(audit)
const n = (items, kind, state) => items.filter((i) => i.kind === kind && (!state || i.state === state)).length
const all = res.flatMap((r) => r.items)

if (args.includes('--json')) console.log(JSON.stringify(res))
else if (one) for (const i of res[0].items) console.log(`${i.line}\t${i.kind}\t${i.state}\t${i.token}\t${i.prop}: ${i.value}`)
else {
  const line = `hex ${n(all, 'hex')}, rgba ${n(all, 'rgba')}, радиусы ${n(all, 'radius')}, z-index ${n(all, 'z')}, длительности ${n(all, 'dur')}`
  if (args.includes('--count')) console.log(line)
  else {
    console.log(`Файлов ${res.length}. Литералы: ${line}\n`)
    console.log('| Вид | всего | равен токену | нужен канал | ч/б | близок | свой |\n|---|---|---|---|---|---|---|')
    for (const k of KINDS)
      console.log(
        `| ${k} | ${n(all, k)} | ${n(all, k, 'равен')} | ${n(all, k, 'канал')} | ${n(all, k, 'ч/б')} | ${n(all, k, 'близок')} | ${n(all, k, 'свой')} |`,
      )
    console.log(
      '\n| Файл | строк | цвета: равны + канал / ч/б / близки / свои | радиусы равны / свои | z-index | свои переменные | !important | @media |\n|---|---|---|---|---|---|---|---|',
    )
    for (const r of res) {
      const c = (s) => n(r.items, 'hex', s) + n(r.items, 'rgba', s)
      console.log(
        `| \`${r.file.replace(/^src\/(styles\/)?/, '')}\` | ${r.lines} | ${c('равен') + c('канал')} / ${c('ч/б')} / ${c('близок')} / ${c('свой')} | ${n(r.items, 'radius', 'равен')} / ${n(r.items, 'radius', 'свой')} | ${n(r.items, 'z')} | ${r.own} | ${r.important} | ${r.media.length} |`,
      )
    }
  }
}
