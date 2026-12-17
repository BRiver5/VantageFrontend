/**
 * API героев: списки, один герой, создание, правка, удаление и копия, папки героев.
 */
import type {
  Character,
  CharacterCopyInput,
  CharacterInput,
} from '../types/character'
import { characterPayload } from '../types/character'
import { request } from './http'
import { ch } from './engine'

/* ---------- Characters (schema v2) ---------- */

/** Ответ списка: массив или страница { items } — сервер отдаёт по-разному */
function itemsOf<T>(data: T[] | { items: T[] } | null): T[] {
  if (Array.isArray(data)) return data
  if (data && typeof data === 'object' && Array.isArray(data.items)) return data.items
  return []
}

export async function listMyCharacters(): Promise<Character[]> {
  return itemsOf(await request<Character[] | { items: Character[] }>('/me/characters', { auth: true }))
}

export async function listCharacters(opts: { mine?: boolean; q?: string } = {}): Promise<Character[]> {
  const params = new URLSearchParams()
  if (opts.mine) params.set('mine', 'true')
  if (opts.q) params.set('q', opts.q)
  const qs = params.toString()
  return itemsOf(
    await request<Character[] | { items: Character[] }>(`/characters${qs ? `?${qs}` : ''}`, {
      auth: opts.mine ? true : 'optional',
    }),
  )
}

export function getCharacter(id: string): Promise<Character> {
  return request<Character>(ch(id), { auth: 'optional' })
}

/**
 * Создать: выбор игрока; способности по источникам сервер выдаст сам. Копия героя
 * передаёт и свои способности — с ответами на выборы, чтобы они не спрашивались заново.
 */
export function createCharacter(body: CharacterCopyInput): Promise<Character> {
  return request<Character>('/characters', {
    method: 'POST',
    body: characterPayload(body, { keepGrants: true }),
    auth: true,
  })
}

/** PATCH — только изменённые поля; поля движка сервер не принимает */
export function updateCharacter(id: string, body: CharacterInput): Promise<Character> {
  return request<Character>(ch(id), {
    method: 'PATCH',
    body: characterPayload(body),
    auth: true,
  })
}

export function deleteCharacter(id: string): Promise<void> {
  return request<void>(ch(id), { method: 'DELETE', auth: true })
}

/** Копия героя себе: свой — дубликат «(копия)», чужой публичный или по ссылке — «Скопировать себе».
 *  Сервер копирует документ целиком (способности с выборами, решения, инвентарь), видимость — «Только вы». */
export function copyCharacter(id: string): Promise<Character> {
  return request<Character>(`/characters/${id}/copy`, { method: 'POST', auth: true })
}

/* ---------- Папки «Моих персонажей»: строка folder у героя ---------- */

export type CharacterFolderResult = { folder: string | null; updated: number }

/** Положить своих героев в папку; null — убрать из папки */
export function assignCharacterFolder(ids: string[], folder: string | null): Promise<CharacterFolderResult> {
  return request<CharacterFolderResult>('/characters/folders/assign', { method: 'POST', body: { ids, folder }, auth: true })
}

/** Переименовать папку у всех своих героев (в существующую — слить) */
export function renameCharacterFolder(name: string, newName: string): Promise<CharacterFolderResult> {
  return request<CharacterFolderResult>('/characters/folders/rename', { method: 'POST', body: { name, new_name: newName }, auth: true })
}

/** Удалить папку: герои остаются, просто без папки */
export function deleteCharacterFolder(name: string): Promise<CharacterFolderResult> {
  return request<CharacterFolderResult>('/characters/folders/delete', { method: 'POST', body: { name }, auth: true })
}
