/**
 * Мёртвые правила CSS: правила, чей селектор требует класса, который нигде не появляется.
 *
 * Класс живой, если он есть целым словом в исходниках (src, index.html, public), подходит под составное имя в коде
 * (`is-${x}`, 'cw-' + x — по началу и концу), есть в стилях и коде библиотек, в коде сервера или в текстах, которые
 * дают на проверку папками (HTML каталога: у dnd.su свои классы). Сомнение — в пользу живого.
 * Правило мёртвое, когда мертвы все селекторы его списка; в списке с живыми мёртвые только перечисляются.
 * Классы внутри :not() не в счёт, селекторы с :is/:where/:has проверяются лишь по классам снаружи скобок.
 *
 * Запуск: node scripts/pixcheck/deadcss.mjs [--fix] [--extra <папка или файл>]…
 * Без --fix — только список. --fix удаляет правила вместе с опустевшими @media и неиспользуемыми @keyframes;
 * остальной текст файлов не меняется. DEADCSS_LIST=<файл> — записать удалённые селекторы (для проверки на страницах).
 */
import fs from 'node:fs'
import path from 'node:path'
import postcss from 'postcss'

const args = process.argv.slice(2)
const FIX = args.includes('--fix')
const extra = args.flatMap((a, i) => (a === '--extra' ? [args[i + 1]] : []))

function walk(p, ok, out = []) {
  const st = fs.statSync(p, { throwIfNoEntry: false })
  if (!st) return out
  if (st.isFile()) return ok(p) ? (out.push(p), out) : out
  for (const n of fs.readdirSync(p)) if (n !== '.git' && n !== '__pycache__' && !n.startsWith('.venv')) walk(path.join(p, n), ok, out)
  return out
}
const cssFiles = walk('src', (p) => p.endsWith('.css'))
const code = walk('src', (p) => /\.(tsx?|json|svg|html)$/.test(p)).concat(
  walk('public', (p) => /\.(html|js|json|svg)$/.test(p)),
  ['index.html'],
)
const libs = ['leaflet', '@3d-dice', 'prosemirror-view', 'prosemirror-tables', 'prosemirror-gapcursor', '@tiptap', 'pdfjs-dist', 'epubjs', 'foliate-js']
  .map((l) => path.join('node_modules', l))
  .flatMap((p) => walk(p, (f) => /\.(css|m?js)$/.test(f) && !/\.min\./.test(f)))
const texts = extra.flatMap((p) => walk(p, (f) => /\.(py|json|html|md|txt|tsx?|m?js)$/.test(f)))

const words = new Set()
const addWords = (s) => {
  for (const m of s.matchAll(/[A-Za-z_][\w-]*/g)) words.add(m[0])
}
/** составные имена: [начало, конец] вокруг ${…} или сложения строк */
const parts = []
for (const f of code) {
  const s = fs.readFileSync(f, 'utf8')
  addWords(s)
  // `…foo-${x}-bar…`: куски, прилегающие к подстановке без пробела
  for (const m of s.matchAll(/([\w-]*)\$\{/g)) if (m[1]) parts.push([m[1], ''])
  for (const m of s.matchAll(/\}([\w-]+)/g)) if (/^[-_]/.test(m[1])) parts.push(['', m[1]])
  for (const m of s.matchAll(/([\w-]+[-_])['"`]\s*\+/g)) parts.push([m[1], ''])
  for (const m of s.matchAll(/\+\s*['"`]([-_][\w-]+)/g)) parts.push(['', m[1]])
}
for (const f of [...libs, ...texts]) addWords(fs.readFileSync(f, 'utf8'))
const prefixes = [...new Set(parts.map((p) => p[0]).filter((p) => p.length >= 2))]
const suffixes = [...new Set(parts.map((p) => p[1]).filter((p) => p.length >= 3))]
const alive = (c) => words.has(c) || prefixes.some((p) => c.startsWith(p)) || suffixes.some((s) => c.endsWith(s))

/** Классы, без которых селектор не совпадёт: вне скобок псевдоклассов */
function required(sel) {
  let out = ''
  let depth = 0
  for (let i = 0; i < sel.length; i++) {
    if (sel[i] === '\\') return null // экранированное имя — не разбираем
    if (sel[i] === '(' || sel[i] === '[') depth++
    else if (sel[i] === ')' || sel[i] === ']') depth--
    else if (!depth) out += sel[i]
  }
  return [...out.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1])
}
const deadClass = (sel) => required(sel)?.find((c) => !alive(c)) ?? null

let rules = 0
let mixed = 0
const removed = []
const classes = new Map()
const sheets = cssFiles.map((f) => ({ f, src: fs.readFileSync(f, 'utf8') })).map((x) => ({ ...x, root: postcss.parse(x.src, { from: x.f }), cut: [] }))
for (const sh of sheets) {
  sh.root.walkRules((r) => {
    if (r.parent.type === 'atrule' && /keyframes$/.test(r.parent.name)) return
    rules++
    const sels = r.selectors
    const dead = sels.map(deadClass)
    if (dead.every(Boolean)) {
      sh.cut.push(r)
      removed.push(...sels)
      for (const c of new Set(dead)) classes.set(c, (classes.get(c) ?? 0) + 1)
    } else if (dead.some(Boolean)) {
      mixed++
      if (!FIX) console.log(`  в списке с живыми: ${sh.f}:${r.source.start.line} ${sels.filter((_, i) => dead[i]).join(', ')}`)
    }
  })
}

/** Вырезать куски [начало, конец] из текста; правило, занимавшее строки целиком, уходит со строками */
function cutSpans(src, spans) {
  const eol = src.includes('\r\n') ? '\r\n' : '\n'
  let out = src
  for (const [a0, b0] of spans.sort((x, y) => y[0] - x[0])) {
    let a = a0
    let b = b0
    while (a > 0 && /[ \t]/.test(out[a - 1])) a--
    while (b < out.length && /[ \t]/.test(out[b])) b++
    if ((a === 0 || out[a - 1] === '\n') && (b >= out.length || out.startsWith(eol, b))) {
      b = Math.min(out.length, b + eol.length)
      // двойная пустая строка на месте вырезанного не остаётся
      if ((a === 0 || out.slice(0, a).endsWith(eol + eol)) && out.startsWith(eol, b)) b += eol.length
    } else {
      a = a0
      b = b0
    }
    out = out.slice(0, a) + out.slice(b)
  }
  // вырезан конец файла — пустая строка перед ним тоже не нужна
  if (!src.endsWith(eol + eol)) while (out.endsWith(eol + eol)) out = out.slice(0, -eol.length)
  return out
}
/** Что вырезать: сами узлы, опустевшие обёртки (@media…) и комментарии, под которыми не осталось ни одного узла */
function spansOf(root, cut) {
  const spans = []
  const gone = (n) =>
    cut.has(n) || (n.type === 'atrule' && !!n.nodes?.some((c) => c.type !== 'comment') && n.nodes.every((c) => c.type === 'comment' || gone(c)))
  const span = (n) => spans.push([n.source.start.offset, n.source.end.offset])
  const collect = (node, top) => {
    let heads = [] // комментарии подряд над группой узлов
    let group = []
    const flush = () => {
      if (group.length && group.every(gone)) heads.forEach(span)
      heads = []
      group = []
    }
    node.nodes.forEach((n, i) => {
      if (n.type === 'comment') {
        // комментарий в конце строки правила — не заголовок
        const prev = node.nodes[i - 1]
        if (prev && prev.source.end.line === n.source.start.line) return gone(prev) && span(n)
        if (group.length) flush()
        if (!(top && i === 0)) heads = [n] // шапка файла остаётся; из нескольких подряд заголовок группы — последний
        return
      }
      group.push(n)
      if (gone(n)) span(n)
      else if (n.type === 'atrule' && n.nodes && !/keyframes$/.test(n.name)) collect(n, false)
    })
    flush()
  }
  collect(root, true)
  return spans
}

for (const sh of sheets) sh.out = sh.cut.length ? cutSpans(sh.src, spansOf(sh.root, new Set(sh.cut))) : sh.src
// анимации, которые после этого никто не зовёт: ни стили, ни код
const used = new Set()
for (const sh of sheets) {
  sh.root = postcss.parse(sh.out, { from: sh.f })
  sh.root.walkDecls((d) => {
    for (const m of d.value.matchAll(/[A-Za-z_][\w-]*/g)) used.add(m[0])
  })
}
const frames = []
let lines = 0
for (const sh of sheets) {
  const dead = new Set()
  sh.root.walkAtRules(/keyframes$/, (r) => {
    if (!used.has(r.params) && !alive(r.params)) dead.add(r)
  })
  if (dead.size) {
    frames.push(...[...dead].map((r) => r.params))
    sh.out = cutSpans(sh.out, spansOf(sh.root, dead))
  }
  if (sh.out === sh.src) continue
  const gone = sh.src.split('\n').length - sh.out.split('\n').length
  lines += gone
  console.log(
    `${sh.f}: правил ${sh.cut.length}${dead.size ? `, анимаций ${dead.size}` : ''}, строк ${gone}${/\S/.test(sh.out.replace(/\/\*[\s\S]*?\*\//g, '')) ? '' : ' — ФАЙЛ ПУСТ'}`,
  )
  if (FIX) fs.writeFileSync(sh.f, sh.out)
}
console.log(`\nправил ${rules}, мёртвых ${sheets.reduce((s, x) => s + x.cut.length, 0)} (строк ${lines}), в списках с живыми ${mixed}`)
console.log('анимации:', frames.join(' '))
console.log(
  [...classes]
    .sort((a, b) => b[1] - a[1])
    .map(([c, n]) => `${c}×${n}`)
    .join(' '),
)
if (process.env.DEADCSS_LIST) fs.writeFileSync(process.env.DEADCSS_LIST, JSON.stringify([...new Set(removed)], null, 1))
