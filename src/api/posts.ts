/** Посты ленты сообщества: маршруты /posts сервера. */
import { request } from './http'
import type { Homebrew, HomebrewFeedSort } from './homebrewTypes'

/* ---------- посты ленты сообщества ---------- */

export interface PostAuthor {
  id: string
  nickname: string | null
  display_name: string | null
  avatar_url: string | null
}

export interface Post {
  id: string
  author: PostAuthor
  is_mine: boolean
  text: string
  /** внешняя ссылка (https://…) или адрес страницы Vantage (/bestiary/…) */
  link_url: string | null
  /** прикреплённая запись — только поля карточки */
  homebrew: Homebrew | null
  /** запись была, но автор её закрыл или удалил */
  homebrew_gone: boolean
  /** фото и видео под текстом */
  media: PostMedia[]
  created_at: string
  edited: boolean
  likes: number
  liked_by_me: boolean
  comments: number
}

export interface PostMedia {
  url: string
  kind: 'image' | 'video'
  width?: number | null
  height?: number | null
}

export interface PostIn {
  /** Markdown; ссылка отдельной строкой рисуется карточкой */
  text: string
  link_url?: string | null
  homebrew_id?: string | null
  media?: PostMedia[]
}

export const listPosts = (opts: { author?: string; sort?: HomebrewFeedSort; days?: number; skip?: number; limit?: number } = {}) => {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(opts)) if (v !== undefined && v !== '') params.set(k, String(v))
  const qs = params.toString()
  return request<{ items: Post[]; has_more: boolean }>(`/posts${qs ? `?${qs}` : ''}`, { auth: 'optional' })
}

export const getPost = (id: string) => request<Post>(`/posts/${encodeURIComponent(id)}`, { auth: 'optional' })

export const createPost = (body: PostIn) => request<Post>('/posts', { method: 'POST', body, auth: true })

export const updatePost = (id: string, text: string) => request<Post>(`/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body: { text }, auth: true })

export const deletePost = (id: string) => request<void>(`/posts/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true })

export const likePost = (id: string, on: boolean) =>
  request<{ likes: number; liked_by_me: boolean }>(`/posts/${encodeURIComponent(id)}/like`, { method: on ? 'POST' : 'DELETE', auth: true })
