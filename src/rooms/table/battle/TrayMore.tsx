/**
 * Части карточки действия в бою (ActionTray): картинка приёма и раскрываемая форма «ещё» —
 * лечение, ячейка, спасбросок целей, эффект на целях и скрытое действие мастера.
 */
import { useState } from 'react'
import { Crosshair, PawPrint, Sparkles, Swords } from 'lucide-react'
import { SpellSchoolMark, spellSchoolIcon } from '../../../spellSchools'
import type { EffectExpiry, StatKey } from '../../../types/rooms'
import type { Preset } from '../actionPresets'
import { Img } from '../../../media'
import { ABILITIES, type SlotPick } from './heroKit'

export function PresetArt({ p }: { p: Preset }) {
  const [broken, setBroken] = useState(false)
  if (p.image && !broken) return <Img src={p.image} alt="" draggable={false} onError={() => setBroken(true)} />
  if (p.look === 'spell') return spellSchoolIcon(p.school) ? <SpellSchoolMark school={p.school} /> : <Sparkles aria-hidden="true" />
  const Icon = p.look === 'ranged' ? Crosshair : p.look === 'beast' ? PawPrint : Swords
  return <Icon aria-hidden="true" />
}

/** Форма «ещё»: значения и сеттеры — из состояния ActionTray */
export function MoreForm({
  heal,
  setHeal,
  hasSky,
  slot,
  onSlot,
  dc,
  label,
  saveOn,
  setSaveOn,
  saveAbility,
  setSaveAbility,
  saveDc,
  setSaveDc,
  half,
  setHalf,
  effOn,
  setEffOn,
  effLabel,
  setEffLabel,
  effExpiry,
  setEffExpiry,
  effRounds,
  setEffRounds,
  effConc,
  setEffConc,
  effAbility,
  setEffAbility,
  effDc,
  setEffDc,
  isDm,
  secret,
  setSecret,
}: {
  heal: string
  setHeal: (v: string) => void
  hasSky: boolean
  slot: SlotPick | null
  onSlot: (p: SlotPick | null) => void
  /** Сл героя, если известна */
  dc: number | null | undefined
  /** название действия: им по умолчанию называется эффект */
  label: string
  saveOn: boolean
  setSaveOn: (v: boolean) => void
  saveAbility: StatKey
  setSaveAbility: (v: StatKey) => void
  saveDc: string
  setSaveDc: (v: string) => void
  half: boolean
  setHalf: (v: boolean) => void
  effOn: boolean
  setEffOn: (v: boolean) => void
  effLabel: string
  setEffLabel: (v: string) => void
  effExpiry: EffectExpiry
  setEffExpiry: (v: EffectExpiry) => void
  effRounds: string
  setEffRounds: (v: string) => void
  effConc: boolean
  setEffConc: (v: boolean) => void
  effAbility: StatKey
  setEffAbility: (v: StatKey) => void
  effDc: string
  setEffDc: (v: string) => void
  isDm: boolean
  secret: boolean
  setSecret: (v: boolean) => void
}) {
  return (
    <div className="bt-moreform">
      <label>
        <span>Лечение</span>
        <input className="bt-in" value={heal} placeholder="2d4+2" onChange={(e) => setHeal(e.target.value)} />
      </label>
      {!hasSky && (
        <div className="bt-pair">
          <label>
            <span>Ячейка</span>
            <select
              className="bt-in"
              value={slot?.level ?? ''}
              onChange={(e) => onSlot(e.target.value ? { level: Number(e.target.value), pool: slot?.pool ?? 'spell' } : null)}
            >
              <option value="">не тратить</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <option key={n} value={n}>
                  {n} круг
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Откуда</span>
            <select
              className="bt-in"
              value={slot?.pool ?? 'spell'}
              disabled={!slot}
              onChange={(e) => slot && onSlot({ ...slot, pool: e.target.value as 'spell' | 'pact' })}
            >
              <option value="spell">обычная</option>
              <option value="pact">договор</option>
            </select>
          </label>
        </div>
      )}
      <label className="bt-check">
        <input type="checkbox" checked={saveOn} onChange={(e) => setSaveOn(e.target.checked)} />
        <span>Цели делают спасбросок{dc != null ? ` (Сл ${dc})` : ''}</span>
      </label>
      {saveOn && (
        <>
          <div className="bt-pair">
            <select className="bt-in" value={saveAbility} aria-label="Характеристика" onChange={(e) => setSaveAbility(e.target.value as StatKey)}>
              {ABILITIES.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.label}
                </option>
              ))}
            </select>
            <input className="bt-in" type="number" inputMode="numeric" aria-label="Сложность" value={saveDc} onChange={(e) => setSaveDc(e.target.value)} />
          </div>
          <label className="bt-check">
            <input type="checkbox" checked={half} onChange={(e) => setHalf(e.target.checked)} />
            <span>половина урона при успехе</span>
          </label>
        </>
      )}
      <label className="bt-check">
        <input type="checkbox" checked={effOn} onChange={(e) => (setEffOn(e.target.checked), !effLabel && setEffLabel(label))} />
        <span>Наложить эффект на цели</span>
      </label>
      {effOn && (
        <div className="bt-effect">
          <input
            className="bt-in"
            value={effLabel}
            maxLength={120}
            placeholder="Отравлен, Опутан, Благословение…"
            aria-label="Название эффекта"
            onChange={(e) => setEffLabel(e.target.value)}
          />
          <div className="bt-pair">
            <select className="bt-in" value={effExpiry} aria-label="Сколько длится" onChange={(e) => setEffExpiry(e.target.value as EffectExpiry)}>
              <option value="rounds">раундов</option>
              <option value="save_ends">до успешного спасброска</option>
              <option value="turn_end">до конца хода</option>
              <option value="turn_start">до начала хода</option>
              <option value="never">пока не снимут</option>
              <option value="short_rest">до короткого отдыха</option>
              <option value="long_rest">до долгого отдыха</option>
            </select>
            {effExpiry === 'rounds' && (
              <input
                className="bt-in"
                type="number"
                min={1}
                max={1000}
                inputMode="numeric"
                aria-label="Раундов"
                value={effRounds}
                onChange={(e) => setEffRounds(e.target.value)}
              />
            )}
            {effExpiry === 'save_ends' && (
              <span className="bt-pair is-tight">
                <select className="bt-in" value={effAbility} aria-label="Спасбросок" onChange={(e) => setEffAbility(e.target.value as StatKey)}>
                  {ABILITIES.map((a) => (
                    <option key={a.key} value={a.key}>
                      {a.label}
                    </option>
                  ))}
                </select>
                <input
                  className="bt-in"
                  type="number"
                  inputMode="numeric"
                  aria-label="Сложность"
                  placeholder={dc != null ? String(dc) : 'Сл'}
                  value={effDc}
                  onChange={(e) => setEffDc(e.target.value)}
                />
              </span>
            )}
          </div>
          <label className="bt-check">
            <input type="checkbox" checked={effConc} onChange={(e) => setEffConc(e.target.checked)} />
            <span>Требует концентрации</span>
          </label>
        </div>
      )}
      {isDm && (
        <label className="bt-check">
          <input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} />
          <span>Скрытое действие</span>
        </label>
      )}
    </div>
  )
}
