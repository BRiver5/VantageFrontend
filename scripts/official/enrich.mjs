/**
 * Добавки к акту: текст вслух, разговоры, решения, тактика, рисунки и страницы книги из простого текстового файла.
 *
 *   node scripts/official/enrich.mjs <id кампании> <акт> <добавки.txt> <папка книги> [коммит]
 *
 * Акт всегда берётся из коммита (по умолчанию HEAD) и переписывается целиком: правь файл добавок и запускай снова.
 * Уже закоммиченный подробный акт обогащать второй раз нельзя, укажи коммит до добавок. Потом прогони prettier.
 * Вместо номера акта можно назвать файл рядом (maps, spring): в нём сценой считается и общий план `export const имя = [комнаты]`,
 * а для withSeason(план, { K1: {…} }) комната без записи сезона её получит.
 * Формат добавок описан в src/tools/quests/official/README.md.
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import ts from 'typescript'
import MS from 'magic-string'

const [id, act, overlay, book, base = 'HEAD'] = process.argv.slice(2)
if (!book) throw new Error('Нужны: id кампании, акт, файл добавок, папка книги')
const rel = `src/tools/quests/official/${id}/${/^\d+$/.test(act) ? `act${act}` : act}.ts`
const src = execFileSync('git', ['show', `${base}:${rel}`], { encoding: 'utf8', maxBuffer: 1e8 }).replace(/\r\n/g, '\n')
const pg = (p) => {
  const f = path.join(book, `p${String(p).padStart(3, '0')}.txt`)
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''
}
// разбор добавок
const scenes = new Map()
let sc, cur
for (const [ln, raw] of fs.readFileSync(overlay, 'utf8').split(/\r?\n/).entries()) {
  const l = raw.trimEnd()
  if (!l || l.startsWith('//')) continue
  let m
  if ((m = /^@(\S+)(?: (\d+)(?:-(\d+))?)?$/.exec(l))) {
    sc = { rooms: [], page: +m[2] || 0, to: +(m[3] ?? m[2]) || 0, R: [], T: [], I: [], A: [], F: [], P: [], X: [], more: [], G: [] }
    cur = sc
    scenes.set(m[1], sc)
    continue
  }
  if ((m = /^#(=)?(.+?)(?: (\d+))?$/.exec(l))) {
    cur = { key: m[2], byName: !!m[1], page: +m[3] || 0, R: [], T: [], I: [], A: [], F: [], P: [], X: [], more: [], G: [] }
    sc.rooms.push(cur)
    continue
  }
  if ((m = /^([RTIAFPXG+]) ?(.+)$/.exec(l))) {
    ;(m[1] === '+' ? cur.more : cur[m[1]]).push(m[2])
    continue
  }
  throw Error(`${overlay}:${ln + 1}: ${l}`)
}
const q = (s) => (JSON.stringify(s).replace(/^"|"$/g, "'").length ? "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replaceAll('|', '\\n\\n') + "'" : '')
const pair = (s, d) => {
  const i = s.indexOf(d)
  if (i < 0) throw Error('нет ' + d + ': ' + s)
  return [s.slice(0, i).trim(), s.slice(i + d.length).trim()]
}
const props = (o, room) => {
  let s = ''
  if (o.page) s += `page: ${o.page},`
  if (o.A.length)
    s += `art: [${o.A.map((a) => {
      const [p, w, h, ...t] = a.split(',')
      const map = t.at(-1).trim() === 'map'
      const cut = /^cut( \d+){4}$/.test(t.at(-1).trim()) && t.at(-1).trim().split(' ').slice(1)
      if (map || cut) t.pop()
      return `[${p},${w},${h},${q(t.join(',').trim())}${map ? ",'map'" : cut ? `,[${cut}]` : ''}]`
    })}],`
  if (o.R.length) s += `read: ${q(o.R.join('|'))},`
  if (room && o.X.length) s += `tactics: ${q(o.X.join(' '))},`
  if (o.T.length)
    s += `talks: [${o.T.map((t) => {
      const [who, how, lines, knows] = t.split(' | ').map((x) => x?.trim())
      return `{who:${q(who)},how:${q(how)},${lines && lines !== '-' ? `lines:[${lines.split(' // ').map(q)}],` : ''}${knows ? `knows:[${knows.split(' // ').map(q)}],` : ''}}`
    })}],`
  if (o.I.length)
    s += `ifs: [${o.I.map((t) => {
      const [a, b] = pair(t, '=>')
      return `[${q(a)},${q(b)}]`
    })}],`
  return s
}
const sf = ts.createSourceFile('a.ts', src, 99, true)
const ms = new MS(src)
const err = []
const used = new Set()
const stat = { read: 0, tac: 0, pages: 0, nopage: [] }
const get = (o, k) => o.properties.find((p) => p.name?.getText() === k)?.initializer
const val = (n) => (n && (ts.isStringLiteralLike(n) || ts.isNumericLiteral(n)) ? n.text : undefined)
const addText = (o, more) => {
  if (!more.length) return
  const t = get(o, 'text')
  ms.appendLeft(t.end - 1, more.map((x) => '\\n\\n' + q(x).slice(1, -1)).join(''))
}
const LAT = { K: '[KК]', E: '[EЕ]', S: '[SЅ]', T: '[TТ]', X: '[XХ]', O: '[OО0]', C: '[CСS]', A: '[AА]', M: '[MМ]', H: '[HН]', B: '[BВБ]', P: '[PР]', Y: '[YУ]' }
const find = (code, a, b) => {
  const c = String(code)
    .replace(/[–-].*/, '')
    .toUpperCase()
  const re = new RegExp('^\\s*' + c.replace(/[A-Z]/g, (x) => LAT[x] ?? x) + (/[A-Z]$/.test(c) ? '' : '[а-яa-z]?') + '\\s*[.–-]', 'im')
  // oxlint-disable-next-line no-control-regex
  for (let p = a; p <= b; p++) if (re.test(pg(p).replace(/[\uE000-\uF8FF\u0000-\u0009]/g, ''))) return p
}
/** Комнаты сцены: список, общий план или withSeason(план, { номер: добавки сезона }) */
const doRooms = (rooms, o, i) => {
  const left = new Set(o.rooms)
  if (rooms && ts.isCallExpression(rooms)) {
    const season = rooms.arguments[1]
    for (const x of o.rooms) {
      left.delete(x)
      const r = season.properties.find((p) => p.name.getText().replace(/'/g, '') === x.key)?.initializer
      const page = x.page || (o.page && find(x.key, o.page, o.to)) || 0
      const add = props({ ...x, page }, true)
      if (page) stat.pages++
      if (x.R.length) stat.read++
      if (x.X.length) stat.tac++
      if (!r) ms.appendLeft(season.getStart() + 1, `${x.key}: {${add}${x.more.length ? `text: ${q(x.more.join('|'))},` : ''}},`)
      else {
        ms.appendLeft(r.getStart() + 1, add)
        if (x.more.length && get(r, 'text')) addText(r, x.more)
        else if (x.more.length) ms.appendLeft(r.getStart() + 1, `text: ${q(x.more.join('|'))},`)
      }
    }
    for (const p of season.properties) {
      const foes = get(p.initializer, 'foes')
      if (foes && ts.isArrayLiteralExpression(foes) && !o.rooms.some((x) => x.key === p.name.getText() && x.X.length))
        err.push(`бой без тактики: ${i} ${p.name.getText()}`)
    }
    return
  }
  for (const r of rooms?.elements ?? []) {
    if (ts.isSpreadElement(r)) continue
    const tup = ts.isArrayLiteralExpression(r)
    const name = tup ? val(r.elements[0]) : val(get(r, 'name')),
      num = tup ? undefined : val(get(r, 'n'))
    const x = o.rooms.find((z) => (z.byName ? z.key === name : z.key === num))
    left.delete(x)
    let page = x?.page
    if (!page && num !== undefined && o.page) {
      page = find(num, o.page, o.to)
      if (!page) stat.nopage.push(num)
    }
    const e = { R: [], T: [], I: [], A: [], F: [], P: [], X: [], more: [], ...x, page }
    if (e.T.length) err.push('разговор у комнаты ' + name)
    if (page) stat.pages++
    if (e.R.length) stat.read++
    if (e.X.length) stat.tac++
    const add = props(e, true)
    if (tup) {
      if (add || e.more.length) {
        ms.overwrite(
          r.getStart(),
          r.end,
          `{name: ${r.elements[0].getText()}, ${add} text: ${r.elements[1].getText().slice(0, -1) + e.more.map((m) => '\\n\\n' + q(m).slice(1, -1)).join('') + r.elements[1].getText().slice(-1)}}`,
        )
      }
    } else {
      const nm = n2(r, 'name')
      if (add) ms.appendLeft(nm.end, ',' + add.replace(/,$/, ''))
      addText(r, e.more)
      if (get(r, 'foes') && !e.X.length) err.push(`бой без тактики: ${i} ${num ?? name}`)
    }
  }
  for (const z of left) err.push(`нет комнаты ${z.key} в ${i}`)
}
const visit = (n) => {
  if (ts.isVariableDeclaration(n) && scenes.has(n.name.getText()) && n.initializer && ts.isArrayLiteralExpression(n.initializer)) {
    used.add(n.name.getText())
    doRooms(n.initializer, scenes.get(n.name.getText()), n.name.getText())
    return
  }
  if (ts.isObjectLiteralExpression(n)) {
    const i = val(get(n, 'id'))
    if (i && get(n, 'kind')) {
      const o = scenes.get(i)
      if (!o) {
        err.push('сцена без добавок ' + i)
        return
      }
      used.add(i)
      const t = n.properties.find((p) => p.name.getText() === 'title')
      ms.appendLeft(t.end, ',' + props(o, false).replace(/,$/, ''))
      addText(n, o.more)
      if (o.G.length) {
        const g = get(n, 'gm')
        if (g) ms.appendLeft(g.end - 1, o.G.map((x) => ' ' + q(x).slice(1, -1)).join(''))
        else ms.appendLeft(t.end, `,gm: ${q(o.G.join(' '))}`)
      }
      if (o.P.length) {
        const p = get(n, 'people')
        const k = o.P.join(',')
          .split(',')
          .map((x) => q(x.trim()))
        if (p) ms.appendLeft(p.elements.end, ',' + k)
        else ms.appendLeft(t.end, `,people: [${k}]`)
      }
      doRooms(get(n, 'rooms'), o, i)
      const fs_ = get(n, 'fights')
      for (const f of fs_?.elements ?? []) {
        const t = val(f.elements[0])
        const x = o.F.map((z) => pair(z, '|')).find((z) => z[0] === t)
        if (!x) err.push(`бой без тактики: ${i} «${t}»`)
        else {
          ms.appendLeft(f.elements[1].end, `, ${q(x[1])}`)
          stat.tac++
        }
      }
      for (const z of o.F) if (!(fs_?.elements ?? []).some((f) => val(f.elements[0]) === pair(z, '|')[0])) err.push('нет боя ' + z)
      return
    }
  }
  ts.forEachChild(n, visit)
}
const n2 = (o, k) => o.properties.find((p) => p.name?.getText() === k)
visit(sf)
for (const k of scenes.keys()) if (!used.has(k)) err.push('нет сцены ' + k)
fs.writeFileSync(rel, ms.toString())
console.log(act, JSON.stringify(stat))
for (const e of err) console.log('  !', e)
