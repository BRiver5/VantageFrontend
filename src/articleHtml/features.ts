/** Умения класса и подкласса в статье dnd.su: блоки «заголовок + пометка уровня», разбор и встраивание подкласса в статью класса. */
import { isAllCaps, normFeatureName, sentenceCase } from './text'

export interface SubclassFeature {
  level: number
  name: string
  /** якорь заголовка умения в секции подкласса (для ссылок из таблицы развития) */
  anchorId: string
}

/** Стабильный id якоря для умения подкласса. */
function subclassFeatureAnchorId(level: number, name: string): string {
  const slug = normFeatureName(name)
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
  return `subfeat.${level}.${slug}`
}

interface FeatureBlock {
  level: number
  name: string
  anchorId: string
  heading: Element
  nodes: Element[]
}

/**
 * Уровень получения умения. dnd.su ставит сразу после заголовка пометку вида
 * «3-й уровень, умение паладина». Требуем, чтобы уровень стоял в НАЧАЛЕ пометки:
 * у опций (воззвания, инфузии, приёмы) она начинается с «Требование: …»,
 * и такие блоки умениями уровня не являются.
 */
function featureHeadingLevel(h: Element): number | null {
  let node = h.nextElementSibling
  for (let i = 0; node && i < 4; i++, node = node.nextElementSibling) {
    const text = (node.textContent ?? '').trim()
    if (!text) continue
    const m = text.match(/^(\d+)-?[йея]?\s*уровень/i)
    return m ? parseInt(m[1], 10) : null
  }
  return null
}

/** Заголовок h3/h4 с пометкой уровня — умение класса или подкласса. */
function isFeatureHeadingCandidate(h: Element): boolean {
  if (!(h.textContent ?? '').trim()) return false
  if (h.classList.contains('tableTitle')) return false
  // свёрнутые блоки (каталог подклассов, вставки XGE) не являются списком умений
  if (h.closest('.hide-wrapper')) return false
  return featureHeadingLevel(h) != null
}

/** Собирает блоки умений: заголовок h3/h4 + содержимое до следующего умения. */
function collectFeatureBlocks(root: Element): FeatureBlock[] {
  const headings = Array.from(root.querySelectorAll('h3, h4')).filter(isFeatureHeadingCandidate)

  return headings.map((h, i) => {
    const level = featureHeadingLevel(h)!
    const end = headings[i + 1] ?? null
    const nodes: Element[] = []
    let n: Element | null = h
    while (n && n !== end && !(end && n.contains(end))) {
      nodes.push(n)
      n = n.nextElementSibling
    }
    const raw = (h.textContent ?? '').trim()
    const name = isAllCaps(raw) ? sentenceCase(raw) : raw
    const keepId = h.querySelector('[id]')?.id ?? h.id
    return {
      level,
      name,
      anchorId: keepId || subclassFeatureAnchorId(level, name),
      heading: h,
      nodes,
    }
  })
}

/**
 * Узел, перед которым встаёт умение подкласса: поднимаемся из заголовка наружу,
 * пока он остаётся первым умением своей обёртки (чтобы не влезть внутрь чужого блока).
 */
function boundaryNode(h: Element, content: Element, isHeading: (el: Element) => boolean): Element {
  let node = h
  while (node.parentElement && node.parentElement !== content) {
    const parent = node.parentElement
    if (Array.from(parent.querySelectorAll('h3, h4')).find(isHeading) !== h) break
    node = parent
  }
  return node
}

/**
 * Встраивает блоки умений подкласса в DOM статьи класса (после cutSubclasses):
 * каждое умение встаёт после всех классовых способностей своего уровня.
 */
export function injectSubclassBlocks(content: Element, subclassSectionHtml: string, doc: Document): void {
  const subDoc = new DOMParser().parseFromString(subclassSectionHtml, 'text/html')
  const subBlocks = collectFeatureBlocks(subDoc.body)
  const classBlocks = collectFeatureBlocks(content)
  if (!subBlocks.length || !classBlocks.length) return

  const headings = new Set(classBlocks.map((b) => b.heading))
  const isHeading = (el: Element) => headings.has(el)

  // хвост списка умений: следующий крупный раздел после последнего умения класса
  const lastBoundary = boundaryNode(classBlocks[classBlocks.length - 1]!.heading, content, isHeading)
  let tail = lastBoundary.nextElementSibling
  while (tail && !tail.matches('h1, h2, .bigSectionTitle') && !tail.querySelector('h1, h2, .bigSectionTitle')) {
    tail = tail.nextElementSibling
  }

  for (const sub of [...subBlocks].sort((a, b) => a.level - b.level)) {
    const next = classBlocks.find((b) => b.level > sub.level)
    const before = next ? boundaryNode(next.heading, content, isHeading) : tail
    const parent = before?.parentNode ?? lastBoundary.parentNode
    if (!parent) continue

    const wrapper = doc.createElement('div')
    wrapper.className = 'ca-subfeat-block'
    for (const node of sub.nodes) {
      wrapper.appendChild(doc.importNode(node, true))
    }
    const title = wrapper.querySelector('h3, h4')
    if (title) {
      title.classList.add('ca-subfeat-title')
      if (!title.id) title.id = sub.anchorId
    }

    parent.insertBefore(wrapper, before ?? null)
  }
}

/**
 * Разбирает секцию подкласса на умения с уровнями: заголовок умения, у которого
 * рядом идёт маркер «N-й уровень» (напр. «3-й уровень, умение клятвы преданности»).
 */
export function parseSubclassFeatures(sectionHtml: string): SubclassFeature[] {
  if (typeof DOMParser === 'undefined') return []
  const doc = new DOMParser().parseFromString(sectionHtml, 'text/html')
  const out: SubclassFeature[] = []
  const seen = new Set<string>()
  for (const block of collectFeatureBlocks(doc.body)) {
    if (block.level < 1 || block.level > 20) continue
    const key = block.level + '|' + normFeatureName(block.name)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ level: block.level, name: block.name, anchorId: block.anchorId })
  }
  return out
}

export interface FeatureEntry {
  level: number
  name: string
  /** полный HTML блока умения (заголовок + тело) — для рендера в конструкторе */
  html: string
  /** якорь заголовка (id из dnd.su вида feature.*), на него ссылается таблица развития */
  anchorId: string
}

/**
 * Разбирает секцию (класса ИЛИ подкласса) на умения с уровнями и HTML.
 * Для конструктора «мультикласс»: собираем способности абстрактного персонажа
 * по выбранному уровню. Опции без уровня (воззвания, приёмы) сюда не попадают —
 * это отдельные под-умения, а не способности уровня.
 */
export function parseFeatureEntries(sectionHtml: string): FeatureEntry[] {
  if (typeof DOMParser === 'undefined') return []
  const doc = new DOMParser().parseFromString(sectionHtml, 'text/html')
  const content = doc.body.querySelector('.desc.card__article-body') ?? doc.body
  const out: FeatureEntry[] = []
  const seen = new Set<string>()
  for (const block of collectFeatureBlocks(content)) {
    if (block.level < 1 || block.level > 20) continue
    const key = block.level + '|' + normFeatureName(block.name)
    if (seen.has(key)) continue
    seen.add(key)
    const html = block.nodes.map((n) => (n as HTMLElement).outerHTML).join('')
    out.push({ level: block.level, name: block.name, html, anchorId: block.anchorId })
  }
  return out
}
