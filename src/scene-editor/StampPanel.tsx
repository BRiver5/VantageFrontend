/** Инструмент «Жетон»: кого ставить на карту */
import type { useRoom } from '../rooms/RoomProvider'
import { creatureName } from '../rooms/table/parts'
import { BeastSearch } from './BeastSearch'
import type { Stamp } from './types'
import { Button, Checkbox } from '../ui/kit'

type Props = {
  data: ReturnType<typeof useRoom>['data']
  stamp: Stamp | null
  setStamp: (s: Stamp) => void
  stampHidden: boolean
  setStampHidden: (v: boolean) => void
  flash: (t: string) => void
}

export function StampPanel({ data, stamp, setStamp, stampHidden, setStampHidden, flash }: Props) {
  return (
    <section>
      <h3>Что ставить</h3>
      <BeastSearch
        onAdded={(c) => {
          setStamp({ creature_id: c.id, label: c.name })
          flash(`«${c.name}» добавлен в комнату — кликните по клетке`)
        }}
      />
      <div className="me-stamps">
        {(data?.characters ?? []).map((c) => (
          <Button
            key={c.id}
            variant="quiet"
            className={stamp?.character_id === c.id ? 'is-on' : undefined}
            onClick={() => setStamp({ character_id: c.id, label: c.name })}
          >
            {c.name}
          </Button>
        ))}
        {(data?.creatures ?? []).map((c) => (
          <Button
            key={c.id}
            variant="quiet"
            className={stamp?.creature_id === c.id ? 'is-on' : undefined}
            onClick={() => setStamp({ creature_id: c.id, label: creatureName(c) })}
          >
            {creatureName(c)}
          </Button>
        ))}
      </div>
      <Checkbox checked={stampHidden} onChange={setStampHidden}>
        ставить скрытыми (игроки не видят)
      </Checkbox>
      <p className="tb-hint">
        {stamp
          ? `«${stamp.label}»: кликните по клетке. Каждый следующий клик — ещё один такой же враг.`
          : 'Найдите врага в бестиарии выше или выберите существо комнаты. В бою враг на карте сам станет участником.'}
      </p>
    </section>
  )
}
