/** Генераторы: настройки из ссылки «Поделиться» и сама ссылка. */
import { BATCH_SIZE, useNameRoll, type RollOpts } from './kit'
import type { LengthChoice } from '../../api/namegen'
import { genHref } from './tools'

/* ---------- один генератор ---------- */

export const LENGTH_KEYS: LengthChoice[] = ['any', 'short', 'medium', 'long']

/** Настройки и зерно из ссылки «Поделиться»: ?seed=…&gender=…&len=…&starts=…&like=…&family=0&latin=1 */
export function optsFromLink(p: URLSearchParams): { opts: RollOpts; seed?: number; names?: string[] } {
  const gender = p.get('gender')
  const len = p.get('len') as LengthChoice | null
  const opts: RollOpts = {
    gender: gender === 'm' || gender === 'f' ? gender : 'any',
    family: p.get('family') !== '0',
    length: len && LENGTH_KEYS.includes(len) ? len : 'any',
    starts: (p.get('starts') ?? '').slice(0, 1),
    like: (p.get('like') ?? '').slice(0, 120),
    latin: p.get('latin') === '1',
  }
  const seed = Number(p.get('seed'))
  const names = p.get('names')
  return {
    opts,
    seed: p.has('seed') && Number.isInteger(seed) && seed >= 0 ? seed : undefined,
    names: names
      ? names
          .split('|')
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(0, BATCH_SIZE)
      : undefined,
  }
}

/** Ссылка на этот список: зерно с настройками; у списка, пришедшего готовым, — сами имена */
export function shareLink(id: string, roll: ReturnType<typeof useNameRoll>): string {
  const b = roll.batch
  const p = new URLSearchParams()
  if (b && b.seed != null) {
    p.set('seed', String(b.seed))
    if (b.opts.gender !== 'any') p.set('gender', b.opts.gender)
    if (!b.opts.family) p.set('family', '0')
    if (b.opts.length !== 'any') p.set('len', b.opts.length)
    if (b.opts.starts) p.set('starts', b.opts.starts)
    if (b.opts.like) p.set('like', b.opts.like)
    if (b.opts.latin) p.set('latin', '1')
  } else if (b) {
    p.set('names', b.items.map((n) => n.text).join('|'))
  }
  return `${window.location.origin}${genHref(id)}?${p}`
}
