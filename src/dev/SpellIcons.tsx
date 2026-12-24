/** Все заклинания с их значками на одной странице: быстро найти неудачный рисунок */
import { useMemo, useState } from 'react'
import { useCatalogList } from '../create/useCatalog'
import { SpellIcon } from '../spellIcon'
import type { Spell } from '../api'
import { TextField } from '../ui/kit'

export default function SpellIcons() {
  const { items } = useCatalogList<Spell>('spells', true)
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const seen = new Map<string, Spell>()
    for (const s of items ?? []) if (!seen.has(s.spell_name)) seen.set(s.spell_name, s)
    return [...seen.values()].sort((a, b) => a.spell_level - b.spell_level || a.spell_name.localeCompare(b.spell_name, 'ru'))
  }, [items])
  const shown = list.filter((s) => s.spell_name.toLowerCase().includes(q.toLowerCase()))
  return (
    <section className="book-page">
      <TextField label={`Заклинания: ${shown.length}`} value={q} onChange={(e) => setQ(e.target.value)} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))', gap: 12, marginTop: 16 }}>
        {shown.map((s) => (
          <a key={s.id} href={`/spells/${s.id}`} style={{ color: 'inherit', textAlign: 'center', fontSize: 12, lineHeight: 1.2 }}>
            <SpellIcon spell={s} />
            {s.spell_name}
          </a>
        ))}
      </div>
    </section>
  )
}
