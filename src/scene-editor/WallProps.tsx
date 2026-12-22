/** Свойства стены, двери или окна */
import { Trash2 } from 'lucide-react'
import type { MapWall } from '../maps/types'
import { wallOf } from './geometry'
import { Button, Checkbox } from '../ui/kit'
import { Num, Pick } from './fields'

export function WallProps({ wall, setWall, remove }: { wall: MapWall; setWall: (patch: Partial<MapWall>) => void; remove: (id: string) => void }) {
  return (
    <section>
      <h3>{wall.kind === 'door' ? 'Дверь' : wall.kind === 'window' ? 'Окно' : 'Стена'}</h3>
      <Pick<MapWall['kind']>
        label="Вид"
        value={wall.kind}
        options={[
          { value: 'wall', label: 'стена' },
          { value: 'door', label: 'дверь' },
          { value: 'secret', label: 'тайная дверь' },
          { value: 'window', label: 'окно' },
          { value: 'invisible', label: 'невидимая' },
          { value: 'terrain', label: 'низкая (ограда)' },
        ]}
        onChange={(k) => {
          const w = wallOf(k, wall.a, wall.b)
          setWall({ kind: k, blocks: w.blocks, door: k === 'door' || k === 'secret' ? (wall.door ?? { open: false, locked: false }) : null })
        }}
      />
      <Num label="Высота, фт" type="number" min={0} step={5} value={wall.height_ft} onChange={(e) => setWall({ height_ft: Number(e.target.value) || 0 })} />
      {(wall.kind === 'door' || wall.kind === 'secret') && (
        <>
          <Checkbox checked={!!wall.door?.locked} onChange={(v) => setWall({ door: { ...(wall.door ?? { open: false, locked: false }), locked: v } })}>
            заперта
          </Checkbox>
          {wall.door?.locked && (
            <Num
              label="Сл взлома"
              type="number"
              min={5}
              max={30}
              value={wall.door?.lock_dc ?? 15}
              onChange={(e) => setWall({ door: { ...(wall.door ?? { open: false, locked: true }), lock_dc: Number(e.target.value) || 15 } })}
            />
          )}
        </>
      )}
      <Button variant="quiet" danger onClick={() => remove(wall.id)}>
        <Trash2 aria-hidden="true" /> Удалить
      </Button>
    </section>
  )
}
