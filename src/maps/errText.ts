/** Текст ошибки для подсказки на карте: сообщение исключения или «Не получилось» */
export const errText = (e: unknown) => (e instanceof Error ? e.message : 'Не получилось')
