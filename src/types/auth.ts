/**
 * Типы пользователя: профиль и его оформление, настройки кубиков и интерфейса, тела запросов входа.
 */
export type UserRole = 'user' | 'admin'
export type Locale = 'ru' | 'en'
export type CharacterVisibility = 'private' | 'unlisted' | 'public'

export type DicePreferences = {
  body_color: string
  accent_color: string
  number_color: string
  /** выбранный дизайн со редактора кубиков (/dice); пусто — базовый набор Vantage. У старых ответов сервера поля нет */
  design_id?: string
  /** витрина профиля: до 5 своих наборов по порядку; пусто — первые из коллекции */
  showcase?: string[]
}

/** Доступность, общая для всех устройств человека (настройки «Мой профиль») */
export type InterfacePreferences = {
  reduce_motion: boolean
  photosensitive: boolean
  /** редакция правил всего сайта; у старых ответов сервера поля нет */
  edition?: '2014' | '2024'
  /**
   * редакции разделов каталога, отличные от общей. Сервер может пока их не
   * хранить — тогда поле не приходит, и действует местная копия
   */
  edition_sections?: Partial<Record<string, '2014' | '2024'>>
}

export type UserPreferences = {
  dice: DicePreferences
  locale: Locale
  default_character_visibility: CharacterVisibility
  /** нет у старых ответов сервера — тогда значения по умолчанию */
  interface?: InterfacePreferences
}

export type ProfileAccent = 'gold' | 'crimson' | 'arcane' | 'emerald' | 'frost' | 'ember' | 'shadow'
export type ProfileRole = 'dm' | 'player' | 'author' | 'artist' | 'lore'

/** Оформление публичного профиля: обложка, цвет, звание, значки, витрина (до 6 своих опубликованных записей) */
export type ProfileLook = {
  cover_url: string | null
  /** фокус обложки по вертикали, % */
  cover_y: number
  accent: ProfileAccent
  title: string
  roles: ProfileRole[]
  pinned: string[]
  /** закреплённый пост «обо мне» */
  about: string
  about_image: string | null
  /** свой набор костей на витрине: снимок цветов и материала; null — не показывать */
  dice?: ProfileDice | null
}

/** «Показывать мой набор» в профиле: старый снимок цветов кости, теперь только флаг (null — не показывать) */
export type ProfileDice = { body: string; number: string; material: string }

export const DEFAULT_PROFILE_LOOK: ProfileLook = { cover_url: null, cover_y: 50, accent: 'gold', title: '', roles: [], pinned: [], about: '', about_image: null, dice: null }

export type UserMe = {
  id: string
  email: string
  nickname: string
  display_name: string
  avatar_url: string | null
  /** показывать картинку своего персонажа (только в /auth/me) */
  avatar_character_id?: string | null
  bio: string
  /** нет у старого сервера */
  profile?: ProfileLook
  role: UserRole
  is_active: boolean
  created_at: string
  updated_at: string
  last_login_at: string | null
  preferences: UserPreferences
}

export type PublicUser = {
  id: string
  nickname: string
  display_name: string
  avatar_url: string | null
  bio: string
  /** нет у старого сервера */
  profile?: ProfileLook
  /** дата регистрации — «на сайте с …» */
  created_at?: string | null
}

/** Подпись автора рядом с его контентом: ник ведёт на /u/:nickname (null — автор удалён) */
export type PublicAuthor = {
  id: string
  nickname: string | null
  display_name: string
  avatar_url: string | null
}

export type TokenResponse = {
  access_token: string
  token_type: string
  user: UserMe
}

export type RegisterBody = {
  email: string
  password: string
  nickname: string
  display_name: string
}

export type LoginBody = {
  email: string
  password: string
}

export type PatchMeBody = {
  display_name?: string
  avatar_url?: string | null
  avatar_character_id?: string | null
  bio?: string
  /** переданные поля заменяются целиком; cover_url: null — убрать обложку */
  profile?: Partial<ProfileLook>
  /** частичное обновление на любой глубине: остальные поля сервер не трогает */
  preferences?: Partial<Omit<UserPreferences, 'dice' | 'interface'>> & {
    dice?: Partial<DicePreferences>
    interface?: Partial<InterfacePreferences>
  }
}

export const DEFAULT_DICE_PREFERENCES: DicePreferences = {
  body_color: '#1a1a2e',
  accent_color: '#e94560',
  number_color: '#ffffff',
}
