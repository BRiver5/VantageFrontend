// Сервер хранит время в UTC и часто отдаёт ISO без пояса ("2026-12-11T09:30:00").
// Date.parse читает такую строку как местное время — отсюда сдвиг на разницу поясов.
// Здесь строка без пояса считается UTC; браузер затем показывает её в поясе пользователя.

const HAS_ZONE = /(Z|[+-]\d\d:?\d\d)$/i
const HAS_TIME = /T\d\d:\d\d/

export function serverMs(iso: string | null | undefined): number {
  if (!iso) return NaN
  const s = HAS_TIME.test(iso) && !HAS_ZONE.test(iso) ? iso + 'Z' : iso
  return Date.parse(s)
}

export const serverDate = (iso: string | null | undefined) => new Date(serverMs(iso))
