/**
 * Создание и правка своей записи: /homebrew/new/:kind и /homebrew/:id/edit.
 * Одна страница, форма — по виду записи.
 */
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ImagePlus, Loader2, Plus, Save, Trash2, X } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import {
  createHomebrew,
  getHomebrew,
  updateHomebrew,
  uploadMedia,
  type HomebrewCreatureData,
  type HomebrewDataByKind,
  type HomebrewItemData,
  type HomebrewKind,
  type HomebrewSpellData,
  type HomebrewTrait,
} from '../api'
import { Img } from '../media'
import {
  ABILITIES,
  CLASSES,
  CR_OPTIONS,
  HIT_DIE,
  KIND_LABEL,
  RARITIES,
  SCHOOLS,
  SIZES,
  SIZE_LABEL,
  abilityMod,
  averageHp,
  crLabel,
  emptyData,
  isHomebrewKind,
  proficiencyForCr,
  signed,
  tidy,
} from './model'

type Setter<T> = (patch: Partial<T>) => void

export default function HomebrewEditPage() {
  const { kind: kindParam, id } = useParams<{ kind?: string; id?: string }>()
  const { user, ready } = useAuth()
  const navigate = useNavigate()
  const [kind, setKind] = useState<HomebrewKind | null>(isHomebrewKind(kindParam) ? kindParam : null)
  const [data, setData] = useState<HomebrewDataByKind[HomebrewKind] | null>(() => (isHomebrewKind(kindParam) ? emptyData(kindParam) : null))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!id) return
    let alive = true
    getHomebrew(id)
      .then((h) => {
        if (!alive) return
        if (!h.is_mine) return setError('Менять запись может только автор — сделайте себе копию')
        setKind(h.kind)
        // запись, созданная до новых полей, получает их значения по умолчанию
        setData({ ...emptyData(h.kind), ...h.data } as HomebrewDataByKind[HomebrewKind])
      })
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Не удалось открыть запись'))
    return () => {
      alive = false
    }
  }, [id])

  if (!ready) return null
  if (!user) return <Navigate to="/login" replace />
  if (!id && !kind) return <Navigate to="/homebrew" replace />

  const set = (patch: object) => setData((d) => (d ? ({ ...d, ...patch } as typeof d) : d))

  const save = async () => {
    if (!kind || !data) return
    if (!data.name.trim()) return setError('Дайте записи название')
    setBusy(true)
    setError(null)
    try {
      const clean = tidy(kind, data as never)
      const saved = id ? await updateHomebrew(id, { data: clean }) : await createHomebrew(kind, clean as never)
      navigate(`/homebrew/${saved.id}`, { replace: !!id })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось сохранить')
    } finally {
      setBusy(false)
    }
  }

  const title = id ? `Правка: ${data?.name || '…'}` : kind ? KIND_LABEL[kind].new : ''

  return (
    <section className="hb-page hb-edit">
      <div className="detail-topline">
        <Link to={id ? `/homebrew/${id}` : '/homebrew'} className="back-link">
          <ArrowLeft aria-hidden="true" /> {id ? 'к записи' : 'к своему контенту'}
        </Link>
      </div>
      <header className="it-head">
        <h1 className="section-title gold-text">{title}</h1>
        {kind && <p className="it-sub">{KIND_LABEL[kind].one} · видите только вы, пока не откроете доступ по ссылке</p>}
      </header>

      {!data && !error && <p className="it-note">Загружаем…</p>}
      {data && kind === 'creature' && <CreatureForm d={data as HomebrewCreatureData} set={set} />}
      {data && kind === 'spell' && <SpellForm d={data as HomebrewSpellData} set={set} />}
      {data && kind === 'item' && <ItemForm d={data as HomebrewItemData} set={set} />}

      {error && <p className="fav-note is-error" role="alert">{error}</p>}
      {data && (
        <div className="hb-actions">
          <button type="button" className="it-btn is-main" onClick={save} disabled={busy}>
            {busy ? <Loader2 className="it-spin" aria-hidden="true" /> : <Save aria-hidden="true" />} Сохранить
          </button>
          <Link to={id ? `/homebrew/${id}` : '/homebrew'} className="it-btn">
            Отмена
          </Link>
        </div>
      )}
    </section>
  )
}

/* ---------- общие поля ---------- */

function Box({ title, children, wide }: { title?: string; children: ReactNode; wide?: boolean }) {
  return (
    <fieldset className={`hb-box${wide ? ' is-wide' : ''}`}>
      {title && <legend>{title}</legend>}
      {children}
    </fieldset>
  )
}

function Text({ label, value, onChange, placeholder, wide, max = 200 }: { label: string; value: string | null | undefined; onChange: (v: string) => void; placeholder?: string; wide?: boolean; max?: number }) {
  return (
    <label className={`it-field${wide ? ' is-wide' : ''}`}>
      <span>{label}</span>
      <input value={value ?? ''} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

function Num({ label, value, onChange, min, max, step, placeholder }: { label: string; value: number | null | undefined; onChange: (v: number | null) => void; min?: number; max?: number; step?: number; placeholder?: string }) {
  return (
    <label className="it-field">
      <span>{label}</span>
      <input
        type="number"
        inputMode="decimal"
        value={value ?? ''}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
      />
    </label>
  )
}

function Area({ label, value, onChange, rows = 5, placeholder }: { label: string; value: string | null | undefined; onChange: (v: string) => void; rows?: number; placeholder?: string }) {
  return (
    <label className="it-field is-wide">
      <span>{label}</span>
      <textarea className="hb-area" rows={rows} value={value ?? ''} maxLength={20000} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="hb-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}

function Select<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <label className="it-field">
      <span>{label}</span>
      <select className="hb-select" value={String(value)} onChange={(e) => onChange(options.find((o) => String(o.value) === e.target.value)!.value)}>
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Список через запятую ⇄ массив */
function ListText({ label, value, onChange, placeholder }: { label: string; value: string[] | null | undefined; onChange: (v: string[]) => void; placeholder?: string }) {
  const [text, setText] = useState((value ?? []).join(', '))
  return (
    <label className="it-field is-wide">
      <span>{label}</span>
      <input
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value)
          onChange(e.target.value.split(',').map((s) => s.trim()).filter(Boolean))
        }}
      />
    </label>
  )
}

function ImagePicker({ value, onChange }: { value: string | null | undefined; onChange: (v: string | null) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="hb-image">
      <button type="button" className="hb-image-btn" onClick={() => ref.current?.click()} title="Загрузить картинку" disabled={busy}>
        {busy ? <Loader2 className="it-spin" aria-hidden="true" /> : value ? <Img src={value} alt="" /> : <ImagePlus aria-hidden="true" />}
      </button>
      {value && (
        <button type="button" className="it-icon-btn hb-image-clear" onClick={() => onChange(null)} title="Убрать картинку" aria-label="Убрать картинку">
          <X aria-hidden="true" />
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          setBusy(true)
          setError(null)
          try {
            onChange((await uploadMedia(f)).url)
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Не удалось загрузить')
          } finally {
            setBusy(false)
          }
        }}
      />
      {error && <small className="hb-image-err">{error}</small>}
    </div>
  )
}

/** Приёмы статблока: «Многоатака», «Укус»… */
function Traits({ title, hint, list, onChange }: { title: string; hint: string; list: HomebrewTrait[]; onChange: (v: HomebrewTrait[]) => void }) {
  const patch = (i: number, p: Partial<HomebrewTrait>) => onChange(list.map((t, k) => (k === i ? { ...t, ...p } : t)))
  return (
    <Box title={title} wide>
      {list.map((t, i) => (
        <div key={i} className="hb-trait">
          <input className="hb-trait-name" value={t.name} maxLength={200} placeholder="Название" aria-label="Название" onChange={(e) => patch(i, { name: e.target.value })} />
          <textarea className="hb-area" rows={2} value={t.description} maxLength={20000} placeholder={hint} aria-label="Описание" onChange={(e) => patch(i, { description: e.target.value })} />
          <button type="button" className="it-icon-btn it-remove" onClick={() => onChange(list.filter((_, k) => k !== i))} title="Убрать" aria-label="Убрать">
            <Trash2 aria-hidden="true" />
          </button>
        </div>
      ))}
      <button type="button" className="it-btn hb-add" onClick={() => onChange([...list, { name: '', description: '' }])}>
        <Plus aria-hidden="true" /> Добавить
      </button>
    </Box>
  )
}

/* ---------- монстр ---------- */

function CreatureForm({ d, set }: { d: HomebrewCreatureData; set: Setter<HomebrewCreatureData> }) {
  const avg = averageHp(d.hp_formula)
  const conMod = abilityMod(d.constitution)
  const suggest = `${Math.max(1, Math.round((d.hp || 1) / ((HIT_DIE[d.size] + 1) / 2 + conMod || 1)))}к${HIT_DIE[d.size]}`
  return (
    <div className="hb-form">
      <Box title="Основное" wide>
        <div className="hb-head">
          <ImagePicker value={d.image} onChange={(image) => set({ image })} />
          <div className="hb-grid">
            <Text label="Название" value={d.name} onChange={(name) => set({ name })} placeholder="Болотный тролль" wide max={120} />
            <Select label="Размер" value={d.size} options={SIZES.map((s) => ({ value: s, label: SIZE_LABEL[s] }))} onChange={(size) => set({ size })} />
            <Text label="Вид" value={d.creature_type} onChange={(creature_type) => set({ creature_type })} placeholder="великан, нежить, фея…" />
            <Text label="Мировоззрение" value={d.alignment} onChange={(alignment) => set({ alignment })} placeholder="хаотично-злой" />
            <Select
              label="Опасность (ПО)"
              value={d.challenge_rating ?? 0}
              options={CR_OPTIONS.map((c) => ({ value: c, label: crLabel(c) }))}
              onChange={(challenge_rating) => set({ challenge_rating, proficiency_bonus: proficiencyForCr(challenge_rating) })}
            />
          </div>
        </div>
      </Box>

      <Box title="Защита и передвижение" wide>
        <div className="hb-grid">
          <Num label="КД" value={d.ac} min={0} max={40} onChange={(v) => set({ ac: v ?? 10 })} />
          <Text label="Доспех" value={d.ac_source} onChange={(ac_source) => set({ ac_source })} placeholder="природный доспех" />
          <Num label="Хиты" value={d.hp} min={1} max={5000} onChange={(v) => set({ hp: Math.max(1, v ?? 1) })} />
          <label className="it-field">
            <span>Формула хитов</span>
            <input value={d.hp_formula ?? ''} maxLength={60} placeholder={`${suggest} + …`} onChange={(e) => set({ hp_formula: e.target.value })} />
            {avg != null && avg !== d.hp && (
              <button type="button" className="hb-hint" onClick={() => set({ hp: avg })}>
                в среднем {avg} — подставить
              </button>
            )}
          </label>
          <Num label="Скорость, фт." value={d.speed} min={0} max={1000} step={5} onChange={(speed) => set({ speed })} />
          <Num label="Полёт" value={d.flight_speed} min={0} max={1000} step={5} onChange={(flight_speed) => set({ flight_speed })} />
          <Num label="Плавание" value={d.swim_speed} min={0} max={1000} step={5} onChange={(swim_speed) => set({ swim_speed })} />
          <Num label="Лазание" value={d.climb_speed} min={0} max={1000} step={5} onChange={(climb_speed) => set({ climb_speed })} />
        </div>
      </Box>

      <Box title="Характеристики" wide>
        <div className="hb-abilities">
          {ABILITIES.map(([key, label]) => (
            <label key={key} className="hb-ability">
              <span>{label}</span>
              <input type="number" min={1} max={30} value={d[key]} onChange={(e) => set({ [key]: Math.min(30, Math.max(1, Number(e.target.value) || 1)) } as Partial<HomebrewCreatureData>)} />
              <small>{signed(abilityMod(d[key]))}</small>
            </label>
          ))}
        </div>
      </Box>

      <Box title="Чувства и языки" wide>
        <div className="hb-grid">
          <Num label="Тёмное зрение, фт." value={d.night_vision} min={0} max={1000} step={10} onChange={(night_vision) => set({ night_vision })} />
          <Num label="Слепое зрение" value={d.blind_vision} min={0} max={1000} step={10} onChange={(blind_vision) => set({ blind_vision })} />
          <Num label="Истинное зрение" value={d.true_vision} min={0} max={1000} step={10} onChange={(true_vision) => set({ true_vision })} />
          <ListText label="Языки" value={d.languages} onChange={(languages) => set({ languages })} placeholder="Общий, Великаний" />
          <ListText label="Сопротивление урону" value={d.damage_resistances} onChange={(damage_resistances) => set({ damage_resistances })} placeholder="холод, некротическая энергия" />
          <ListText label="Иммунитет к урону" value={d.damage_imunities} onChange={(damage_imunities) => set({ damage_imunities })} placeholder="яд" />
          <ListText label="Иммунитет к состояниям" value={d.condition_imunities} onChange={(condition_imunities) => set({ condition_imunities })} placeholder="отравленный, испуганный" />
        </div>
      </Box>

      <Traits title="Особенности" hint="Регенерация. Тролль восстанавливает 10 хитов в начале своего хода…" list={d.features} onChange={(features) => set({ features })} />
      <Traits title="Действия" hint="Рукопашная атака оружием: +7 к попаданию, досягаемость 5 фт. Попадание: 11 (2к6 + 4) колющего урона." list={d.actions} onChange={(actions) => set({ actions })} />
      <Traits title="Бонусные действия" hint="Что существо делает бонусным действием" list={d.bonus_actions} onChange={(bonus_actions) => set({ bonus_actions })} />
      <Traits title="Реакции" hint="Парирование. +2 к КД против одной рукопашной атаки…" list={d.reactions} onChange={(reactions) => set({ reactions })} />
      <Traits title="Легендарные действия" hint="Атака. Существо совершает одну атаку." list={d.legendary_actions} onChange={(legendary_actions) => set({ legendary_actions })} />

      <Box title="Описание" wide>
        <Area label="Лор, повадки, где встречается" value={d.description} onChange={(description) => set({ description })} rows={5} />
      </Box>
    </div>
  )
}

/* ---------- заклинание ---------- */

function SpellForm({ d, set }: { d: HomebrewSpellData; set: Setter<HomebrewSpellData> }) {
  const toggleClass = (c: string) => set({ available_classes: d.available_classes.includes(c) ? d.available_classes.filter((x) => x !== c) : [...d.available_classes, c] })
  return (
    <div className="hb-form">
      <Box title="Основное" wide>
        <div className="hb-grid">
          <Text label="Название" value={d.name} onChange={(name) => set({ name })} placeholder="Огненная плеть" wide max={120} />
          <Select
            label="Круг"
            value={d.spell_level}
            options={Array.from({ length: 10 }, (_, i) => ({ value: i, label: i === 0 ? 'Заговор' : `${i} круг` }))}
            onChange={(spell_level) => set({ spell_level })}
          />
          <Select label="Школа" value={d.school ?? SCHOOLS[0]} options={SCHOOLS.map((s) => ({ value: s, label: s }))} onChange={(school) => set({ school })} />
          <Text label="Время накладывания" value={d.casting_time} onChange={(casting_time) => set({ casting_time })} placeholder="1 действие" />
          <Text label="Дистанция" value={d.range} onChange={(range) => set({ range })} placeholder="60 футов" />
          <Text label="Длительность" value={d.duration} onChange={(duration) => set({ duration })} placeholder="Концентрация, вплоть до 1 минуты" />
        </div>
        <div className="hb-checks">
          <Check label="Вербальный (В)" checked={d.components.verbal} onChange={(verbal) => set({ components: { ...d.components, verbal } })} />
          <Check label="Соматический (С)" checked={d.components.somatic} onChange={(somatic) => set({ components: { ...d.components, somatic } })} />
          <Check label="Материальный (М)" checked={d.components.material} onChange={(material) => set({ components: { ...d.components, material } })} />
          <Check label="Концентрация" checked={d.concentration} onChange={(concentration) => set({ concentration })} />
          <Check label="Ритуал" checked={d.ritual} onChange={(ritual) => set({ ritual })} />
        </div>
        {d.components.material && <Text label="Материалы" value={d.material_components} onChange={(material_components) => set({ material_components })} placeholder="щепотка серы" wide />}
      </Box>

      <Box title="Классы" wide>
        <div className="hb-checks">
          {CLASSES.map((c) => (
            <Check key={c} label={c} checked={d.available_classes.includes(c)} onChange={() => toggleClass(c)} />
          ))}
        </div>
      </Box>

      <Box title="Описание" wide>
        <Area label="Что делает заклинание" value={d.description} onChange={(description) => set({ description })} rows={8} />
        <Area label="На более высоких кругах" value={d.higher_levels} onChange={(higher_levels) => set({ higher_levels })} rows={3} />
        <ListText label="Виды урона" value={d.damage_types} onChange={(damage_types) => set({ damage_types })} placeholder="огонь, излучение" />
      </Box>
    </div>
  )
}

/* ---------- предмет ---------- */

function ItemForm({ d, set }: { d: HomebrewItemData; set: Setter<HomebrewItemData> }) {
  return (
    <div className="hb-form">
      <Box title="Основное" wide>
        <div className="hb-head">
          <ImagePicker value={d.image} onChange={(image) => set({ image })} />
          <div className="hb-grid">
            <Text label="Название" value={d.name} onChange={(name) => set({ name })} placeholder="Кольцо тихого шага" wide max={120} />
            <Text label="Тип" value={d.item_type} onChange={(item_type) => set({ item_type })} placeholder="Кольцо, Оружие (длинный меч)…" />
            <Select label="Редкость" value={d.rarity} options={RARITIES.map((r) => ({ value: r, label: r[0].toUpperCase() + r.slice(1) }))} onChange={(rarity) => set({ rarity })} />
            <Num label="Вес, фнт." value={d.weight} min={0} step={0.5} onChange={(weight) => set({ weight })} />
            <Num
              label="Цена, зм"
              value={d.cost_copper == null ? null : d.cost_copper / 100}
              min={0}
              step={1}
              onChange={(v) => set({ cost_copper: v == null ? null : Math.round(v * 100) })}
            />
          </div>
        </div>
        <div className="hb-checks">
          <Check label="Требует настройки" checked={d.attunement_required} onChange={(attunement_required) => set({ attunement_required })} />
        </div>
        {d.attunement_required && <Text label="Кем настраивается" value={d.attunement_by} onChange={(attunement_by) => set({ attunement_by })} placeholder="заклинателем, паладином…" wide />}
      </Box>
      <Box title="Описание" wide>
        <Area label="Свойства и история предмета" value={d.description} onChange={(description) => set({ description })} rows={9} />
      </Box>
    </div>
  )
}
