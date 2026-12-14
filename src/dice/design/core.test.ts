import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { dieMesh, withCore, type MeshData, type ModelFile, type Models } from './render'
import { CORE_FACINGS, defaultDesign, type DiceDesign, type DieKind } from './types'

const file = (name: string) => JSON.parse(readFileSync(new URL(`../../../public/assets/dice/${name}.json`, import.meta.url), 'utf8')) as ModelFile
const models: Models = { solid: file('solid'), crystal: file('crystal') }

const glass = (facing: (typeof CORE_FACINGS)[number], size: number): DiceDesign => ({
  ...defaultDesign(),
  finish: 'glass',
  core: { layers: [], size, glow: '#ffaa00', facing },
})

describe('withCore: картинка внутри хрусталя', () => {
  for (const die of ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'] as DieKind[])
    it(`${die}: пластинка не выходит из кубика ни при каком повороте`, () => {
      const raw = models.solid.meshes.find((m) => m.name === die) as unknown as MeshData
      // вписанный шар: ближайшая к центру плоскость грани
      const faces = models.solid.vantageLayout.dice[die].faces
      const inner = Math.min(...faces.map((f) => Math.abs(f.frame!.n.reduce((s, n, i) => s + n * f.frame!.o[i], 0))))
      for (const facing of CORE_FACINGS) {
        const { mesh, coreTris } = withCore(raw, models, glass(facing, 1.2), die)
        expect(coreTris).toBeGreaterThan(2)
        const count = mesh.positions.length - raw.positions.length
        for (let k = 0; k < count; k += 3) expect(Math.hypot(mesh.positions[k], mesh.positions[k + 1], mesh.positions[k + 2])).toBeLessThan(inner)
        // пометка для шейдера: u сдвинут на 2 (сквозь крит) или 4 (к камере)
        const u = mesh.uvs[0]
        expect(Math.floor(u / 2) * 2).toBe(facing === 'camera' ? 4 : 2)
        // треугольники граней сдвинуты на пластинку, их столько же
        expect(mesh.indices.length - raw.indices.length).toBe(coreTris * 3)
      }
    })

  it('без хрусталя модель не меняется', () => {
    const raw = models.solid.meshes.find((m) => m.name === 'd20') as unknown as MeshData
    expect(withCore(raw, models, { ...glass('top', 1), finish: 'gloss' }, 'd20').mesh).toBe(raw)
  })
})

describe('dieMesh: переливы внутри хрусталя', () => {
  const prism = (): DiceDesign => ({ ...defaultDesign(), finish: 'glass', shards: { count: 300, size: 0.3, seed: 7 } })
  for (const file of ['solid', 'crystal'] as const)
    for (const die of Object.keys(models[file].vantageLayout.dice) as DieKind[])
      it(`${file} ${die}: осколки внутри кубика, помечены для шейдера`, () => {
        const design = prism()
        if (file === 'crystal') design.dice[die] = { ...design.dice[die], shape: 'crystal' }
        const raw = models[file].meshes.find((m) => m.name === die) as unknown as MeshData
        const { mesh, coreTris } = dieMesh(raw, models, design, die)
        expect(coreTris).toBeGreaterThan(150)
        expect(mesh.indices.length - raw.indices.length).toBe(coreTris * 3)
        const planes = models[file].vantageLayout.dice[die].faces.map((f) => ({ n: f.frame!.n, d: f.frame!.n.reduce((s, n, i) => s + n * f.frame!.o[i], 0) }))
        const shardVerts = mesh.positions.length / 3 - raw.positions.length / 3
        for (let i = 0; i < shardVerts; i++) {
          expect(mesh.uvs[i * 2]).toBeGreaterThan(6)
          const p = [mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]]
          for (const pl of planes) expect(pl.n[0] * p[0] + pl.n[1] * p[1] + pl.n[2] * p[2]).toBeLessThan(pl.d)
        }
        // одна и та же раскладка при одном seed — кубик не «перемешивается» при каждой сборке
        expect(dieMesh(raw, models, design, die).mesh.positions).toEqual(mesh.positions)
      })

  it('без хрусталя осколков нет', () => {
    const raw = models.solid.meshes.find((m) => m.name === 'd20') as unknown as MeshData
    expect(dieMesh(raw, models, { ...prism(), finish: 'gloss' }, 'd20').coreTris).toBe(0)
  })
})
