/**
 * Горячие клавиши редактора кубиков: отмена и повтор, удаление выбранного слоя, буквы рельса
 * (V, B, E…), размер кисти [ и ]. Работают и на русской раскладке; в полях ввода — молчат.
 */
import { useEffect } from 'react'
import { keyOf } from '../../input/keybindings'
import type { Tool, ToolOpts } from './FaceCanvas'
import { RAIL, type Panel } from './setup'
import { removeLayer, type LayerRef, type useHistory } from './state'

interface KeysArgs {
  history: ReturnType<typeof useHistory>
  selected: LayerRef | null
  setSelected: (ref: LayerRef | null) => void
  pickTool: (id: Tool | Panel) => void
  setOpts: (update: (o: ToolOpts) => ToolOpts) => void
}

export function useWorkbenchKeys({ history, selected, setSelected, pickTool, setOpts }: KeysArgs) {
  const { design, set } = history
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [contenteditable]')) return
      const mod = e.metaKey || e.ctrlKey
      // и на русской раскладке: Ctrl+Я = Ctrl+Z, Х = [
      const k = keyOf(e)
      if (mod && k === 'z') {
        e.preventDefault()
        return e.shiftKey ? history.redo() : history.undo()
      }
      if (mod && k === 'y') return (e.preventDefault(), history.redo())
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
        e.preventDefault()
        set(removeLayer(design, selected))
        setSelected(null)
        return
      }
      if (mod) return
      const hit = RAIL.find((r) => r.key.toLowerCase() === k)
      if (hit) pickTool(hit.id)
      if (k === '[') setOpts((o) => ({ ...o, brush: { ...o.brush, size: Math.max(0.02, o.brush.size * 0.8) } }))
      if (k === ']') setOpts((o) => ({ ...o, brush: { ...o.brush, size: Math.min(1, o.brush.size * 1.25) } }))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }) // eslint-disable-line react-hooks/exhaustive-deps
}
