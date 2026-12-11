/**
 * Колёса стен: ПКМ по стене — добавить дверь, окно или проём там, где щёлкнули; ПКМ по двери или
 * окну — стиль (сектора), открыто/закрыто (центр), сторона открывания, удалить.
 */
import {
  AppWindow,
  Images,
  Blinds,
  Castle,
  Columns2,
  DoorClosed,
  FlipHorizontal2,
  Grip,
  RectangleHorizontal,
  Shield,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import { useState, type ComponentType } from 'react'
import type { LucideProps } from 'lucide-react'
import { defaultStyle, DOOR_STYLES, WINDOW_STYLES } from '../scene/openings'
import type { DoorSlot } from '../scene/types'
import { Wheel, WheelCenter, type WheelSector } from './Wheel'

type At = { x: number; y: number }

export function WallWheel({
  at,
  onAdd,
  onProps,
  onClose,
}: {
  at: At
  onAdd: (kind: 'door' | 'window' | 'gap') => void
  onProps: () => void
  onClose: () => void
}) {
  const [hot, setHot] = useState<string | null>(null)
  const sectors: WheelSector[] = [
    { id: 'door', label: 'Дверь', icon: DoorClosed, run: () => onAdd('door') },
    { id: 'window', label: 'Окно', icon: AppWindow, run: () => onAdd('window') },
    { id: 'gap', label: 'Проём без двери', icon: RectangleHorizontal, run: () => onAdd('gap') },
    { id: 'props', label: 'Свойства стены', icon: SlidersHorizontal, run: onProps },
  ]
  return (
    <Wheel at={at} label="Стена" sectors={sectors} onHot={setHot} onClose={onClose} center={<WheelCenter title="Стена" hint={hot ?? 'что встроить сюда'} />} />
  )
}

const STYLE_ICONS: Record<string, ComponentType<LucideProps>> = {
  'door:wood': DoorClosed,
  'door:iron': Shield,
  'door:double': Columns2,
  'door:bars': Grip,
  'window:glass': AppWindow,
  'window:shutters': Blinds,
  'window:bars': Grip,
  'window:slit': Castle,
}

export function OpeningWheel({
  at,
  slot,
  onPatch,
  onRemove,
  onLibrary,
  onClose,
}: {
  at: At
  slot: DoorSlot
  onPatch: (patch: Partial<DoorSlot>) => void
  onRemove: () => void
  onLibrary: () => void
  onClose: () => void
}) {
  const [hot, setHot] = useState<string | null>(null)
  if (slot.kind === 'gap') {
    const sectors: WheelSector[] = [
      { id: 'door', label: 'Поставить дверь', icon: DoorClosed, run: () => onPatch({ kind: 'door', style: 'wood', open: false }) },
      { id: 'window', label: 'Сделать окном', icon: AppWindow, run: () => onPatch({ kind: 'window', style: 'glass', open: false }) },
      { id: 'remove', label: 'Заделать проём', icon: Trash2, run: onRemove },
    ]
    return (
      <Wheel
        at={at}
        label="Проём"
        sectors={sectors}
        onHot={setHot}
        onClose={onClose}
        center={<WheelCenter title="Проём" hint={hot ?? 'держи и тяни — двигать'} />}
      />
    )
  }
  const door = slot.kind === 'door'
  const styles = door ? DOOR_STYLES : WINDOW_STYLES
  const style = slot.style ?? defaultStyle(slot.kind)
  const sectors: WheelSector[] = [
    ...styles.map((s) => ({
      id: s.id,
      label: s.label,
      icon: STYLE_ICONS[`${slot.kind}:${s.id}`] ?? DoorClosed,
      active: !slot.asset && s.id === style,
      run: () => onPatch({ style: s.id, asset: null }),
    })),
    { id: 'library', label: 'Из библиотеки', icon: Images, active: !!slot.asset, run: onLibrary },
    {
      id: 'swing',
      label: door ? 'Открывается в другую сторону' : 'Створки в другую сторону',
      icon: FlipHorizontal2,
      run: () => onPatch({ swing: (slot.swing ?? 1) === 1 ? -1 : 1 }),
    },
    { id: 'remove', label: door ? 'Убрать дверь' : 'Убрать окно', icon: Trash2, run: onRemove },
  ]
  const name = slot.asset ? 'из библиотеки' : (styles.find((s) => s.id === style)?.label ?? '')
  const open = !!slot.open
  return (
    <Wheel
      at={at}
      label={door ? 'Дверь' : 'Окно'}
      sectors={sectors}
      onHot={setHot}
      onClose={onClose}
      center={
        <WheelCenter
          title={door ? 'Дверь' : 'Окно'}
          sub={name.toLowerCase()}
          hint={hot ?? 'держи и тяни — двигать'}
          toggle={{ on: open, text: door ? ['открыта', 'закрыта'] : ['открыто', 'закрыто'], run: () => onPatch({ open: !open }) }}
        />
      }
    />
  )
}
