import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { withEdges } from './edges'
import type { MeshData } from './render'

type Mesh = MeshData & { name: string }
const load = (file: string): Mesh[] =>
  (JSON.parse(readFileSync(new URL(`../../../public/assets/dice/${file}.json`, import.meta.url), 'utf8')) as { meshes: Mesh[] }).meshes.filter(
    (m) => !m.name.endsWith('_collider'),
  )

/** Сколько вершин у многогранника: острые рёбра сводят все вершины скоса в них */
const CORNERS: Record<string, Record<string, number>> = {
  solid: { d4: 4, d6: 8, d8: 6, d10: 12, d12: 20, d20: 12, d100: 12 },
  crystal: { d4: 10, d6: 14, d8: 18, d10: 22, d12: 26 },
}

/** Точки, к которым сошлись вершины (кроме центров граней — их меньше, они остались на месте) */
function distinct(p: number[], eps: number): number[][] {
  const out: number[][] = []
  for (let i = 0; i < p.length; i += 3) {
    const q = [p[i], p[i + 1], p[i + 2]]
    if (!out.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) < eps)) out.push(q)
  }
  return out
}

describe('withEdges', () => {
  for (const file of ['solid', 'crystal'] as const)
    for (const mesh of load(file)) {
      it(`${file} ${mesh.name}: острые рёбра сводят скос в вершины многогранника`, () => {
        const sharp = withEdges(mesh, 0)
        expect(sharp.indices).toBe(mesh.indices)
        const faces = mesh.indices.length / 3
        // центров граней по одному на грань; остальные — в вершинах
        const pts = distinct(sharp.positions, 1e-4)
        const centres = distinct(mesh.positions, 1e-6).length - distinct(sharp.positions, 1e-6).length
        expect(centres).toBeGreaterThan(0)
        expect(pts.length).toBeLessThan(faces)
        expect(pts.length - CORNERS[file][mesh.name]).toBe(new Set(groupsOf(mesh)).size)
      })
    }

  it('скругление 1 возвращает модель как есть', () => {
    const mesh = load('solid')[0]
    expect(withEdges(mesh, 1)).toBe(mesh)
    expect(withEdges(mesh, undefined)).toBe(mesh)
  })

  it('скругление больше 1 отодвигает скос от вершины, но не дальше центра грани', () => {
    const mesh = load('solid').find((m) => m.name === 'd6')!
    const r = (m: MeshData) => Math.max(...Array.from({ length: m.positions.length / 3 }, (_, i) => Math.hypot(m.positions[i * 3], m.positions[i * 3 + 1], m.positions[i * 3 + 2])))
    expect(r(withEdges(mesh, 2.5))).toBeLessThan(r(mesh))
    expect(r(withEdges(mesh, 0))).toBeGreaterThan(r(mesh))
    expect(withEdges(mesh, 1000).positions.every(Number.isFinite)).toBe(true)
  })
})

/** Нормали граней (по плоским треугольникам) — сколько граней у модели */
function groupsOf(m: MeshData): string[] {
  const out: string[] = []
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = [m.indices[t], m.indices[t + 1], m.indices[t + 2]]
    const n = (i: number) => [m.normals[i * 3], m.normals[i * 3 + 1], m.normals[i * 3 + 2]]
    const d = (u: number[], v: number[]) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
    if (d(n(a), n(b)) > 0.9995 && d(n(a), n(c)) > 0.9995) out.push(n(a).map((x) => x.toFixed(2)).join())
  }
  return out
}
