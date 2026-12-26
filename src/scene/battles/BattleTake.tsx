/** Боевая карта себе («Мои карты» в колонке мастера) и сразу на стол комнаты, где вы мастер. */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadScene, myScenes, saveScene } from '../../maps/api'
import { errText } from '../../maps/errText'
import type { BattleMap } from '../../maps/types'
import { listRooms } from '../../rooms/roomsApi'
import type { RoomListItem } from '../../types/rooms'
import { Button, Menu, MenuItem } from '../../ui/kit'
import type { BattlePlan } from './plan'
import { battlePreset, battleTag } from './preset'

export function BattleTake({ id, plan, map }: { id: string; plan: BattlePlan; map: BattleMap }) {
  const go = useNavigate()
  const [rooms, setRooms] = useState<RoomListItem[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }
  /** повторное сохранение обновляет ту же карту, а не плодит копии */
  const save = async () => {
    const [old] = await myScenes(battleTag(plan.scene.campaign, id))
    const { id: sceneId } = await saveScene(battlePreset(id, plan, map), old?.id)
    setSaved(true)
    return sceneId
  }
  const loadRooms = () =>
    act(async () => setRooms((await listRooms('low')).filter((r) => r.my_role === 'dm' && r.my_status === 'approved' && r.status !== 'closed')))

  return (
    <>
      <Button variant="secondary" size="sm" disabled={busy} onClick={() => void act(save)}>
        {saved ? 'Сохранено' : 'Сохранить себе'}
      </Button>
      <Menu
        label="Комната"
        trigger={({ open, toggle }) => (
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => {
              if (!open) void loadRooms()
              toggle()
            }}
          >
            На стол в комнату
          </Button>
        )}
      >
        {rooms?.map((r) => (
          <MenuItem
            key={r.id}
            disabled={busy}
            onClick={() =>
              void act(async () => {
                await loadScene(r.id, await save())
                go(`/rooms/${r.id}`)
              })
            }
          >
            {r.name}
          </MenuItem>
        ))}
        {!rooms?.length && <MenuItem disabled>{rooms ? 'Нет комнат, где вы мастер' : 'Загружаем…'}</MenuItem>}
      </Menu>
      {error && <small role="alert">{error}</small>}
    </>
  )
}
