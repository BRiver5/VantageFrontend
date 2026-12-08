/** Адрес публичного профиля пользователя */
export const userPath = (nickname: string) => `/u/${encodeURIComponent(nickname)}`
