/**
 * Статья класса dnd.su: transformClassHtml приводит HTML к безопасному виду для страницы.
 * Остальные части разбора — в articleHtml/, прежние имена реэкспортируются отсюда.
 */
import { dndSuTarget } from './dndsuLinks'
import { markRollTables } from './rollTable/dom'
import { cutProficiencySection } from './classProficiencies'
import { APP_SHELL_QUERY } from './shell'
import { isAllCaps, sentenceCase } from './articleHtml/text'
import { makeDetails, makeSectionDetails } from './articleHtml/collapse'
import { injectSubclassBlocks, type SubclassFeature } from './articleHtml/features'
import { tooltipTerm } from './articleHtml/terms'

// Части разбора статьи лежат в ./articleHtml/, прежние имена — отсюда.
export { isHtmlDescription } from './articleHtml/text'
export { parseFeatureEntries, parseSubclassFeatures, type FeatureEntry, type SubclassFeature } from './articleHtml/features'
export { extractSubclassHtml, resolveSubclassSectionHtml } from './articleHtml/subclassSection'
export { tooltipTerm, withTermTips } from './articleHtml/terms'

interface TransformOptions {
  /** вырезать каталог подклассов (страница КЛАССА — true; ПОДКЛАССА — false) */
  cutSubclasses?: boolean
  /** HTML секции выбранного подкласса — встроить в список умений класса */
  subclassSectionHtml?: string
  /** умения выбранного подкласса — вписать в столбец «Умения» на нужных уровнях */
  subclassFeatures?: SubclassFeature[]
}

/**
 * Приводит сырой HTML dnd.su к безопасному виду для dangerouslySetInnerHTML.
 */
export function transformClassHtml(html: string, options: TransformOptions = {}): string {
  const { cutSubclasses = true, subclassSectionHtml, subclassFeatures } = options
  if (typeof DOMParser === 'undefined') return html
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const root = doc.body

  // 1. Служебные/интерактивные узлы — целиком прочь.
  root
    .querySelectorAll(
      'script, style, link, input, svg,' +
        '.content-switch, .new-article-menu, .article-menu,' +
        '.spoiler_neck, .spoiler_head_button, .fake-body',
    )
    .forEach((n) => n.remove())

  // 1b. Каталог подклассов (архетипов) — прочь: их тексты живут в сотах
  //     подклассов под статьёй, а заголовок раздела дублировал бы заголовок сот.
  //     Подклассы идут «хвостом» статьи. Первый подкласс определяем по id вида
  //     «archetype.*»/«circle.*»/«oath.*» и т.п. (у классовых умений вроде
  //     «Боевые приёмы»/«Инфузии»/«Воззвания» id без такой категории — они
  //     остаются). Режем от РОДИТЕЛЬСКОГО заголовка раздела (последний
  //     .bigSectionTitle перед первым подклассом — «Архетипы следопыта»,
  //     «Магические традиции» и т.п.) и до конца статьи — вместе с вводкой и
  //     обёртками «Unearthed Arcana»/«Homebrew».
  const content = root.querySelector('.desc.card__article-body') ?? root
  if (cutSubclasses) {
    const SUBCLASS_ID =
      /(^|\.)(college|primal|archetype|tradition|circle|domain|specialist|patron|oath|origin|monastic-tradition)(\.|$)/i
    const heads = Array.from(content.querySelectorAll('.hide-next'))
    const firstSubclass = heads.find((h) => {
      const withId = h.querySelector('[id]')
      return !!withId && SUBCLASS_ID.test(withId.id)
    })
    if (firstSubclass) {
      let cutFrom: Element = firstSubclass
      for (const big of Array.from(content.querySelectorAll('.bigSectionTitle'))) {
        if (big.compareDocumentPosition(firstSubclass) & Node.DOCUMENT_POSITION_FOLLOWING) cutFrom = big
        else break
      }
      let top: HTMLElement = cutFrom as HTMLElement
      while (top.parentElement && top.parentElement !== content) top = top.parentElement
      let cursor: ChildNode | null = top
      while (cursor) {
        const next: ChildNode | null = cursor.nextSibling
        cursor.remove()
        cursor = next
      }
    }
  }

  // 1d. Секция «ВЛАДЕНИЕ» — отдельные stat-rows на странице класса.
  cutProficiencySection(content)

  // 1c. Умения выбранного подкласса → в общий список способностей класса
  //     (после cutSubclasses, чтобы высокоуровневые умения не попали под нож).
  if (subclassSectionHtml) {
    injectSubclassBlocks(content, subclassSectionHtml, doc)
  }

  // 2. Чистим атрибуты: обработчики событий, мусор, «display:none» (раскрываем
  //    свёрнутые подклассы), пустые якоря.
  root.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      if (/^on/i.test(attr.name) || attr.name === 'bis_skin_checked') {
        el.removeAttribute(attr.name)
      }
    }
    const style = el.getAttribute('style')
    if (style && /display\s*:/i.test(style)) {
      ;(el as HTMLElement).style.removeProperty('display')
      if (!el.getAttribute('style')) el.removeAttribute('style')
    }
  })

  // 3. Дайс-виджеты (<span class="dice" onclick=…>) → простой текст «1к10».
  root.querySelectorAll('span.dice').forEach((el) => {
    const value = el.querySelector('span')?.textContent?.trim() || el.textContent?.trim() || ''
    const span = doc.createElement('span')
    span.className = 'ca-dice'
    span.textContent = value
    el.replaceWith(span)
  })

  // 4. Ссылки. Внутренние якоря на способности класса (#feature.*, #channel-*
  //    и т.п.), цель которых осталась в статье, делаем кликабельными «кнопками»
  //    (.ca-link + data-target) — клик прокручивает к способности. Внешние
  //    ссылки dnd.su и битые якоря → просто подсвеченный текст. Пустые — прочь.
  const existingIds = new Set(Array.from(content.querySelectorAll('[id]')).map((e) => e.id))
  root.querySelectorAll('a').forEach((a) => {
    if (!a.textContent?.trim()) {
      a.remove()
      return
    }
    const href = a.getAttribute('href') ?? ''
    const targetId = href.startsWith('#') ? decodeURIComponent(href.slice(1)) : ''
    const span = doc.createElement('span')
    span.innerHTML = a.innerHTML
    if (targetId && existingIds.has(targetId)) {
      span.className = 'ca-ref ca-link'
      span.setAttribute('data-target', targetId)
    } else if (/\/spells\/\d+-/.test(href)) {
      // ссылка на конкретное заклинание dnd.su → помечаем; id заклинания у нас
      // подставим при рендере по названию (см. ClassArticle + useSpellIndex)
      span.className = 'ca-ref ca-spell'
      span.setAttribute('data-spell', (a.textContent ?? '').split('[')[0].trim())
    } else if (dndSuTarget(href, a.textContent ?? '')) {
      // черта, список заклинаний класса, термин, снаряжение, существо — куда вести, решает клик
      span.className = 'ca-ref ca-go'
      span.setAttribute('data-href', href)
    } else {
      span.className = 'ca-ref'
    }
    a.replaceWith(span)
  })

  // 5. Всплывающие термины dnd.su (`tooltip-for="skill.performance"`) → ссылка на наш термин;
  //    без пары — просто пунктир. Термин сверяет с индексом withTermTips.
  root.querySelectorAll('[tooltip-for]').forEach((el) => {
    const slug = tooltipTerm(el.getAttribute('tooltip-for') ?? '')
    el.removeAttribute('tooltip-for')
    el.removeAttribute('title')
    if (slug && !el.querySelector('[data-term]')) {
      const span = doc.createElement('span')
      span.className = 'term-link'
      span.setAttribute('data-term', slug)
      span.setAttribute('data-first', '1')
      span.innerHTML = el.innerHTML
      el.replaceWith(span)
      return
    }
    el.classList.add('ca-term')
  })

  // 5b. Заголовки блоков «капсом» → обычный регистр: первая буква заглавная,
  //     остальные строчные («ПЕРВОЗДАННАЯ ОСВЕДОМЛЁННОСТЬ» → «Первозданная
  //     осведомлённость»). Смешанный регистр не трогаем (имена собственные, XGE…).
  content.querySelectorAll('h1, h2, h3, h4').forEach((h) => {
    const text = h.textContent ?? ''
    if (!isAllCaps(text)) return
    // якорь способности (<span id="feature.…">) переносим на сам заголовок,
    // иначе плоский textContent затрёт id — и ссылки-«кнопки» перестанут вести.
    const keepId = h.querySelector('[id]')?.id
    h.textContent = sentenceCase(text)
    if (keepId && !h.id) h.id = keepId
  })

  // 6. Голые таблицы (dnd.su не оборачивает их) → в скролл-контейнер, чтобы
  //    на узких экранах прокручивалась таблица, а не вся страница.
  root.querySelectorAll('table').forEach((t) => {
    if (t.parentElement?.classList.contains('table-wrapper')) return
    const wrap = doc.createElement('div')
    wrap.className = 'table-wrapper'
    t.replaceWith(wrap)
    wrap.appendChild(t)
  })

  // 6b. Заголовок столбца «Умения» помечаем — его ячейки (с текстом умений)
  //     выровнены влево, поэтому и заголовок должен быть слева, а не по центру.
  root.querySelectorAll('table.class_table tr.table_header td').forEach((td) => {
    if (td.textContent?.trim() === 'Умения') td.classList.add('ca-feat-h')
  })

  // 6c. Обычные таблицы: короткие/числовые столбцы (уровень, к6, счётчики)
  //     центрируем по столбцу — и заголовок, и цифры под ним; текстовые столбцы
  //     (описания, списки заклинаний) остаются слева. Таблицу развития класса и
  //     таблицы со сложными «шапками» (colspan/rowspan) не трогаем.
  root.querySelectorAll('table').forEach((table) => {
    if (table.classList.contains('class_table')) return
    if (table.querySelector('td[colspan], td[rowspan], th[colspan], th[rowspan]')) return
    const rows = Array.from(table.querySelectorAll('tr'))
    const dataRows = rows.filter((r) => !r.classList.contains('table_header'))
    if (!dataRows.length) return
    const colCount = Math.max(...rows.map((r) => r.children.length))
    for (let c = 0; c < colCount; c++) {
      let maxLen = -1
      dataRows.forEach((r) => {
        const cell = r.children[c]
        if (cell) maxLen = Math.max(maxLen, (cell.textContent ?? '').trim().length)
      })
      if (maxLen < 0 || maxLen > 16) continue // пусто или длинный текст → оставляем слева
      rows.forEach((r) => r.children[c]?.classList.add('ca-col-center'))
    }
  })

  // 6e. Таблицы «к10 | Амплуа»: кость в заголовке первого столбца — кнопка броска (src/rollTable/)
  markRollTables(root, doc)

  // 6d. Умения выбранного подкласса → дописываем в столбец «Умения» таблицы
  //     развития на соответствующих уровнях (кликабельные ca-subfeat.ca-link).
  if (subclassFeatures?.length) {
    const table = content.querySelector('table.class_table')
    const headerRow = table?.querySelector('tr.table_header')
    const umIdx = headerRow
      ? Array.from(headerRow.children).findIndex((c) => c.textContent?.trim() === 'Умения')
      : -1
    if (table && umIdx >= 0) {
      const byLevel = new Map<number, SubclassFeature[]>()
      for (const f of subclassFeatures) {
        const arr = byLevel.get(f.level) ?? []
        arr.push(f)
        byLevel.set(f.level, arr)
      }
      Array.from(table.querySelectorAll('tr'))
        .filter((r) => !r.classList.contains('table_header'))
        .forEach((r) => {
          const level = parseInt((r.children[0]?.textContent ?? '').trim(), 10)
          const feats = byLevel.get(level)
          const cell = r.children[umIdx]
          if (!feats || !cell) return
          // на «пустых» уровнях dnd.su ставит прочерк — умение подкласса его заменяет
          if (/^[—–-]$/.test((cell.textContent ?? '').trim())) cell.textContent = ''
          feats.forEach((f) => {
            if (cell.textContent?.trim()) cell.append(doc.createTextNode(', '))
            const span = doc.createElement('span')
            span.className = 'ca-ref ca-subfeat ca-link'
            span.setAttribute('data-target', f.anchorId)
            span.textContent = f.name
            cell.append(span)
          })
        })
    }
  }

  // На телефоне статья свёрнута до заголовков: открыты только крупные группы.
  const compact = window.matchMedia(APP_SHELL_QUERY).matches

  // 7. Спойлеры (раскрыты) и свёрнутые блоки подклассов (свёрнуты) → <details>.
  //    В сыром HTML dnd.su тело спойлера — просто следующий <span>/<div> после
  //    заголовка «.spoiler_head», а подклассы — «.hide-next» + «.hide-wrapper».
  root.querySelectorAll('.spoiler_head').forEach((head) => {
    const next = head.nextElementSibling
    if (next && (next.tagName === 'SPAN' || next.tagName === 'DIV')) {
      makeDetails(head, doc, !compact || head.classList.contains('bigSectionTitle'))
    }
  })
  root.querySelectorAll('.hide-next').forEach((head) => {
    if (head.nextElementSibling?.classList.contains('hide-wrapper')) {
      makeDetails(head, doc, false)
    }
  })

  // 7b. Разделы статьи без hide-wrapper (типично расы: h3.underlined,
  //     bigSectionTitle/smallSectionTitle) — тоже сворачиваемые, как на классах.
  const sectionHeads = Array.from(
    content.querySelectorAll('h2.bigSectionTitle, h3.underlined, h3.smallSectionTitle, .smallSectionTitle'),
  ).filter((h) => !h.closest('details') && !h.classList.contains('hide-next') && !h.classList.contains('spoiler_head'))
  // с конца — чтобы не сбивать nextElementSibling при обходе
  for (let i = sectionHeads.length - 1; i >= 0; i--) {
    makeSectionDetails(sectionHeads[i], doc, !compact || sectionHeads[i].classList.contains('bigSectionTitle'))
  }

  if (compact) {
    // Вступление без заголовка стоит перед таблицей и отодвигает её на целый экран.
    const intro = content.firstElementChild
    if (intro?.tagName === 'DIV' && !intro.querySelector('table') && (intro.textContent ?? '').trim().length > 300) {
      const details = doc.createElement('details')
      details.className = 'ca-collapse'
      const summary = doc.createElement('summary')
      summary.className = 'ca-summary underlined'
      summary.textContent = 'Описание'
      intro.replaceWith(details)
      details.append(summary, intro)
    }
    // Подпункты («Ячейки заклинаний») в разметке стоят рядом с родителем
    // («Использование заклинаний») — на телефоне вкладываем их внутрь него.
    content.querySelectorAll(':scope details.ca-collapse > summary.smallSectionTitle').forEach((sub) => {
      const item = sub.parentElement
      const parent = item?.previousElementSibling
      if (item && parent?.tagName === 'DETAILS' && parent.querySelector(':scope > summary.underlined')) {
        item.classList.add('ca-collapse--sub')
        parent.append(item)
      }
    })
  }

  return root.innerHTML
}
