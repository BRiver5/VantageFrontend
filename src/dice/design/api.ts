/** Дизайны кубиков на сервере (/dice-designs) и черновик в браузере */
import { request } from '../../api/http'
import { sanitizeDesign } from './sanitize'
import type { DiceDesign } from './types'

export interface DesignRecord {
  id: string
  owner_id: string
  name: string
  data: DiceDesign
  /** показывается в профиле сообщества */
  public: boolean
  /** id официального набора со страницы справочника, из которого сделана копия */
  origin?: string
  created_at: string
  updated_at: string
}

type RawRecord = Omit<DesignRecord, 'data' | 'public'> & { data: unknown; public?: boolean }
const fix = (r: RawRecord): DesignRecord => ({ ...r, public: !!r.public, data: sanitizeDesign(r.data) })

export const listDesigns = () => request<{ items: RawRecord[] }>('/dice-designs', { auth: true }).then((r) => r.items.map(fix))

export const createDesign = (design: DiceDesign) =>
  request<RawRecord>('/dice-designs', { method: 'POST', body: { name: design.name, data: design }, auth: true }).then(fix)

export const updateDesign = (id: string, design: DiceDesign) =>
  request<RawRecord>(`/dice-designs/${id}`, { method: 'PUT', body: { name: design.name, data: design }, auth: true }).then(fix)

export const setDesignPublic = (id: string, value: boolean) =>
  request<RawRecord>(`/dice-designs/${id}`, { method: 'PUT', body: { public: value }, auth: true }).then(fix)

/** Наборы, которые пользователь вынес в профиль, и id того, которым он бросает */
export const listPublicDesigns = (nickname: string) =>
  request<{ items: RawRecord[]; active_id: string }>(`/users/${encodeURIComponent(nickname)}/dice-designs`).then((r) => ({
    items: r.items.map(fix),
    activeId: r.active_id || null,
  }))

export const deleteDesign = (id: string) => request<void>(`/dice-designs/${id}`, { method: 'DELETE', auth: true })

const cache = new Map<string, Promise<DesignRecord | null>>()
/** Чужой (или свой) дизайн по id — для кубиков в комнате; ошибка → null, кубики будут обычными */
export function fetchDesign(id: string): Promise<DesignRecord | null> {
  let p = cache.get(id)
  if (!p) {
    p = request<RawRecord>(`/dice-designs/${id}`)
      .then(fix)
      .catch(() => null)
    cache.set(id, p)
    // через 5 минут спросим снова: владелец мог поправить дизайн
    setTimeout(() => cache.delete(id), 5 * 60_000)
  }
  return p
}
export const rememberDesign = (r: DesignRecord) => cache.set(r.id, Promise.resolve(r))

/* ---------- официальные наборы на страницах справочника (/dice-sets) ---------- */

export interface PageSet {
  id: string
  name: string
  data: DiceDesign
  /** id своей копии набора; "" — ещё не забран */
  owned_id: string
}

export const listPageSets = (kind: string, ref: string) =>
  request<{ items: (Omit<PageSet, 'data'> & { data: unknown })[] }>(`/dice-sets?kind=${encodeURIComponent(kind)}&ref=${encodeURIComponent(ref)}`, {
    auth: 'optional',
  }).then((r) => r.items.map((s) => ({ ...s, data: sanitizeDesign(s.data) })))

/** Забрать набор себе (копия создаётся один раз) и сделать его активным */
export const claimPageSet = (id: string) =>
  request<{ design: RawRecord; created: boolean }>(`/dice-sets/${encodeURIComponent(id)}/claim`, { method: 'POST', auth: true }).then((r) => ({
    design: fix(r.design),
    created: r.created,
  }))

/* ---------- черновик ---------- */

const DRAFT = 'vantage-dice-draft'
export interface Draft {
  /** id на сервере, если дизайн уже сохранён */
  id: string | null
  design: DiceDesign
}

export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT)
    if (!raw) return null
    const d = JSON.parse(raw) as { id?: string | null; design?: unknown }
    return { id: d.id ?? null, design: sanitizeDesign(d.design) }
  } catch {
    return null
  }
}

export function saveDraft(d: Draft) {
  try {
    localStorage.setItem(DRAFT, JSON.stringify(d))
  } catch {
    /* переполнено или приватный режим */
  }
}
