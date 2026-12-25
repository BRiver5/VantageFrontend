/**
 * Книга в PDF → текст и страницы картинками, чтобы переписать кампанию по ней.
 *
 *   node scripts/official/book.mjs text <книга.pdf или часть имени> <папка>        весь текст по страницам: <папка>/p001.txt …
 *   node scripts/official/book.mjs pages <книга> <папка> 9,21,37 [точек на дюйм]   страницы картинками (карты): <папка>/page-009.jpg …
 *   node scripts/official/book.mjs thumbs <книга> <папка> 5-60                      мелкие картинки, чтобы найти карты
 *   node scripts/official/book.mjs art <книга> <папка> 5-60                         рисунки страниц с размерами: строки для поля art
 *   node scripts/official/book.mjs heads <папка> 5-60 [знаков]                    заголовки и начало текста под ними: быстро увидеть комнаты
 *   node scripts/official/book.mjs copied <папка> <исходник.ts…>                    места, где в пересказ попал текст книги дословно
 *
 * Часть имени ищется среди PDF в BOOKS (по умолчанию D:/Programering/Vantage). Нужны pdftotext и Ghostscript (GS=<путь>).
 * Папку бери вне репозитория: текст и страницы книги в git не попадают.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const GS = process.env.GS ?? 'C:/Program Files/gs/gs10.08.1/bin/gswin64c.exe'
const BOOKS = process.env.BOOKS ?? 'D:/Programering/Vantage'
const [cmd, ...args] = process.argv.slice(2)
const pad = (n) => String(n).padStart(3, '0')

/** pdftotext и Ghostscript в Windows не открывают русские пути: работаем с копией */
function copyOf(name, dir) {
  fs.mkdirSync(dir, { recursive: true })
  const found = fs.existsSync(name)
    ? [name]
    : fs
        .readdirSync(BOOKS)
        .filter((f) => f.endsWith('.pdf') && f.includes(name))
        .map((f) => path.join(BOOKS, f))
  if (found.length !== 1) throw new Error(`Подходящих книг: ${found.length} (${found.join('; ')})`)
  const to = path.join(dir, 'book.pdf')
  if (!fs.existsSync(to) || fs.statSync(to).size !== fs.statSync(found[0]).size) fs.copyFileSync(found[0], to)
  return to
}

const pagesOf = (list) =>
  list.split(',').flatMap((x) => {
    const [a, b = a] = x.split('-').map(Number)
    return Array.from({ length: b - a + 1 }, (_, i) => a + i)
  })

function render(pdf, dir, pages, dpi, prefix) {
  for (const p of pages)
    execFileSync(GS, [
      '-q',
      '-dNOPAUSE',
      '-dBATCH',
      '-dSAFER',
      '-sDEVICE=jpeg',
      '-dJPEGQ=88',
      `-r${dpi}`,
      `-dFirstPage=${p}`,
      `-dLastPage=${p}`,
      `-sOutputFile=${path.join(dir, `${prefix}-${pad(p)}.jpg`)}`,
      pdf,
    ])
  console.log(`${pages.length} стр. → ${dir}`)
}

const words = (t) =>
  t
    .toLowerCase()
    .replaceAll('ё', 'е')
    .match(/[а-яa-z0-9]+/g) ?? []

if (cmd === 'text') {
  const [name, dir] = args
  const pdf = copyOf(name, dir)
  execFileSync('pdftotext', ['-enc', 'UTF-8', pdf, path.join(dir, 'all.txt')])
  const pages = fs.readFileSync(path.join(dir, 'all.txt'), 'utf8').split('\f')
  if (!pages.at(-1).trim()) pages.pop()
  pages.forEach((t, i) => fs.writeFileSync(path.join(dir, `p${pad(i + 1)}.txt`), t.replace(/(\r?\n)+/g, '\n')))
  console.log(`страниц ${pages.length}, знаков ${pages.reduce((n, p) => n + p.length, 0)} → ${dir}`)
} else if (cmd === 'pages') {
  const [name, dir, list, dpi = 170] = args
  render(copyOf(name, dir), dir, pagesOf(list), dpi, 'page')
} else if (cmd === 'thumbs') {
  const [name, dir, list] = args
  render(copyOf(name, dir), dir, pagesOf(list), 30, 'thumb')
} else if (cmd === 'art') {
  const [name, dir, list] = args
  const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(copyOf(name, dir))), verbosity: 0 }).promise
  const seen = new Map()
  for (const p of pagesOf(list).filter((n) => n <= doc.numPages)) {
    const { fnArray, argsArray } = await (await doc.getPage(p)).getOperatorList()
    for (const size of new Set(argsArray.filter((a, i) => fnArray[i] === OPS.paintImageXObject).map((a) => `${a[1]}, ${a[2]}`)))
      seen.set(size, [...(seen.get(size) ?? []), p])
  }
  // один размер на многих страницах — фон и рамки, мелочь — узоры
  const rows = [...seen].flatMap(([size, on]) => (on.length > 20 || Math.min(...size.split(', ').map(Number)) < 250 ? [] : on.map((p) => [p, size])))
  for (const [p, size] of rows.sort((a, b) => a[0] - b[0])) console.log(`[${p}, ${size}, '']`)
} else if (cmd === 'heads') {
  const [dir, list, len = 420] = args
  for (const p of pagesOf(list)) {
    console.log(`== ${p}`)
    let left = 0
    for (const raw of fs.readFileSync(path.join(dir, `p${pad(p)}.txt`), 'utf8').split('\n')) {
      const l = raw.replace(/[\uE000-\uF8FF]/g, '').trim()
      if (!l) continue
      if (l.length < 60 && !/[.,;]$/.test(l)) {
        console.log(`# ${l}`)
        left = +len
      } else if (left > 0) {
        console.log(l.slice(0, left))
        left -= l.length
      }
    }
  }
} else if (cmd === 'copied') {
  const N = 7
  const [dir, ...files] = args
  const book = words(fs.readFileSync(path.join(dir, 'all.txt'), 'utf8'))
  const grams = new Set(book.slice(0, 1 - N).map((_, i) => book.slice(i, i + N).join(' ')))
  let bad = 0
  for (const f of files)
    for (const [i, line] of fs.readFileSync(f, 'utf8').split('\n').entries()) {
      const w = words(line)
      for (let k = 0; k + N <= w.length; k++) {
        if (!grams.has(w.slice(k, k + N).join(' '))) continue
        let end = k + N
        while (end < w.length && grams.has(w.slice(end - N + 1, end + 1).join(' '))) end++
        console.log(`${path.basename(f)}:${i + 1}  ${w.slice(k, end).join(' ')}`)
        bad++
        k = end - 1
      }
    }
  console.log(`совпадений от ${N} слов подряд: ${bad}`)
} else {
  console.log('Команды: text, pages, thumbs, art, heads, copied. Примеры — в начале файла.')
  process.exitCode = 1
}
