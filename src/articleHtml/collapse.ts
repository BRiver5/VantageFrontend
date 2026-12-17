/** Сворачиваемые блоки статьи: заголовок + тело → нативный <details>. */

/** Классы-«поведение» dnd.su, которые не должны попадать в заголовок <summary>. */
const BEHAVIORAL = new Set(['spoiler_head', 'spoiler_body', 'spoiler_head_button', 'hide-next', 'hide-next-h2', 'hide-wrapper', 'spoiler_hide'])

/** Оставляет у заголовка только «визуальные» классы (bigSectionTitle и пр.). */
function summaryClasses(el: Element): string {
  return Array.from(el.classList)
    .filter((c) => !BEHAVIORAL.has(c))
    .join(' ')
}

/** Заголовок + следующий за ним блок → нативный <details>. */
export function makeDetails(head: Element, doc: Document, open: boolean): void {
  const body = head.nextElementSibling
  if (!body) return

  const details = doc.createElement('details')
  details.className = 'ca-collapse'
  if (open) details.setAttribute('open', '')

  const summary = doc.createElement('summary')
  summary.className = ('ca-summary ' + summaryClasses(head)).trim()
  summary.innerHTML = head.innerHTML
  if (head.id) summary.id = head.id // на этот якорь ведут ссылки из таблицы развития

  head.replaceWith(details)
  details.append(summary, body)
}

/**
 * Заголовок раздела + все следующие блоки до следующего заголовка → <details>.
 * Нужно для рас (h3.underlined / bigSectionTitle без hide-wrapper) и похожих статей.
 */
export function makeSectionDetails(head: Element, doc: Document, open: boolean): void {
  if (head.closest('details')) return

  const isSectionBreak = (el: Element): boolean => {
    if (el.tagName === 'DETAILS') return true
    if (/^H[1-4]$/.test(el.tagName)) return true
    return (
      el.classList.contains('bigSectionTitle') ||
      el.classList.contains('smallSectionTitle') ||
      el.classList.contains('underlined') ||
      el.classList.contains('hide-next') ||
      el.classList.contains('spoiler_head') ||
      el.classList.contains('tableTitle')
    )
  }

  const chunks: Element[] = []
  let n = head.nextElementSibling
  while (n && !isSectionBreak(n)) {
    chunks.push(n)
    n = n.nextElementSibling
  }
  if (chunks.length === 0) return

  const details = doc.createElement('details')
  details.className = 'ca-collapse'
  if (open) details.setAttribute('open', '')

  const summary = doc.createElement('summary')
  summary.className = ('ca-summary ' + summaryClasses(head)).trim()
  summary.innerHTML = head.innerHTML
  if (head.id) summary.id = head.id // на этот якорь ведут ссылки из таблицы развития

  const body = doc.createElement('div')
  body.className = 'ca-collapse-body'
  for (const el of chunks) body.append(el)

  head.replaceWith(details)
  details.append(summary, body)
}
