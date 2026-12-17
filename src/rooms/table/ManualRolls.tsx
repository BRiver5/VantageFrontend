/**
 * Сотворение заклинания (SpellCast): поля для живых кубиков.
 */
import type { FixedRolls } from '../../types/rooms'

/** Поля для живых кубиков: к20 по целям и грани урона по порядку */
export function ManualRolls({
  attackFor,
  saveFor,
  faces,
  value,
  onChange,
}: {
  attackFor: { id: string; name: string }[]
  saveFor: { id: string; name: string }[]
  faces: number[]
  value: FixedRolls
  onChange: (v: FixedRolls) => void
}) {
  const num = (raw: string, max: number) => {
    const n = Number(raw)
    return raw === '' || Number.isNaN(n) ? undefined : Math.max(1, Math.min(max, Math.round(n)))
  }
  const setMap = (key: 'attack' | 'save', id: string, raw: string) => {
    const next = { ...(value[key] ?? {}) }
    const n = num(raw, 20)
    if (n == null) delete next[id]
    else next[id] = n
    onChange({ ...value, [key]: next })
  }
  return (
    <div className="sp-manual">
      {attackFor.length > 0 && (
        <div className="sp-manual-row">
          <i>к20 атаки</i>
          {attackFor.map((t) => (
            <label key={t.id} className="sp-d20" title={t.name}>
              <span>{t.name}</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={20}
                value={value.attack?.[t.id] ?? ''}
                placeholder="к20"
                onChange={(e) => setMap('attack', t.id, e.target.value)}
              />
            </label>
          ))}
        </div>
      )}
      {saveFor.length > 0 && (
        <div className="sp-manual-row">
          <i>к20 спасброска (пусто — бросит сервер)</i>
          {saveFor.map((t) => (
            <label key={t.id} className="sp-d20 is-save" title={t.name}>
              <span>{t.name}</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={20}
                value={value.save?.[t.id] ?? ''}
                placeholder="к20"
                onChange={(e) => setMap('save', t.id, e.target.value)}
              />
            </label>
          ))}
        </div>
      )}
      {faces.length > 0 && (
        <div className="sp-manual-row">
          <i>грани урона и лечения</i>
          <div className="sp-faces">
            {faces.map((sides, i) => (
              <label key={i} className="sp-face" title={`к${sides}`}>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={sides}
                  value={value.damage?.[i] ?? ''}
                  placeholder={`к${sides}`}
                  onChange={(e) => {
                    const list = [...(value.damage ?? [])]
                    list[i] = num(e.target.value, sides) as number
                    onChange({ ...value, damage: list })
                  }}
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
