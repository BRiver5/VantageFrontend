/** Редактор карты мира: левая колонка — шесть групп с подписями, внизу масштаб вида. На телефоне — ряд снизу. */
import { useRef } from 'react'
import { Maximize } from 'lucide-react'

import { Button } from '../../../ui/kit'
import { TOOL, TOOL_GROUPS, groupOf, type Tool, type ToolGroupId } from './painterTools'

export function MapToolRail({
  tool,
  active,
  zoom,
  onPick,
  onAgain,
  onFit,
}: {
  tool: Tool
  /** в правой панели сейчас инструмент, а не «Создать само» или «Вид» */
  active: boolean
  zoom: number
  onPick: (t: Tool) => void
  /** нажали уже открытую группу: на телефоне сворачивает панель */
  onAgain: () => void
  onFit: () => void
}) {
  // группа открывается на том инструменте, которым в ней работали в прошлый раз
  const last = useRef<Partial<Record<ToolGroupId, Tool>>>({})
  const cur = groupOf(tool)
  if (cur) last.current[cur.id] = tool === 'sea' ? 'land' : tool
  return (
    <nav className="wm-tools" aria-label="Инструменты" data-tour="wm-tools">
      {TOOL_GROUPS.map((g) => {
        const on = active && cur?.id === g.id
        const next = last.current[g.id] ?? g.tools[0]
        return (
          <Button
            key={g.id}
            variant="flat"
            size="sm"
            on={on}
            aria-pressed={on}
            data-tour={`wm-group-${g.id}`}
            title={g.tools.map((t) => `${TOOL[t].label} (${TOOL[t].key})`).join(', ')}
            onClick={() => (on ? onAgain() : onPick(next))}
          >
            <g.icon aria-hidden="true" /> {g.label}
          </Button>
        )
      })}
      <Button variant="flat" size="sm" className="wm-fit" onClick={onFit} title="Показать всю карту (0). Колесо — ближе и дальше, пробел — двигать">
        <Maximize aria-hidden="true" /> {Math.round(zoom * 100)}%
      </Button>
    </nav>
  )
}
