/**
 * Полоска над панелью, пока действие наводят: название, круг ячейки, что оно сделает. Редкое (преимущество,
 * вид урона, ритуал, кости руками, тайно) — под одной кнопкой. «Сотворить» — когда цель не нажать на карте.
 */
import { useState } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'
import { Button, Checkbox, CloseButton, IconButton, NumberStepper, Segmented } from '../../../ui/kit'
import { ADVANTAGE, MODES } from '../castOptions'
import { ManualRolls } from '../ManualRolls'
import { facesFor, manualReady } from '../spellCastMath'
import { SummonForm } from '../SummonForm'
import { nameOf } from '../battle/combatMath'
import { ROMAN } from '../battle/heroKit'
import type { CombatantView } from '../../../types/rooms'
import type { SheetSlot } from '../../../types/character'
import type { DeedApi } from '../useDeed'
import { countPicks } from '../deed'
import { Glyph } from './Glyph'

const TYPE_RU: Record<string, string> = {
  acid: 'кислота', bludgeoning: 'дробящий', cold: 'холод', fire: 'огонь', force: 'сила', lightning: 'молния', necrotic: 'некротический',
  piercing: 'колющий', poison: 'яд', psychic: 'психический', radiant: 'излучение', slashing: 'рубящий', thunder: 'звук',
}
const SAVE_RU: Record<string, string> = { str: 'Сил', dex: 'Лов', con: 'Тел', int: 'Инт', wis: 'Мдр', cha: 'Хар' }
const dice = (s: string) => s.replace(/d/g, 'к')

/** Что сделает действие: урон, спасбросок, лечение — числами */
function facts(d: DeedApi): string[] {
  const s = d.preview?.spell
  const p = d.deed?.kind === 'preset' ? d.deed.preset : null
  if (s) {
    return [
      ...(s.projectiles ? [`${s.projectiles.count} × ${dice(s.projectiles.dice)}`] : []),
      ...(s.damage ?? []).map((x) => `${dice(x.dice)} ${TYPE_RU[(x.type === 'choice' ? d.opts.damageType : x.type) ?? ''] ?? ''}`.trim()),
      ...(s.save ? [`${SAVE_RU[s.save.ability] ?? ''} Сл ${s.save.dc}`] : []),
      ...(s.heal_dice ? [`лечение ${dice(s.heal_dice)}`] : []),
      ...(s.temp_hp_dice ? [`временные хиты ${dice(s.temp_hp_dice)}`] : []),
    ]
  }
  if (!p || p.mech) return []
  return [
    ...(p.bonus != null ? [`${p.bonus < 0 ? '−' : '+'}${Math.abs(p.bonus)}`] : []),
    ...(p.dice ? [dice(p.dice)] : []),
    ...(p.save && p.dc != null ? [`${SAVE_RU[p.save.ability]} Сл ${p.dc}`] : []),
  ]
}

export function DeedStrip({ d, slots, units, isDm, touch }: { d: DeedApi; slots: SheetSlot[]; units: CombatantView[]; isDm: boolean; touch: boolean }) {
  const [more, setMore] = useState(false)
  const deed = d.deed
  if (!deed || deed.kind === 'own') return null
  const { opts, patch, mech, picks } = d
  const preset = deed.kind === 'preset' ? deed.preset : null
  const level = preset?.level ?? 0
  const levels = level ? slots.filter((s) => s.max > 0 && s.level >= level) : []
  const plan = d.preview?.spell
  const attack = !!(mech ? mech.attack || mech.projectiles?.attack : preset?.bonus != null)
  const summons = mech?.summons?.some((s) => s.choose_count)
  const wantsForm = !!mech?.ui?.some((g) => g.inputs.some((i) => i.type === 'creature' || i.key === 'summon_ref'))
  const left = deed.targeting.kind === 'pick' && deed.targeting.repeat ? (plan?.projectiles?.count ?? deed.targeting.max) - picks.length : 0

  const named = [...new Set(picks)].flatMap((id) => {
    const u = units.find((x) => x.id === id)
    return u ? [{ id, name: nameOf(u) }] : []
  })
  const shots = countPicks(picks)
  const faces = plan
    ? plan.projectiles
      ? facesFor(plan.projectiles.shared_roll ? [plan.projectiles.dice] : Object.values(shots).flatMap((n) => Array.from({ length: n }, () => plan.projectiles!.dice)))
      : facesFor([...(plan.damage ?? []).map((x) => x.dice), plan.heal_dice, plan.temp_hp_dice])
    : facesFor([preset?.dice])
  const attackFor = attack ? named : []
  const saveFor = plan?.save ? named : []
  const ready = !opts.manual || manualReady(opts.fixed, attackFor, faces)
  // нажатие по карте само подтверждает; кнопка — когда целей несколько, их нет или кости вписывают руками
  const kind = deed.targeting.kind
  const button = opts.manual || (touch && kind === 'area' && !!d.aim) || kind === 'none' || (kind === 'pick' && picks.length > 0)

  return (
    <section className="bh-deed" aria-label={deed.title}>
      {more && (
        <div className="bh-deed-more">
          {attack && (
            <Segmented
              label="Преимущество"
              value={opts.advantage ?? 'none'}
              options={ADVANTAGE}
              onChange={(v) => patch({ advantage: v === 'none' ? null : v })}
            />
          )}
          {d.choices.length > 0 && (
            <Segmented
              label="Вид урона"
              value={opts.damageType ?? ''}
              options={d.choices.map((c) => ({ value: c, label: TYPE_RU[c] ?? c }))}
              onChange={(v) => patch({ damageType: v })}
            />
          )}
          {mech?.ritual && (
            <Checkbox checked={opts.ritual} onChange={(on) => patch({ ritual: on, repeat: false })}>
              Ритуалом
            </Checkbox>
          )}
          {!!mech && level > 0 && mech.duration.kind !== 'instant' && (
            <Checkbox checked={opts.repeat} onChange={(on) => patch({ repeat: on, ritual: false })}>
              Уже действует: без ячейки
            </Checkbox>
          )}
          {(mech || preset) && (
            <Segmented label="Кто бросает" value={opts.manual ? 'manual' : 'auto'} options={MODES} onChange={(v) => patch({ manual: v === 'manual' })} />
          )}
          {isDm && (
            <Checkbox checked={opts.secret} onChange={(secret) => patch({ secret })}>
              Тайно
            </Checkbox>
          )}
        </div>
      )}
      {opts.manual && kind !== 'area' && (
        <div className="bh-deed-more">
          <ManualRolls attackFor={attackFor} saveFor={saveFor} faces={faces} value={opts.fixed} onChange={(fixed) => patch({ fixed })} />
        </div>
      )}
      {(summons || wantsForm) && (
        <div className="bh-deed-more">
          {summons && <NumberStepper label="Сколько призвать" value={opts.summonCount} min={1} max={30} onChange={(summonCount) => patch({ summonCount })} />}
          {wantsForm && <SummonForm hint={mech?.summons?.[0]?.name} value={opts.summonRef} onChange={(summonRef) => patch({ summonRef })} />}
        </div>
      )}
      <div className="bh-deed-row">
        <span className="bh-deed-ico">
          <Glyph src={deed.icon} tone="radiant" />
        </span>
        <h2>{deed.title}</h2>
        {levels.length > 0 && !opts.ritual && !opts.repeat && (
          <Segmented
            label="Ячейка"
            value={opts.slot ? `${opts.slot.pool}${opts.slot.level}` : ''}
            options={levels.map((s) => ({ value: `${s.pool}${s.level}`, label: ROMAN[s.level], disabled: s.current <= 0 }))}
            onChange={(v) => {
              const s = levels.find((x) => `${x.pool}${x.level}` === v)
              if (s && s.current > 0) patch({ slot: { level: s.level, pool: s.pool } })
            }}
          />
        )}
        {facts(d).map((f) => (
          <b key={f}>{f}</b>
        ))}
        {left > 0 && <b className="is-left">ещё {left}</b>}
        {(plan?.notes ?? mech?.notes) && mech?.status !== 'full' && <span className="bh-deed-note">{plan?.notes ?? mech?.notes}</span>}
        {deed.kind === 'preset' && (
          <IconButton label="Параметры" on={more} aria-expanded={more} onClick={() => setMore((v) => !v)}>
            <SlidersHorizontal aria-hidden="true" />
          </IconButton>
        )}
        {button && (
          <Button variant="frame" size="sm" disabled={d.busy || !ready || (kind === 'pick' && !picks.length)} onClick={() => d.commit()}>
            <Check aria-hidden="true" /> {mech ? 'Сотворить' : 'Готово'}
          </Button>
        )}
        <CloseButton size="sm" onClick={d.cancel} label="Отменить" />
      </div>
    </section>
  )
}
