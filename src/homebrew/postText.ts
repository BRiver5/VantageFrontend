/** Текст поста без разметки страницы: ссылки-карточки, разбор на куски, где свернуть длинный пост */

/* ---------- ссылки ---------- */

/** Ссылка на свой сайт — путём («/bestiary/…»), чужая — как есть */
export function normalizeLink(raw: string): string {
  try {
    const u = new URL(raw, window.location.origin)
    if (u.origin === window.location.origin) return `${u.pathname}${u.search}${u.hash}`
    return u.href
  } catch {
    return raw
  }
}

const CARD_LINE = /^\s*(https?:\/\/[^\s<>"']+|\/[\w-]+\/[^\s<>"']+)\s*$/i

/** Строка, в которой только ссылка, — адрес карточки; иначе null */
export function cardUrl(line: string): string | null {
  const m = CARD_LINE.exec(line)
  return m ? normalizeLink(m[1].replace(/[).,!?»]+$/, '')) : null
}

export type PostSegment = { t: 'md'; src: string } | { t: 'card'; url: string }

/** Текст поста по кускам: Markdown между карточками. Внутри ``` ссылки остаются текстом */
export function splitPost(text: string): PostSegment[] {
  const out: PostSegment[] = []
  let buf: string[] = []
  let fence = false
  const flush = () => {
    const src = buf.join('\n')
    if (src.trim()) out.push({ t: 'md', src })
    buf = []
  }
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence
    const url = fence ? null : cardUrl(line)
    if (url) {
      flush()
      out.push({ t: 'card', url })
    } else buf.push(line)
  }
  flush()
  return out
}

/* ---------- свёрнутый пост ---------- */

const FOLD_LINES = 9
const LINE_CHARS = 62
/** карточка занимает примерно три строки, картинка в тексте — восемь */
const CARD_LINES = 3
const PICTURE_LINES = 8

/** Абзацы: куски между пустыми строками; блок ``` не делится */
function paragraphs(src: string): string[] {
  const out: string[] = []
  let buf: string[] = []
  let fence = false
  const flush = () => {
    if (buf.length) out.push(buf.join('\n'))
    buf = []
  }
  for (const line of src.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence
    if (!fence && !line.trim()) flush()
    else buf.push(line)
  }
  flush()
  return out
}

const linesOf = (md: string) =>
  md.split('\n').reduce((n, line) => n + (/^\s*!\[/.test(line) ? PICTURE_LINES : Math.max(1, Math.ceil(line.length / LINE_CHARS))), 0)

/**
 * Начало длинного поста: режем только между абзацами и карточками. null — пост короткий, показываем весь.
 * clamp — первый же абзац огромный, делить нечего: его обрезает высота.
 */
export function foldPost(text: string): { head: string; clamp: boolean } | null {
  const blocks = splitPost(text).flatMap((s) =>
    s.t === 'card' ? [{ src: s.url, lines: CARD_LINES }] : paragraphs(s.src).map((src) => ({ src, lines: linesOf(src) })),
  )
  let used = 0
  let n = 0
  while (n < blocks.length && (n === 0 || used + blocks[n].lines <= FOLD_LINES)) used += blocks[n++].lines
  const clamp = used > FOLD_LINES * 1.6
  const rest = blocks.slice(n).reduce((sum, b) => sum + b.lines, 0)
  // ради пары строк не сворачиваем
  if (!clamp && rest < 3) return null
  return {
    head: blocks
      .slice(0, n)
      .map((b) => b.src)
      .join('\n\n'),
    clamp,
  }
}

/** Адреса карточек в тексте по порядку */
export const cardsOf = (text: string) => splitPost(text).flatMap((s) => (s.t === 'card' ? [s.url] : []))
