/**
 * Колонка инструментов слева: рисование — кнопками, игровое (двери, жетоны, зоны…) — в меню
 * «Игровое». Когда выбран игровой инструмент, кнопка меню показывает его значок. Клавиши — из настроек
 * управления (категория scene-editor), они работают и для спрятанных в меню.
 */
import { ChevronRight, Swords } from 'lucide-react'
import { combosOf, type ActionId } from '../input/keybindings'
import { ART_TOOLS, GAME_TOOLS, type ToolDef } from './tools'
import type { Tool } from './types'
import { IconButton, Menu, MenuItem } from '../ui/kit'

const keyOf = (t: ToolDef) => combosOf(`map.tool.${t.id}` as ActionId)[0] ?? t.key

type Props = {
  tool: Tool
  setTool: (t: Tool) => void
}

export function Toolbar({ tool, setTool }: Props) {
  const game = GAME_TOOLS.find((t) => t.id === tool) ?? null

  const button = (t: ToolDef) => (
    <IconButton
      key={t.id}
      className="se-tool"
      on={tool === t.id}
      label={t.label}
      title={undefined}
      data-tour={`map-tool-${t.id}`}
      data-tip={`${t.label} · ${keyOf(t)}`}
      onClick={() => setTool(t.id)}
    >
      <t.icon aria-hidden="true" />
    </IconButton>
  )
  const GameIcon = game?.icon ?? Swords

  return (
    <nav className="se-rail" aria-label="Инструменты" data-tour="map-editor-tools">
      {ART_TOOLS.map(button)}
      <span className="se-rail-sep" aria-hidden="true" />
      <Menu
        label="Игровое"
        trigger={({ open, toggle }) => (
          <IconButton
            className={`se-tool${open ? ' is-open' : ''}`}
            on={!!game}
            aria-pressed={undefined}
            aria-haspopup="menu"
            aria-expanded={open}
            label={game ? `Игровое: ${game.label}` : 'Игровое'}
            title={undefined}
            data-tour="map-tool-game"
            data-tip={game ? `Игровое: ${game.label}` : 'Игровое: двери, жетоны, зоны…'}
            onClick={toggle}
          >
            <GameIcon aria-hidden="true" />
            <ChevronRight className="se-tool-more" aria-hidden="true" />
          </IconButton>
        )}
      >
        {GAME_TOOLS.map((t) => (
          <MenuItem key={t.id} checked={tool === t.id} data-tour={`map-tool-${t.id}`} icon={<t.icon aria-hidden="true" />} onClick={() => setTool(t.id)}>
            <span>{t.label}</span>
            <kbd>{keyOf(t)}</kbd>
          </MenuItem>
        ))}
      </Menu>
    </nav>
  )
}
