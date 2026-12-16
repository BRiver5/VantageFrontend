/**
 * Клетки атласа: свободная клетка под картинку внутри хрусталя (coreCell) и плотная укладка
 * клеток одного кубика на маленький холст (packDie, packUvs) — вместо рисования целого атласа.
 */
import { DIE_KINDS, isGlassy, type DiceDesign, type DieKind } from './types'
import { type Models, layoutOf } from './models'

export type Rect = [number, number, number, number]

/**
 * Клетка атласа под картинку внутри хрусталя: свободный квадрат 2×2 клетки (не занятый
 * гранями кубиков этого набора и клеткой рёбер). Одна и та же для атласа и для модели (withCore).
 */
export function coreCell(models: Models, design: DiceDesign): Rect {
  const { cell, grid, blank } = models.solid.vantageLayout.atlas
  const used = new Set<string>()
  const mark = ([x, y, w, h]: number[]) => {
    for (let cx = Math.floor(x / cell); cx < Math.ceil((x + w) / cell); cx++)
      for (let cy = Math.floor(y / cell); cy < Math.ceil((y + h) / cell); cy++) used.add(`${cx},${cy}`)
  }
  mark(blank)
  for (const die of DIE_KINDS) for (const f of layoutOf(models, die, design.dice[die].shape).faces) mark(f.rect)
  const free = (cx: number, cy: number) => !used.has(`${cx},${cy}`)
  for (let cy = grid - 2; cy >= 0; cy--)
    for (let cx = grid - 2; cx >= 0; cx--)
      if (free(cx, cy) && free(cx + 1, cy) && free(cx, cy + 1) && free(cx + 1, cy + 1)) return [cx * cell, cy * cell, cell * 2, cell * 2]
  for (let cy = grid - 1; cy >= 0; cy--) for (let cx = grid - 1; cx >= 0; cx--) if (free(cx, cy)) return [cx * cell, cy * cell, cell, cell]
  return [0, 0, cell, cell]
}

/**
 * Плотная укладка клеток одного кубика: его грани, клетка рёбер и картинка хрусталя рядами
 * на маленьком холсте вместо целого атласа. Атлас набора — 2048² (на полке 4096²), а клетки
 * одного d20 — седьмая часть: рисовать и считать рельеф по всему атласу — секунды впустую.
 */
export interface Packing {
  /** сторона холста, px */
  size: number
  /** масштаб клеток относительно атласа */
  S: number
  /** сторона атласа модели (единицы UV) */
  atlas: number
  /** клетки в атласе и их место на холсте */
  cells: Rect[]
  dest: [number, number][]
  /** номер клетки рёбер (сразу за гранями) */
  edge: number
}

export function packDie(models: Models, design: DiceDesign, die: DieKind, S = 1): Packing {
  const info = models.solid.vantageLayout.atlas
  const faces = layoutOf(models, die, design.dice[die].shape).faces
  const cells: Rect[] = [...faces.map((f) => f.rect), info.blank]
  if (isGlassy(design.finish) && design.core) cells.push(coreCell(models, design))
  const full = info.size * S
  for (let size = 256; ; size *= 2) {
    let x = 0
    let y = 0
    let row = 0
    const dest = cells.map(([, , w, h]): [number, number] => {
      if (x + w * S > size) {
        x = 0
        y += row
        row = 0
      }
      const at: [number, number] = [x, y]
      x += w * S
      row = Math.max(row, h * S)
      return at
    })
    if (y + row <= size || size >= full) return { size, S, atlas: info.size, cells, dest, edge: faces.length }
  }
}

/** UV модели под укладку (текстура перевёрнута по высоте: y на холсте = (1 − v) · размер) */
export function packUvs(uvs: number[], p: Packing): number[] {
  const next = uvs.slice()
  for (let k = 0; k < uvs.length; k += 2) {
    // пометка картинки хрусталя — сдвиг u на 2 или 4 (theme.ts → CORE_VERTEX): сохраняем её
    const mark = uvs[k] > 1.5 ? Math.floor(uvs[k] / 2) * 2 : 0
    // осколки-переливы (u ≥ 6): текстуру не берут, их UV — данные для шейдера, не трогаем
    if (mark >= 6) continue
    const px = (uvs[k] - mark) * p.atlas
    const py = (1 - uvs[k + 1]) * p.atlas
    let j = p.cells.findIndex(([x, y, w, h]) => px >= x - 0.5 && px <= x + w + 0.5 && py >= y - 0.5 && py <= y + h + 0.5)
    // вне своих клеток — только скосы рёбер: их цвет в клетке рёбер
    if (j < 0) j = p.edge
    const [x, y] = p.cells[j]
    next[k] = (p.dest[j][0] + (px - x) * p.S) / p.size + mark
    next[k + 1] = 1 - (p.dest[j][1] + (py - y) * p.S) / p.size
  }
  return next
}
