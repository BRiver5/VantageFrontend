/**
 * Что не влезло на первую страницу. Страница рисуется целиком в колонках
 * фиксированной высоты, потом замеряется: строки блоков (снаряжение, умения, атаки),
 * вылезшие за низ колонки, и блоки, начавшиеся ниже, уходят в «продолжение»
 * на следующей странице. Пересчёт — при смене раскладки, правках и после шрифтов.
 */
import { useEffect, useLayoutEffect, useState, type RefObject } from 'react'
import { NO_SPILL, type BlockId, type Spill } from './printLayout'

const MM = 96 / 25.4
/** запас снизу: рамка блока и разница между экраном и печатью */
const PAD_PX = 3 * MM

/** Нижний край содержимого блока: рамки последнего блока колонки растянуты до низа листа, их не считаем */
function contentBottom(block: HTMLElement): number {
  let max = 0
  for (const el of Array.from(block.querySelectorAll<HTMLElement>('*'))) {
    if (el.classList.contains('ps-box') || el.classList.contains('ps-fill') || el.closest('.ps-slot-tools')) continue
    max = Math.max(max, el.getBoundingClientRect().bottom)
  }
  return max
}

export function measureSpill(cols: HTMLElement[]): Spill {
  const out: Spill = { keep: {}, whole: [] }
  for (const col of cols) {
    const bottom = col.getBoundingClientRect().bottom - PAD_PX
    let spilling = false
    for (const block of Array.from(col.querySelectorAll<HTMLElement>(':scope > [data-block]'))) {
      const id = block.dataset.block as BlockId
      if (spilling) {
        out.whole.push(id)
        continue
      }
      const rect = block.getBoundingClientRect()
      if (rect.top >= bottom - 8 * MM) {
        // блок начался у самого низа — переносим целиком
        out.whole.push(id)
        spilling = true
        continue
      }
      const items = Array.from(block.querySelectorAll<HTMLElement>('[data-item]'))
      if (items.length) {
        const cut = items.findIndex((it) => it.getBoundingClientRect().bottom > bottom)
        if (cut === -1) continue
        if (cut === 0) out.whole.push(id)
        else out.keep[id] = cut
        spilling = true
        continue
      }
      // блок без строк: вылез содержимым — переносим целиком
      if (contentBottom(block) > bottom) {
        out.whole.push(id)
        spilling = true
      }
    }
  }
  return out
}

/** `null` — идёт замер: страница рисуется без переносов */
export function usePageSpill(colsRef: RefObject<HTMLDivElement | null>, deps: unknown[]): Spill | null {
  const [spill, setSpill] = useState<Spill | null>(null)
  const [fontsTick, setFontsTick] = useState(0)

  useEffect(() => {
    let alive = true
    void document.fonts?.ready.then(() => alive && setFontsTick((t) => t + 1))
    return () => {
      alive = false
    }
  }, [])

  // любая смена — заново замерить
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => setSpill(null), [...deps, fontsTick])

  useLayoutEffect(() => {
    if (spill !== null || !colsRef.current) return
    const cols = Array.from(colsRef.current.querySelectorAll<HTMLElement>(':scope > .ps-col'))
    setSpill(cols.length ? measureSpill(cols) : NO_SPILL)
  }, [spill, colsRef])

  return spill
}
