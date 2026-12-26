/**
 * Белая бумага вокруг рисунка → прозрачность: портрет стоит на тёмной странице, и белый лист там режет глаз.
 * Белое убирается от краёв и в крупных чистых просветах, а светлое внутри фигуры остаётся.
 */
type Pixels = { data: Uint8ClampedArray; width: number; height: number }

/** светлее — бумага, темнее — рисунок, между ними край фигуры или мягкая тень */
const PAPER = 250
const INK = 205
/** чистый просвет меньше этой доли листа — блик, а не бумага */
const GAP = 1 / 600

export function clearPaper({ data, width, height }: Pixels): void {
  const total = width * height
  const light = (p: number) => (data[p * 4 + 3] < 8 ? 255 : Math.min(data[p * 4], data[p * 4 + 1], data[p * 4 + 2]))
  const seen = new Uint8Array(total)
  const paper: number[] = []

  /** вся область светлее level вокруг точки */
  const spread = (from: number[], level: number) => {
    const found: number[] = []
    const stack = from.filter((p) => !seen[p] && light(p) >= level)
    for (const p of stack) seen[p] = 1
    while (stack.length) {
      const p = stack.pop()!
      found.push(p)
      const x = p % width
      for (const n of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p - width, p + width]) {
        if (n < 0 || n >= total || seen[n] || light(n) < level) continue
        seen[n] = 1
        stack.push(n)
      }
    }
    return found
  }

  const edge: number[] = []
  for (let x = 0; x < width; x++) edge.push(x, total - 1 - x)
  for (let y = 0; y < height; y++) edge.push(y * width, y * width + width - 1)
  for (const p of spread(edge, INK)) paper.push(p)
  // рисунок во весь лист: у краёв бумаги почти нет, трогать нечего
  const white = edge.filter((p) => light(p) >= PAPER - 10).length
  if (white < edge.length * 0.5) return
  for (let p = 0; p < total; p++) {
    if (seen[p] || light(p) < PAPER + 3) continue
    const gap = spread([p], PAPER)
    if (gap.length >= total * GAP) for (const g of gap) paper.push(g)
  }

  for (const p of paper) {
    const i = p * 4
    const a = Math.max(0, Math.min(1, (PAPER - light(p)) / (PAPER - INK)))
    // из цвета вычитается подмешанная бумага, иначе по краю останется белая кайма
    if (a > 0) for (let k = i; k < i + 3; k++) data[k] = (data[k] - 255 * (1 - a)) / a
    data[i + 3] *= a
  }
}
