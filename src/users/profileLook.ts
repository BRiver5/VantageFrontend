/** Оформление публичного профиля: цвета, роли, табы видов, подписи дат и типы черновика (PublicProfilePage, ProfileStudio) */
import {
  type Character,
  type Homebrew,
  type HomebrewKind,
  type Post,
  type ProfileAccent,
  type ProfileDice,
  type ProfileLook,
  type ProfileRole,
  type PublicUser,
} from '../api'
import type { UserComment } from '../reviews/api'
import { serverDate, DATE_SHORT, formatServer } from '../lib/time'

export const COMMENTS = 20
export const MAX_PINNED = 6

export type Loaded = {
  user: PublicUser
  heroes: Character[]
  homebrew: Homebrew[]
  posts: Post[]
  comments: { total: number; items: UserComment[] }
}

export const ACCENTS: Record<ProfileAccent, { name: string; hex: string; rgb: string }> = {
  gold: { name: 'Золото', hex: '#d9b45a', rgb: '217 180 90' },
  crimson: { name: 'Кровь', hex: '#e0606a', rgb: '224 96 106' },
  arcane: { name: 'Аркана', hex: '#a77ff0', rgb: '167 127 240' },
  emerald: { name: 'Изумруд', hex: '#4fbf8a', rgb: '79 191 138' },
  frost: { name: 'Лёд', hex: '#6fb7e8', rgb: '111 183 232' },
  ember: { name: 'Угли', hex: '#ec8a4a', rgb: '236 138 74' },
  shadow: { name: 'Тень', hex: '#a3a8bd', rgb: '163 168 189' },
}

export const ROLE_LABEL: Record<ProfileRole, string> = { dm: 'Мастер', player: 'Игрок', author: 'Автор', artist: 'Художник', lore: 'Лорщик' }

/** Табы видов в ленте профиля — когда видов больше одного */
export const KIND_TABS: { id: HomebrewKind; label: string }[] = [
  { id: 'setting', label: 'Миры' },
  { id: 'book', label: 'Приключения' },
  { id: 'quest', label: 'Задания' },
  { id: 'subclass', label: 'Классы' },
  { id: 'creature', label: 'Бестиарий' },
  { id: 'spell', label: 'Заклинания' },
  { id: 'item', label: 'Предметы' },
  { id: 'race', label: 'Народы' },
  { id: 'feat', label: 'Черты' },
  { id: 'background', label: 'Предыстории' },
]

const MONTHS_OF = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
export function joinedLabel(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = serverDate(iso)
  return Number.isNaN(d.getTime()) ? null : `На сайте с ${MONTHS_OF[d.getMonth()]} ${d.getFullYear()}`
}
export const when = (iso: string) => formatServer(iso, DATE_SHORT)

export type Tab = 'records' | 'posts' | HomebrewKind | 'heroes' | 'comments' | 'dice'
export type Draft = ProfileLook & { bio: string; display_name: string }

/**
 * «Показывать мой набор»: сервер хранит в профиле снимок кости (было — цвета обычных кубиков).
 * Теперь это только флаг: показывается набор, которым человек бросает, или базовый Vantage.
 */
export const SHOW_DICE: ProfileDice = { body: '#efd486', number: '#fffaf0', material: 'vantage' }
