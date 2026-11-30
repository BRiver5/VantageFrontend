/**
 * Объёмная область заклинания для изометрического рисунка: столбики-воксели над сеткой.
 * Сфера и аура — купол (полусфера над землёй), конус — верхняя половина конуса,
 * цилиндр и стена уходят вверх на свою высоту, куб — куб. Отпечаток на земле тот же,
 * что у плоской сетки (`areaGrid`), так что клетки совпадают с тем, что на столе.
 *
 * Оси не поворачиваем: направленные шаблоны идут вправо (+x) от заклинателя,
 * как на плоской сетке. Воксели полупрозрачные — заклинатель и центр видны насквозь.
 */
import type { Spell } from '../../api'
import { areaGrid, type AreaSpec } from './spellAreaGeometry'

const CELL_FT = 5
/** больше вокселей по стороне — рисунок мельчит, укрупняем кубик */
const MAX_VOXELS = 26

export interface Column {
  x: number
  y: number
  /** высота в кубиках (может быть дробной — тонкий квадрат на полу) */
  h: number
}

export interface VoxelScene {
  columns: Column[]
  /** пол: прямоугольник клеток */
  cols: number
  rows: number
  /** клетка заклинателя */
  caster: [number, number] | null
  /** точка, из которой исходит сфера (непрерывные координаты пола) */
  point: [number, number] | null
  /** сколько футов в одном кубике */
  unitFt: number
}

/** «высотой 40 футов», «высотой до 20 футов», «40 футов в высоту» */
export function heightFromText(text: string | null | undefined): number | null {
  if (!text) return null
  const m =
    /высот[а-яё]*\s+(?:до\s+)?(\d+)[-\s]?(?:футов[а-яё]*|фт)/i.exec(text) ??
    /(\d+)[-\s]?(?:футов[а-яё]*|фт\.?)\s+в\s+высоту/i.exec(text)
  return m ? Number(m[1]) : null
}

/** Высота цилиндра или стены в футах: из описания, иначе разумное умолчание */
export function areaHeightFt(spec: AreaSpec, s: Pick<Spell, 'description'>): number | null {
  if (spec.shape !== 'cylinder' && spec.shape !== 'wall') return null
  return heightFromText(s.description) ?? (spec.shape === 'cylinder' ? Math.max(10, spec.sizeFt * 2) : 10)
}

const dome = (r: number, d: number) => Math.max(1, Math.round(Math.sqrt(Math.max(0, r * r - d * d))))

export function voxelScene(spec: AreaSpec, heightFt: number | null = null): VoxelScene {
  // укрупняем кубик, если шаблон не помещается
  const span = (ft: number) => Math.round(ft / CELL_FT)
  const footprint =
    spec.shape === 'sphere' || spec.shape === 'cylinder' || spec.shape === 'emanation'
      ? 2 * span(spec.sizeFt) + 3
      : span(spec.sizeFt) + 2
  const tallest = Math.max(footprint, span(heightFt ?? 0))
  const k = Math.max(1, Math.ceil(tallest / MAX_VOXELS))
  const scaled: AreaSpec = { ...spec, sizeFt: spec.sizeFt / k, widthFt: spec.widthFt ? spec.widthFt / k : undefined }
  const unitFt = CELL_FT * k
  const g = areaGrid(scaled)
  const n = Math.max(1, Math.round(scaled.sizeFt / CELL_FT))
  const H = heightFt ? Math.max(1, Math.round(heightFt / unitFt)) : 1

  // высота столбика в координатах плоской сетки
  const heightAt = (x: number, y: number): number => {
    switch (spec.shape) {
      case 'sphere':
      case 'emanation':
        if (g.point) return dome(n, Math.hypot(x + 0.5 - g.point[0], y + 0.5 - g.point[1]))
        if (g.caster) return dome(n + 0.5, Math.hypot(x - g.caster[0], y - g.caster[1]))
        return 1
      case 'cylinder':
      case 'wall':
        return H
      case 'cone': {
        const cy = g.caster ? g.caster[1] : 0
        const dx = x + 0.5 - 1
        const dy = y - cy
        return dome(dx / 2, dy)
      }
      case 'line':
        return Math.max(1, Math.round((scaled.widthFt ?? CELL_FT) / CELL_FT))
      case 'cube':
        return n
      case 'square':
        return 0.18
      default:
        return 1
    }
  }

  const columns: Column[] = []
  for (const c of g.cells) {
    const [x, y] = c.split(',').map(Number)
    columns.push({ x, y, h: heightAt(x, y) })
  }
  return { columns, cols: g.cols, rows: g.rows, caster: g.caster, point: g.point, unitFt }
}
