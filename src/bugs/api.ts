/** Баг-репорты (сервер: app/routers/bug_reports.py): форма для всех, доска — админу. */
import { request } from '../api'

export type BugStatus = 'new' | 'in_progress' | 'done' | 'rejected'
export type BugPriority = 'low' | 'normal' | 'high'

export interface BugReport {
  id: string
  number: number
  title: string
  text: string
  page_url: string
  user_agent: string
  contact: string
  images: string[]
  user_id: string | null
  user_name: string
  status: BugStatus
  priority: BugPriority
  order: number
  admin_note: string
  telegram_sent: boolean
  telegram_error: string
  created_at: string
  updated_at: string
}

export interface BugIn {
  title: string
  text: string
  page_url?: string
  contact?: string
  shots?: File[]
}

/** не больше скриншотов на репорт (сервер: MAX_SHOTS) */
export const MAX_SHOTS = 4

export type BugPatch = Partial<Pick<BugReport, 'title' | 'status' | 'priority' | 'order' | 'admin_note'>>

export function sendBugReport({ shots = [], ...fields }: BugIn) {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) if (v) form.append(k, v)
  for (const f of shots) form.append('shots', f, f.name || 'screenshot.png')
  return request<{ id: string; number: number }>('/bug-reports', { method: 'POST', body: form, auth: 'optional' })
}

export const getBugBoard = () =>
  request<{ statuses: Record<BugStatus, string>; items: BugReport[] }>('/admin/bug-reports', { auth: true })

export const patchBug = (id: string, patch: BugPatch) =>
  request<BugReport>(`/admin/bug-reports/${id}`, { method: 'PATCH', body: patch, auth: true })

export const resendBug = (id: string) =>
  request<BugReport>(`/admin/bug-reports/${id}/telegram`, { method: 'POST', auth: true })

export const deleteBug = (id: string) => request<void>(`/admin/bug-reports/${id}`, { method: 'DELETE', auth: true })
