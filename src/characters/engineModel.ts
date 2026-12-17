/**
 * Типы и константы движка листа (`useCharacterEngine`): состояние сохранения, цикл
 * действия с поп-апами, итог для тоста. Точка входа типов — `useCharacterEngine.ts` (реэкспорт).
 */
import type { VitalsOp } from '../api'
import type { Character, LogEntry, Prompt, RunInputs, RunResult } from '../types/character'

export type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error'

/** Поля документа, от которых лист не зависит: после них лист не перезапрашиваем */
export const TEXT_FIELDS = new Set<keyof Character>([
  'companions',
  'personality',
  'backstory',
  'notes',
  'appearance',
  'gender',
  'age',
  'height',
  'weight',
  'eyes',
  'skin',
  'hair',
  'avatar_url',
  'visibility',
  'player_display_name',
  'attacks',
  'spells',
])

export const SAVE_DELAY = 700

export const VITALS_TITLE: Record<VitalsOp, string> = {
  damage: 'Урон',
  heal: 'Лечение',
  temp: 'Временные хиты',
  inspiration: 'Вдохновение',
  death_save: 'Спасброски от смерти',
}

/** Действие с поп-апами: запрос повторяется целиком с накопленными ответами */
export interface Flow {
  title: string
  run: (inputs: RunInputs) => Promise<RunResult>
  inputs: RunInputs
  prompt: Prompt | null
  errors: Record<string, string> | null
  /** rejected / error — текст для игрока */
  message: string | null
  busy: boolean
  /** после completed — например, сбросить отметки «до отдыха» в документе */
  onDone?: () => void
}

/** Итог действия для тоста и истории бросков */
export interface Outcome {
  id: number
  title: string
  log: LogEntry[]
  eventId: string | null
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Ошибка сервера')
