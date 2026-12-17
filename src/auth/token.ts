/**
 * Токен доступа в браузере и событие «токен истёк».
 */
import { readString, removeKey, writeString } from '../lib/storage'
const TOKEN_KEY = 'vantage-access-token'

export function getAccessToken(): string | null {
  return readString(TOKEN_KEY)
}

export function setAccessToken(token: string): void {
  writeString(TOKEN_KEY, token)
}

export function clearAccessToken(): void {
  removeKey(TOKEN_KEY)
}

/** Токен истёк (обновления нет — 7 дней): API сообщает, AuthProvider выходит */
export const TOKEN_EXPIRED_EVENT = 'vantage:token-expired'
