/**
 * API входа и профиля: регистрация, вход, свой профиль и аватар, публичный профиль и его герои.
 */
import type {
  LoginBody,
  PatchMeBody,
  PublicUser,
  RegisterBody,
  TokenResponse,
  UserMe,
} from '../types/auth'
import type { Character } from '../types/character'
import { request } from './http'

/* ---------- Auth ---------- */

export function register(body: RegisterBody): Promise<TokenResponse> {
  return request<TokenResponse>('/auth/register', { method: 'POST', body })
}

export function login(body: LoginBody): Promise<TokenResponse> {
  return request<TokenResponse>('/auth/login', { method: 'POST', body })
}

export function getMe(): Promise<UserMe> {
  return request<UserMe>('/auth/me', { auth: true })
}

export function patchMe(body: PatchMeBody): Promise<UserMe> {
  return request<UserMe>('/auth/me', { method: 'PATCH', body, auth: true })
}

/** Загрузить файл-аватар: PNG, JPEG, GIF или WebP до 10 МБ (400 — не картинка, 413 — слишком большой) */
export function uploadAvatar(file: File): Promise<UserMe> {
  const form = new FormData()
  form.append('file', file)
  return request<UserMe>('/auth/me/avatar', { method: 'POST', body: form, auth: true })
}

/* ---------- Публичный профиль /u/:nickname ---------- */

const userBase = (nickname: string) => `/users/${encodeURIComponent(nickname.trim().toLowerCase())}`

/** Профиль для всех: имя, аватар, «о себе» (404 — такого ника нет) */
export function getPublicUser(nickname: string): Promise<PublicUser> {
  return request<PublicUser>(userBase(nickname), { auth: 'optional' })
}

/** Публичные герои пользователя (видимость «Публичный»; «по ссылке» сюда не попадают) */
export async function listPublicCharacters(nickname: string): Promise<Character[]> {
  return (await request<{ items: Character[] }>(`${userBase(nickname)}/characters`, { auth: 'optional' })).items
}
