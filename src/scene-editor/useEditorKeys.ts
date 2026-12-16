/**
 * Клавиши редактора сцены — из реестра (Настройки → Управление → «Редактор карт»): отмена и повтор,
 * копия, всё, группа, сброс, завершить, удалить, поворот и масштаб выбранного, размер кистей [ ],
 * удалить помещение, инструменты. Пробел, пока зажат, отдаёт ЛКМ панораме.
 */
import { useEffect, type Dispatch, type SetStateAction } from 'react'
import { matches, type ActionId } from '../input/keybindings'
import type { BattleMap, Pt } from '../maps/types'
import type { ReliefBrush } from './ReliefDock'
import { allIds } from './selection'
import { toggleGroup, transformObjects, withScene } from './sceneOps'
import { TOOLS } from './tools'
import type { SaveState, Tool } from './types'
import type { WaterBrush } from './WaterDock'

interface KeysArgs {
  map: BattleMap | null
  view: BattleMap | null
  setMap: Dispatch<SetStateAction<BattleMap | null>>
  setState: (s: SaveState) => void
  undo: { current: BattleMap[] }
  redo: { current: BattleMap[] }
  change: (fn: (m: BattleMap) => BattleMap) => void
  tool: Tool
  setTool: (t: Tool) => void
  picked: string[]
  setPicked: Dispatch<SetStateAction<string[]>>
  setSel: (id: string | null) => void
  draft: Pt[]
  setDraft: Dispatch<SetStateAction<Pt[]>>
  inspect: boolean
  setInspect: Dispatch<SetStateAction<boolean>>
  finishDraft: () => void
  removeMany: (ids: string[]) => void
  duplicate: () => void
  flash: (t: string) => void
  setReliefBrush: Dispatch<SetStateAction<ReliefBrush>>
  setWaterBrush: Dispatch<SetStateAction<WaterBrush>>
  selRoom: string | null
  setSelRoom: Dispatch<SetStateAction<string | null>>
  /** пробел зажат — ЛКМ двигает карту */
  space: { current: boolean }
}

export function useEditorKeys(a: KeysArgs) {
  const { map, view, setMap, setState, undo, redo, change, tool, setTool, picked, setPicked, setSel, draft, setDraft, inspect, setInspect } = a
  const { finishDraft, removeMany, duplicate, flash, setReliefBrush, setWaterBrush, selRoom, setSelRoom, space } = a
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea, select')) return
      const undoKey = matches(e, 'map.undo')
      if (undoKey || matches(e, 'map.redo')) {
        e.preventDefault()
        if (!map) return
        const from = undoKey ? undo.current : redo.current
        const to = undoKey ? redo.current : undo.current
        const prev = from.pop()
        if (prev) {
          to.push(map)
          setMap(prev)
          setState('dirty')
        }
        return
      }
      if (matches(e, 'map.duplicate') && picked.length) {
        e.preventDefault()
        return duplicate()
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.code === 'KeyA' && view) {
        e.preventDefault()
        setTool('select')
        return setPicked(allIds(view))
      }
      if (e.code === 'Space' && !e.repeat) {
        space.current = true
        e.preventDefault()
      }
      if (matches(e, 'map.group') && picked.length) {
        e.preventDefault()
        change((m) => toggleGroup(m, picked))
        flash('Группа: клик по любому из них выбирает всех')
        return
      }
      if (matches(e, 'map.cancel')) return draft.length ? setDraft([]) : inspect ? setInspect(false) : setSel(null)
      if (matches(e, 'map.finish') && tool === 'select' && picked.length === 1) return setInspect(true)
      if (matches(e, 'map.finish')) return finishDraft()
      if (matches(e, 'map.delete') && picked.length) return removeMany(picked)
      if (tool === 'select' && picked.length) {
        const turn = matches(e, 'map.rotate.left') ? -1 : matches(e, 'map.rotate.right') ? 1 : 0
        if (turn) return change((m) => transformObjects(m, picked, turn * 15, 1))
        const grow = matches(e, 'map.scale.up') ? 1.1 : matches(e, 'map.scale.down') ? 1 / 1.1 : 0
        if (grow) return change((m) => transformObjects(m, picked, 0, grow))
      }
      if ((tool === 'relief' || tool === 'water') && (e.key === '[' || e.key === ']')) {
        const k = e.key === ']' ? 1.15 : 1 / 1.15
        const grow = <B extends { radius: number }>(b: B): B => ({ ...b, radius: Math.round(Math.max(20, Math.min(600, b.radius * k))) })
        return tool === 'relief' ? setReliefBrush(grow) : setWaterBrush(grow)
      }
      if (tool === 'room' && selRoom && matches(e, 'map.delete')) {
        e.preventDefault()
        change((m) => withScene(m, (sc) => ({ ...sc, interiors: (sc.interiors ?? []).filter((r) => r.id !== selRoom) })))
        return setSelRoom(null)
      }
      const t = TOOLS.find((x) => matches(e, `map.tool.${x.id}` as ActionId))
      if (t) setTool(t.id)
    }
    const off = (e: KeyboardEvent) => e.code === 'Space' && (space.current = false)
    window.addEventListener('keydown', on)
    window.addEventListener('keyup', off)
    return () => {
      window.removeEventListener('keydown', on)
      window.removeEventListener('keyup', off)
    }
    // сеттеры состояния и ref пробела стабильны — как и раньше, в зависимостях их нет
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, view, draft, picked, tool, inspect, finishDraft, removeMany, duplicate, setSel, change, undo, redo, setMap, setState, flash, setTool, selRoom])
}
