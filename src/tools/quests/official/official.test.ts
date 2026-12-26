import { describe, expect, it } from 'vitest'
import { midLevel, roomCodes } from './build'
import { calmOf } from './calm'
import { loadOfficial, OFFICIAL } from './index'

describe.each(OFFICIAL)('официальная кампания: $label', (info) => {
  it('данные сходятся: сцены, пути, люди, места, решения', async () => {
    const src = (await info.load()).default
    const c = await loadOfficial(info)
    const bad: string[] = []
    expect(c.id).toBe(info.id)
    expect(c.acts).toHaveLength(info.acts)
    const ids = c.acts.flatMap((a) => [...a.timeline.scenes, ...a.timeline.endings].map((x) => x.id))
    expect(new Set(ids).size).toBe(ids.length)
    const people = new Set(c.people.map((p) => p.key))
    const flags = new Map<string, number>(c.decisions.flatMap((d) => d.options.map((o) => [`${d.id}:${o.id}`, d.act] as const)))
    for (const a of c.acts) {
      const { scenes, endings, edges, start } = a.timeline
      const nodes = new Set([...scenes, ...endings].map((x) => x.id))
      for (const e of edges) if (!nodes.has(e.from) || !nodes.has(e.to)) bad.push(`нет узла: ${e.from} > ${e.to}`)
      for (const s of scenes) {
        if (!edges.some((e) => e.from === s.id)) bad.push(`тупик: ${s.id}`)
        if (!c.places.some((p) => p.key === s.at)) bad.push(`нет места ${s.at}: ${s.id}`)
        for (const p of s.people) if (!people.has(p)) bad.push(`нет человека ${p}: ${s.id}`)
      }
      const seen = new Set([start])
      const visit = (id: string, path: string[]) => {
        for (const e of edges.filter((x) => x.from === id)) {
          if (path.includes(e.to)) bad.push(`петля: ${id} > ${e.to}`)
          else {
            seen.add(e.to)
            visit(e.to, [...path, e.to])
          }
        }
      }
      visit(start, [start])
      for (const n of nodes) if (!seen.has(n)) bad.push(`не дойти: ${n}`)
    }
    src.acts.forEach((a, i) => {
      for (const s of a.scenes)
        for (const f of Object.keys(s.echoes ?? {})) if (!flags.has(f) || flags.get(f)! > i + 1) bad.push(`эхо без решения: ${f} в ${s.id}`)
    })
    for (const a of c.acts)
      for (const f of a.fights) if (!f.creatures.length || f.creatures.some((x) => !x.id || !x.count || !x.xp)) bad.push(`бой: ${f.title}`)
    const used = new Set<string>()
    const calm = calmOf(info.id, used)
    for (const a of c.acts) {
      for (const f of a.fights) calm.fight(f.scene, f.title)
      for (const meets of [a.meets, ...a.timeline.scenes.flatMap((s) => s.rooms ?? []).map((r) => r.meets)])
        for (const [key, m] of Object.entries(meets ?? {})) for (const v of m.variants) calm.meet(a.n, key, v.label)
    }
    for (const k of calm.unused()) bad.push(`calm.ts ни к чему не подошло: ${k}`)
    // планы: на месте все номера с карты книги, проходы видны с обеих сторон
    const plans = src.plans ?? {}
    for (const at of new Set([...Object.keys(plans), ...c.places.map((p) => p.key)])) {
      const rooms = c.acts
        .flatMap((a) => a.timeline.scenes.filter((s) => s.at === at).flatMap((s) => s.rooms ?? []))
        .filter((r) => r.n != null)
        .map((r) => ({ codes: roomCodes(r.n!), to: (r.to ?? []).map(String) }))
      const got = rooms.flatMap((r) => r.codes)
      const plan = plans[at] ? roomCodes(plans[at]) : []
      if (got.length && !plan.length) bad.push(`нет плана места: ${at}`)
      for (const n of plan) if (!got.includes(n)) bad.push(`нет комнаты ${at}: ${n}`)
      for (const n of got) if (!plan.includes(n) && !plan.includes(n.replace(/[a-zа-я]$/, ''))) bad.push(`лишняя комната ${at}: ${n}`)
      for (const n of got) if (/[а-я]/i.test(n)) bad.push(`русская буква в номере ${at}: ${n}`)
      if (new Set(got).size < got.length) bad.push(`комната записана дважды: ${at}`)
      for (const r of rooms)
        for (const t of r.to) if (!rooms.find((x) => x.codes.includes(t))?.to.some((x) => r.codes.includes(x))) bad.push(`проход ${at}: ${r.codes[0]} > ${t}`)
    }
    for (const e of src.epilogue) if (e.needs && !flags.has(e.needs)) bad.push(`эпилог без решения: ${e.needs}`)
    const answers = new Set([...src.acts.flatMap((a) => a.scenes.flatMap((s) => Object.keys(s.echoes ?? {}))), ...src.epilogue.map((e) => e.needs)])
    for (const f of flags.keys()) if (!answers.has(f)) bad.push(`ответ ни на что не влияет: ${f}`)
    for (const p of c.people) if (!p.scenes.length) bad.push(`человек без сцен: ${p.key}`)
    for (const p of c.places) if (!p.scenes.length) bad.push(`место без сцен: ${p.key}`)
    expect(bad).toEqual([])
  })
})

it('бои считаются для среднего уровня акта', () => {
  expect(['1–2', '2–4', '5–8', '9'].map(midLevel)).toEqual([1, 3, 6, 9])
})
