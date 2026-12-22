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
import { Checkbox, Select, TextField } from '../../../ui/kit'

const SLOT_LEVELS = [{ value: '', label: 'не тратить' }, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ value: String(n), label: `${n} круг` }))]
const POOLS = [
  { value: 'spell', label: 'обычная' },
  { value: 'pact', label: 'договор' },
] as const
const ABILITY_OPTIONS = ABILITIES.map((a) => ({ value: a.key, label: a.label }))
const EXPIRY: { value: EffectExpiry; label: string }[] = [
  { value: 'rounds', label: 'раундов' },
  { value: 'save_ends', label: 'до успешного спасброска' },
  { value: 'turn_end', label: 'до конца хода' },
  { value: 'turn_start', label: 'до начала хода' },
  { value: 'never', label: 'пока не снимут' },
  { value: 'short_rest', label: 'до короткого отдыха' },
  { value: 'long_rest', label: 'до долгого отдыха' },
]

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
      <TextField look="plain" size="sm" label="Лечение" value={heal} placeholder="2d4+2" onChange={(e) => setHeal(e.target.value)} />
      {!hasSky && (
        <div className="bt-pair">
          <span className="bt-labeled">
            <span>Ячейка</span>
            <Select
              size="sm"
              label="Ячейка"
              value={slot ? String(slot.level) : ''}
              placeholder="не тратить"
              options={SLOT_LEVELS}
              onChange={(v) => onSlot(v ? { level: Number(v), pool: slot?.pool ?? 'spell' } : null)}
            />
          </span>
          <span className="bt-labeled">
            <span>Откуда</span>
            <Select
              size="sm"
              label="Откуда"
              value={slot?.pool ?? 'spell'}
              disabled={!slot}
              options={POOLS}
              onChange={(v) => slot && onSlot({ ...slot, pool: v })}
            />
          </span>
        </div>
      )}
      <Checkbox checked={saveOn} onChange={setSaveOn}>
        Цели делают спасбросок{dc != null ? ` (Сл ${dc})` : ''}
      </Checkbox>
      {saveOn && (
        <>
          <div className="bt-pair">
            <Select size="sm" label="Характеристика" value={saveAbility} options={ABILITY_OPTIONS} onChange={setSaveAbility} />
            <TextField
              look="plain"
              size="sm"
              type="number"
              inputMode="numeric"
              aria-label="Сложность"
              value={saveDc}
              onChange={(e) => setSaveDc(e.target.value)}
            />
          </div>
          <Checkbox checked={half} onChange={setHalf}>
            половина урона при успехе
          </Checkbox>
        </>
      )}
      <Checkbox checked={effOn} onChange={(on) => (setEffOn(on), !effLabel && setEffLabel(label))}>
        Наложить эффект на цели
      </Checkbox>
      {effOn && (
        <div className="bt-effect">
          <TextField
            look="plain"
            size="sm"
            value={effLabel}
            maxLength={120}
            placeholder="Отравлен, Опутан, Благословение…"
            aria-label="Название эффекта"
            onChange={(e) => setEffLabel(e.target.value)}
          />
          <div className="bt-pair">
            <Select size="sm" label="Сколько длится" value={effExpiry} options={EXPIRY} onChange={setEffExpiry} />
            {effExpiry === 'rounds' && (
              <TextField
                look="plain"
                size="sm"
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
                <Select size="sm" label="Спасбросок" value={effAbility} options={ABILITY_OPTIONS} onChange={setEffAbility} />
                <TextField
                  look="plain"
                  size="sm"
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
          <Checkbox checked={effConc} onChange={setEffConc}>
            Требует концентрации
          </Checkbox>
        </div>
      )}
      {isDm && (
        <Checkbox checked={secret} onChange={setSecret}>
          Скрытое действие
        </Checkbox>
      )}
    </div>
  )
}
