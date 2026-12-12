import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { usesMaterial, withCore, type ModelFile, type Models, type MeshData } from './render'
import { sanitizeDesign } from './sanitize'
import { FINISH } from './finish'
import { FINISHES, LABEL_MAX, defaultDesign, isGlassy, shapeAllowed, solid, type DiceDesign, type PatternLayer } from './types'
import { copyDieDesign, ownDesignParts } from '../workbench/state'

const file = (name: string) => JSON.parse(readFileSync(new URL(`../../../public/assets/dice/${name}.json`, import.meta.url), 'utf8')) as ModelFile
const models: Models = { solid: file('solid'), crystal: file('crystal') }
const values = (die: keyof DiceDesign['dice']) => models.solid.vantageLayout.dice[die].faces.map((f) => f.value)

const layer = (p: Partial<PatternLayer> = {}): PatternLayer => ({
  id: 'a1',
  t: 'pattern',
  pattern: 'wrap-marble',
  paint: solid('#ffffff'),
  width: 0.05,
  density: 2,
  inset: 0,
  rot: 0,
  seed: 1,
  mode: 'paint',
  blend: 'source-over',
  opacity: 1,
  ...p,
})

describe('материал слоёв и чисел', () => {
  it('sanitize оставляет металл и свечение, краску не пишет', () => {
    const d = defaultDesign()
    d.layers = [layer({ material: 'metal' }), layer({ id: 'b', material: 'glow' }), layer({ id: 'c', material: 'paint' })]
    d.numbers = { ...d.numbers, material: 'glow' }
    const raw = JSON.parse(JSON.stringify(d)) as Record<string, unknown>
    ;(raw.layers as Record<string, unknown>[])[2].material = 'lava'
    const s = sanitizeDesign(raw)
    expect(s.layers.map((l) => l.material)).toEqual(['metal', 'glow', undefined])
    expect(s.numbers.material).toBe('glow')
  })
  it('usesMaterial находит металл в слое грани и свечение в числах кубика', () => {
    const d = defaultDesign()
    expect(usesMaterial(d, 'metal')).toBe(false)
    expect(usesMaterial(d, 'glow')).toBe(false)
    d.dice.d6.faces['3'] = [layer({ material: 'metal' })]
    d.dice.d8.numbers = { ...d.numbers, material: 'glow' }
    expect(usesMaterial(d, 'metal')).toBe(true)
    expect(usesMaterial(d, 'glow')).toBe(true)
  })
  it('скрытый слой не считается', () => {
    const d = defaultDesign()
    d.layers = [layer({ material: 'metal', hidden: true })]
    expect(usesMaterial(d, 'metal')).toBe(false)
  })
})

describe('отделки', () => {
  it('у каждой отделки есть свет, sanitize их принимает', () => {
    for (const f of FINISHES) {
      expect(FINISH[f]).toBeDefined()
      expect(sanitizeDesign({ ...defaultDesign(), finish: f }).finish).toBe(f)
    }
  })
  it('матовое стекло — прозрачное, как хрусталь: картинка внутри есть', () => {
    expect(isGlassy('frost')).toBe(true)
    expect(isGlassy('pearl')).toBe(false)
    const raw = models.solid.meshes.find((m) => m.name === 'd20') as unknown as MeshData
    const d: DiceDesign = { ...defaultDesign(), finish: 'frost', core: { layers: [], size: 0.8, glow: '#ffaa00' } }
    expect(withCore(raw, models, d, 'd20').coreTris).toBeGreaterThan(0)
    expect(withCore(raw, models, { ...d, finish: 'pearl' }, 'd20').coreTris).toBe(0)
  })
})

describe('свои слова на гранях', () => {
  it('sanitize: только значения граней, обрезка до LABEL_MAX, без управляющих символов, пустые выкидываются', () => {
    const d = defaultDesign() as unknown as Record<string, unknown>
    const dice = d.dice as Record<string, Record<string, unknown>>
    dice.d20.labels = { '20': 'КРИТ', '1': '  ', x: 'nope', '7': 'ОЧЕНЬ-ДЛИННОЕ-СЛОВО', '5': 'a\u0007b' }
    const s = sanitizeDesign(d)
    expect(s.dice.d20.labels).toEqual({ '20': 'КРИТ', '7': 'ОЧЕНЬ-ДЛИННОЕ-СЛОВО'.slice(0, LABEL_MAX), '5': 'ab' })
    expect(s.dice.d6.labels).toBeUndefined()
  })
})

describe('copyDieDesign', () => {
  const base = () => {
    const d = defaultDesign()
    d.dice.d20 = {
      ...d.dice.d20,
      shape: 'crystal',
      body: solid('#123456'),
      numbers: { ...d.numbers, size: 1.4 },
      layers: [layer()],
      faces: { '20': [layer({ id: 'f20' })], '3': [layer({ id: 'f3' })] },
      labels: { '20': 'КРИТ', '1': 'ПРОВАЛ' },
    }
    return d
  }
  it('переносит корпус, числа, слои, грани и слова по совпадающим значениям', () => {
    const d = copyDieDesign(base(), 'd20', ['d6', 'd12'], values)
    expect(d.dice.d6.body).toEqual(solid('#123456'))
    expect(d.dice.d6.numbers?.size).toBe(1.4)
    expect(d.dice.d6.layers).toHaveLength(1)
    // у d6 нет грани 20: только 3; слово — только на 1
    expect(Object.keys(d.dice.d6.faces)).toEqual(['3'])
    expect(d.dice.d6.labels).toEqual({ '1': 'ПРОВАЛ' })
    expect(Object.keys(d.dice.d12.faces).sort()).toEqual(['3'])
    // форма кристалла: если у кубика она бывает
    expect(d.dice.d6.shape).toBe(shapeAllowed('d6', 'crystal') ? 'crystal' : base().dice.d6.shape)
  })
  it('копии слоёв — с новыми id и не делят объект с исходником', () => {
    const src = base()
    const d = copyDieDesign(src, 'd20', ['d8'], values)
    expect(d.dice.d8.layers[0].id).not.toBe(src.dice.d20.layers[0].id)
    ;(d.dice.d8.layers[0] as PatternLayer).paint = solid('#000000')
    expect((src.dice.d20.layers[0] as PatternLayer).paint).toEqual(solid('#ffffff'))
  })
  it('не трогает исходный кубик и не выбранные', () => {
    const src = base()
    const d = copyDieDesign(src, 'd20', ['d20', 'd4'], values)
    expect(d.dice.d20).toBe(src.dice.d20)
    expect(d.dice.d10).toBe(src.dice.d10)
  })
})

describe('ownDesignParts: что у кубика своего', () => {
  it('у нового набора своего нет ни у кого', () => {
    const d = defaultDesign()
    for (const die of Object.values(d.dice)) expect(ownDesignParts(die)).toEqual([])
  })
  it('замечает корпус, слои, рисунок на грани и слова', () => {
    const d = defaultDesign()
    d.dice.d6 = { ...d.dice.d6, body: solid('#ff0000'), layers: [layer()], faces: { '6': [layer({ id: 'x' })], '1': [] }, labels: { '6': 'МАКС' } }
    expect(ownDesignParts(d.dice.d6)).toEqual(['корпус', 'слои', 'рисунки на гранях', 'слова на гранях'])
  })
})
