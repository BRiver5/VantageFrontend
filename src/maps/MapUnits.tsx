/**
 * «Мои существа» на карте: герой и призванные, которыми управляет игрок
 * (GET /my-units). За кнопкой — что можно поднять (пульсирует на карте), что
 * он несёт, как это бросить или передать соседу, полёт и зрение.
 */
import { useEffect, useState } from 'react'
import { ArrowDownToLine, Backpack, Hand, PawPrint, Send, UserRound } from 'lucide-react'
import { getCharacter, roomCharacterRef } from '../api'
import type { InventoryItemInstance } from '../types/character'
import { dropItem, handTo, patchToken, pickUp, tokenVision, type MyUnit } from './api'
import type { BattleMap } from './types'
import { errText } from './errText'
import { Button, CloseButton, IconButton, Segmented, Select, TextField } from '../ui/kit'

const VISION: Record<string, string> = { normal: 'обычное', darkvision: 'тёмное', blindsight: 'слепое', truesight: 'истинное', tremorsense: 'чувство вибрации' }
const invName = (x: InventoryItemInstance) => x.equipment?.equipment_name ?? x.magic_item?.item_name ?? 'Предмет'

export function MapUnits({
  roomId,
  map,
  units,
  selected,
  onSelect,
  onDone,
  onError,
  moveMode,
  flyHeight,
  onMoveMode,
}: {
  moveMode: 'walk' | 'fly'
  flyHeight: number
  onMoveMode: (mode: 'walk' | 'fly', height: number) => void
  roomId: string
  map: BattleMap
  units: MyUnit[]
  selected: string | null
  onSelect: (tokenId: string | null) => void
  onDone: () => void
  onError: (t: string) => void
}) {
  const [bag, setBag] = useState<InventoryItemInstance[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const [giving, setGiving] = useState<{ instance_id?: string; map_item_id?: string; name: string } | null>(null)
  const [modes, setModes] = useState<string[] | null>(null)
  const unit = units.find((u) => u.token_id === selected) ?? null
  const tok = unit ? map.tokens.find((t) => t.id === unit.token_id) : null

  useEffect(() => {
    setBag(null)
    setGiving(null)
    setModes(null)
    if (!selected) return
    let on = true
    tokenVision(roomId, map.id, selected).then(
      (v) => on && setModes(v.modes ?? []),
      () => on && setModes([]),
    )
    return () => {
      on = false
    }
  }, [selected, roomId, map.id])

  if (units.length === 0) return null
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
      onDone()
    } catch (e) {
      onError(errText(e))
    } finally {
      setBusy(false)
    }
  }
  const itemName = (id: string) => map.items.find((i) => i.id === id)?.name ?? 'Предмет'
  // соседи в 5 футах: кому можно передать
  const near = tok
    ? map.tokens.filter((t) => t.id !== tok.id && !t.hidden && Math.hypot(t.x - tok.x, t.y - tok.y) <= map.grid.cell_px * (1 + (t.size + tok.size) / 2 - 1) + 1)
    : []

  const reach = unit?.reach_items.length ?? 0
  return (
    <div className="mu-panel">
      <IconButton label="Руки, полёт и зрение" on={open} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {units.length > 1 ? <PawPrint aria-hidden="true" /> : <Hand aria-hidden="true" />}
        {reach > 0 && <em className="bh-rail-n">{reach}</em>}
      </IconButton>
      {open && units.length > 1 && (
        <div className="mu-chips" role="group" aria-label="Мои существа">
          {units.map((u) => (
            <Button
              key={u.token_id}
              variant="quiet"
              on={selected === u.token_id}
              icon={u.kind === 'character' ? <UserRound aria-hidden="true" /> : <PawPrint aria-hidden="true" />}
              onClick={() => onSelect(selected === u.token_id ? null : u.token_id)}
              title={u.spell ? `Призвано: ${u.spell}` : undefined}
            >
              {u.label}
              {u.my_turn && <i className="mu-turn" aria-label="ходит сейчас" />}
            </Button>
          ))}
        </div>
      )}
      {open && unit && (
        <div className="mu-card">
          <header>
            <b>{unit.label}</b>
            {unit.hp && (
              <span className="mu-hp">
                {unit.hp.current}/{unit.hp.max}
              </span>
            )}
            {unit.ac != null && <span className="mu-ac">КД {unit.ac}</span>}
            <CloseButton size="sm" className="mu-x" onClick={() => setOpen(false)} />
          </header>
          {(unit.speed.fly > 0 || (modes?.length ?? 0) > 1) && (
            <div className="mu-row">
              {unit.speed.fly > 0 && (
                <span className="mu-seg">
                  <Segmented
                    label="Как двигаться"
                    value={moveMode}
                    onChange={(v) => onMoveMode(v, flyHeight)}
                    options={[
                      { value: 'walk', label: 'пешком' },
                      { value: 'fly', label: 'полёт' },
                    ]}
                  />
                  {moveMode === 'fly' && (
                    <TextField
                      look="plain"
                      size="sm"
                      className="mu-fly"
                      type="number"
                      min={0}
                      max={unit.speed.fly}
                      step={5}
                      value={flyHeight}
                      onChange={(e) => onMoveMode('fly', Math.max(0, Number(e.target.value) || 0))}
                      aria-label="Высота полёта, фт"
                      end="фт"
                    />
                  )}
                </span>
              )}
              {(modes?.length ?? 0) > 1 && tok && (
                <span className="mu-vision">
                  Зрение
                  <Select
                    size="sm"
                    label="Зрение"
                    value={tok.vision_mode}
                    onChange={(v) => void run(() => patchToken(roomId, map.id, tok.id, { vision_mode: v }))}
                    options={modes!.map((m) => ({ value: m, label: VISION[m] ?? m }))}
                  />
                </span>
              )}
            </div>
          )}
          {unit.reach_items.length > 0 && (
            <ul className="mu-items">
              {unit.reach_items.map((id) => (
                <li key={id}>
                  <span>{itemName(id)}</span>
                  <Button
                    variant="quiet"
                    icon={<Hand aria-hidden="true" />}
                    disabled={busy}
                    onClick={() => void run(() => pickUp(roomId, map.id, id, unit.token_id))}
                  >
                    Поднять
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {unit.carried.length > 0 && (
            <ul className="mu-items is-carried">
              {unit.carried.map((id) => (
                <li key={id}>
                  <span>Несёт: {itemName(id)}</span>
                  <Button
                    variant="quiet"
                    icon={<ArrowDownToLine aria-hidden="true" />}
                    disabled={busy}
                    onClick={() => void run(() => dropItem(roomId, map.id, { token_id: unit.token_id, map_item_id: id }))}
                  >
                    Бросить
                  </Button>
                  {near.length > 0 && (
                    <Button
                      variant="quiet"
                      icon={<Send aria-hidden="true" />}
                      disabled={busy}
                      onClick={() => setGiving({ map_item_id: id, name: itemName(id) })}
                    >
                      Передать
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {unit.kind === 'character' && tok?.character_id && (
            <>
              <Button
                variant="quiet"
                className="mu-bag"
                icon={<Backpack aria-hidden="true" />}
                aria-expanded={!!bag}
                onClick={() => {
                  if (bag) return setBag(null)
                  getCharacter(roomCharacterRef(roomId, tok.character_id!)).then(
                    (c) => setBag(c.inventory?.items ?? []),
                    (e) => onError(errText(e)),
                  )
                }}
              >
                {bag ? 'Скрыть сумку' : 'Из сумки…'}
              </Button>
              {bag && (
                <ul className="mu-items is-bag">
                  {bag.length === 0 && <li className="mu-empty">Сумка пуста</li>}
                  {bag.map((x) => (
                    <li key={x.instance_id}>
                      <span>
                        {invName(x)}
                        {x.quantity > 1 && <i> ×{x.quantity}</i>}
                      </span>
                      <Button
                        variant="quiet"
                        icon={<ArrowDownToLine aria-hidden="true" />}
                        disabled={busy}
                        onClick={() =>
                          void run(() =>
                            dropItem(roomId, map.id, { token_id: unit.token_id, instance_id: x.instance_id, quantity: x.quantity > 1 ? 1 : undefined }),
                          )
                        }
                        title="Положить на клетку под собой"
                      >
                        Бросить
                      </Button>
                      {near.some((t) => t.character_id) && (
                        <Button
                          variant="quiet"
                          icon={<Send aria-hidden="true" />}
                          disabled={busy}
                          onClick={() => setGiving({ instance_id: x.instance_id, name: invName(x) })}
                        >
                          Передать
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {giving && (
            <div className="mu-give" role="group" aria-label="Кому передать">
              <span>«{giving.name}» —</span>
              {near
                .filter((t) => giving.map_item_id || t.character_id)
                .map((t) => (
                  <Button
                    key={t.id}
                    variant="quiet"
                    disabled={busy}
                    onClick={() =>
                      void run(() =>
                        handTo(roomId, map.id, {
                          token_id: unit.token_id,
                          to_token_id: t.id,
                          ...(giving.map_item_id ? { map_item_id: giving.map_item_id } : { instance_id: giving.instance_id }),
                        }),
                      ).then(() => {
                        setGiving(null)
                        setBag(null)
                      })
                    }
                  >
                    {t.label}
                  </Button>
                ))}
              <CloseButton size="sm" className="mu-x" onClick={() => setGiving(null)} label="Отмена" />
            </div>
          )}
          {unit.kind !== 'character' && (unit.actions?.length ?? 0) > 0 && (
            <details className="mu-acts">
              <summary>Действия</summary>
              <ul>
                {unit.actions!.map((a) => (
                  <li key={a.name}>
                    <b>{a.name}.</b> {a.desc ?? a.description ?? ''}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
