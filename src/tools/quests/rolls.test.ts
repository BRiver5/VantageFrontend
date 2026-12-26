import { describe, expect, it } from 'vitest'
import { countsOf } from './fight'
import { loadOfficial, OFFICIAL } from './official'
import { checkRows, diceIn, dieOf, parseRolls, rangeOf, splitRolls, sumOf, withRolled } from './rolls'

describe('таблицы бросков в тексте', () => {
  it('диапазоны через запятую, 00 – это сотня', () => {
    const t = parseRolls('Пляж: 01–07 ааракокры, 08 Артус Симбер, 09–99 припасы, 00 вайи.')!
    expect(t.intro).toBe('Пляж:')
    expect(t.rows.map((r) => r.text)).toEqual(['ааракокры', 'Артус Симбер', 'припасы', 'вайи'])
    expect(t.rows.map((r) => rangeOf(r, true))).toEqual(['01–07', '08', '09–99', '00'])
    expect(dieOf(t.rows)).toBe(100)
  })
  it('числа внутри строки не рвут таблицу', () => {
    const t = parseRolls('1: 2 фонаря, 10 фляг. 2: нож, 3 зм. 3: пайки на 4 дня. 4: ничего.')!
    expect(t.rows.map((r) => r.text)).toEqual(['2 фонаря, 10 фляг', 'нож, 3 зм', 'пайки на 4 дня', 'ничего'])
  })
  it('проверка на встречу делит кость порогом', () => {
    for (const [from, ranges] of [
      [11, ['1–10', '11–20']],
      [9, ['1–8', '9–20']],
    ] as const) {
      const rows = checkRows(20, from)
      expect(rows.map((r) => rangeOf(r, false))).toEqual(ranges)
      expect(dieOf(rows)).toBe(20)
    }
    expect(checkRows(6, 1, true).map((r) => `${rangeOf(r, false)} ${r.text.split(',')[0]}`)).toEqual(['1 встреча', '2–6 никого'])
  })
  it('обычный текст остаётся текстом', () => {
    expect(parseRolls('Удар 2к8, 15 футов. 3 гоблина ждут, 4 спят.')).toBeNull()
    expect(parseRolls('В сундуке 1 рубин, 2 топаза.')).toBeNull()
  })
  it('таблица, разбитая на строки списка, собирается; разные таблицы не слипаются', () => {
    const parts = splitRolls(['Раз в день.', '1–10: ничего.', '11–19: волк.', '20: дракон.', 'Лес: 1 a, 2 b, 3 c.'])
    expect(parts.map((p) => (typeof p === 'string' ? p : p.rows.length))).toEqual(['Раз в день.', 3, 3])
  })
  it('у «Гробницы» каждая местность покрывает к100 целиком', async () => {
    const c = await loadOfficial(OFFICIAL.find((o) => o.id === 'tomb')!)
    const tables = splitRolls(c.acts[1].events!).filter((x) => typeof x !== 'string')
    expect(tables).toHaveLength(9)
    expect(tables.map((t) => `${t.intro} ${dieOf(t.rows)}`)).toEqual(tables.map((t) => `${t.intro} 100`))
  })
  it('если в заголовке названа кость, под ним целая таблица с броском', { timeout: 30_000 }, async () => {
    const broken: string[] = []
    for (const o of OFFICIAL.filter((x) => !x.draft)) {
      const c = await loadOfficial(o)
      for (const [i, act] of c.acts.entries())
        for (const s of act.timeline.scenes)
          for (const r of s.rooms ?? []) {
            const die = Number(/(?:^|[ (])к(4|6|8|10|12|20|100)(?!\d)/.exec(r.name)?.[1])
            if (die && !r.text.split('\n\n').some((p) => dieOf(parseRolls(p)?.rows ?? [{ from: 0, to: 0, text: '' }]) === die))
              broken.push(`${o.id} ${i + 1}: ${r.name}`)
          }
    }
    expect(broken).toEqual([])
  })
})

describe('случайные встречи', () => {
  it.each([
    ['tomb', [2, 4, 5]],
    ['princes', [2, 4, 6, 7, 9, 10]],
    ['frost', [1]],
    ['strahd', [2, 4, 6, 7]],
    ['phandelver', [3, 4]],
  ])('для каждой строки таблиц известно, кто встретился: %s', async (id, acts) => {
    const c = await loadOfficial(OFFICIAL.find((o) => o.id === id)!)
    const lost: string[] = []
    for (const n of acts) {
      const act = c.acts[n - 1]
      const keys = Object.keys(act.meets!)
      for (const t of splitRolls(act.events!))
        if (typeof t !== 'string') {
          expect(dieOf(t.rows) || sumOf(t.rows), t.intro).toBeTruthy()
          for (const r of t.rows) if (!/^(никого|ничего|причуда)/.test(r.text) && !keys.some((k) => r.text.startsWith(k))) lost.push(`${n}: ${r.text}`)
        }
    }
    expect(lost).toEqual([])
    const variants = c.acts.flatMap((a) => Object.values(a.meets ?? {}).flatMap((m) => m.variants.map((v) => ({ ...v, die: m.die }))))
    for (const v of variants) expect(v.foes.every((f) => /^(\d+(к\d+)?|=)([+-]\d+)?$/.test(f.dice)) && (!v.die || v.to! <= v.die)).toBe(true)
  })
  it('в «Страде» без монстров только находки и ловушки', async () => {
    const c = await loadOfficial(OFFICIAL.find((o) => o.id === 'strahd')!)
    const bare = new Set<string>()
    const used = new Set<string>()
    for (const act of [c.acts[2], c.acts[8]])
      for (const t of splitRolls(act.events!))
        if (typeof t !== 'string')
          for (const r of t.rows) {
            if (act.meets![r.text]) used.add(r.text)
            else bare.add(r.text)
          }
    expect([...bare].sort()).toEqual(
      [
        'безделушка',
        'безделушка на дороге',
        'игрушка Блинского',
        'ложный след друидов',
        'могила',
        'невидимый слуга',
        'охотничий капкан',
        'свёрток в дупле',
        'труп',
      ].sort(),
    )
    for (const act of [c.acts[2], c.acts[8]]) for (const k of Object.keys(act.meets!)) expect(used.has(k), k).toBe(true)
  })
  it('у каждой записанной встречи есть строка в таблице', { timeout: 30_000 }, async () => {
    const lost: string[] = []
    for (const o of OFFICIAL) {
      const c = await loadOfficial(o)
      // соседние акты делят один набор встреч, поэтому строку ищем во всей кампании
      const rows = c.acts.flatMap((act) => splitRolls(act.events ?? []).flatMap((t) => (typeof t === 'string' ? [] : t.rows.map((r) => r.text))))
      for (const act of c.acts) for (const k of Object.keys(act.meets ?? {})) if (!rows.some((r) => r.startsWith(k))) lost.push(`${o.id} ${act.n}: ${k}`)
    }
    expect(lost).toEqual([])
  })
  it('встречи внутри сцен привязаны к своим таблицам', { timeout: 30_000 }, async () => {
    const lost: string[] = []
    const bare: Record<string, string[]> = {}
    for (const o of OFFICIAL) {
      const [c, src] = [await loadOfficial(o), (await o.load()).default]
      for (const [i, a] of src.acts.entries())
        for (const [where, meets] of Object.entries(a.roomMeets ?? {})) {
          const [scene, ...name] = where.split('/')
          const room = c.acts[i].timeline.scenes.find((s) => s.id === scene)?.rooms?.find((r) => r.name === name.join('/'))
          const rows = splitRolls(room?.text.split('\n\n') ?? []).flatMap((t) => (typeof t === 'string' ? [] : t.rows.map((r) => r.text)))
          for (const k of Object.keys(meets)) if (!rows.some((r) => r.startsWith(k)) || !room?.meets?.[k]) lost.push(`${o.id} ${where}: ${k}`)
          for (const r of rows) if (!Object.keys(meets).some((k) => r.startsWith(k))) (bare[o.id] ??= []).push(r)
        }
    }
    expect(lost).toEqual([])
    // в городе дроу без врагов остаются только мирные строки
    expect([...new Set(bare.abyss)].sort()).toEqual(['никого', 'редкие грибы', 'статуя Лолс'])
  })
  it('варианты встречи акта расходятся по строкам таблицы, на которую она ссылается', async () => {
    const c = await loadOfficial(OFFICIAL.find((o) => o.id === 'abyss')!)
    const traders = c.acts[1].timeline.scenes.flatMap((s) => s.rooms ?? []).find((r) => r.name === 'Торговцы, к4')!
    expect(Object.values(traders.meets!).map((m) => m.variants[0].foes[0].name)).toEqual(['Глубинный гном (Свирфнеблин)', 'Дроу', 'Дуэргар', 'Куо-тоа'])
  })
  it('кости внутри выпавшей строки бросаются и подписываются', () => {
    expect(diceIn('Аша и 1к4 молящихся дроу')).toEqual([{ n: 1, sides: 4, bonus: 0, times: 1 }])
    expect(withRolled('Аша и 1к4 молящихся дроу', [3])).toBe('Аша и 1к4 (3) молящихся дроу')
    expect(withRolled('сундук, 3к6×100 зм и 1к4+1 камня +2', [11, 2])).toBe('сундук, 3к6×100 (1100) зм и 1к4+1 (3) камня +2')
    expect(diceIn('бросьте к20, 5 гоблинов')).toEqual([])
  })
  it('слух ведёт в сцены, где есть с кем драться', async () => {
    const c = await loadOfficial(OFFICIAL.find((o) => o.id === 'frost')!)
    const variants = Object.values(c.acts[0].meets!).flatMap((m) => m.variants)
    for (const v of variants) {
      expect(v.foes.length, v.label).toBeGreaterThan(0)
      expect(
        c.acts[v.scene!.act - 1].timeline.scenes.some((s) => s.id === v.scene!.id),
        v.label,
      ).toBe(true)
    }
  })
  it('число противников: кость с прибавкой, «столько же» и просто число', () => {
    const foe = (name: string, dice: string) => ({ id: name, slug: '', name, cr: 1, xp: 200, dice })
    const got = countsOf([foe('a', '2к4'), foe('b', '=+1'), foe('c', '3'), foe('d', '1к4+3')], [[2, 4], [1]])
    expect(got.map((x) => x.count)).toEqual([6, 7, 3, 4])
    expect(countsOf([foe('a', '1к4-1'), foe('b', '2')], [[1]]).map((x) => x.id)).toEqual(['b'])
  })
  it('после проверки на встречу есть таблица, которую можно бросить', { timeout: 30_000 }, async () => {
    const found: string[] = []
    for (const o of OFFICIAL) {
      const c = await loadOfficial(o)
      for (const act of c.acts) {
        if (!act.eventCheck) continue
        found.push(`${c.id} ${act.n}`)
        const { die, from, when } = act.eventCheck
        for (const f of [from, when?.from ?? from]) expect(dieOf(checkRows(die, f))).toBe(die)
        const tables = splitRolls(act.events!).filter((x) => typeof x !== 'string')
        expect(tables.length, `${c.id} ${act.n}`).toBeGreaterThan(0)
        for (const t of tables) expect(dieOf(t.rows) || sumOf(t.rows), t.intro).toBeTruthy()
      }
    }
    expect(found.length).toBe(17)
  })
})
