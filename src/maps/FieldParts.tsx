/**
 * Мелкие части карты на столе (MapField): инструменты
 * мастера, «Авторы» ассетов и меню действий объекта.
 */
import { Clapperboard } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { editMap, fireTrigger, interactObject, patchMap, type MyUnit } from './api'
import { getAttribution, type AssetCredit } from './assets'
import { errText } from './errText'
import type { BattleMap, MapObject } from './types'
import { Button, CloseButton, IconButton } from '../ui/kit'

/** Мастер на столе: разбудить группу, запустить триггер, туман */
export function DmMapTools({ map, roomId, onError, onDone }: { map: BattleMap; roomId: string; onError: (t: string) => void; onDone: (t: string) => void }) {
  const [open, setOpen] = useState(false)
  const groups = [...new Set(map.tokens.filter((t) => t.group && (t.dormant || t.hidden)).map((t) => t.group!))]
  const triggers = (map.triggers ?? []).filter((t) => t.enabled)
  const run = (fn: () => Promise<unknown>, ok: string) =>
    fn().then(
      () => onDone(ok),
      (e) => onError(errText(e)),
    )
  if (!groups.length && !triggers.length && map.fog.mode === 'off') return null
  return (
    <div className={`mp-dmtools${open ? ' is-open' : ''}`}>
      <IconButton label="Сценарий карты" on={open} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Clapperboard aria-hidden="true" />
      </IconButton>
      {open && (
        <div className="mp-dmtools-pop">
          {groups.length > 0 && (
            <section>
              <b>Разбудить</b>
              {groups.map((g) => (
                <Button
                  key={g}
                  variant="quiet"
                  onClick={() =>
                    run(
                      () =>
                        editMap(roomId, map.id, {
                          revision: map.revision,
                          tokens: { update: map.tokens.filter((t) => t.group === g).map((t) => ({ id: t.id, dormant: false, hidden: false })) },
                        }),
                      `Группа «${g}» проснулась`,
                    )
                  }
                >
                  {g}
                </Button>
              ))}
            </section>
          )}
          {triggers.length > 0 && (
            <section>
              <b>Запустить</b>
              {triggers.map((t) => (
                <Button key={t.id} variant="quiet" onClick={() => run(() => fireTrigger(roomId, map.id, t.id), `«${t.name}» запущен`)}>
                  {t.name}
                </Button>
              ))}
            </section>
          )}
          {map.fog.mode !== 'off' && (
            <section>
              <b>Туман</b>
              <Button
                variant="quiet"
                onClick={() =>
                  run(() => patchMap(roomId, map.id, { fog: { ...map.fog, mode: 'off' }, revision: map.revision } as Partial<BattleMap>), 'Туман снят')
                }
              >
                снять
              </Button>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

/** «Авторы»: ассеты карты под CC-BY требуют подписи */
export function Credits({ map }: { map: BattleMap }) {
  const ids = useMemo(
    () => [...new Set([...map.layers, ...map.objects, ...map.tokens, ...map.items].map((x) => x.asset_id).filter((x): x is string => !!x))].sort(),
    [map.layers, map.objects, map.tokens, map.items],
  )
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<AssetCredit[] | null>(null)
  const key = ids.join(',')
  useEffect(() => setList(null), [key])
  if (ids.length === 0) return null
  const named = (list ?? []).filter((c) => c.attribution || c.license.attribution)
  return (
    <div className={`mp-credits${open ? ' is-open' : ''}`}>
      <IconButton
        label="Авторы ассетов карты"
        title="Авторы ассетов"
        onClick={() => {
          setOpen((v) => !v)
          if (!list) void getAttribution(ids.slice(0, 200)).then(setList, () => setList([]))
        }}
        aria-expanded={open}
      >
        ©
      </IconButton>
      {open && (
        <div className="mp-credits-pop">
          {!list && <p>Загружаем…</p>}
          {list && named.length === 0 && <p>Все ассеты карты — общественное достояние (CC0) или ваши.</p>}
          {named.length > 0 && (
            <ul>
              {[...new Set(named.map((c) => c.attribution || c.license.attribution))].map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

/** Действия объекта на карте: «Обыскать», «Открыть»… — от имени выбранного или первого своего юнита */
export function ObjectMenu({
  obj,
  roomId,
  map,
  units,
  selected,
  flash,
  onClose,
}: {
  obj: MapObject
  roomId: string
  map: BattleMap
  units: MyUnit[]
  selected: string | null
  flash: (text: string) => void
  onClose: () => void
}) {
  return (
    <div className="mp-objmenu" role="dialog" aria-label={obj.name}>
      <b>{obj.name}</b>
      {(obj.interactions ?? []).map((ia) => (
        <Button
          key={ia.id}
          variant="quiet"
          onClick={() => {
            const who = units.find((u) => u.token_id === selected) ?? units[0]
            void interactObject(roomId, map.id, obj.id, ia.id, who?.token_id).then(
              (r) => flash(r.dc != null ? (r.success ? `${ia.label}: успех (Сл ${r.dc})` : `${ia.label}: провал (Сл ${r.dc})`) : `${ia.label}: готово`),
              (e) => flash(errText(e)),
            )
            onClose()
          }}
        >
          {ia.label}
          {ia.economy === 'action' ? ' · действие' : ia.economy === 'bonus' ? ' · бонусное' : ''}
        </Button>
      ))}
      <CloseButton size="sm" className="mp-objmenu-x" onClick={onClose} />
    </div>
  )
}
