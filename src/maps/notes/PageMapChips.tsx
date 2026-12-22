/** Пункты меню страницы базы знаний: «На карту» (поставить метку) и «Показать на карте» */
import { LocateFixed, MapPinPlus } from 'lucide-react'
import { useRoom } from '../../rooms/RoomProvider'
import { notesOfPage } from '../layers/api'
import { placePageOnMap, showPageOnMap } from './bus'
import { MenuItem } from '../../ui/kit'

/** Пункты меню страницы; onSay — показать ответ (меню к этому времени уже закрыто) */
export function PageMapChips({ pageId, title, onClose, onSay: say }: { pageId: string; title: string; onClose: () => void; onSay: (text: string) => void }) {
  const { roomId } = useRoom()
  return (
    <>
      <MenuItem
        icon={<MapPinPlus aria-hidden="true" />}
        title="Следующий клик по карте на столе поставит метку этой страницы"
        onClick={() => (placePageOnMap(pageId, title || 'Без названия') ? onClose() : say('Сначала положите карту на стол'))}
      >
        на карту
      </MenuItem>
      <MenuItem
        icon={<LocateFixed aria-hidden="true" />}
        title="Показать метку этой страницы на карте"
        onClick={async () => {
          if (showPageOnMap(pageId)) return onClose()
          const where = await notesOfPage(roomId, pageId).catch(() => [])
          say(where.length ? `Метка есть на карте «${where[0].map_name}», но эта карта сейчас не на столе` : 'Метки этой страницы на картах нет')
        }}
      >
        показать на карте
      </MenuItem>
    </>
  )
}
