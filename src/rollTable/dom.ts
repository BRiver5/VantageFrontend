/**
 * Таблицы случайностей в HTML-статьях dnd.su (их не перевёрстывают в React — см. classArticle.tsx).
 * markRollTables вызывается из transformClassHtml: строки получают data-from/data-to, заголовок —
 * кнопку .roll-btn. rollFromButton — по клику на неё (делегирование в ClassArticle).
 */
import { BANNER_LEAVE_MS, BANNER_MS, dieLabel, parseRollTable, rollDie } from './core'

/** Найти таблицы с костью в первом столбце и подготовить их к броску */
export function markRollTables(root: ParentNode, doc: Document) {
  root.querySelectorAll('table').forEach((table) => {
    const rows = Array.from(table.querySelectorAll('tr'))
    const head = rows.find((r) => r.classList.contains('table_header') || r.parentElement?.tagName === 'THEAD' || r.querySelector('th'))
    const cell = head?.children[0] as HTMLElement | undefined
    if (!head || !cell) return
    // пустые <tr></tr> из выгрузки dnd.su — не строки таблицы
    const data = rows.filter((r) => r !== head && !r.classList.contains('table_header') && (r.textContent ?? '').trim())
    const parsed = parseRollTable(cell.textContent ?? '', data.map((r) => r.children[0]?.textContent ?? ''))
    if (!parsed) return
    data.forEach((r, i) => {
      r.setAttribute('data-from', String(parsed.ranges[i][0]))
      r.setAttribute('data-to', String(parsed.ranges[i][1]))
    })
    table.classList.add('roll-table')
    // в заголовке — кнопка без ссылки на термин «кость»: клик бросает, а не открывает глоссарий
    const label = dieLabel(parsed.sides)
    const btn = doc.createElement('button')
    btn.type = 'button'
    btn.className = 'roll-btn'
    btn.setAttribute('data-die', String(parsed.sides))
    btn.title = `Бросить ${label}`
    btn.setAttribute('aria-label', `Бросить ${label} по таблице`)
    btn.textContent = label
    cell.replaceChildren(btn)
  })
}

/** Текст ячейки без вложенных подсказок терминов */
function cellText(cell: Element): string {
  const c = cell.cloneNode(true) as Element
  c.querySelectorAll('.term-tip').forEach((t) => t.remove())
  return (c.textContent ?? '').replace(/\s+/g, ' ').trim()
}

const bannerTimers = new WeakMap<Element, number>()

/** Плашка той же разметки, что RollBanner в ./RollTable.tsx */
function showBanner(table: HTMLTableElement, sides: number, value: number, text: string) {
  const anchor = table.closest('.table-wrapper') ?? table
  const prev = anchor.previousElementSibling
  if (prev?.classList.contains('roll-banner')) prev.remove()
  const old = bannerTimers.get(table)
  if (old) window.clearTimeout(old)

  const doc = table.ownerDocument
  const banner = doc.createElement('div')
  banner.className = 'roll-banner'
  banner.setAttribute('role', 'status')
  const die = doc.createElement('span')
  die.className = 'roll-banner-die'
  die.textContent = dieLabel(sides)
  const num = doc.createElement('b')
  num.className = 'roll-banner-value'
  num.textContent = String(value)
  const what = doc.createElement('span')
  what.className = 'roll-banner-text'
  what.textContent = text || 'нет строки с таким числом'
  banner.append(die, num, what)
  anchor.before(banner)

  bannerTimers.set(
    table,
    window.setTimeout(() => {
      banner.classList.add('is-leaving')
      window.setTimeout(() => banner.remove(), BANNER_LEAVE_MS)
    }, BANNER_MS),
  )
}

/** Клик по .roll-btn: бросить, подсветить строку, показать плашку */
export async function rollFromButton(btn: HTMLElement) {
  const table = btn.closest('table')
  const sides = Number(btn.dataset.die)
  if (!table || !sides || table.classList.contains('is-rolling')) return
  table.classList.add('is-rolling')
  try {
    const value = await rollDie(sides)
    const rows = Array.from(table.querySelectorAll<HTMLTableRowElement>('tr[data-from]'))
    rows.forEach((r) => r.classList.remove('is-rolled'))
    const hit = rows.find((r) => value >= Number(r.dataset.from) && value <= Number(r.dataset.to))
    if (hit) {
      void hit.offsetWidth // перезапуск вспышки, если выпала та же строка
      hit.classList.add('is-rolled')
      hit.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
    const text = hit
      ? Array.from(hit.children)
          .slice(1)
          .map(cellText)
          .filter(Boolean)
          .join(' — ')
      : ''
    showBanner(table, sides, value, text)
  } finally {
    table.classList.remove('is-rolling')
  }
}
