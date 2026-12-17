/** Импорт из Long Story Short: разбор файла экспорта в героев (без запросов к серверу). */
import { DEFAULT_SKILLS, type AbilityKey } from '../../types/character'

type PM = { type?: string; text?: string; content?: PM[]; attrs?: Record<string, unknown>; marks?: { type: string }[] }
type Val<T> = { value?: T } | undefined

export interface LssHero {
  key: string
  name: string
  edition: string
  classes: { name: string; id: string | null; level: number }[]
  subclass: { name: string; id: string | null } | null
  race: { name: string; id: string | null } | null
  subrace: { name: string; id: string | null } | null
  background: { name: string; id: string | null } | null
  level: number
  xp: number
  alignment: string
  info: { age: string; height: string; weight: string; eyes: string; skin: string; hair: string }
  scores: Record<AbilityKey, number>
  /** наши ключи навыков с владением */
  skills: string[]
  expertise: string[]
  hp: { max: number; current: number }
  ac: number | null
  speed: number | null
  weapons: { name: string; dmg: string; ability: string; prof: boolean }[]
  coins: { cp: number; sp: number; ep: number; gp: number; pp: number }
  feats: { name: string; hint: string | null }[]
  gear: { name: string; qty: number }[]
  magic: { name: string; qty: number }[]
  texts: Record<string, string>
  avatar: string | null
  spellsCount: number
}

/** Документ ProseMirror → текст: абзацы строками, спойлеры — заголовок и тело */
export function pmText(doc: unknown): string {
  const out: string[] = []
  const walk = (n: PM | undefined, into: string[]) => {
    if (!n) return
    if (n.type === 'text') {
      into.push(n.text ?? '')
      return
    }
    if (n.type === 'resource') return
    if (n.type === 'paragraph' || n.type === 'heading' || n.type === 'spoilerSummary' || n.type === 'listItem') {
      const line: string[] = []
      for (const c of n.content ?? []) walk(c, line)
      out.push(line.join('').trim())
      return
    }
    for (const c of n.content ?? []) walk(c, into)
  }
  const root = (doc as { data?: PM } | null)?.data ?? (doc as PM)
  if (root && typeof root === 'object') walk(root, out)
  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Названия черт: первые строки абзацев и заголовки спойлеров; id LSS — подсказка */
function featNames(doc: unknown): { name: string; hint: string | null }[] {
  const root = (doc as { data?: PM } | null)?.data
  const found = new Map<string, string | null>()
  const visit = (n: PM | undefined) => {
    if (!n) return
    if (n.type === 'spoiler') {
      const summary = n.content?.find((c) => c.type === 'spoilerSummary')
      const name = pmText({ data: summary }).trim()
      const block = typeof n.attrs?.blockId === 'string' ? (n.attrs.blockId as string) : null
      if (name) found.set(name, block && block !== 'all' ? block.replace(/-/g, ' ') : null)
      return
    }
    if (n.type === 'paragraph') {
      const t = pmText({ data: n }).trim()
      if (t && t.length <= 60 && !/[.:]$/.test(t)) for (const part of t.split(/[,;]/)) if (part.trim() && !found.has(part.trim())) found.set(part.trim(), null)
      return
    }
    for (const c of n.content ?? []) visit(c)
  }
  visit(root)
  return [...found].map(([name, hint]) => ({ name, hint }))
}

const NUM_WORDS: Record<string, number> = { один: 1, одна: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10 }
/** «Священный символ, 5 палочек благовоний, 10 дротиков» → предметы с количеством */
export function splitGear(text: string): { name: string; qty: number }[] {
  return text
    .split(/[,;\n•]+|\s+и\s+(?=\d)/)
    .map((s) => s.replace(/^[-–—*\s]+/, '').trim())
    .filter((s) => s.length > 1)
    .map((s) => {
      const m = /^(\d+)\s*(?:x|х|шт\.?)?\s+(.+)$/i.exec(s) ?? /^(.+?)\s*[x×х]\s*(\d+)$/i.exec(s)
      if (m) return /^\d/.test(m[1]) ? { name: m[2].trim(), qty: Number(m[1]) } : { name: m[1].trim(), qty: Number(m[2]) }
      const w = /^(\S+)\s+(.+)$/.exec(s)
      if (w && NUM_WORDS[w[1].toLowerCase()]) return { name: w[2].trim(), qty: NUM_WORDS[w[1].toLowerCase()] }
      return { name: s, qty: 1 }
    })
}

const SKILL_KEYS = new Map(DEFAULT_SKILLS.map((s) => [s.key.replace(/_/g, ' '), s.key]))

/** «Монах(4)», «Воин 3 / Плут 2», «Чародей» → классы с уровнями */
function parseClasses(raw: string, id: string | null, total: number): LssHero['classes'] {
  const parts = raw
    .split(/[/,;+]/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length === 0) return []
  const list = parts.map((p) => {
    const m = /^(.+?)\s*[([]?\s*(\d{1,2})\s*[)\]]?$/.exec(p)
    return m ? { name: m[1].trim(), id: null as string | null, level: Number(m[2]) } : { name: p, id: null as string | null, level: 0 }
  })
  if (list.length === 1) {
    list[0].id = id
    if (!list[0].level) list[0].level = Math.max(1, total)
  } else {
    const known = list.reduce((s, c) => s + c.level, 0)
    for (const c of list) if (!c.level) c.level = Math.max(1, total - known)
  }
  return list
}

export function parseLss(fileText: string): LssHero[] {
  const raw = JSON.parse(fileText) as unknown
  const list = Array.isArray(raw) ? raw : [raw]
  return list
    .map((entry, i) => {
      const e = entry as { data?: string | Record<string, unknown>; edition?: string; spells?: { book?: unknown[] } }
      const d = (typeof e.data === 'string' ? JSON.parse(e.data) : (e.data ?? entry)) as Record<string, unknown>
      const info = (d.info ?? {}) as Record<string, { value?: unknown; id?: string }>
      const sub = (d.subInfo ?? {}) as Record<string, Val<string>>
      const stats = (d.stats ?? {}) as Record<string, { score?: number }>
      const skills = (d.skills ?? {}) as Record<string, { isProf?: number | boolean }>
      const vit = (d.vitality ?? {}) as Record<string, Val<number>>
      const text = (d.text ?? {}) as Record<string, { value?: unknown }>
      const coins = (d.coins ?? {}) as Record<string, Val<number>>
      const str = (v: unknown) => (v == null ? '' : String(v)).trim()
      const opt = (k: string) => {
        const v = info[k]
        const name = str(v?.value)
        return name || v?.id ? { name, id: v?.id ? String(v.id) : null } : null
      }
      const level = Number(info.level?.value) || 1
      const texts: Record<string, string> = {}
      for (const [k, v] of Object.entries(text)) {
        const t = pmText(v?.value)
        if (t) texts[k] = t
      }
      const prof = (k: string) => skills[k]?.isProf
      const avatar = (d.avatar as { jpeg?: string; webp?: string } | undefined) ?? null
      const weapons = ((d.weaponsList ?? []) as { name?: Val<string>; dmg?: Val<string>; ability?: string; isProf?: boolean }[])
        .map((w) => ({ name: str(w.name?.value), dmg: str(w.dmg?.value), ability: w.ability ?? 'str', prof: !!w.isProf }))
        .filter((w) => w.name)
      const hero: LssHero = {
        key: `lss-${i}`,
        name: str((d.name as Val<string>)?.value) || 'Герой из LSS',
        edition: str(e.edition ?? d.sheetEdition) || '2024',
        classes: parseClasses(str(info.charClass?.value), info.charClass?.id ? String(info.charClass.id) : null, level),
        subclass: opt('charSubclass'),
        race: opt('race'),
        subrace: opt('subrace'),
        background: opt('background'),
        level,
        xp: Number(info.experience?.value) || 0,
        alignment: str(info.alignment?.value),
        info: {
          age: str(sub.age?.value),
          height: str(sub.height?.value),
          weight: str(sub.weight?.value),
          eyes: str(sub.eyes?.value),
          skin: str(sub.skin?.value),
          hair: str(sub.hair?.value).replace(/^-$/, ''),
        },
        scores: Object.fromEntries((['str', 'dex', 'con', 'int', 'wis', 'cha'] as AbilityKey[]).map((k) => [k, Number(stats[k]?.score) || 10])) as Record<
          AbilityKey,
          number
        >,
        skills: Object.keys(skills)
          .filter((k) => prof(k))
          .map((k) => SKILL_KEYS.get(k) ?? k.replace(/\s+/g, '_')),
        expertise: Object.keys(skills)
          .filter((k) => Number(prof(k)) >= 2)
          .map((k) => SKILL_KEYS.get(k) ?? k.replace(/\s+/g, '_')),
        hp: { max: Number(vit['hp-max']?.value) || 0, current: Number(vit['hp-current']?.value) || 0 },
        ac: Number(vit.ac?.value) || null,
        speed: Number(vit.speed?.value) || null,
        weapons,
        coins: {
          cp: Number(coins.cp?.value) || 0,
          sp: Number(coins.sp?.value) || 0,
          ep: Number(coins.ep?.value) || 0,
          gp: Number(coins.gp?.value) || 0,
          pp: Number(coins.pp?.value) || 0,
        },
        feats: featNames(text.feats?.value),
        gear: splitGear(texts.equipment ?? ''),
        magic: splitGear(texts.items ?? ''),
        texts,
        avatar: avatar?.jpeg ?? avatar?.webp ?? null,
        spellsCount: Array.isArray(e.spells?.book) ? e.spells!.book!.length : 0,
      }
      return hero
    })
    .filter((h) => h.name)
}
