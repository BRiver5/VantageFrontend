// Стенд сверки карточки действия в бою (scripts/pixcheck/atcheck.mjs): ActionTray в настоящем RoomProvider.
// Снимок комнаты с боем подставляет проверка; сокет комнаты поддельный (как в mf-harness).
// ?v=atk-hero | atk-beast | other | spell — чья карточка и какая команда.
import '../../../src/domGuard'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '../../../src/index.css'
import { installSettings } from '../../../src/settings/apply'
import { RoomProvider, useRoom } from '../../../src/rooms/RoomProvider'
import { ActionTray } from '../../../src/rooms/table/battle/ActionTray'
import { CUSTOM_TAG, type HeroKit, type SlotPick } from '../../../src/rooms/table/battle/heroKit'

installSettings()
const v = new URLSearchParams(location.search).get('v') ?? 'atk-hero'
const log = (s: string) => {
  const el = document.getElementById('log')
  if (el) el.textContent += s + '\n'
}
const atk = (name: string, bonus: number, damage: string, type: string, custom = false) => ({
  name,
  type: 'melee',
  attack_bonus: bonus,
  damage,
  damage_type: type,
  range: '',
  properties: custom ? [CUSTOM_TAG] : [],
})
const spell = (name: string, level: number) => ({ name, level, prepared: true, school: 'evocation', snapshot: null })
const kit = {
  doc: {
    attacks: [atk('Длинный меч', 5, '1d8+3', 'Рубящий'), atk('Удар щитом', 4, '1d4+2', 'Дробящий', true)],
    inventory: null,
    spells: [spell('Огненный снаряд', 0), spell('Лечение ран', 1), spell('Нечто своё', 2)],
  },
  slots: v === 'spell' ? [{ level: 1, max: 2, used: 0, pool: 'spell' }] : [],
  natural: [atk('Когти', 3, '1d4', 'Рубящий')],
  granted: [],
  hints: { level: 5, dc: 14, attack: 6 },
  setDoc: (c: unknown) => log('setDoc ' + JSON.stringify(c)),
} as unknown as HeroKit

function App() {
  const { data } = useRoom()
  const [targets, setTargets] = useState<string[]>(['cb-gob'])
  const [slot, setSlot] = useState<SlotPick | null>(null)
  const [open, setOpen] = useState(true)
  const actor = data?.combat?.combatants.find((c) => c.id === (v === 'atk-beast' ? 'cb-gob' : 'cb-hero'))
  if (!actor || !open) return <p>нет карточки</p>
  const cmd = v === 'other' ? 'other' : v === 'spell' ? 'spell' : 'attack'
  return (
    <div style={{ width: 420 }}>
      <ActionTray
        actor={actor}
        cmd={cmd}
        targets={targets}
        reaction={false}
        kit={kit}
        slot={slot}
        onSlot={(p) => (log('slot ' + JSON.stringify(p)), setSlot(p))}
        onTargets={(ids) => (log('targets ' + ids.join(',')), setTargets(ids))}
        onChances={(c) => log('chances ' + JSON.stringify(c))}
        onClose={() => (log('close'), setOpen(false))}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <RoomProvider roomId="r1">
      <App />
    </RoomProvider>
    <pre id="log" />
  </BrowserRouter>,
)
