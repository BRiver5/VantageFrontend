/**
 * Тексты туров. Якоря — атрибуты data-tour в разметке; если якоря нет на
 * экране (другая роль, телефон, пустая комната), шаг тихо пропускается.
 * Клавиши — `{key:id}`: при показе подставляется текущая комбинация (tours/keys.ts).
 * Сами туры — в tours/texts/, помощники шагов — в tours/steps.ts.
 */
import type { Tour, TourContextId } from './types'
import { START_TOURS } from './texts/start'
import { LIBRARY_TOURS } from './texts/library'
import { TABLE_TOURS } from './texts/table'

/** Все туры в порядке списка */
export const TOURS: Tour[] = [...START_TOURS, ...LIBRARY_TOURS, ...TABLE_TOURS]

export const tourById = (id: string): Tour | undefined => TOURS.find((t) => t.id === id)

export const CONTEXT_HINT: Record<TourContextId, string> = {
  site: 'Запускается на страницах сайта, вне комнаты',
  room: 'Запускается за столом в комнате',
  'room-gm': 'Запускается в комнате, где вы мастер',
}

export const AUDIENCE_LABEL = { all: 'Всем', gm: 'Мастеру', player: 'Игроку' } as const
