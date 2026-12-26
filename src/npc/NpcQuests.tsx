/** Задания с этим НИП: он заказчик, пропавший или главарь. Три объявления на выбор, каждое открывается целиком. */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Dices, Loader2 } from 'lucide-react'

import type { NpcRef } from '../api/namegen'
import { getQuestBoard, type GuestRole, type QuestNotice } from '../api/quests'
import { useGlobalEdition } from '../editions/useEdition'
import { HUB, questQuery } from '../tools/quests/link'
import { partyOf, rememberParty } from '../tools/quests/PartyBar'
import { Button, NumberStepper, Segmented } from '../ui/kit'

const ROLES: { value: GuestRole; label: string }[] = [
  { value: 'client', label: 'Заказчик' },
  { value: 'victim', label: 'В беде' },
  { value: 'leader', label: 'Главарь' },
]
const SHOWN = 3

export function NpcQuests({ npc }: { npc: NpcRef }) {
  const [edition] = useGlobalEdition()
  const [party, setParty] = useState(() => partyOf(new URLSearchParams(), edition))
  const [role, setRole] = useState<GuestRole>('client')
  const [throwNo, setThrowNo] = useState(0)
  const [list, setList] = useState<QuestNotice[] | null>(null)
  const [state, setState] = useState<'busy' | 'ok' | 'error'>('busy')
  const { level, size } = party
  const ref = JSON.stringify(npc)

  useEffect(() => {
    let live = true
    setState('busy')
    getQuestBoard({ level, size, edition, theme: npc.theme, guest: { as: role, npc } }).then(
      (b) => {
        if (!live) return
        setList(b.notices.slice(0, SHOWN))
        setState('ok')
      },
      () => live && setState('error'),
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, role, level, size, edition, throwNo])

  const change = (next: Partial<typeof party>) => {
    const p = { ...party, ...next }
    setParty(p)
    rememberParty(p, p.theme)
  }
  return (
    <div className="npc-quests" aria-busy={state === 'busy'}>
      <Segmented label="Роль в задании" value={role} options={ROLES} onChange={setRole} />
      <div className="npc-quests-party">
        <span>Уровень</span>
        <NumberStepper label="Уровень партии" value={level} min={1} max={20} editable onChange={(v) => change({ level: v })} />
        <span>Героев</span>
        <NumberStepper label="Героев" value={size} min={1} max={8} editable onChange={(v) => change({ size: v })} />
      </div>
      {state === 'error' ? (
        <p className="npc-quests-none">Не удалось связаться с сервером.</p>
      ) : list && !list.length ? (
        <p className="npc-quests-none">Для этого НИП такого задания не нашлось.</p>
      ) : (
        <ul className={state === 'busy' ? 'is-busy' : undefined}>
          {(list ?? []).map((n) => (
            <li key={n.id}>
              <Link to={`${HUB}/${n.id}?${questQuery({ ...n, guest: { as: role, npc } })}`}>
                <b>{n.title}</b>
                <span>{n.goal}</span>
                <small>
                  {n.reward.text}
                  {n.deadline ? ` · ${n.deadline}` : ''}
                </small>
                <ChevronRight aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Button variant="flat" disabled={state === 'busy'} onClick={() => setThrowNo((x) => x + 1)}>
        {state === 'busy' ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Другие задания
      </Button>
    </div>
  )
}
