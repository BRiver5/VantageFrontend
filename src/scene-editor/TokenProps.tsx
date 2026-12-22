/** Свойства жетона */
import { Trash2 } from 'lucide-react'
import type { MapToken } from '../maps/types'
import { Button, Checkbox } from '../ui/kit'
import { Num, Pick } from './fields'

export function TokenProps({ token, setToken, remove }: { token: MapToken; setToken: (patch: Partial<MapToken>) => void; remove: (id: string) => void }) {
  return (
    <section>
      <h3>{token.label || 'Жетон'}</h3>
      <Num label="Подпись" value={token.label} onChange={(e) => setToken({ label: e.target.value })} />
      <Pick
        label="Размер, клеток"
        value={String(token.size)}
        options={[0.5, 1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))}
        onChange={(v) => setToken({ size: Number(v) })}
      />
      <Num label="Высота, фт" type="number" step={5} value={token.elevation_ft} onChange={(e) => setToken({ elevation_ft: Number(e.target.value) || 0 })} />
      <Pick<NonNullable<MapToken['side']>>
        label="Сторона"
        value={token.side ?? 'neutral'}
        options={[
          { value: 'party', label: 'отряд' },
          { value: 'enemies', label: 'враги' },
          { value: 'neutral', label: 'нейтралы' },
        ]}
        onChange={(side) => setToken({ side })}
      />
      <Num label="Группа" value={token.group ?? ''} placeholder="засада, стража…" onChange={(e) => setToken({ group: e.target.value || null })} />
      <Checkbox checked={token.hidden} onChange={(v) => setToken({ hidden: v })}>
        скрыт от игроков
      </Checkbox>
      <Checkbox checked={!!token.dormant} onChange={(v) => setToken({ dormant: v })}>
        спит (проснётся по сценарию)
      </Checkbox>
      <Checkbox checked={token.flying} onChange={(v) => setToken({ flying: v })}>
        летает
      </Checkbox>
      <Button variant="quiet" danger onClick={() => remove(token.id)}>
        <Trash2 aria-hidden="true" /> Убрать с карты
      </Button>
    </section>
  )
}
