/**
 * Общий вход в клиент API: реэкспорт модулей src/api/ и типов. Новые модули API можно импортировать
 * и напрямую из src/api/.
 */
export * from './api/catalog'
export * from './api/engine'
export * from './api/characters'
export * from './api/auth'
export * from './api/media'
export * from './api/text'
export * from './api/types'
export * from './api/http'
export * from './api/bookPdfs'

export type { Character, CharacterInput, Sheet } from './types/character'
export type {
  LoginBody,
  PatchMeBody,
  RegisterBody,
  TokenResponse,
  UserMe,
  PublicUser,
  ProfileDice,
  ProfileLook,
  ProfileAccent,
  ProfileRole,
  PublicAuthor,
  UserPreferences,
  DicePreferences,
  CharacterVisibility,
  Locale,
  UserRole,
} from './types/auth'
export { ABILITY_KEYS, ABILITY_LABELS, DEFAULT_SKILLS } from './types/character'
export { DEFAULT_DICE_PREFERENCES, DEFAULT_PROFILE_LOOK } from './types/auth'

export * from './api/userContent'
