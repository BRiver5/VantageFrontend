/** Общие константы обсуждения и текст ошибок API */
import { ApiError } from '../api'

export const MAX = 2000
export const PAGE = 20

export function errText(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 401) return 'Войдите, чтобы участвовать в обсуждении'
    if (e.status === 429) return 'Слишком часто: подождите минуту'
    if (e.status === 409) return 'Комментарий уже удалён'
    if (e.status === 404) return 'Не найдено: возможно, комментарий скрыт или удалён'
  }
  return e instanceof Error ? e.message : 'Не получилось'
}
