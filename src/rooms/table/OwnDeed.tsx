/**
 * Своё действие: чем бьёт, бонус, урон, спасбросок, эффект — руками. Цели — на карте или фигурах.
 * Приём можно запомнить: у героя он ляжет в лист, у существа — в браузер мастера.
 */
import { useEffect, useState } from 'react'
import { BookmarkPlus, Dices } from 'lucide-react'
import { getEngineDictionaries, type EngineDictionaries } from '../../api'
import type { AttackEntry } from '../../types/character'
import type { CombatActionRequest, CombatantView, EffectExpiry, FixedRolls, StatKey } from '../../types/rooms'
import { Button, CloseButton, Segmented, Select, TextField } from '../../ui/kit'
import { useRoom } from '../RoomProvider'
import { patchRoomCharacter } from '../roomsApi'
import { loadBeastPresets, normDice, saveBeastPresets, type Preset } from './actionPresets'
import { errText, nameOf } from './battle/combatMath'
import { CUSTOM_TAG, type HeroKit, type SlotPick } from './battle/heroKit'
import { MoreForm } from './battle/TrayMore'
import { ADVANTAGE, MODES } from './castOptions'
import { ManualRolls } from './ManualRolls'
import { facesFor, manualReady } from './spellCastMath'
import type { DeedApi } from './useDeed'

export function OwnDeed({ d, actor, kit, units, onSaved }: { d: DeedApi; actor: CombatantView; kit: HeroKit; units: CombatantView[]; onSaved: () => void }) {
  const { roomId, isDm } = useRoom()
  const [label, setLabel] = useState('')
  const [bonus, setBonus] = useState('')
  const [advantage, setAdvantage] = useState<'adv' | 'dis' | null>(null)
  const [dice, setDice] = useState('')
  const [type, setType] = useState('')
  const [more, setMore] = useState(false)
  const [heal, setHeal] = useState('')
  const [saveOn, setSaveOn] = useState(false)
  const [saveAbility, setSaveAbility] = useState<StatKey>('dex')
  const [saveDc, setSaveDc] = useState(String(kit.hints.dc ?? 13))
  const [half, setHalf] = useState(true)
  const [slot, setSlot] = useState<SlotPick | null>(null)
  const [effOn, setEffOn] = useState(false)
  const [effLabel, setEffLabel] = useState('')
  const [effExpiry, setEffExpiry] = useState<EffectExpiry>('rounds')
  const [effRounds, setEffRounds] = useState('10')
  const [effConc, setEffConc] = useState(false)
  const [effAbility, setEffAbility] = useState<StatKey>('wis')
  const [effDc, setEffDc] = useState('')
  const [manual, setManual] = useState(false)
  const [fixed, setFixed] = useState<FixedRolls>({})
  const [saving, setSaving] = useState(false)
  const [dict, setDict] = useState<EngineDictionaries | null>(null)
  useEffect(() => void getEngineDictionaries().then(setDict), [])

  const named = d.picks.map((id) => ({ id, name: nameOf(units.find((u) => u.id === id)!) }))
  const attackFor = bonus.trim() ? named : []
  const faces = facesFor([dice, heal])
  const name = label.trim()

  const submit = () => {
    const req: Omit<CombatActionRequest, 'actor_combatant_id'> = { kind: 'other', label: name || undefined, target_ids: d.picks, marks: 'action' }
    if (dice.trim()) req.damage = [{ dice: normDice(dice), type: type || null }]
    if (heal.trim()) req.heal_dice = normDice(heal)
    if (bonus.trim() && !Number.isNaN(Number(bonus))) req.attack_bonus = Number(bonus)
    if (advantage) req.advantage = advantage
    if (saveOn) req.save = { ability: saveAbility, dc: Number(saveDc) || 10, half_on_success: half }
    if (slot) req.slot = slot
    if (manual) req.fixed = { attack: fixed.attack, damage: (fixed.damage ?? []).slice(0, faces.length) }
    if (effOn && effLabel.trim()) {
      req.effect = {
        label: effLabel.trim(),
        modifiers: [],
        expires: effExpiry,
        rounds_left: effExpiry === 'rounds' ? Math.max(1, Number(effRounds) || 1) : null,
        concentration: effConc,
        ...(effExpiry === 'save_ends' ? { save_ability: effAbility, save_dc: Number(effDc) || kit.hints.dc || 10 } : {}),
      }
    }
    void d.run(() => d.send(req))
  }

  const save = async () => {
    setSaving(true)
    try {
      if (actor.card && kit.doc) {
        const entry: AttackEntry = {
          name,
          type: 'melee',
          attack_bonus: Number(bonus) || 0,
          damage: normDice(dice),
          damage_type: dict?.damage_types.find((t) => t.value === type)?.label ?? type,
          range: '',
          properties: [CUSTOM_TAG],
        }
        const next = [...(kit.doc.attacks ?? []).filter((a) => a.name !== name), entry]
        await patchRoomCharacter(roomId, actor.card.id, { attacks: next })
        kit.setDoc({ ...kit.doc, attacks: next })
      } else if (actor.creature) {
        const entry: Preset = { key: `own-${name}`, name, bonus: bonus.trim() ? Number(bonus) : null, dice: normDice(dice), type, look: 'beast', custom: true }
        saveBeastPresets(actor.creature.id, [...loadBeastPresets(actor.creature.id).filter((p) => p.name !== name), entry])
      }
      onSaved()
    } catch (e) {
      d.setError(errText(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <aside className="bh-bag bh-own" aria-label="Своё действие">
      <CloseButton size="sm" className="bh-brief-x" onClick={d.cancel} />
      <h2>Своё действие</h2>
      <TextField look="plain" size="sm" value={label} placeholder="Название" aria-label="Название" onChange={(e) => setLabel(e.target.value)} />
      <div className="bh-own-pair">
        <TextField look="plain" size="sm" label="Бонус" type="number" inputMode="numeric" value={bonus} onChange={(e) => setBonus(e.target.value)} />
        <TextField look="plain" size="sm" label="Урон" value={dice} placeholder="2к6+3" onChange={(e) => setDice(e.target.value)} />
      </div>
      <Select
        label="Вид урона"
        value={type}
        placeholder="Вид урона"
        options={[{ value: '', label: 'Любой' }, ...(dict?.damage_types ?? [])]}
        onChange={setType}
      />
      <Segmented label="Преимущество" value={advantage ?? 'none'} options={ADVANTAGE} onChange={(v) => setAdvantage(v === 'none' ? null : v)} />
      <Segmented label="Кто бросает" value={manual ? 'manual' : 'auto'} options={MODES} onChange={(v) => setManual(v === 'manual')} />
      {manual && <ManualRolls attackFor={attackFor} saveFor={[]} faces={faces} value={fixed} onChange={setFixed} />}
      <Button variant="quiet" onClick={() => setMore((v) => !v)} aria-expanded={more}>
        Лечение, спасбросок, эффект
      </Button>
      {more && (
        <MoreForm
          heal={heal}
          setHeal={setHeal}
          hasSky={!kit.slots.some((s) => s.max > 0)}
          slot={slot}
          onSlot={setSlot}
          dc={kit.hints.dc}
          label={label}
          saveOn={saveOn}
          setSaveOn={setSaveOn}
          saveAbility={saveAbility}
          setSaveAbility={setSaveAbility}
          saveDc={saveDc}
          setSaveDc={setSaveDc}
          half={half}
          setHalf={setHalf}
          effOn={effOn}
          setEffOn={setEffOn}
          effLabel={effLabel}
          setEffLabel={setEffLabel}
          effExpiry={effExpiry}
          setEffExpiry={setEffExpiry}
          effRounds={effRounds}
          setEffRounds={setEffRounds}
          effConc={effConc}
          setEffConc={setEffConc}
          effAbility={effAbility}
          setEffAbility={setEffAbility}
          effDc={effDc}
          setEffDc={setEffDc}
          isDm={isDm}
          secret={d.opts.secret}
          setSecret={(secret) => d.patch({ secret })}
        />
      )}
      <p className="bh-own-to">{named.length ? named.map((x) => x.name).join(', ') : 'Цели не выбраны'}</p>
      <div className="bh-bag-acts">
        <Button variant="quiet" disabled={!name || (!dice.trim() && !bonus.trim()) || saving} onClick={() => void save()}>
          <BookmarkPlus aria-hidden="true" /> Запомнить
        </Button>
        <Button variant="frame" disabled={d.busy || (manual && !manualReady(fixed, attackFor, faces))} onClick={submit}>
          <Dices aria-hidden="true" /> Бросить
        </Button>
      </div>
    </aside>
  )
}
