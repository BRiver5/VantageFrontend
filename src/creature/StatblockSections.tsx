/**
 * Существо: разделы статблока на странице бестиария — особенности, действия, бонусные действия, реакции,
 * легендарные и мифические действия, логово, врезки. Запись — имя строкой (рядом броски попадания и урона,
 * Сл спасброска), под ним текст; у заклинателя под каждым кругом — карточки заклинаний.
 */
import type { ReactNode } from 'react'
import type { Creature, CreatureAttack, CreatureSaveEffect, CreatureSpellcasting, CreatureTrait, CreatureUse, Spell } from '../api'
import type { Edition } from '../editions/edition'
import { highlightTerms, useTermIndex } from '../terms/terms'
import { DetailSection, Rich } from '../pages/details/shared'
import { RollToast } from './BoardParts'
import { EntryRolls, HitButton, RechargeButton, SaveMark, rechargeMin, type StatblockRoller, useStatblockRoller } from './statblockRolls'
import { SpellGroups, useSpellsByName, withoutSpellLists } from './SpellGroups'
import { attackFromText, hasMechanics, hitDamageFromText, savesFromText, splitOptions, withServerMechanics } from './entryOptions'
import { EntryOptionsView } from './EntryOptionsView'

type Mechanics = {
  attacks: Map<string, CreatureAttack>
  saves: Map<string, CreatureSaveEffect>
  spells: Map<string, CreatureSpellcasting>
  uses: Map<string, CreatureUse>
}

const keyOf = (section: string | undefined, name: string) => `${section ?? 'actions'}|${name.trim().toLocaleLowerCase('ru')}`

function mechanicsOf(c: Creature): Mechanics {
  const index = <T extends { name: string; section?: string }>(list: T[] | null | undefined) =>
    new Map((list ?? []).map((x) => [keyOf(x.section, x.name), x] as const))
  return { attacks: index(c.attacks), saves: index(c.save_effects), spells: index(c.spellcasting), uses: index(c.limited_uses) }
}

const nameOf = (t: CreatureTrait) => String(t.name ?? t.title ?? '').trim()

/** Текст записи построчно. Старые записи 2014 повторяли имя в начале: «Мультиатака . Алдани…» */
function linesOf(t: CreatureTrait, name: string): string[] {
  let text = String(t.description ?? t.desc ?? '')
  if (name && text.toLocaleLowerCase('ru').startsWith(name.toLocaleLowerCase('ru'))) {
    text = text.slice(name.length).replace(/^\s*\.\s*/, '')
  }
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
}

interface Ctx {
  section: string
  mech: Mechanics
  roller: StatblockRoller
  spells: Map<string, Spell>
  creature: Creature
}

function Entry({ t, i, ctx }: { t: CreatureTrait; i: number; ctx: Ctx }) {
  const index = useTermIndex()
  const name = nameOf(t)
  const key = `${ctx.section}-${i}-`
  const text = (lines: string[]) => lines.map((l, li) => <p key={li}>{highlightTerms(l, index, `${key}${li}-`)}</p>)

  if (t.kind === 'heading') return <h3 className="trait-heading">{name}</h3>
  if (t.kind === 'bullet' || t.kind === 'text' || !name) {
    return <div className={`trait trait--${t.kind === 'bullet' ? 'bullet' : 'plain'}`}>{text(linesOf(t, ''))}</div>
  }
  const k = keyOf(ctx.section, name)
  const attack = ctx.mech.attacks.get(k)
  const save = ctx.mech.saves.get(k)
  const sc = ctx.mech.spells.get(k)
  const recharge = rechargeMin(name, ctx.mech.uses.get(k))
  const lines = linesOf(t, name)
  // варианты внутри записи: лучи из глаз, виды дыхания… (у заклинателя строки — списки заклинаний)
  const split = sc ? null : splitOptions(lines)
  const opts = split && withServerMechanics(split, t.slug, ctx.creature.save_effects, ctx.creature.attacks)
  // у 2014 сервер склеил все варианты в один спасбросок: у имени он врал бы, механика — в таблице
  const tableOwnsMechanics = !!opts && hasMechanics(opts)
  const joined = lines.join(' ')
  // сервер не разобрал атаку («+4 к попаданию» после точки, «(только в облике…)») — читаем из текста
  const headAttack = attack
    ? attack.damage?.length
      ? attack
      : { ...attack, damage: hitDamageFromText(joined) }
    : tableOwnsMechanics || save || sc
      ? undefined
      : (() => {
          const a = attackFromText(joined)
          return a ? { name, ...a } : undefined
        })()
  // разные спасброски в одной записи («Вихрь»: Силы и Ловкости) — меткой каждый, а не первый
  const textSaves = tableOwnsMechanics || sc ? [] : savesFromText(joined)
  // сервер спасбросок не нашёл («Цель должная совершить спасбросок…») — один из текста
  const headSave = tableOwnsMechanics
    ? undefined
    : save && textSaves.length > 1
      ? { ...save, dc: null }
      : (save ?? (!headAttack && textSaves.length === 1 ? { name, ...textSaves[0] } : undefined))
  return (
    <div className="trait trait--entry">
      <div className="trait-head">
        <b className="trait-name">{recharge != null ? name.replace(/\s*\(перезарядка\s+\d(?:\s*[–-]\s*6)?\)\s*$/i, '') : name}</b>
        {recharge != null && <RechargeButton name={name} min={recharge} roller={ctx.roller} />}
        <EntryRolls name={name} attack={headAttack && textSaves.length > 1 ? { ...headAttack, save_dc: null } : headAttack} save={headSave} roller={ctx.roller} />
        {textSaves.length > 1 && textSaves.map((x, si) => <SaveMark key={si} ability={x.ability} dc={x.dc} />)}
        {sc && (
          <>
            {sc.attack_bonus != null && <HitButton name={`${name}: атака заклинанием`} bonus={sc.attack_bonus} roller={ctx.roller} />}
            <SaveMark ability={null} dc={sc.save_dc} />
          </>
        )}
      </div>
      {opts ? (
        <>
          <div className="trait-text">{text(opts.intro)}</div>
          <EntryOptionsView entry={name} opts={opts} roller={ctx.roller} termKey={`${key}o-`} />
          {opts.outro.length > 0 && <div className="trait-text">{text(opts.outro)}</div>}
        </>
      ) : (
        <div className="trait-text">{text(sc ? withoutSpellLists(lines, sc) : lines)}</div>
      )}
      {sc && <SpellGroups sc={sc} spells={ctx.spells} />}
    </div>
  )
}

function EntryList({ list, ctx }: { list: CreatureTrait[] | null | undefined; ctx: Ctx }) {
  if (!list?.length) return null
  return (
    <div className="trait-list">
      {list.map((t, i) => (
        <Entry key={i} t={t} i={i} ctx={ctx} />
      ))}
    </div>
  )
}

function Section({ title, intro, list, ctx }: { title: string; intro?: string | null; list?: CreatureTrait[] | null; ctx: Ctx }) {
  if (!list?.length && !intro) return null
  return (
    <DetailSection title={title}>
      {intro && <Rich text={intro} />}
      <EntryList list={list} ctx={ctx} />
    </DetailSection>
  )
}

function Sub({ title, intro, list, ctx }: { title: string; intro?: string | null; list?: CreatureTrait[] | null; ctx: Ctx }): ReactNode {
  if (!list?.length && !intro) return null
  return (
    <>
      <h3 className="trait-heading">{title}</h3>
      {intro && <Rich text={intro} />}
      <EntryList list={list} ctx={ctx} />
    </>
  )
}

export function StatblockSections({ c }: { c: Creature }) {
  const roller = useStatblockRoller()
  const edition = (c.editions?.[0] as Edition | undefined) ?? undefined
  const spells = useSpellsByName(!!c.spellcasting?.length, edition)
  const mech = mechanicsOf(c)
  const ctx = (section: string): Ctx => ({ section, mech, roller, spells, creature: c })
  const hasLair = !!(c.lair_description || c.lair_actions?.length || c.regional_effects?.length)

  return (
    <>
      <Section title="Особенности" list={c.features} ctx={ctx('features')} />
      <Section title="Действия" intro={c.actions_description} list={c.actions} ctx={ctx('actions')} />
      <Section title="Бонусные действия" list={c.bonus_actions} ctx={ctx('bonus_actions')} />
      <Section title="Реакции" list={c.reactions} ctx={ctx('reactions')} />
      <Section title="Легендарные действия" intro={c.legendary_description} list={c.legendary_actions} ctx={ctx('legendary_actions')} />
      <Section title="Мифические действия" intro={c.mythical_description} list={c.mythical_actions} ctx={ctx('mythical_actions')} />
      {hasLair && (
        <DetailSection title="Логово">
          <Rich text={c.lair_description} />
          <Sub title="Действия логова" intro={c.lair_actions_description} list={c.lair_actions} ctx={ctx('lair_actions')} />
          <Sub title="Местные эффекты" intro={c.regional_effects_description} list={c.regional_effects} ctx={ctx('regional_effects')} />
        </DetailSection>
      )}
      {c.sidebars?.map((s, i) => (
        <DetailSection key={i} title={nameOf(s) || 'Примечание'}>
          <Rich text={String(s.description ?? '')} />
        </DetailSection>
      ))}
      <RollToast roll={roller.roll} onDone={roller.clearRoll} />
    </>
  )
}
