/**
 * Закрыть поповер или меню: клик мимо, Escape (действие dialog.close), прокрутка и смена размера окна.
 */
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { useKeybinding } from './useKeybinding'

/** Почему закрываем: клик мимо, Escape, прокрутка или смена размера окна. */
export type DismissReason = 'outside' | 'escape' | 'scroll'

type Inside = RefObject<Element | null> | readonly RefObject<Element | null>[] | ((target: Node) => boolean)

export interface DismissOptions {
  /** Слушать только пока открыто. */
  enabled?: boolean
  /** Событие «клика мимо». Меню, где важно закрыться раньше фокуса, слушают mousedown; по умолчанию pointerdown. */
  on?: 'pointerdown' | 'mousedown'
  /** Закрывать по Escape (действие `dialog.close`). По умолчанию да. */
  escape?: boolean
  /**
   * Закрывать при прокрутке и смене размера окна: поповер привязан к кнопке, догонять её дороже.
   * 'outside' — прокрутка внутри самого поповера (длинный список) его не закрывает.
   */
  scroll?: boolean | 'outside'
  /** Начать слушать клики со следующего тика: иначе закроет тот же клик, что открыл. */
  deferred?: boolean
  /** Ловить клик на погружении: раньше, чем его остановит холст или другой обработчик. */
  capture?: boolean
}

/**
 * Закрыть всплывающее (меню, поповер, выпадающий список) по клику мимо и по Escape.
 * inside — элементы, клик в которые закрытием не считается (сам поповер, кнопка-открывашка),
 * или своя проверка. onClose берётся свежий на каждый вызов, оборачивать в useCallback не нужно.
 */
export function useDismiss(inside: Inside, onClose: (reason: DismissReason) => void, opts: DismissOptions = {}): void {
  const { enabled = true, on = 'pointerdown', escape = true, scroll = false, deferred = false, capture = false } = opts
  const close = useRef(onClose)
  const within = useRef(inside)
  useLayoutEffect(() => {
    close.current = onClose
    within.current = inside
  })

  useEffect(() => {
    if (!enabled) return
    const isInside = (t: EventTarget | null) => {
      if (!(t instanceof Node)) return false
      const w = within.current
      if (typeof w === 'function') return w(t)
      const refs = Array.isArray(w) ? w : [w as RefObject<Element | null>]
      return refs.some((r) => r.current?.contains(t))
    }
    const onDown = (e: Event) => {
      if (!isInside(e.target)) close.current('outside')
    }
    const onMove = (e: Event) => {
      if (scroll !== 'outside' || !isInside(e.target)) close.current('scroll')
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    if (deferred) timer = setTimeout(() => document.addEventListener(on, onDown, capture))
    else document.addEventListener(on, onDown, capture)
    if (scroll) {
      window.addEventListener('scroll', onMove, true)
      window.addEventListener('resize', onMove)
    }
    return () => {
      clearTimeout(timer)
      document.removeEventListener(on, onDown, capture)
      window.removeEventListener('scroll', onMove, true)
      window.removeEventListener('resize', onMove)
    }
  }, [enabled, on, scroll, deferred, capture])

  useKeybinding('dialog.close', () => close.current('escape'), enabled && escape)
}
