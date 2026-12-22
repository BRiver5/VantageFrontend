/** Что умеет показывать боковая панель: вид записи → подпись и содержимое */
import { EquipmentDrawerBody } from '../equipmentDrawer'
import { ItemDrawerBody } from '../itemDrawer'
import { TermDrawerBody } from '../terms/TermDrawer'
import type { PanelKind } from './SidePanel'

export const PANEL_KINDS: Record<string, PanelKind> = {
  equipment: {
    label: 'Предмет снаряжения',
    render: (key, close) => <EquipmentDrawerBody entryKey={key} onClose={close} />,
  },
  item: {
    label: 'Магический предмет',
    render: (key, close) => <ItemDrawerBody id={key} onClose={close} />,
  },
  term: {
    label: 'Термин',
    render: (key, close) => <TermDrawerBody slug={key} onClose={close} />,
  },
}
