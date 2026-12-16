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

/* ---------- форматы дат (русские, в поясе пользователя) ---------- */

const ru = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('ru-RU', o)

/** «09:05» */
export const TIME = ru({ hour: '2-digit', minute: '2-digit' })
/** «11 декабря» */
export const DAY_MONTH = ru({ day: 'numeric', month: 'long' })
/** «11 дек.» */
export const DAY_MON = ru({ day: 'numeric', month: 'short' })
/** «11 декабря 2026 г.» */
export const DATE_LONG = ru({ day: 'numeric', month: 'long', year: 'numeric' })
/** «11 дек. 2026 г.» */
export const DATE_SHORT = ru({ day: 'numeric', month: 'short', year: 'numeric' })
/** «11 декабря 2026 г. в 09:05» */
export const DATE_TIME_LONG = ru({ day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Время с сервера одной строкой: `formatServer(iso, DATE_LONG)`. */
export const formatServer = (iso: string, f: Intl.DateTimeFormat) => f.format(serverDate(iso))

/**
 * Сколько прошло: «только что», «5 мин назад», «3 ч назад», «2 дн назад».
 * Старше недели — датой в формате older (по умолчанию «11 декабря»). Пустое значение — пустая строка.
 */
export function ago(iso: string | null | undefined, older: Intl.DateTimeFormat = DAY_MONTH, now = Date.now()): string {
  if (!iso) return ''
  const s = (now - serverMs(iso)) / 1000
  if (s < 60) return 'только что'
  if (s < 3600) return `${Math.floor(s / 60)} мин назад`
  if (s < 86400) return `${Math.floor(s / 3600)} ч назад`
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} дн назад`
  return older.format(serverDate(iso))
}
