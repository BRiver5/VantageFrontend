/**
 * Прокачка: выбор заклинаний уровня — столько выпадающих меню, сколько положено, с поиском по обеим
 * редакциям. Пользуются MagicBlock и ReplaceBlock.
 */
import { useSmartRanks } from '../../../search/sectionSearch'
import { normSpellName } from '../../../spellIndex'
import { searchBothEditions, useOtherEdition } from '../../../search/otherEdition'
import { OtherEditionTag } from '../../../search/OtherEditionTag'
import type { Edition } from '../../../editions/edition'
import { useCallback, useMemo, useState } from 'react'
import { BookOpen, Sparkles } from 'lucide-react'
import type { Spell } from '../../../api'
import { SpellDetails } from '../SpellsStep'
import { spellSchoolIcon } from '../../../spellSchools'
import { Img } from '../../../media'
import { spellMeta } from './spellMeta'
import { CloseButton, IconButton, Select } from '../../../ui/kit'

/** Значок школы магии, без него — искра */
function SchoolFace({ school }: { school: string | null }) {
  const src = spellSchoolIcon(school)
  return src ? <Img src={src} alt="" draggable={false} /> : <Sparkles aria-hidden="true" />
}

/**
 * Одно место под заклинание — Select кита, как выбор оружия в снаряжении:
 * внутри поиск по обеим редакциям и полный список доступного.
 */
function SpellSelect({
  value,
  options,
  placeholder,
  onChange,
  onClear,
  onDetails,
  loading = false,
  edition,
  acceptOther,
  ownedReason,
}: {
  value: Spell | null
  options: Spell[]
  loading?: boolean
  /** редакция списка: при поиске следом идут заклинания другой редакции, подходящие под acceptOther */
  edition?: Edition | null
  acceptOther?: (s: Spell) => boolean
  /** почему заклинание нельзя выбрать («уже есть»): в списке видно с пометкой, но неактивно */
  ownedReason?: (s: Spell) => string | null
  placeholder: string
  onChange: (s: Spell) => void
  onClear: () => void
  onDetails: (s: Spell) => void
}) {
  const [query, setQuery] = useState('')

  // умный поиск, как на главной: опечатки, неверная раскладка, английские названия
  const ranks = useSmartRanks('spells', query)
  const others = useOtherEdition<Spell>('spells', acceptOther ? edition : null, !!query.trim())
  const reasonOf = useCallback((s: Spell) => (s.id === value?.id ? null : (ownedReason?.(s) ?? null)), [value, ownedReason])
  const visible = useMemo(() => {
    if (query.trim())
      return searchBothEditions(options, acceptOther ? others.filter(acceptOther) : [], query, ranks, (s) => s.id, (s) => s.spell_name)
    // без поиска: доступные сверху, уже имеющиеся — в конце
    return [...options].sort(
      (a, b) =>
        Number(!!reasonOf(a)) - Number(!!reasonOf(b)) ||
        a.spell_level - b.spell_level ||
        a.spell_name.localeCompare(b.spell_name, 'ru'),
    )
  }, [options, query, ranks, others, acceptOther, reasonOf])
  const items = useMemo(
    () =>
      visible.map((s) => {
        const reason = reasonOf(s)
        return {
          value: s.id,
          label: s.spell_name,
          hint: spellMeta(s),
          image: <SchoolFace school={s.school} />,
          disabled: !!reason,
          title: reason ?? undefined,
          end: (
            <>
              <OtherEditionTag item={s} />
              {reason && <span className="owned-tag">{reason}</span>}
              {s.concentration && <em className="cw-spsel-tag" title="Концентрация">К</em>}
              {s.ritual && <em className="cw-spsel-tag" title="Ритуал">Р</em>}
            </>
          ),
        }
      }),
    [visible, reasonOf],
  )
  // выбранное: из отобранного (там и другая редакция) или текущее
  const byId = useMemo(() => new Map(visible.map((s) => [s.id, s])), [visible])

  return (
    <span className="cw-spsel">
      <Select
        label={placeholder}
        placeholder={placeholder}
        placeholderHint={loading ? 'загружаем список…' : `доступно: ${options.length}`}
        value={value?.id ?? ''}
        options={value && !byId.has(value.id) ? [...items, { value: value.id, label: value.spell_name, hint: spellMeta(value), image: <SchoolFace school={value.school} /> }] : items}
        onChange={(id) => {
          const s = byId.get(id)
          if (s) onChange(s)
        }}
        searchable
        searchPlaceholder="Найти заклинание"
        onSearch={setQuery}
        empty={loading ? 'Загружаем список заклинаний…' : query ? 'Ничего не нашлось' : 'Доступных заклинаний нет'}
      />
      {value && (
        <span className="cw-spsel-tools">
          <IconButton label="Подробнее" onClick={() => onDetails(value)}>
            <BookOpen aria-hidden="true" />
          </IconButton>
          <CloseButton size="sm" label="Очистить" onClick={onClear} />
        </span>
      )}
    </span>
  )
}

/**
 * Выбор заклинаний уровня: столько выпадающих меню, сколько положено, — как
 * выбор оружия в снаряжении. Выбранное в одном меню из соседних пропадает.
 */
export function SpellPicker({
  title,
  count,
  picked,
  options,
  onChange,
  loading = false,
  edition,
  acceptOther,
  ownedReason,
}: {
  title: string
  count: number
  picked: Spell[]
  options: Spell[]
  onChange: (next: Spell[]) => void
  loading?: boolean
  edition?: Edition | null
  acceptOther?: (s: Spell) => boolean
  ownedReason?: (s: Spell) => string | null
}) {
  const [details, setDetails] = useState<Spell | null>(null)
  const closeDetails = useCallback(() => setDetails(null), [])
  const label = title.startsWith('Заговор') ? 'Выберите заговор' : 'Выберите заклинание'

  const setSlot = (n: number, s: Spell | null) => {
    const next: (Spell | undefined)[] = Array.from({ length: count }, (_, i) => picked[i])
    next[n] = s ?? undefined
    onChange(next.filter((x): x is Spell => !!x))
  }

  return (
    <div className="cw-spellpick">
      <h5 className="cw-block-subtitle">
        {title}
        <span className="cw-block-count">
          {picked.length} / {count}
        </span>
      </h5>
      <div className="cw-spsel-list">
        {Array.from({ length: count }, (_, n) => {
          const value = picked[n] ?? null
          // нельзя выбрать то же, что в соседнем меню
          const taken = new Set(picked.filter((_, i) => i !== n).map((s) => s.id))
          const takenNames = new Set(picked.filter((_, i) => i !== n).map((s) => normSpellName(s.spell_name)))
          return (
            <SpellSelect
              key={n}
              value={value}
              options={options}
              edition={edition}
              acceptOther={acceptOther}
              ownedReason={(s) =>
                taken.has(s.id) || takenNames.has(normSpellName(s.spell_name)) ? 'выбрано рядом' : (ownedReason?.(s) ?? null)
              }
              placeholder={`${label}…`}
              loading={loading}
              onChange={(s) => setSlot(n, s)}
              onClear={() => setSlot(n, null)}
              onDetails={setDetails}
            />
          )
        })}
      </div>
      {details && <SpellDetails spell={details} onClose={closeDetails} />}
    </div>
  )
}
