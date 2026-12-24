/** Отбор на доске: метки по группам, сила врагов и вид награды. Свёрнут, пока ничего не выбрано. */
import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import type { QuestTag } from '../../api/quests'
import { Button, Select } from '../../ui/kit'
import { FOES, LOOT, wishCount, type Wish } from './wish'

export type TagGroup = { id: string; label: string; tags: QuestTag[] }

export function WishBar({ wish, groups, onChange }: { wish: Wish; groups: TagGroup[]; onChange: (w: Wish) => void }) {
  const count = wishCount(wish)
  const [open, setOpen] = useState(count > 0)
  const toggle = (id: string) => onChange({ ...wish, tags: wish.tags.includes(id) ? wish.tags.filter((x) => x !== id) : [...wish.tags, id] })
  return (
    <div className="qb-wish">
      <div className="qb-wish-head">
        <Button variant="flat" aria-expanded={open} aria-controls="qb-wish-body" onClick={() => setOpen(!open)}>
          <SlidersHorizontal aria-hidden="true" /> Отбор{count ? `: ${count}` : ''}
        </Button>
        {count > 0 && (
          <Button variant="link" onClick={() => onChange({ tags: [], foes: 'normal', loot: 'any' })}>
            Сбросить
          </Button>
        )}
      </div>
      {open && (
        <div className="qb-wish-body" id="qb-wish-body">
          {groups.map((g) => (
            <div key={g.id} className="qb-wish-row" role="group" aria-label={g.label}>
              <span>{g.label}</span>
              <div className="qb-wish-tags">
                {g.tags.map((t) => (
                  <Button key={t.id} variant="flat" on={wish.tags.includes(t.id)} onClick={() => toggle(t.id)}>
                    {t.label}
                  </Button>
                ))}
              </div>
            </div>
          ))}
          <div className="qb-wish-row">
            <span>Враги</span>
            <Select label="Враги" value={wish.foes} options={FOES} onChange={(foes) => onChange({ ...wish, foes })} />
          </div>
          <div className="qb-wish-row">
            <span>Награда</span>
            <Select label="Награда" value={wish.loot} options={LOOT} onChange={(loot) => onChange({ ...wish, loot })} />
          </div>
        </div>
      )}
    </div>
  )
}
