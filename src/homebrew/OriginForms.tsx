/**
 * Формы своей расы, подкласса, черты и предыстории — их можно выбрать в конструкторе героя.
 * Механика упрощённая: числа (скорость, зрение, бонусы, владения) движок применяет сам,
 * особенности — текстом в листе героя.
 */
import { useMemo } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type {
  AbilityShort,
  Feat,
  GameClass,
  HomebrewBackgroundData,
  HomebrewFeatData,
  HomebrewFeature,
  HomebrewRaceData,
  HomebrewSubclassData,
} from '../api'
import { useBothEditions } from '../characters/useNames'
import { Area, Box, Check, ImagePicker, ListText, Num, Select, Text, Traits, type Setter } from './fields'
import { HERO_ABILITIES, SIZES, SIZE_LABEL, SKILLS } from './model'

const HERO_SIZES = SIZES.filter((s) => s === 'Tiny' || s === 'Small' || s === 'Medium' || s === 'Large') as HomebrewRaceData['size'][]

/** Подпись записи справочника с редакцией: «Воин (2024)» */
const withEdition = (name: string, editions: string[] | null | undefined) => (editions?.length ? `${name} (${editions.join('/')})` : name)

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value]
}

function SkillChecks({ value, onChange, max }: { value: string[]; onChange: (v: string[]) => void; max?: number }) {
  return (
    <div className="hb-checks">
      {SKILLS.map((s) => (
        <Check
          key={s.key}
          label={s.label}
          checked={value.includes(s.key)}
          onChange={() => (value.includes(s.key) || !max || value.length < max ? onChange(toggle(value, s.key)) : undefined)}
        />
      ))}
    </div>
  )
}

function AbilityChecks({ value, onChange, max }: { value: AbilityShort[]; onChange: (v: AbilityShort[]) => void; max?: number }) {
  return (
    <div className="hb-checks">
      {HERO_ABILITIES.map((a) => (
        <Check
          key={a.key}
          label={a.label}
          checked={value.includes(a.key)}
          onChange={() => (value.includes(a.key) || !max || value.length < max ? onChange(toggle(value, a.key)) : undefined)}
        />
      ))}
    </div>
  )
}

/* ---------- раса ---------- */

export function RaceForm({ d, set }: { d: HomebrewRaceData; set: Setter<HomebrewRaceData> }) {
  return (
    <div className="hb-form">
      <Box title="Основное" wide>
        <div className="hb-head">
          <ImagePicker value={d.image} onChange={(image) => set({ image })} />
          <div className="hb-grid">
            <Text label="Название" value={d.name} onChange={(name) => set({ name })} placeholder="Лунный полурослик" wide max={120} />
            <Select label="Размер" value={d.size} options={HERO_SIZES.map((s) => ({ value: s, label: SIZE_LABEL[s] }))} onChange={(size) => set({ size })} />
            <Num label="Скорость, фт." value={d.speed} min={0} max={200} step={5} onChange={(v) => set({ speed: v ?? 30 })} />
            <Num label="Тёмное зрение, фт." value={d.darkvision} min={0} max={300} step={30} onChange={(v) => set({ darkvision: v ?? 0 })} />
            <Num label="Полёт" value={d.flight_speed} min={0} max={200} step={5} onChange={(flight_speed) => set({ flight_speed })} />
            <Num label="Плавание" value={d.swim_speed} min={0} max={200} step={5} onChange={(swim_speed) => set({ swim_speed })} />
            <Num label="Лазание" value={d.climb_speed} min={0} max={200} step={5} onChange={(climb_speed) => set({ climb_speed })} />
          </div>
        </div>
      </Box>

      <Box title="Увеличение характеристик" wide>
        <div className="hb-abilities">
          {HERO_ABILITIES.map((a) => (
            <label key={a.key} className="hb-ability">
              <span>{a.short}</span>
              <input
                type="number"
                min={-2}
                max={3}
                value={d.ability_bonuses[a.key] ?? 0}
                onChange={(e) => set({ ability_bonuses: { ...d.ability_bonuses, [a.key]: Math.max(-2, Math.min(3, Number(e.target.value) || 0)) } })}
              />
              <small>бонус</small>
            </label>
          ))}
        </div>
        <div className="hb-checks">
          <Check label="+2 и +1 (или +1, +1 и +1) на выбор игрока" checked={d.flexible_asi} onChange={(flexible_asi) => set({ flexible_asi })} />
        </div>
        <p className="hb-form-note">Фиксированные бонусы — как у рас 2014 года; выбор на усмотрение игрока — как у народов 2024 года и «Мордэнкайнена». Можно и то и другое.</p>
      </Box>

      <Box title="Языки и владения" wide>
        <div className="hb-grid">
          <ListText label="Языки" value={d.languages} onChange={(languages) => set({ languages })} placeholder="Общий, Полуросликов" />
          <Num label="Ещё языков на выбор" value={d.language_choices} min={0} max={5} onChange={(v) => set({ language_choices: v ?? 0 })} />
          <ListText label="Инструменты" value={d.tool_proficiencies} onChange={(tool_proficiencies) => set({ tool_proficiencies })} placeholder="Инструменты пивовара" />
          <Num label="Навыков на выбор" value={d.skill_choices} min={0} max={6} onChange={(v) => set({ skill_choices: v ?? 0 })} />
        </div>
        <span className="hb-label">Владение навыками</span>
        <SkillChecks value={d.skill_proficiencies} onChange={(skill_proficiencies) => set({ skill_proficiencies })} />
      </Box>

      <Traits title="Особенности" hint="Удачливый. Когда при броске к20 выпадает 1, вы можете перебросить кость…" list={d.traits} onChange={(traits) => set({ traits })} />

      <Box title="Описание" wide>
        <Area label="Облик, обычаи, где живут" value={d.description} onChange={(description) => set({ description })} rows={5} />
      </Box>
    </div>
  )
}

/* ---------- подкласс ---------- */

function LeveledFeatures({ list, onChange }: { list: HomebrewFeature[]; onChange: (v: HomebrewFeature[]) => void }) {
  const patch = (i: number, p: Partial<HomebrewFeature>) => onChange(list.map((t, k) => (k === i ? { ...t, ...p } : t)))
  const last = list[list.length - 1]?.level ?? 3
  return (
    <Box title="Особенности по уровням" wide>
      {list.map((t, i) => (
        <div key={i} className="hb-trait has-level">
          <input
            className="hb-trait-level"
            type="number"
            min={1}
            max={20}
            value={t.level}
            aria-label="Уровень класса"
            title="Уровень класса"
            onChange={(e) => patch(i, { level: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })}
          />
          <input className="hb-trait-name" value={t.name} maxLength={200} placeholder="Название" aria-label="Название" onChange={(e) => patch(i, { name: e.target.value })} />
          <textarea className="hb-area" rows={2} value={t.description} maxLength={20000} placeholder="Что даёт особенность" aria-label="Описание" onChange={(e) => patch(i, { description: e.target.value })} />
          <button type="button" className="it-icon-btn it-remove" onClick={() => onChange(list.filter((_, k) => k !== i))} title="Убрать" aria-label="Убрать">
            <Trash2 aria-hidden="true" />
          </button>
        </div>
      ))}
      <button type="button" className="it-btn hb-add" onClick={() => onChange([...list, { level: last, name: '', description: '' }])}>
        <Plus aria-hidden="true" /> Добавить особенность
      </button>
    </Box>
  )
}

export function SubclassForm({ d, set }: { d: HomebrewSubclassData; set: Setter<HomebrewSubclassData> }) {
  const classes = useBothEditions<GameClass>('classes')
  const options = useMemo(
    () =>
      [...classes]
        .sort((a, b) => a.class_name.localeCompare(b.class_name, 'ru'))
        .map((c) => ({ value: c.id, label: withEdition(c.class_name, c.editions) })),
    [classes],
  )
  const spellPatch = (i: number, p: Partial<HomebrewSubclassData['spells'][number]>) => set({ spells: d.spells.map((s, k) => (k === i ? { ...s, ...p } : s)) })
  return (
    <div className="hb-form">
      <Box title="Основное" wide>
        <div className="hb-head">
          <ImagePicker value={d.image} onChange={(image) => set({ image })} />
          <div className="hb-grid">
            <Text label="Название" value={d.name} onChange={(name) => set({ name })} placeholder="Круг грибов" wide max={120} />
            <Select
              label="Класс"
              value={d.parent_class_id}
              options={[{ value: '', label: classes.length ? 'Выберите класс' : 'Загружаем классы…' }, ...options]}
              onChange={(parent_class_id) => set({ parent_class_id, parent_class_name: classes.find((c) => c.id === parent_class_id)?.class_name ?? '' })}
            />
            <Num label="Выбирается на уровне" value={d.level_available} min={1} max={20} onChange={(v) => set({ level_available: v ?? 3 })} />
          </div>
        </div>
      </Box>

      <LeveledFeatures list={d.features} onChange={(features) => set({ features })} />

      <Box title="Заклинания подкласса" wide>
        <p className="hb-form-note">Всегда подготовлены с указанного уровня класса и не считаются в лимите — как заклинания домена или клятвы.</p>
        {d.spells.map((s, i) => (
          <div key={i} className="hb-trait has-level hb-spell-row">
            <input className="hb-trait-level" type="number" min={1} max={20} value={s.level} aria-label="Уровень класса" title="Уровень класса" onChange={(e) => spellPatch(i, { level: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} />
            <input className="hb-trait-name" value={s.name} maxLength={200} placeholder="Название заклинания" aria-label="Заклинание" onChange={(e) => spellPatch(i, { name: e.target.value })} />
            <button type="button" className="it-icon-btn it-remove" onClick={() => set({ spells: d.spells.filter((_, k) => k !== i) })} title="Убрать" aria-label="Убрать">
              <Trash2 aria-hidden="true" />
            </button>
          </div>
        ))}
        <button type="button" className="it-btn hb-add" onClick={() => set({ spells: [...d.spells, { level: d.spells[d.spells.length - 1]?.level ?? d.level_available, name: '' }] })}>
          <Plus aria-hidden="true" /> Добавить заклинание
        </button>
      </Box>

      <Box title="Описание" wide>
        <Area label="О подклассе" value={d.description} onChange={(description) => set({ description })} rows={5} />
      </Box>
    </div>
  )
}

/* ---------- черта ---------- */

export function FeatForm({ d, set }: { d: HomebrewFeatData; set: Setter<HomebrewFeatData> }) {
  return (
    <div className="hb-form">
      <Box title="Основное" wide>
        <div className="hb-head">
          <ImagePicker value={d.image} onChange={(image) => set({ image })} />
          <div className="hb-grid">
            <Text label="Название" value={d.name} onChange={(name) => set({ name })} placeholder="Морская выучка" wide max={120} />
            <Text label="Требование" value={d.prerequisite} onChange={(prerequisite) => set({ prerequisite })} placeholder="Сила 13 или выше" />
            <Num label="Минимальный уровень" value={d.level_required} min={1} max={20} placeholder="любой" onChange={(level_required) => set({ level_required })} />
            <Select
              label="Вид черты"
              value={d.category}
              options={[
                { value: 'general', label: 'Обычная' },
                { value: 'origin', label: 'Черта происхождения (2024)' },
              ]}
              onChange={(category) => set({ category })}
            />
          </div>
        </div>
        <div className="hb-checks">
          <Check label="Можно взять несколько раз" checked={d.repeatable} onChange={(repeatable) => set({ repeatable })} />
        </div>
      </Box>

      <Box title="Повышение характеристики" wide>
        <p className="hb-form-note">Отметьте характеристики, одну из которых игрок увеличит на 1 (не выше 20). Ничего не отмечено — черта характеристики не повышает.</p>
        <AbilityChecks value={d.ability_options} onChange={(ability_options) => set({ ability_options })} />
      </Box>

      <Box title="Описание" wide>
        <Area label="Что даёт черта" value={d.description} onChange={(description) => set({ description })} rows={8} />
      </Box>
    </div>
  )
}

/* ---------- предыстория ---------- */

export function BackgroundForm({ d, set }: { d: HomebrewBackgroundData; set: Setter<HomebrewBackgroundData> }) {
  const feats = useBothEditions<Feat>('feats')
  const originFeats = useMemo(
    () =>
      feats
        .filter((f) => f.category === 'origin')
        .sort((a, b) => Number(!!b.homebrew) - Number(!!a.homebrew) || a.feat_name.localeCompare(b.feat_name, 'ru'))
        .map((f) => ({ value: f.id, label: f.homebrew ? `${f.feat_name} (своя)` : withEdition(f.feat_name, f.editions) })),
    [feats],
  )
  return (
    <div className="hb-form">
      <Box title="Основное" wide>
        <div className="hb-head">
          <ImagePicker value={d.image} onChange={(image) => set({ image })} />
          <div className="hb-grid">
            <Text label="Название" value={d.name} onChange={(name) => set({ name })} placeholder="Лесничий" wide max={120} />
            <ListText label="Инструменты" value={d.tool_proficiencies} onChange={(tool_proficiencies) => set({ tool_proficiencies })} placeholder="Набор травника" />
            <ListText label="Языки" value={d.languages} onChange={(languages) => set({ languages })} placeholder="Сильван" />
          </div>
        </div>
        <span className="hb-label">Владение навыками</span>
        <SkillChecks value={d.skill_proficiencies} onChange={(skill_proficiencies) => set({ skill_proficiencies })} max={6} />
      </Box>

      <Box title="Умение предыстории" wide>
        <Text label="Название" value={d.feature_name} onChange={(feature_name) => set({ feature_name })} placeholder="Лесные тропы" wide />
        <Area label="Что даёт умение" value={d.feature_description} onChange={(feature_description) => set({ feature_description })} rows={4} />
      </Box>

      <Box title="По правилам 2024 года" wide>
        <p className="hb-form-note">Три характеристики: игрок повысит одну на 2 и другую на 1 либо все три на 1. Оставьте пустым для предыстории 2014 года.</p>
        <AbilityChecks value={d.ability_options} onChange={(ability_options) => set({ ability_options })} max={3} />
        <Select
          label="Черта происхождения"
          value={d.origin_feat_id ?? ''}
          options={[{ value: '', label: 'Без черты' }, ...originFeats]}
          onChange={(id) => set({ origin_feat_id: id || null, origin_feat_name: feats.find((f) => f.id === id)?.feat_name ?? null })}
        />
      </Box>

      <Box title="Снаряжение и описание" wide>
        <Area label="Стартовое снаряжение" value={d.equipment} onChange={(equipment) => set({ equipment })} rows={3} placeholder="Посох, охотничья ловушка, комплект дорожной одежды, поясной кошель с 10 зм" />
        <Area label="О предыстории" value={d.description} onChange={(description) => set({ description })} rows={5} />
      </Box>
    </div>
  )
}
