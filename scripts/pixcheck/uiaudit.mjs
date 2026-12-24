/**
 * Опись контролов: сколько разных видов у кнопок, крестиков, окон, меню, вкладок, полей и т. д. (план «6. UI-кит»).
 *
 * Запуск: node scripts/pixcheck/uiaudit.mjs               — итог по ролям (markdown)
 *         node scripts/pixcheck/uiaudit.mjs --sections    — то же по разделам src/<папка>
 *         node scripts/pixcheck/uiaudit.mjs --role close  — все виды одной роли: класс, сколько раз, где
 *         node scripts/pixcheck/uiaudit.mjs --check       — сверка с ui-budget.json, код 1, если видов стало больше
 *         node scripts/pixcheck/uiaudit.mjs --write       — опустить бюджет до текущих чисел (поднять нельзя)
 *         node scripts/pixcheck/uiaudit.mjs --json        — всё целиком (для витрины uizoo.mjs)
 *
 * Как считается. TSX разбирается компилятором TypeScript. У каждого элемента-контрола берётся «свой» класс —
 * первое статическое имя из className, кроме состояний (is-*, has-*). Вид = свой класс. Контролы без класса
 * оформляет родитель (`.foo input`): такие правила в CSS считаются отдельно, каждый родитель — ещё один вид.
 * Классы кита (src/ui, префикс ui-) — это канон, они в «виды сверх кита» не входят.
 * Карточки, строки списков, грани кубиков и т. п. — содержимое, а не контролы: список в ui-content.json.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import postcss from 'postcss'

const ROOT = 'src'
const HERE = path.dirname(fileURLToPath(import.meta.url))
const BUDGET = path.join(HERE, 'ui-budget.json')
const CONTENT = JSON.parse(fs.readFileSync(path.join(HERE, 'ui-content.json'), 'utf8'))
const contentRe = new RegExp(CONTENT.patterns.join('|'))
const isContent = (c) => CONTENT.classes.includes(c) || contentRe.test(c)
const isKit = (c) => /^ui-/.test(c)

const walk = (d, ext) =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = `${d}/${e.name}`
    // print — печатные листы; dev — лаборатория; ui/kit и styles/ui — сам кит, это канон, а не лишний вид
    if (e.isDirectory()) return /\/(print|dev|ui\/kit|styles\/ui)$/.test(p) ? [] : walk(p, ext)
    return p.endsWith(ext) && !/\.test\./.test(p) ? [p] : []
  })

/* ---------- роли ---------- */
export const ROLES = {
  button: 'Кнопки',
  icon: 'Кнопки-значки',
  close: 'Крестики «Закрыть»',
  tab: 'Вкладки',
  toggle: 'Переключатели (сегменты, тумблеры)',
  dialog: 'Окна',
  menu: 'Меню и списки выбора',
  field: 'Поля ввода',
  select: 'Выпадашки <select>',
  textarea: 'Многострочные поля',
  check: 'Чекбоксы и радио',
  range: 'Ползунки',
  stepper: 'Счётчики «− N +»',
}
const TEXT_TYPES = new Set(['text', 'number', 'search', 'email', 'password', 'url', 'tel', ''])

/* ---------- className: статические имена ---------- */
function classTokens(expr, out = []) {
  if (!expr) return out
  const kids = []
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) out.push(...expr.text.split(/\s+/))
  else if (ts.isJsxExpression(expr) || ts.isParenthesizedExpression(expr)) kids.push(expr.expression)
  else if (ts.isTemplateExpression(expr)) {
    out.push(...expr.head.text.split(/\s+/))
    for (const s of expr.templateSpans) {
      classTokens(s.expression, out)
      out.push(...s.literal.text.split(/\s+/))
    }
  } else if (ts.isConditionalExpression(expr)) kids.push(expr.whenTrue, expr.whenFalse)
  else if (ts.isBinaryExpression(expr)) kids.push(expr.left, expr.right)
  else if (ts.isCallExpression(expr)) kids.push(...expr.arguments)
  else if (ts.isArrayLiteralExpression(expr)) kids.push(...expr.elements)
  else if (ts.isObjectLiteralExpression(expr))
    for (const p of expr.properties) if (ts.isPropertyAssignment(p)) out.push((p.name.text ?? p.name.getText()).replace(/['"]/g, ''))
  for (const k of kids) classTokens(k, out)
  return out
}
const ownClass = (tokens) => tokens.find((t) => t && /^[a-z][\w-]*$/i.test(t) && !/^(is|has)-/.test(t)) ?? null

function attrs(el) {
  const a = {}
  for (const p of el.attributes.properties) {
    if (!ts.isJsxAttribute(p)) continue
    const name = p.name.getText()
    const v = p.initializer
    a[name] = { expr: v, text: v && ts.isStringLiteral(v) ? v.text : v ? v.getText() : true }
  }
  return a
}

function roleOf(tag, a, cls, all) {
  const r = a.role?.text
  const lbl = `${a['aria-label']?.text ?? ''} ${a.title?.text ?? ''}`
  const type = (a.type?.text ?? '').replace(/['"{}]/g, '')
  if (r === 'dialog' || r === 'alertdialog' || a['aria-modal']) return 'dialog'
  if (r === 'menu' || r === 'listbox') return 'menu'
  if (r === 'tablist') return 'tablist'
  if (tag === 'select') return 'select'
  if (tag === 'textarea') return 'textarea'
  if (tag === 'input') {
    if (type === 'checkbox' || type === 'radio') return 'check'
    if (type === 'range') return 'range'
    return TEXT_TYPES.has(type) ? 'field' : null
  }
  const clickable = tag === 'button' || r === 'button' || r === 'tab' || r === 'menuitem' || r === 'option' || r === 'switch'
  if (!clickable) return /stepper|counter/.test(cls ?? '') ? 'stepper' : null
  if (/scrim|backdrop|veil/.test(cls ?? '')) return null // невидимая подложка окна, не контрол
  if (r === 'menuitem' || r === 'option' || r === 'menuitemradio' || r === 'menuitemcheckbox') return 'menuitem'
  if (/[Зз]акрыть/.test(lbl) || /(^|-)(close|x)$/.test(cls ?? '')) return 'close'
  if (r === 'tab' || /(^|-)tabs?(-|$)/.test(cls ?? '')) return 'tab'
  if (r === 'switch' || /(^|-)(seg|toggle|switch)(-|$)/.test(cls ?? '')) return 'toggle'
  if (/stepper|counter/.test(cls ?? '')) return 'stepper'
  if (/(^|-)icon(-btn)?$|-ib$|-ico$/.test(cls ?? '') || all.includes('ed-btn--icon') || all.includes('it-icon-btn')) return 'icon'
  return 'button'
}

/* ---------- обход TSX ---------- */
export function scanTsx() {
  const found = []
  for (const file of walk(ROOT, '.tsx')) {
    const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const visit = (n) => {
      const el = ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null
      if (el) {
        const tag = el.tagName.getText()
        if (/^[a-z]/.test(tag)) {
          const a = attrs(el)
          const all = classTokens(a.className?.expr)
          const cls = ownClass(all)
          let role = roleOf(tag, a, cls, all)
          if (role) {
            if (role === 'tablist')
              role = null // вкладки считаем по самим вкладкам
            else if (role === 'menuitem')
              role = null // пункты — часть меню
            else if (cls && isContent(cls) && !['dialog', 'menu', 'close'].includes(role)) role = 'content'
          }
          if (role) {
            const line = sf.getLineAndCharacterOfPosition(el.getStart()).line + 1
            found.push({ role, cls: cls ?? (a.className ? '(динамический)' : '(без класса)'), file, line, section: file.split('/')[1].replace(/\.tsx$/, '') })
          }
        }
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
  }
  return found
}

/* ---------- CSS: контролы, оформленные родителем ---------- */
const VISUAL = /^(background|background-color|border|border-[a-z-]+|box-shadow|clip-path|appearance|-webkit-appearance|accent-color|outline)$/
const PARENT_ROLES = [
  ['field', /(^|[\s>+~])input(?![\w-])(?!\[type=['"]?(checkbox|radio|range|file|color|hidden))/],
  ['textarea', /(^|[\s>+~])textarea(?![\w-])/],
  ['select', /(^|[\s>+~])select(?![\w-])/],
  ['check', /type=['"]?(checkbox|radio)/],
  ['range', /type=['"]?range|slider-thumb|range-thumb|runnable-track|range-track/],
  ['button', /(^|[\s>+~])button(?![\w-])/],
]
export function scanCss() {
  const owners = {} // role -> Map(owner -> [file])
  for (const file of walk(`${ROOT}/styles`, '.css').concat(walk(ROOT, '.css').filter((f) => !f.startsWith(`${ROOT}/styles`)))) {
    postcss.parse(fs.readFileSync(file, 'utf8')).walkRules((rule) => {
      if (rule.parent?.type === 'atrule' && /keyframes/.test(rule.parent.name)) return
      let visual = false
      let accent = false
      rule.walkDecls((d) => {
        if (VISUAL.test(d.prop)) visual = true
        if (d.prop === 'accent-color') accent = true
      })
      if (!visual) return
      for (const sel of rule.selectors) {
        // accent-color наследуется: родитель перекрашивает браузерные чекбоксы и ползунки внутри себя
        if (accent && !/type=['"]?range|slider|range-/.test(sel)) {
          const owner = (sel.match(/\.[a-z][\w-]*/gi) ?? []).filter((c) => !/^\.(is|has)-/.test(c)).pop()
          if (owner) {
            owners.check ??= new Map()
            owners.check.set(owner, [...new Set([...(owners.check.get(owner) ?? []), file])])
            continue
          }
        }
        const last =
          sel
            .trim()
            .split(/\s*[\s>+~]\s*/)
            .pop() ?? ''
        if (/\.[\w-]/.test(last.replace(/:[\w-]+\([^)]*\)/g, ''))) continue // у самого элемента есть класс — его считает TSX
        for (const [role, re] of PARENT_ROLES) {
          if (role === 'button' && !/(^|\s|>)button(?![\w-])/.test(last)) continue
          if (!re.test(sel)) continue
          const owner = (sel.match(/\.[a-z][\w-]*/gi) ?? []).filter((c) => !/^\.(is|has)-/.test(c)).pop()
          if (!owner) continue // голый input {…} — база сайта, это один вид
          owners[role] ??= new Map()
          const m = owners[role]
          m.set(owner, [...new Set([...(m.get(owner) ?? []), file])])
          break
        }
      }
    })
  }
  return owners
}

/* ---------- сводка ---------- */
export function audit() {
  const items = scanTsx()
  const parent = scanCss()
  const roles = {}
  for (const role of Object.keys(ROLES)) {
    const its = items.filter((i) => i.role === role)
    const byCls = new Map()
    for (const i of its) {
      const e = byCls.get(i.cls) ?? { cls: i.cls, n: 0, files: new Set(), at: `${i.file}:${i.line}` }
      e.n++
      e.files.add(i.file)
      byCls.set(i.cls, e)
    }
    const named = [...byCls.values()].filter((e) => !e.cls.startsWith('('))
    const kit = named.filter((e) => isKit(e.cls))
    const extra = named.filter((e) => !isKit(e.cls))
    const viaParent = parent[role] ? [...parent[role].keys()] : []
    roles[role] = {
      title: ROLES[role],
      total: its.length,
      kitUses: kit.reduce((s, e) => s + e.n, 0),
      kit: kit.length,
      classes: extra.length,
      once: extra.filter((e) => e.n === 1).length,
      bare: byCls.get('(без класса)')?.n ?? 0,
      dynamic: byCls.get('(динамический)')?.n ?? 0,
      parent: viaParent.length,
      variants: extra.length + viaParent.length, // виды сверх кита: это число и держит бюджет
      list: named.sort((a, b) => b.n - a.n).map((e) => ({ ...e, files: [...e.files] })),
      parentList: viaParent.map((o) => ({ owner: o, files: parent[role].get(o) })),
    }
  }
  const content = items.filter((i) => i.role === 'content')
  return { items, roles, content: { total: content.length, classes: new Set(content.map((i) => i.cls)).size } }
}

/* ---------- вывод ---------- */
const isMain = process.argv[1] && fs.realpathSync.native(process.argv[1]) === fs.realpathSync.native(fileURLToPath(import.meta.url))
if (isMain) {
  const args = process.argv.slice(2)
  const res = audit()
  const { roles } = res
  if (args.includes('--json')) {
    console.log(JSON.stringify({ roles, content: res.content, items: res.items }, null, 1))
  } else if (args.includes('--check') || args.includes('--write')) {
    const budget = fs.existsSync(BUDGET) ? JSON.parse(fs.readFileSync(BUDGET, 'utf8')) : {}
    const over = Object.entries(roles).filter(([k, r]) => budget[k] != null && r.variants > budget[k])
    if (args.includes('--write')) {
      const next = Object.fromEntries(Object.entries(roles).map(([k, r]) => [k, budget[k] == null ? r.variants : Math.min(budget[k], r.variants)]))
      fs.writeFileSync(BUDGET, JSON.stringify(next, null, 2) + '\n')
      console.log(
        'ui-budget.json:',
        Object.entries(next)
          .map(([k, v]) => `${k} ${v}`)
          .join(', '),
      )
    }
    if (over.length) {
      console.error('Видов стало больше, чем в ui-budget.json — новый контрол берите из src/ui:')
      for (const [k, r] of over) console.error(`  ${r.title}: ${r.variants} > ${budget[k]}  (node scripts/pixcheck/uiaudit.mjs --role ${k})`)
      process.exit(1)
    }
    if (!args.includes('--write')) console.log('ui: видов не больше бюджета')
  } else if (args.includes('--role')) {
    const r = roles[args[args.indexOf('--role') + 1]]
    if (!r) throw new Error(`роль: ${Object.keys(ROLES).join(', ')}`)
    console.log(`# ${r.title}: ${r.total} шт, видов сверх кита ${r.variants}\n`)
    for (const e of r.list) console.log(`${String(e.n).padStart(4)}  ${e.cls.padEnd(28)} ${e.files.length} ф.  ${e.at}`)
    if (r.parentList.length) {
      console.log(`\nОформлены родителем (${r.parentList.length}):`)
      for (const p of r.parentList) console.log(`      ${p.owner.padEnd(28)} ${p.files.join(', ')}`)
    }
    const bare = r.bare + r.dynamic
    if (bare) console.log(`\nБез своего класса или с вычисляемым: ${bare}`)
  } else if (args.includes('--sections')) {
    const secs = [...new Set(res.items.map((i) => i.section))]
    const rows = secs.map((s) => {
      const its = res.items.filter((i) => i.section === s && i.role !== 'content')
      const per = Object.keys(ROLES).map((k) => new Set(its.filter((i) => i.role === k && !i.cls.startsWith('(') && !isKit(i.cls)).map((i) => i.cls)).size)
      return [s, its.length, per]
    })
    rows.sort((a, b) => b[1] - a[1])
    console.log(`| Раздел | контролов | ${Object.keys(ROLES).join(' | ')} |`)
    console.log(
      `|---|---|${Object.keys(ROLES)
        .map(() => '---')
        .join('|')}|`,
    )
    for (const [s, n, per] of rows) console.log(`| ${s} | ${n} | ${per.join(' | ')} |`)
  } else {
    console.log('| Роль | всего | видов сверх кита | своих классов (по 1 разу) | через родителя | без класса | кит |')
    console.log('|---|---|---|---|---|---|---|')
    for (const r of Object.values(roles))
      console.log(`| ${r.title} | ${r.total} | **${r.variants}** | ${r.classes} (${r.once}) | ${r.parent} | ${r.bare + r.dynamic} | ${r.kitUses} |`)
    const sum = Object.values(roles).reduce((s, r) => s + r.variants, 0)
    console.log(
      `\nВсего видов сверх кита: **${sum}**. Содержимое (карточки, строки и т. п.), не контролы: ${res.content.total} шт, ${res.content.classes} классов.`,
    )
  }
}
