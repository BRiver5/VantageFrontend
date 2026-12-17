/** HTML секции выбранного подкласса: из его собственного описания или из статьи родительского класса. */
import { isHtmlDescription } from './text'

/**
 * Достаёт из HTML класса секцию конкретного подкласса (по названию) — тело блока
 * «.hide-next заголовок» + «.hide-wrapper». Возвращает внутренний HTML тела
 * (без дублирующего заголовка-названия) или null, если не нашли.
 */
export function extractSubclassHtml(classHtml: string, subclassName: string): string | null {
  if (typeof DOMParser === 'undefined') return null
  const norm = (s: string) =>
    s
      .toLocaleLowerCase('ru')
      .replace(/[«»"'`]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  const target = norm(subclassName)
  if (!target) return null
  const doc = new DOMParser().parseFromString(classHtml, 'text/html')
  const content = doc.body.querySelector('.desc.card__article-body') ?? doc.body
  const head = Array.from(content.querySelectorAll('.hide-next')).find((h) => norm(h.textContent ?? '') === target)
  const body = head?.nextElementSibling
  if (!body || !body.classList.contains('hide-wrapper')) return null
  return body.innerHTML
}

/**
 * Тело описания подкласса без обёртки hide-next / hide-wrapper.
 * В актуальном API полный HTML лежит в `subclass.description`, а не в статье класса.
 */
function unwrapSubclassBody(html: string): string | null {
  if (typeof DOMParser === 'undefined') return null
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const wrapper = doc.body.querySelector('.hide-wrapper')
  if (wrapper) return wrapper.innerHTML
  // уже развёрнутое тело с заголовками умений
  if (doc.body.querySelector('h3, h4')) return doc.body.innerHTML
  return null
}

/**
 * HTML умений подкласса: сначала собственный `description` подкласса,
 * иначе — вырезка из HTML родительского класса (старый формат dnd.su).
 */
export function resolveSubclassSectionHtml(
  subclassDescription: string | null | undefined,
  subclassName: string,
  parentClassHtml?: string | null,
): string | null {
  if (subclassDescription && isHtmlDescription(subclassDescription)) {
    const own = unwrapSubclassBody(subclassDescription)
    if (own) return own
  }
  if (parentClassHtml) return extractSubclassHtml(parentClassHtml, subclassName)
  return null
}
