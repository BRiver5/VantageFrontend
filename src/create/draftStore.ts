/**
 * Черновик конструктора героя в браузере: перезагрузка страницы не теряет выбранное.
 * Хранится в localStorage этого устройства; после создания героя стирается.
 * Любая ошибка хранилища (приватный режим, переполнение) — просто без сохранения.
 */
import type { CharacterDraft } from './draft'
import { removeKey, writeJson, readJson } from '../lib/storage'

const KEY = 'vantage.create.draft.v1'

export interface SavedWizard {
  draft: CharacterDraft
  stepIdx: number
  maxVisited: number
}

export function loadWizard(): SavedWizard | null {
  const v = readJson(KEY) as Partial<SavedWizard> | null
  if (!v || typeof v !== 'object' || !v.draft || typeof v.draft !== 'object') return null
  return { draft: v.draft, stepIdx: Number(v.stepIdx) || 0, maxVisited: Number(v.maxVisited) || 0 }
}

export function saveWizard(state: SavedWizard): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // не влезло (картинка-портрет в data:) — сохраняем без неё
    writeJson(KEY, { ...state, draft: { ...state.draft, avatarUrl: '' } })
  }
}

export function clearWizard(): void {
  removeKey(KEY)
}
