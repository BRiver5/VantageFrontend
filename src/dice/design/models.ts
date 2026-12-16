/**
 * Модели кубиков (GLB-описания граней из /dice/models) и раскладка граней в атласе: где грань,
 * её контур, центр и направление. Загружаются один раз на страницу; полые формы — отдельно, по нужде.
 */
import type { P2 } from './geom'
import type { WrapFrame } from './wrap'
import { usesHollow, type DiceDesign, type DieKind, type DieShape } from './types'

export interface FaceLabel {
  x: number
  y: number
  /** куда смотрит верх знака: atan2(dx, dy) в координатах грани */
  a: number
  /** размер относительно обычного */
  s: number
  text: string
}
export interface FaceLayout {
  value: number
  rect: [number, number, number, number]
  /** пикселей атласа на единицу грани */
  k: number
  poly: P2[]
  labels: FaceLabel[]
  /** полая форма: сколько треугольников медальона этой грани (по ним 3D-превью узнаёт грань под щелчком) */
  tris?: number
  /** сколько поворотов переводят рисунок грани сам в себя (у круглого медальона — по числу углов грани) */
  sym?: number
  /** положение грани в пространстве: по нему узоры «через грани» проецируются со сферы */
  frame?: WrapFrame
  /** старшая грань кубика (отмечает loadModels) */
  top?: boolean
}
export interface DieLayout {
  die: DieKind
  shape: DieShape
  faces: FaceLayout[]
}
export interface ModelFile {
  meshes: { name: string; [k: string]: unknown }[]
  colliderFaceMap: Record<string, Record<string, number>>
  vantageLayout: { atlas: { size: number; cell: number; grid: number; blank: [number, number, number, number] }; dice: Record<string, DieLayout> }
}
export interface Models {
  solid: ModelFile
  crystal: ModelFile
  /** полые формы: файл тяжёлый, грузится, только когда дизайну он нужен */
  hollow?: ModelFile
}

const fetchModel = (name: string) =>
  fetch(`/assets/dice/${name}.json`)
    .then((r) => (r.ok ? (r.json() as Promise<ModelFile>) : Promise.reject(new Error(name))))
    .then(markTop)

/**
 * Старшая грань каждого кубика (у d100 — «00», значение 0): её положение кладём в рамку каждой
 * грани, чтобы узоры через грани могли встать на неё (глаз «ока бездны» — в центр старшей грани).
 */
function markTop(file: ModelFile): ModelFile {
  for (const layout of Object.values(file.vantageLayout.dice)) {
    const rank = (v: number) => (layout.die === 'd100' && v === 0 ? 100 : v)
    const top = layout.faces.reduce((a, b) => (rank(b.value) > rank(a.value) ? b : a), layout.faces[0])
    const t = top?.frame
    if (!t) continue
    const h = t.n[0] * t.o[0] + t.n[1] * t.o[1] + t.n[2] * t.o[2]
    // направление на центр грани (у «воздушных змеев» d10 нормаль через него не проходит)
    const l = Math.hypot(...t.o)
    const anchor = { n: t.o.map((x) => x / l) as [number, number, number], r: t.r, ang: Math.atan(t.s / h) }
    for (const f of layout.faces) if (f.frame) f.frame.top = anchor
    top.top = true
  }
  return file
}
let modelsJob: Promise<Models> | null = null
let hollowJob: Promise<ModelFile> | null = null
let hollowFile: ModelFile | undefined

/**
 * Модели и раскладки (public/assets/dice, их строит scripts/dice/build-dice-models.mjs).
 * Полые формы — только если они есть в дизайне (или их попросили явно).
 */
export function loadModels(need?: Pick<DiceDesign, 'dice'> | boolean | null): Promise<Models> {
  modelsJob ??= Promise.all([fetchModel('solid'), fetchModel('crystal')]).then(([solid, crystal]) => ({ solid, crystal }))
  modelsJob.catch(() => (modelsJob = null))
  const wantHollow = need === true || (!!need && typeof need === 'object' && usesHollow(need))
  if (!wantHollow) return modelsJob.then((m) => ({ ...m, hollow: hollowFile }))
  hollowJob ??= fetchModel('hollow').then((h) => (hollowFile = h))
  hollowJob.catch(() => (hollowJob = null))
  return Promise.all([modelsJob, hollowJob]).then(([m, hollow]) => ({ ...m, hollow }))
}

/** Файл моделей для формы; полых ещё нет — обычная форма (пока грузится) */
export const modelFileOf = (models: Models, shape: DieShape): ModelFile =>
  shape === 'crystal' ? models.crystal : shape === 'hollow' ? (models.hollow ?? models.solid) : models.solid

export const layoutOf = (models: Models, die: DieKind, shape: DieShape): DieLayout =>
  modelFileOf(models, shape).vantageLayout.dice[die] ?? models.solid.vantageLayout.dice[die]
