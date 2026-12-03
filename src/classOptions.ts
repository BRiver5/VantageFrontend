/**
 * Варианты умений класса (метамагия чародея, воззвания колдуна, схемы артефактора)
 * из ресурсов класса (`GET /classes/{id}/resources`, поле `collection_catalog`).
 *
 * В статьях 2024 с dnd.su самих вариантов нет — только ссылка на отдельную вкладку
 * («Варианты Метамагии» → /class/sorcerer/metamagic). Поэтому таблицу вариантов
 * собираем сами и вставляем в HTML статьи сразу после раздела умения, а ссылку на
 * вкладку переводим на эту таблицу. Вставка — до transformClassHtml: якоря, обёртка
 * таблиц и ссылки на термины работают как у остальной статьи.
 */

export interface CatalogEntry {
  entry_name: string
  entry_source?: string | null
  level_required?: number | null
  description?: string | null
}

export interface ClassResource {
  resource_key: string
  resource_name: string
  subclass_source?: string | null
  kind?: string | null
  collection_catalog?: CatalogEntry[] | null
}

export interface OptionRow {
  name: string
  /** «Стоимость: 1 Очко чародейства», «Требования: …», «Настройка: да» */
  meta: string | null
  body: string
  level: number | null
}

const META = /^(Стоимость|Требования|Предварительное условие)\s*:\s*(.+)$/i

/** Описание варианта → строка таблицы: первая строка «Стоимость/Требования» — в свой столбец */
export function optionRow(e: CatalogEntry): OptionRow {
  const text = (e.description ?? '').trim()
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean)
  let meta: string | null = null
  const head = lines[0] ? META.exec(lines[0]) : null
  if (head) {
    meta = head[2].trim()
    lines.shift()
  }
  let body = lines.join('\n')
  // схемы артефактора: «Схема магического предмета «X». Настройка: да.»
  const attune = /Настройка:\s*(да|нет)[^.]*\.?/i.exec(body)
  if (!meta && attune && body.length < 160) {
    meta = attune[1].toLowerCase() === 'да' ? 'нужна' : 'нет'
    body = ''
  }
  return { name: e.entry_name.trim(), meta, body, level: e.level_required ?? null }
}

const COLUMN: Record<string, string> = { Стоимость: 'Стоимость', Требования: 'Требования' }

function metaTitle(r: ClassResource): string {
  const first = (r.collection_catalog ?? []).map((e) => META.exec((e.description ?? '').trim().split('\n')[0] ?? '')?.[1]).find(Boolean)
  if (first) return COLUMN[first] ?? first
  return r.resource_key === 'artificer_plans' ? 'Настройка' : 'Условие'
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const norm = (s: string) => s.toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim()

export const optionsAnchor = (r: ClassResource) => `options.${r.resource_key}`

/** Заголовок таблицы: «Варианты метамагии», «Таинственные воззвания: варианты» */
function tableTitle(r: ClassResource): string {
  const name = r.resource_name.trim()
  return /^метамаги/i.test(name) ? 'Варианты метамагии' : name
}

/** HTML блока вариантов: таблица (вариант · стоимость/требования · уровень · описание) */
export function optionsHtml(r: ClassResource): string {
  const rows = (r.collection_catalog ?? []).map(optionRow)
  if (!rows.length) return ''
  const hasMeta = rows.some((x) => x.meta)
  const hasBody = rows.some((x) => x.body)
  const levels = new Set(rows.map((x) => x.level ?? 0))
  const hasLevel = levels.size > 1
  const head = [
    '<td>Вариант</td>',
    hasMeta ? `<td>${esc(metaTitle(r))}</td>` : '',
    hasLevel ? '<td>Уровень</td>' : '',
    hasBody ? '<td>Описание</td>' : '',
  ].join('')
  const body = rows
    .map((x) => {
      const text = x.body
        .split('\n')
        .map((p) => esc(p))
        .join('<br/>')
      return (
        '<tr>' +
        `<td class="ca-opt-name">${esc(x.name)}</td>` +
        (hasMeta ? `<td class="ca-opt-meta" data-label="${esc(metaTitle(r))}">${esc(x.meta ?? '—')}</td>` : '') +
        (hasLevel ? `<td class="ca-opt-level" data-label="Уровень">${x.level ? `${x.level}+` : '—'}</td>` : '') +
        (hasBody ? `<td class="ca-opt-body">${text}</td>` : '') +
        '</tr>'
      )
    })
    .join('')
  return (
    `<div class="ca-options" id="${optionsAnchor(r)}">` +
    `<h4 class="ca-options-title">${esc(tableTitle(r))} <span class="ca-options-count">${rows.length}</span></h4>` +
    `<table class="ca-options-table"><tbody><tr class="table_header">${head}</tr>${body}</tbody></table>` +
    '</div>'
  )
}

/** Ресурсы с каталогом вариантов, которые показываем на странице класса (без подклассовых) */
export function classCatalogs(resources: ClassResource[]): ClassResource[] {
  return resources.filter((r) => !r.subclass_source && (r.collection_catalog?.length ?? 0) > 0)
}

/**
 * Вставить таблицы вариантов в статью класса после раздела умения с тем же названием.
 * Раздел не нашёлся — таблица уходит в `rest` (её покажут отдельно под статьёй).
 */
export function injectClassOptions(html: string, resources: ClassResource[]): { html: string; rest: ClassResource[] } {
  const catalogs = classCatalogs(resources)
  if (!catalogs.length || typeof DOMParser === 'undefined') return { html, rest: catalogs }
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const root = doc.body
  const rest: ClassResource[] = []
  for (const r of catalogs) {
    const want = norm(r.resource_name)
    const heading = Array.from(root.querySelectorAll('h3')).find((h) => norm(h.textContent ?? '') === want)
    const block = optionsHtml(r)
    if (!heading || !block) {
      rest.push(r)
      continue
    }
    // конец раздела — следующий заголовок того же уровня или выше (разделитель <br> перед ним оставляем)
    let end: Element | null = heading.nextElementSibling
    while (end && !/^H[1-3]$/.test(end.tagName) && !end.querySelector(':scope > h2, :scope > h3')) end = end.nextElementSibling
    while (end?.previousElementSibling?.tagName === 'BR' && end.previousElementSibling !== heading) end = end.previousElementSibling
    const holder = doc.createElement('div')
    holder.innerHTML = block
    const node = holder.firstElementChild!
    if (end) end.before(node)
    else heading.parentElement?.append(node)

    // ссылка на вкладку dnd.su с вариантами → на таблицу
    const stem = want.slice(0, Math.max(5, want.length - 2))
    root.querySelectorAll('a[href]').forEach((a) => {
      const href = a.getAttribute('href') ?? ''
      if (/\/class\/[a-z-]+\/[a-z-]+/i.test(href) && norm(a.textContent ?? '').includes(stem)) a.setAttribute('href', `#${optionsAnchor(r)}`)
    })
  }
  return { html: root.innerHTML, rest }
}
