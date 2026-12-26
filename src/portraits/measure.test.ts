import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { beforeAll, expect, test } from 'vitest'
// @ts-expect-error модуль без типов
import { Head } from './geom.mjs'
// @ts-expect-error модуль без типов
import { Caliper } from './measure.mjs'
// @ts-expect-error модуль без типов
import { fromTags } from './people.mjs'

const KIND = { float32: Float32Array, uint16: Uint16Array, int16: Int16Array, uint8: Uint8Array }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let caliper: any

beforeAll(() => {
  const z = gunzipSync(readFileSync('public/portraits/base.pack')),
    n = z.readUInt32LE(0),
    head = JSON.parse(z.subarray(4, 4 + n).toString())
  for (const [k, [t, at, len]] of Object.entries(head.arrays as Record<string, [string, number, number]>)) {
    const T = KIND[t as keyof typeof KIND],
      w = T.BYTES_PER_ELEMENT,
      src = z.subarray(4 + n + at),
      out = new Uint8Array(len * w)
    for (let b = 0; b < w; b++) for (let i = 0; i < len; i++) out[i * w + b] = src[b * len + i]
    head.arrays[k] = new T(out.buffer)
  }
  caliper = new Caliper(new Head(head))
})

const TAGS = {
  people: 'человек',
  sex: 'f',
  age: 'молодой',
  skin: 'светлая',
  eyes: 'карие',
  hair: 'тёмные',
  hair_style: 'длинные',
  clothes: 'рубаха',
  mood: 'calm',
}

test('подгонка выводит лицо на заданные пропорции', () => {
  // лицо среднее: проверяется подгонка, а не то, кто попался из библиотеки
  const d = { ...fromTags(TAGS, 7), m: {} },
    goal = { ...d.goal, gap: 0.36, nose: 0.38, jaw: 1.34, tall: 1.28 }
  const got = caliper.measure({ ...d, m: caliper.solve(d, goal) })
  for (const k of ['gap', 'nose', 'jaw', 'tall']) expect(Math.abs(got[k] / goal[k] - 1)).toBeLessThan(0.05)
})

test('одни и те же теги с другим зерном дают заметно другое лицо, с тем же — то же самое', () => {
  const of = (seed: number) => caliper.measure(caliper.pose(fromTags(TAGS, seed)))
  expect(of(7)).toEqual(of(7))
  // у живых людей библиотеки разброс челюсти в этой группе 4,8 %
  const jaws = Array.from({ length: 60 }, (_, i) => of(i + 1).jaw as number),
    mean = jaws.reduce((a, b) => a + b) / 60
  expect(Math.sqrt(jaws.reduce((a, b) => a + (b - mean) ** 2, 0) / 60) / mean).toBeGreaterThan(0.035)
})
