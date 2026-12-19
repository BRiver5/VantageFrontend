/** Редактор карты мира: клавиатура. */
import { useCallback, useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react'

import { keyOf } from '../../../input/keybindings'
import { toggleFord, type Selection } from './vectors'
import { TOOLS, isBrush, type BrushSet, type BrushTool, type Tool, type Live, type Vec } from './painterTools'

/** Клавиатура: Ctrl+S/Z/Y, пробел — сдвиг, Esc и Delete для выбранного, [ ] — размер кисти, E, 0, + −, буквы инструментов. */
export function useMapKeys({
  live,
  changeVec,
  setSel,
  doUndo,
  doRedo,
  spaceDown,
  stageRef,
  setBrushes,
  setErase,
  fit,
  zoomAt,
  setTool,
  onEscape,
  mapSize,
}: {
  live: RefObject<Live>
  changeVec: (fn: (v: Vec) => Vec, key?: string) => void
  setSel: Dispatch<SetStateAction<Selection>>
  doUndo: () => void
  doRedo: () => void
  spaceDown: RefObject<boolean>
  stageRef: RefObject<HTMLDivElement | null>
  setBrushes: Dispatch<SetStateAction<Record<BrushTool, BrushSet>>>
  setErase: Dispatch<SetStateAction<boolean>>
  fit: () => void
  zoomAt: (factor: number, sx: number, sy: number) => void
  setTool: Dispatch<SetStateAction<Tool>>
  /** ширина и высота карты, px: для поиска брода у моста */
  mapSize: [number, number]
  /** Esc: кроме снятия выбора — сбросить линейку, совмещение подложки */
  onEscape?: () => void
}) {
  const escRef = useRef(onEscape)
  escRef.current = onEscape
  const deleteSelected = useCallback(() => {
    const s = live.current.sel
    if (!s) return
    if (s.kind === 'bridge') {
      // мост не удаляется, а становится бродом (и обратно)
      changeVec((v) => ({ ...v, fords: toggleFord(v.fords, s.id, mapSize[0], mapSize[1]) }))
      return
    }
    changeVec((v) =>
      s.kind === 'pin'
        ? { ...v, pins: v.pins.filter((x) => x.id !== s.id) }
        : s.kind === 'label'
          ? { ...v, labels: v.labels.filter((x) => x.id !== s.id) }
          : { ...v, lines: v.lines.filter((x) => x.id !== s.id) },
    )
    setSel(null)
  }, [changeVec, setSel, live, mapSize])

  const saveRef = useRef<() => void>(() => {})

  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))
    const onDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey
      // и на русской раскладке: Ctrl+Я = Ctrl+Z
      const k = keyOf(e)
      if (mod && k === 's') {
        e.preventDefault()
        saveRef.current()
        return
      }
      if (typing(e.target)) return
      if (mod && k === 'z') {
        e.preventDefault()
        if (e.shiftKey) doRedo()
        else doUndo()
        return
      }
      if (mod && k === 'y') {
        e.preventDefault()
        doRedo()
        return
      }
      if (mod || e.altKey) return
      if (e.code === 'Space') {
        spaceDown.current = true
        stageRef.current?.classList.add('is-panning')
        e.preventDefault()
        return
      }
      if (e.key === 'Escape') {
        setSel(null)
        escRef.current?.()
      } else if (e.key === 'Delete' || e.key === 'Backspace') deleteSelected()
      else if (k === '[' || k === ']') {
        const t = live.current.tool
        if (isBrush(t)) {
          const step = k === ']' ? 1.2 : 1 / 1.2
          setBrushes((b) => ({
            ...b,
            [t]: {
              ...b[t],
              size: Math.round(Math.min(400, Math.max(8, b[t].size * step))),
            },
          }))
        }
      } else if (k === 'e') setErase((v) => !v)
      else if (e.key === '0') fit()
      else if (e.key === '=' || e.key === '+' || e.key === '-') {
        const r = stageRef.current!.getBoundingClientRect()
        zoomAt(e.key === '-' ? 1 / 1.25 : 1.25, r.width / 2, r.height / 2)
      } else {
        const t = TOOLS.find((x) => x.key.toLowerCase() === e.key.toLowerCase())
        if (t) setTool(t.id)
      }
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceDown.current = false
        stageRef.current?.classList.remove('is-panning')
      }
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
    }
  }, [doUndo, doRedo, deleteSelected, fit, zoomAt, setErase, setTool, setBrushes, stageRef, live, spaceDown, setSel])

  return { deleteSelected, saveRef }
}
