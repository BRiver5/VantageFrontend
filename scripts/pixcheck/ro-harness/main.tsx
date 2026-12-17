// Стенд сверки частей комнаты (scripts/pixcheck/rocheck.mjs) в настоящем RoomProvider с поддельным сокетом
// (как at-harness). Снимок комнаты подставляет проверка. ?c= — что монтировать:
//   live — живой редактор заметки (LiveEditor) на подставной заметке и списке страниц;
//   battle — сцена боя (BattleScene) на снимке комнаты с боем; события боя проверка шлёт через window.__emit;
//   screen — ширма мастера (ScreenPanel) на снимке комнаты с героями;
//   spell — карточка сотворения (SpellCast) с механикой из SPELLS[?v=], цели переключают кнопки стенда.
import '../../../src/domGuard'
import { useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '../../../src/index.css'
import { installSettings } from '../../../src/settings/apply'
import { RoomProvider } from '../../../src/rooms/RoomProvider'
import { LiveEditor } from '../../../src/rooms/kb/live/LiveEditor'
import { BattleScene } from '../../../src/rooms/table/BattleScene'
import { ScreenPanel } from '../../../src/rooms/table/dm/LeafScreen'
import { SpellCast } from '../../../src/rooms/table/SpellCast'
import { useRoom } from '../../../src/rooms/RoomProvider'
import type { SpellMechanics } from '../../../src/api'

installSettings()
const c = new URLSearchParams(location.search).get('c') ?? 'live'
const log = (s: string) => {
  const el = document.getElementById('log')
  if (el) el.textContent += s + '\n'
}

const NOTE = [
  '## Впечатление',
  '',
  'Идите к [[Мельница]] или к [[Таверна|таверне]], а ![[Слухи]] встроены.',
  '',
  '- один',
  '- два',
  '',
  '- [ ] найти ключ',
  '- [x] открыть дверь',
  '',
  '> [!tip] Зацепка',
  '> Как герои узнают о деле.',
  '',
  ':::secret id=k3f9a0 Кто убийца',
  'Мельник.',
  ':::',
  '',
  ':::secret id=s2b000 Второе',
  'Скрыто.',
  ':::',
  '',
  '```random',
  'Слухи',
  '- Огни на болотах',
  '- Долг гильдии',
  '```',
  '',
  '| к6 | Событие |',
  '| --- | --- |',
  '| 1 | Дождь |',
  '',
  'Последний абзац.',
  '',
].join('\n')
const PAGES = [
  { id: 'p1', title: 'Таверна' },
  { id: 'p2', title: 'Слухи' },
  { id: 'p3', title: 'Злодей' },
  { id: 'p4', title: 'Мельница у реки' },
]
const BODIES: Record<string, string> = { слухи: 'Говорят, мельник **что-то** знает.', таверна: 'Шумно.' }
const lookup = {
  has: (t: string) => PAGES.some((p) => p.title.toLowerCase() === t.toLowerCase()),
  body: (t: string) => BODIES[t.toLowerCase()] ?? null,
  titles: PAGES.map((p) => p.title),
  byId: (id: string) => {
    const p = PAGES.find((x) => x.id === id)
    return p ? { title: p.title, body: BODIES[p.title.toLowerCase()] ?? '' } : null
  },
}

function Live() {
  return (
    <div className="kb-main" style={{ width: 760, padding: 20 }}>
      <LiveEditor
        value={NOTE}
        onChange={(md) => {
          const el = document.getElementById('md')
          if (el) el.textContent = md
        }}
        pages={PAGES}
        ctx={{ pages: lookup, onOpen: (t) => log('open ' + t), revealed: ['k3f9a0'], onReveal: (id) => log('reveal ' + id) }}
      />
    </div>
  )
}

// сцена боя на весь экран, размеры — от --t комнаты (:root[data-room])
function Battle() {
  document.documentElement.setAttribute('data-room', '')
  return <BattleScene onSheet={() => log('sheet')} />
}

function Screen() {
  document.documentElement.setAttribute('data-room', '')
  const [open, setOpen] = useState(true)
  return open ? <ScreenPanel onClose={() => (log('close'), setOpen(false))} /> : <p>закрыта</p>
}

const v = new URLSearchParams(location.search).get('v') ?? 'missile'
const mech = (m: Partial<SpellMechanics>): SpellMechanics => ({
  status: 'full',
  level: 1,
  casting: { unit: 'action', amount: 1 },
  ritual: false,
  concentration: false,
  duration: { kind: 'instant', up_to: false },
  range: { kind: 'ranged', feet: 120 },
  damage: [],
  ...m,
})
const SPELLS: Record<string, { name: string; mech: SpellMechanics }> = {
  missile: {
    name: 'Волшебная стрела',
    mech: mech({ projectiles: { count: 3, per_level: 1, damage: { dice: '1d4+1', type: 'force' }, attack: false, shared_roll: false } }),
  },
  ray: {
    name: 'Палящий луч',
    mech: mech({
      level: 2,
      attack: 'ranged_spell',
      projectiles: { count: 3, per_level: 1, damage: { dice: '2d6', type: 'fire' }, attack: true, shared_roll: false },
    }),
  },
  fireball: {
    name: 'Огненный шар',
    mech: mech({
      level: 3,
      range: { kind: 'ranged', feet: 150 },
      area: { shape: 'sphere', size_ft: 20, origin: 'point' },
      save: { ability: 'dex', on_success: 'half' },
      damage: [{ dice: '8d6', type: 'choice', choices: ['fire', 'cold', 'lightning'], add_mod: false, rider: false }],
      notes: 'Поджигает предметы.',
    }),
  },
  bolt: {
    name: 'Ведьмин снаряд',
    mech: mech({
      level: 0,
      attack: 'ranged_spell',
      concentration: true,
      duration: { kind: 'minutes', amount: 1, up_to: true },
      damage: [{ dice: '1d12', type: 'lightning', add_mod: false, rider: false }],
    }),
  },
  summon: {
    name: 'Призыв фея',
    mech: mech({
      level: 3,
      ritual: true,
      concentration: true,
      duration: { kind: 'hours', amount: 1, up_to: true },
      range: { kind: 'self' },
      summons: [{ name: 'Фея', count: '1', choose_count: true, from_catalog: true }],
      ui: [{ title: 'Форма', inputs: [{ key: 'summon_ref', label: 'Форма', type: 'creature' }] }],
      status: 'narrative',
    }),
  },
  heal: {
    name: 'Лечение ран',
    mech: mech({ level: 1, range: { kind: 'touch' }, heal: { dice: '2d8', add_mod: true }, casting: { unit: 'bonus', amount: 1 } }),
  },
}

function Spell() {
  const { data } = useRoom()
  const [targets, setTargets] = useState<string[]>(['cb-gob'])
  const [open, setOpen] = useState(true)
  const sp = SPELLS[v] ?? SPELLS.missile
  const units = data?.combat?.combatants ?? []
  const actor = units.find((u) => u.id === 'cb-hero')
  if (!actor || !open) return <p>нет карточки</p>
  return (
    <div className="bt-tray" style={{ position: 'static', width: 460 }}>
      <nav id="pick">
        {units.map((u) => (
          <button key={u.id} type="button" data-id={u.id} onClick={() => setTargets((t) => (t.includes(u.id) ? t.filter((x) => x !== u.id) : [...t, u.id]))}>
            {u.id}
          </button>
        ))}
      </nav>
      <SpellCast
        actor={actor}
        spellName={sp.name}
        mech={sp.mech}
        slot={sp.mech.level > 0 ? { level: sp.mech.level, pool: 'spell' } : null}
        targets={targets}
        units={units}
        reaction={v === 'heal'}
        onChances={(c) => log('chances ' + JSON.stringify(c))}
        onClose={() => (log('close'), setOpen(false))}
        aim={<span className="aim">цели и ячейка</span>}
        top={<span className="top">список</span>}
        mapAim={null}
        onMapAim={(spec, info) => log('mapAim ' + JSON.stringify(spec) + ' ' + JSON.stringify(info))}
      />
    </div>
  )
}

const VIEWS: Record<string, () => ReactNode> = { live: Live, battle: Battle, screen: Screen, spell: Spell }
const View = VIEWS[c] ?? (() => null)

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <RoomProvider roomId="r1">
      <View />
    </RoomProvider>
    <pre id="log" hidden />
    <pre id="md" hidden />
  </BrowserRouter>,
)
