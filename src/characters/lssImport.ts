/**
 * Импорт персонажей из Long Story Short (longstoryshort.app, «Мои персонажи» →
 * экспорт JSON). Файл — массив записей, лист в каждой лежит строкой JSON в
 * поле `data`; тексты — документы ProseMirror.
 *
 * Твёрдых ссылок на наш каталог в LSS нет: класс, расу, предысторию, черты
 * и снаряжение ищем нечётким поиском сервера по названию (и английскому id
 * LSS, если он есть). Совпадение по названию берём сразу, по описанию —
 * только подсказкой, решает игрок. Всё, чему нет места в нашем листе,
 * уходит в заметки, чтобы ничего не потерялось.
 */
import { createCharacter, getCharacter, getOne, getSheet, levelUp, updateCharacter, type Equipment, type Item } from '../api'
import { inventoryItem, magicInventoryItem } from '../create/startingGear'
import { type AbilityKey, type AttackEntry, type CharacterInput, type InventoryItemInstance } from '../types/character'
import type { LssHero } from './lss/parse'
import type { Matched } from './lss/match'
import { answerSkillPrompts } from './lss/skillPrompts'

// Разбор файла и сопоставление с каталогом лежат в ./lss/, прежние имена — отсюда.
export { parseLss, pmText, splitGear, type LssHero } from './lss/parse'
export { matchHero, type Candidate, type Matched } from './lss/match'

/* ---------- создание ---------- */

const DMG_TYPES: [RegExp, string][] = [
  [/колющ/i, 'колющий'],
  [/рубящ/i, 'рубящий'],
  [/дробящ/i, 'дробящий'],
  [/огн/i, 'огонь'],
  [/холод/i, 'холод'],
  [/молни/i, 'молния'],
  [/яд/i, 'яд'],
  [/кислот/i, 'кислота'],
  [/излуч/i, 'излучение'],
  [/некрот/i, 'некротическая энергия'],
  [/силов/i, 'силовое поле'],
  [/психич/i, 'психическая энергия'],
  [/звук|гром/i, 'звук'],
]
const mod = (s: number) => Math.floor((s - 10) / 2)
const profOf = (lvl: number) => 2 + Math.floor((Math.max(1, lvl) - 1) / 4)

function attacksOf(h: LssHero): AttackEntry[] {
  return h.weapons.map((w) => {
    const dice = /(\d+)\s*[кd]\s*(\d+)/i.exec(w.dmg)
    const ab = (['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(w.ability) ? w.ability : 'str') as AbilityKey
    const m = mod(h.scores[ab])
    return {
      name: w.name,
      type: /лук|арбалет|дротик|праща|пистол|мушкет|сюрикен/i.test(w.name) ? 'ranged' : 'melee',
      attack_bonus: m + (w.prof ? profOf(h.level) : 0),
      damage: dice ? `${dice[1]}к${dice[2]}${m ? (m > 0 ? `+${m}` : `${m}`) : ''}` : w.dmg,
      damage_type: DMG_TYPES.find(([re]) => re.test(w.dmg))?.[1] ?? '',
      range: '',
      properties: /легк/i.test(w.dmg) ? ['лёгкое'] : /универс/i.test(w.dmg) ? ['универсальное'] : [],
      inventory_instance_id: null,
    }
  })
}

const LABELS: Record<string, string> = {
  traits: 'Умения и особенности',
  features: 'Черты расы и прочее',
  feats: 'Черты',
  prof: 'Владения и языки',
  equipment: 'Снаряжение',
  items: 'Предметы',
  attacks: 'Атаки',
  allies: 'Союзники и организации',
  appearance: 'Внешность',
  background: 'Предыстория',
  notes: 'Заметки',
}

export interface ImportReport {
  id: string
  log: string[]
  left: string[]
}

/** Создать героя по сопоставлению: 1-й уровень, затем повышения, навыки, поправка характеристик */
export async function importHero(h: LssHero, m: Matched, onStep: (t: string) => void): Promise<ImportReport> {
  const log: string[] = []
  const left: string[] = []
  const say = (t: string) => {
    log.push(t)
    onStep(t)
  }
  // сумка: то, что нашлось в каталоге
  const items: InventoryItemInstance[] = []
  const unmatchedGear: string[] = []
  let slot = 0
  for (const g of m.gear) {
    if (!g.pick) {
      unmatchedGear.push(g.lss.qty > 1 ? `${g.lss.qty} × ${g.lss.name}` : g.lss.name)
      continue
    }
    try {
      if (g.kind === 'equipment') {
        const eq = await getOne<Equipment>('equipment', g.pick)
        items.push(inventoryItem(eq, g.lss.qty, slot++, { equipped: false, slot: null }))
      } else {
        const it = await getOne<Item>('items', g.pick)
        const inst = magicInventoryItem(it)
        inst.position = { col: slot % 7, row: Math.floor(slot / 7) }
        slot++
        items.push(inst)
      }
    } catch {
      unmatchedGear.push(g.lss.name)
    }
  }

  const unmatchedFeats = m.feats.filter((f) => !f.pick).map((f) => f.lss)
  const notes = [
    `Импорт из Long Story Short (${h.edition}).`,
    !m.classes.every((c) => c.pick) && `Класс: ${h.classes.map((c) => `${c.name} ${c.level}`).join(' / ')}`,
    m.subclass && !m.subclass.pick && h.subclass?.name && `Подкласс: ${h.subclass.name}`,
    m.race && !m.race.pick && h.race?.name && `Раса: ${h.race.name}`,
    m.background && !m.background.pick && h.background?.name && `Предыстория: ${h.background.name}`,
    unmatchedFeats.length > 0 && `Черты не из каталога: ${unmatchedFeats.join(', ')}`,
    unmatchedGear.length > 0 && `Снаряжение не из каталога: ${unmatchedGear.join(', ')}`,
    h.spellsCount > 0 && `В LSS было заклинаний: ${h.spellsCount} — выберите их в книге заклинаний.`,
    ...Object.entries(h.texts)
      .filter(([k]) => !['personality', 'ideals', 'bonds', 'flaws', 'appearance', 'background'].includes(k))
      .map(([k, t]) => `${LABELS[k] ?? k}:\n${t}`),
  ]
    .filter(Boolean)
    .join('\n\n')

  const age = parseInt(h.info.age, 10)
  const main = m.classes[0]
  const body: CharacterInput = {
    character_name: h.name,
    visibility: 'private',
    race_id: m.race?.pick ?? null,
    subrace_id: m.subrace?.pick ?? null,
    background_id: m.background?.pick ?? null,
    feat_ids: [...new Set(m.feats.map((f) => f.pick).filter((x): x is string => !!x))],
    classes: main?.pick ? [{ class_id: main.pick, level: 1, subclass_id: null, hp_rolls: [] }] : [],
    base_scores: { ...h.scores },
    experience_points: h.xp,
    alignment: h.alignment || null,
    inventory: { grid_width: 7, currency: h.coins, items },
    attacks: attacksOf(h),
    personality: { traits: h.texts.personality ?? '', ideals: h.texts.ideals ?? '', bonds: h.texts.bonds ?? '', flaws: h.texts.flaws ?? '' },
    age: Number.isNaN(age) ? null : age,
    height: h.info.height,
    weight: h.info.weight,
    eyes: h.info.eyes,
    skin: h.info.skin,
    hair: h.info.hair,
    appearance: h.texts.appearance ?? '',
    avatar_url: h.avatar,
    backstory: h.texts.background ?? '',
    notes,
  }
  say(`Создаём «${h.name}»`)
  const created = await createCharacter(body)
  const id = created.id

  // уровни: основной класс до своего, затем остальные классы
  const subLevel = m.subclass?.pick ? await getOne<{ level_available: number | null }>('subclasses', m.subclass.pick).then((s) => s.level_available ?? 3).catch(() => 3) : 99
  const steps: { class_id: string; level: number }[] = []
  m.classes.forEach((c, i) => {
    if (!c.pick) return
    for (let lv = i === 0 ? 2 : 1; lv <= c.lss.level; lv++) steps.push({ class_id: c.pick, level: lv })
  })
  if (main?.pick && m.subclass?.pick && subLevel <= 1) {
    await updateCharacter(id, { classes: [{ class_id: main.pick, level: 1, subclass_id: m.subclass.pick, hp_rolls: [] }] }).catch(() => undefined)
  }
  for (const s of steps) {
    const withSub = s.class_id === main?.pick && m.subclass?.pick && s.level === subLevel ? m.subclass.pick : null
    try {
      await levelUp(id, { class_id: s.class_id, subclass_id: withSub, hp_roll: null })
    } catch (e) {
      if (withSub) {
        try {
          await levelUp(id, { class_id: s.class_id, hp_roll: null })
          left.push('Подкласс выберите вручную при повышении уровня')
        } catch (e2) {
          left.push(`Уровень ${s.level}: ${e2 instanceof Error ? e2.message : 'не поднялся'}`)
          break
        }
      } else {
        left.push(`Уровень ${s.level}: ${e instanceof Error ? e.message : 'не поднялся'}`)
        break
      }
    }
  }
  if (steps.length) say(`Уровни подняты до ${h.level}`)

  // навыки: отвечаем на вопросы сервера, где варианты совпадают с владениями LSS
  const picked = await answerSkillPrompts(id, h.skills, h.expertise)
  if (picked) say(`Выбрано навыков: ${picked}`)

  // характеристики: итог должен совпасть с LSS — бонусы расы и предыстории не задваиваем
  try {
    const sheet = await getSheet(id)
    const cur = await getCharacter(id)
    const base = { ...cur.base_scores }
    let changed = false
    for (const k of Object.keys(base) as AbilityKey[]) {
      const final = Number(sheet.values[`char.abilities.${k}.score`])
      if (!Number.isFinite(final)) continue
      const diff = h.scores[k] - final
      if (diff) {
        base[k] = Math.max(1, Math.min(30, base[k] + diff))
        changed = true
      }
    }
    if (changed) {
      await updateCharacter(id, { base_scores: base })
      say('Характеристики сверены с LSS')
    }
  } catch {
    left.push('Проверьте характеристики: бонусы расы могли задвоиться')
  }

  const after = await getCharacter(id).catch(() => null)
  const pending = after?.pending_decisions?.length ?? 0
  if (pending) left.push(`Осталось решений в листе: ${pending} (выбор навыков, черт или умений)`)
  if (h.hp.current && h.hp.current < h.hp.max) left.push(`Хиты в LSS: ${h.hp.current}/${h.hp.max} — текущие хиты поправьте в листе`)
  if (unmatchedGear.length) left.push(`Не нашлось в каталоге: ${unmatchedGear.join(', ')} — записано в заметки`)
  if (unmatchedFeats.length) left.push(`Черты не из каталога: ${unmatchedFeats.join(', ')} — записано в заметки`)
  if (h.spellsCount) left.push(`Заклинания (${h.spellsCount}) выберите заново: LSS не отдаёт их названий`)
  return { id, log, left }
}
