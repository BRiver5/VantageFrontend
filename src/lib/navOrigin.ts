/**
 * Откуда пришли на страницу: при щелчке по внутренней ссылке запоминаем адрес и заголовок текущей
 * страницы, а после перехода привязываем их к записи истории (location.key). Кнопка «назад» на
 * странице записи ведёт туда, откуда пришли (к существу, заклинанию…), а не в общий каталог.
 *
 * Привязка живёт в sessionStorage: key записи истории переживает перезагрузку вкладки.
 */
import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

export interface NavOrigin {
  /** путь со строкой запроса */
  from: string
  /** заголовок страницы-источника */
  label: string
}

const STORE = 'vantage:nav-origin'
const MAX = 60
/** щелчок и смена адреса — одно действие, если между ними не прошло больше этого */
const PENDING_MS = 3000

let pending: (NavOrigin & { at: number }) | null = null

function readAll(): [string, NavOrigin][] {
  try {
    const raw = sessionStorage.getItem(STORE)
    const list = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(list) ? (list as [string, NavOrigin][]) : []
  } catch {
    return []
  }
}

function writeAll(list: [string, NavOrigin][]): void {
  try {
    sessionStorage.setItem(STORE, JSON.stringify(list.slice(-MAX)))
  } catch {
    /* хранилище недоступно — переживёт только до перезагрузки, и то нет: не страшно */
  }
}

/** Заголовок текущей страницы: первый h1 в основной колонке, без вложенных подписей. */
function pageLabel(): string {
  const h1 = document.querySelector('main h1') ?? document.querySelector('h1')
  const text = (h1 as HTMLElement | null)?.innerText ?? h1?.textContent ?? ''
  return text.split('\n')[0].trim()
}

function onClick(e: MouseEvent): void {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
  if (!a || a.target === '_blank' || a.origin !== window.location.origin) return
  const here = window.location.pathname + window.location.search
  if (a.pathname + a.search === here) return
  const label = pageLabel()
  pending = label ? { from: here, label, at: Date.now() } : null
}

let installed = false

/** Ставится один раз внутри роутера: следит за щелчками и привязывает источник к новой записи истории. */
export function useNavOriginTracker(): void {
  const location = useLocation()
  const navType = useNavigationType()
  useEffect(() => {
    if (installed) return
    installed = true
    document.addEventListener('click', onClick, true)
  }, [])
  useEffect(() => {
    const p = pending
    pending = null
    if (navType !== 'PUSH' || !p || Date.now() - p.at > PENDING_MS) return
    writeAll([...readAll().filter(([k]) => k !== location.key), [location.key, { from: p.from, label: p.label }]])
  }, [location.key, navType])
}

/** Источник перехода для текущей записи истории; null — пришли не щелчком по ссылке на сайте. */
export function useNavOrigin(): NavOrigin | null {
  const { key } = useLocation()
  return readAll().find(([k]) => k === key)?.[1] ?? null
}
