// Стенд сверки книги заклинаний (scripts/pixcheck/spellcheck.mjs): SpellBook на поддельном листе и каталоге.
// Вид — из адреса: ?tabbed=1 (круги вкладками), ?prep=book|list (подготовка), ?locked=1 (ячейки у сервера),
// ?cast=1 (сотворение через сервер). Всё, что книга просит у листа, пишется в #log.
import '../../../src/domGuard'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '../../../src/index.css'
import { SpellBook, type SpellPrep } from '../../../src/characters/SpellBook'
import type { SheetPlay, SheetRoller } from '../../../src/characters/sheetPlay'
import type { Spellcasting } from '../../../src/types/character'
import { installSettings } from '../../../src/settings/apply'

installSettings()
const opt = new URLSearchParams(location.search)

const spell = (id: string, name: string, level: number, extra: Record<string, unknown> = {}) => ({
  id,
  spell_name: name,
  spell_level: level,
  school: 'Воплощение',
  casting_time: '1 действие',
  range: '60 футов',
  duration: 'Мгновенная',
  concentration: false,
  ritual: false,
  components: { verbal: true, somatic: true, material: false },
  material_components: null,
  description: 'Простое описание.',
  higher_levels: null,
  available_classes: ['Волшебник'],
  available_subclasses: null,
  available_races: null,
  spell_source: 'PHB',
  editions: ['2014'],
  ...extra,
})
const CATALOG = [
  spell('s0', 'Огненный снаряд', 0, { description: 'Совершите дальнобойную атаку заклинанием. Урон 1к10 огнём.' }),
  spell('s1', 'Волшебная стрела', 1, { description: 'Три дротика, каждый наносит 1к4 + 1 урона силовым полем.', higher_levels: 'Ещё дротик за круг.' }),
  spell('s2', 'Щит', 1, { casting_time: '1 реакция', range: 'На себя' }),
  spell('s3', 'Обнаружение магии', 1, { ritual: true, concentration: true, school: 'Прорицание', duration: 'До 10 минут' }),
  spell('s4', 'Невидимость', 2, {
    concentration: true,
    school: 'Иллюзия',
    components: { verbal: true, somatic: true, material: true },
    material_components: 'ресница в смоле',
  }),
  spell('s5', 'Огненный шар', 3, { description: 'Каждое существо делает спасбросок Ловкости, получая 8к6 урона огнём.' }),
  spell('s6', 'Мистический заряд', 0, { available_classes: ['Колдун'] }),
  spell('s7', 'Паутина', 2, { concentration: true, school: 'Вызов' }),
  spell('s8', 'Полёт', 3, { concentration: true, school: 'Преобразование' }),
  spell('s9', 'Конус холода', 5, { school: 'Воплощение' }),
  spell('s10', 'Ускорение', 3, { concentration: true, school: 'Преобразование', available_classes: ['Волшебник', 'Жрец'] }),
  spell('s12', 'Огненные ладони', 1, { school: 'Воплощение', description: 'Конус пламени: 3к6 урона огнём.' }),
  spell('s13', 'Туманное облако', 1, { concentration: true, school: 'Вызов' }),
  spell('s14', 'Размытый образ', 2, { concentration: true, school: 'Иллюзия', components: null }),
  spell('s11', 'Лечение ран', 1, { school: 'Воплощение', available_classes: ['Жрец'], description: 'Существо восстанавливает 1к8 + 3 хитов.' }),
]

const realFetch = window.fetch.bind(window)
window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const json = (v: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(v), { status, headers: { 'Content-Type': 'application/json' } }))
  if (/\/api\/spells\?/.test(url)) return json({ items: CATALOG, total: CATALOG.length })
  // остальное API (термины, настройки) — пусто: сверка не зависит от прода
  if (/\/api\//.test(url)) return json({ detail: 'стенд' }, 404)
  return realFetch(input, init)
}

const START: Spellcasting = {
  is_spellcaster: true,
  spellcasting_ability: 'intelligence',
  spell_save_dc: 14,
  spell_attack_bonus: 6,
  cantrips_amount: 3,
  prepared_spells_max: 4,
  spell_slots: { '1': { max: 4, used: 0 }, '2': { max: 3, used: 0 }, '3': { max: 2, used: 0 }, '5': { max: 1, used: 0 }, '4': { max: 0, used: 0 } },
  spells_known: [
    { name: 'Огненный снаряд', level: 0, prepared: true, snapshot: { spell_id: 's0' } },
    { name: 'Волшебная стрела', level: 1, prepared: true, snapshot: { spell_id: 's1' } },
    { name: 'Щит', level: 1, prepared: false },
    { name: 'Обнаружение магии', level: 1, prepared: true },
    { name: 'Невидимость', level: 2, prepared: false },
    { name: 'Огненный шар', level: 3, prepared: true },
    { name: 'Мистический заряд', level: -1, prepared: true, snapshot: { granted: 'race', uses: '1/продолжительный отдых' } },
    { name: 'Паутина', level: 2, prepared: true, snapshot: { granted: 'subclass', note: 'всегда подготовлено' } },
    { name: 'Полёт', level: 3, prepared: true, snapshot: { granted: 'engine', uses: '1/короткий отдых', note: 'без ячейки' } },
    { name: 'Неведомое слово', level: 2, prepared: true },
  ],
}

function Host() {
  const [sc, setSc] = useState(START)
  const [slotsUsed, setSlotsUsed] = useState<Record<string, number>>({ '2': 1 })
  const [racialUsed, setRacialUsed] = useState<Set<string>>(new Set())
  const [log, setLog] = useState<string[]>([])
  const [signal, setSignal] = useState(0)
  const add = (s: string) => setLog((l) => [...l, s])
  const play: SheetPlay = {
    slotsUsed,
    setSlotsUsed: (fn) => setSlotsUsed(fn),
    racialUsed,
    setRacialUsed: (fn) => setRacialUsed(fn),
    slotsLocked: opt.get('locked') === '1',
    cast:
      opt.get('cast') === '1'
        ? (sp, how) => {
            add(`cast ${sp.name} ${sp.level} ${how} ${sp.mechanics ? 'mech' : '-'}`)
            return sp.name === 'Щит' ? Promise.reject(new Error('нет ячеек')) : Promise.resolve(sp.name === 'Огненный шар' ? null : `сотворено: ${sp.name}`)
          }
        : undefined,
  }
  const roller: SheetRoller = {
    rolling: false,
    critFor: null,
    rollD20: async (label, bonus, key) => (add(`d20 ${label} ${bonus} ${key ?? '-'}`), 10),
    rollDamage: async (label, formula, key) => void add(`dmg ${label} ${formula} ${key}`),
    rollDice: async () => null,
    note: (total, label) => add(`note ${total} ${label}`),
  }
  const mode = opt.get('prep')
  const prep: SpellPrep | undefined =
    mode === 'book' || mode === 'list'
      ? {
          mode,
          className: mode === 'book' ? 'Волшебник' : ' жрец ',
          edition: '2014',
          max: 4,
          maxCircle: 3,
          gold: 120,
          canPay: opt.get('pay') !== '0',
          openSignal: signal,
          onToggle: (name) => {
            add(`toggle ${name}`)
            setSc((s) => ({ ...s, spells_known: s.spells_known.map((x) => (x.name === name ? { ...x, prepared: !x.prepared } : x)) }))
          },
          onRemove: (name) => {
            add(`remove ${name}`)
            setSc((s) => ({ ...s, spells_known: s.spells_known.filter((x) => x.name !== name) }))
          },
          onAdd: (spells, cost) => {
            add(`add ${JSON.stringify(spells)} ${cost}`)
            setSc((s) => ({ ...s, spells_known: [...s.spells_known, ...spells.map((x) => ({ name: x.name, level: x.level, prepared: false }))] }))
          },
        }
      : undefined
  return (
    <>
      <button type="button" id="signal" onClick={() => setSignal((n) => n + 1)}>
        сигнал
      </button>
      <div id="book">
        <SpellBook spellcasting={sc} play={play} roller={roller} tabbed={opt.get('tabbed') === '1'} prep={prep} />
      </div>
      <pre id="log">{JSON.stringify({ log, slotsUsed, racialUsed: [...racialUsed] }, null, 1)}</pre>
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Host />
  </BrowserRouter>,
)
