/**
 * localStorage без падений. Хранилище бывает недоступно (приватный режим, запрет cookies,
 * переполнение, тесты в node): тогда читаем null, а запись молча пропускаем — настройка
 * живёт до перезагрузки. Проверку формы прочитанного JSON делает вызывающий.
 */

/** Строка по ключу; null — нет записи или хранилище недоступно. */
export function readString(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeString(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* хранилище недоступно или переполнено */
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    /* хранилище недоступно */
  }
}

/** Разобранный JSON; null — нет записи, пустая строка, битый JSON или хранилище недоступно. */
export function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as unknown) : null
  } catch {
    return null
  }
}

export function writeJson(key: string, value: unknown): void {
  writeString(key, JSON.stringify(value))
}

/** Массив строк (id недавних, раскрытые разделы); всё прочее отбрасывается. */
export function readStringList(key: string): string[] {
  const v = readJson(key)
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}
