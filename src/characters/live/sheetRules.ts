/**
 * Живой лист героя: что страница отдаёт листу от движка. Сотворение заклинания через сервер,
 * подготовка заклинаний (книга волшебника или список класса), сцена героя (хиты, состояния,
 * дикий облик), подпись сохранения. Чистые сборщики: состояние и вызовы приходят из страницы (pages/CharacterEditorPage).
 */
import { Check, CloudOff, Eye, Loader2, type LucideIcon } from 'lucide-react'
import { castSpellFromSheet, type EngineDictionaries } from '../../api'
import { EFFECTS } from '../../rules/codes'
import type { Character, Sheet, SheetView } from '../../types/character'
import type { StageEngine } from '../HeroStage'
import type { SpellPrep } from '../SpellBook'
import type { SheetPlay } from '../sheetPlay'
import { classSlugs, valuesOf, type Names } from '../sheetView'
import type { CharacterEngine, SaveState } from '../useCharacterEngine'

/** Сотворение с листа: сервер тратит ячейку, ставит концентрацию, лечит и вешает эффект на себя */
export function sheetCaster(characterRef: string, reload: () => Promise<unknown>): NonNullable<SheetPlay['cast']> {
  return async (spell, how) => {
    const m = spell.mechanics
    const onSelf = !!(m?.heal || m?.temp_hp || m?.effect?.on === 'self' || m?.targets?.kind === 'self' || m?.range?.kind === 'self')
    const res = await castSpellFromSheet(characterRef, {
      spell_name: spell.name,
      ...(typeof how === 'number' ? { slot_level: how } : {}),
      ...(how === 'ritual' ? { ritual: true } : {}),
      ...(m?.damage?.some((d) => d.type === 'choice') ? { damage_type: m.damage.find((d) => d.type === 'choice')?.choices?.[0] ?? null } : {}),
      target: onSelf ? 'self' : 'other',
    })
    void reload()
    const rolled = (res.rolls ?? []).map((r) => `${r.label ?? r.expression ?? ''} ${r.total ?? ''}`.trim()).filter(Boolean)
    const line = res.log?.find((l) => l.message)?.message
    return [line ?? `${spell.name}${typeof how === 'number' && how > spell.level ? ` · ${how} круг` : ''}`, ...rolled].join(' · ')
  }
}

/** Подготовка заклинаний: первый класс, который готовит (книга волшебника или список класса) */
export function liveSpellPrep(o: {
  character: Character
  sheet: Sheet
  names: Names
  view: SheetView | null
  owner: boolean
  /** лист в комнате: монеты выдаёт и забирает мастер */
  inRoom: boolean
  openSignal: number
  patchDoc: CharacterEngine['patchDoc']
}): { spellPrep: SpellPrep | undefined; prepSlug: string | null } {
  const { character, sheet, names, view, patchDoc } = o
  const num = valuesOf(sheet).num
  const prepIdx = o.owner
    ? classSlugs(character, sheet, names).findIndex((slug) => {
        const m = sheet.values[`char.class.${slug}.prepare`]
        return m === 'book' || m === 'list'
      })
    : -1
  const prepSlug = prepIdx >= 0 ? classSlugs(character, sheet, names)[prepIdx] : null
  const spellPrep: SpellPrep | undefined =
    prepSlug && view
      ? {
          mode: sheet.values[`char.class.${prepSlug}.prepare`] === 'book' ? 'book' : 'list',
          className: view.basic_info.classes[prepIdx]?.name ?? prepSlug,
          edition: character.edition === '2024' ? '2024' : '2014',
          max: typeof sheet.values[`char.class.${prepSlug}.prepared_max`] === 'number' ? num(`char.class.${prepSlug}.prepared_max`) : null,
          maxCircle: Math.max(
            0,
            ...Object.entries(view.spellcasting.spell_slots)
              .filter(([, s]) => s.max > 0 && !s.pact)
              .map(([c]) => Number(c)),
          ),
          gold: character.inventory.currency.gp,
          openSignal: o.openSignal,
          canPay: !o.inRoom,
          onToggle: (name) => patchDoc((c) => ({ spells: c.spells.map((s) => (s.name === name ? { ...s, prepared: !s.prepared } : s)) })),
          onRemove: (name) => patchDoc((c) => ({ spells: c.spells.filter((s) => s.name !== name) })),
          onAdd: (picks, cost) =>
            patchDoc((c) => {
              // список класса — сразу подготовленными, пока есть место; книга — просто вписаны
              let free =
                spellPrep?.mode === 'list' && spellPrep.max != null
                  ? spellPrep.max - c.spells.filter((s) => s.prepared && s.level > 0 && !(s.snapshot as { granted?: string } | null)?.granted).length
                  : 0
              const added = picks.map((p) => ({
                name: p.name,
                level: p.level,
                prepared: spellPrep?.mode === 'list' && (spellPrep.max == null || free-- > 0),
                spell_source: p.spell_source,
                snapshot: { spell_id: p.spell_id },
              }))
              return {
                spells: [...c.spells, ...added],
                ...(cost > 0 ? { inventory: { ...c.inventory, currency: { ...c.inventory.currency, gp: Math.max(0, c.inventory.currency.gp - cost) } } } : {}),
              }
            }),
        }
      : undefined
  return { spellPrep, prepSlug }
}

/** Сцена героя: хиты, ресурсы, отдых, дикий облик и состояния (правит только владелец) */
export function liveStage(o: {
  eng: CharacterEngine
  sheet: Sheet
  character: Character
  dict: EngineDictionaries | null
  owner: boolean
  formActive: boolean
  /** имя зверя дикого облика */
  creatureName: string | undefined
  onShortRest: () => void
  onHpJournal: () => void
}): StageEngine {
  const { eng, sheet, character, dict, owner } = o
  const num = valuesOf(sheet).num
  const revert = sheet.actions.find((a) => a.key === 'revert' && a.ability_slug.endsWith('wild_shape'))
  // подписи — из словаря движка; пока он грузится — из общей таблицы кодов (src/rules/codes.ts)
  const condLabels: Record<string, string> = Object.fromEntries(
    dict?.conditions?.length
      ? dict.conditions.filter((c) => c.value !== 'exhaustion').map((c) => [c.value, c.label])
      : EFFECTS.filter((e) => e.kind === 'condition' && e.code !== 'exhaustion').map((e) => [e.code, e.ru]),
  )
  return {
    busy: eng.busy,
    inspiration: num('char.inspiration'),
    onVitals: owner ? eng.vitals : undefined,
    onSpendResource: owner ? eng.spend : undefined,
    damageTypes: dict?.damage_types,
    onShortRest: owner ? o.onShortRest : undefined,
    onHpJournal: owner ? o.onHpJournal : undefined,
    form: o.formActive
      ? {
          name: o.creatureName ?? 'зверь',
          hp: num('form.wild_shape.hp'),
          max: num('form.wild_shape.max_hp'),
          onRevert: owner && revert ? () => eng.action(revert.grant_id, revert.key, revert.label) : undefined,
        }
      : null,
    conditions: owner
      ? {
          edition: character.edition === '2024' ? '2024' : '2014',
          active: sheet.active_effects
            .filter((e) => e.code && condLabels[e.code])
            .map((e) => ({ code: e.code as string, label: condLabels[e.code as string], rounds: e.expires === 'rounds' ? e.rounds_left : null })),
          exhaustion: num('char.exhaustion'),
          labels: condLabels,
          onAdd: (code, rounds) => eng.condition({ op: 'add', code, rounds }, `Состояние: ${condLabels[code] ?? code}`),
          onRemove: (code) => eng.condition({ op: 'remove', code }, `Снять: ${condLabels[code] ?? code}`),
          onRounds: (code, delta) => eng.condition({ op: 'rounds', code, delta }, condLabels[code] ?? code),
          onExhaustion: (level) => eng.condition({ op: 'exhaustion', level }, 'Истощение'),
        }
      : undefined,
  }
}

export type SaveStatus = { icon: LucideIcon; text: string }

/** Подпись сохранения: чужой лист — просмотр; свой — ошибка, сохранение или «сохранено» */
export function saveStatus(owner: boolean, save: SaveState, saveError: string | null | undefined): SaveStatus | null {
  return !owner
    ? { icon: Eye, text: 'Просмотр — изменения не сохраняются' }
    : save === 'error'
      ? { icon: CloudOff, text: saveError ?? 'Ошибка сохранения' }
      : save === 'saving' || save === 'pending'
        ? { icon: Loader2, text: 'Сохранение…' }
        : save === 'saved'
          ? { icon: Check, text: 'Сохранено' }
          : null
}
