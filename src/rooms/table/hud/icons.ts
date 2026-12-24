/** Значки интерфейса комнаты (game-icons.net, авторы — icons/AUTHORS.md) */
const FILES = Object.fromEntries(
  Object.entries(import.meta.glob<string>('./icons/*.svg', { eager: true, query: '?url', import: 'default' })).map(([k, url]) => [
    k.replace(/^.*\/|\.svg$/g, ''),
    url,
  ]),
)
export const icon = (key: string): string => FILES[key] ?? FILES.generic
export const hasIcon = (key: string): boolean => key in FILES
