/** Инструменты редактора сцены — внизу по центру. Клавиши — из настроек управления (категория scene-editor). */
import { combosOf, type ActionId } from '../input/keybindings'
import { TOOLS } from './tools'
import type { Tool } from './types'

const keyOf = (t: Tool, fallback: string) => combosOf(`map.tool.${t}` as ActionId)[0] ?? fallback

export function Toolbar({ tool, setTool }: { tool: Tool; setTool: (t: Tool) => void }) {
  return (
    <nav className="se-toolbar" aria-label="Инструменты" data-tour="map-editor-tools">
      {TOOLS.map((t, i) => (
        <span key={t.id} className="se-tool-wrap">
          {i > 0 && TOOLS[i - 1].group !== t.group && <span className="se-tool-sep" aria-hidden="true" />}
          <button type="button" className={`se-tool${tool === t.id ? ' is-on' : ''}`} aria-pressed={tool === t.id} data-tour={`map-tool-${t.id}`} title={`${t.label} (${keyOf(t.id, t.key)})`} onClick={() => setTool(t.id)}>
            <t.icon aria-hidden="true" />
          </button>
        </span>
      ))}
    </nav>
  )
}
