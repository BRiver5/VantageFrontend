/**
 * Колонка инструментов слева: рисование — кнопками, игровое (двери, жетоны, зоны…) — в меню
 * «Игровое». Когда выбран игровой инструмент, кнопка меню показывает его значок. Клавиши — из настроек
 * управления (категория scene-editor), они работают и для спрятанных в меню.
 */
import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Swords } from 'lucide-react'
import { combosOf, type ActionId } from '../input/keybindings'
import { ART_TOOLS, GAME_TOOLS, type ToolDef } from './tools'
import type { Tool } from './types'

const keyOf = (t: ToolDef) => combosOf(`map.tool.${t.id}` as ActionId)[0] ?? t.key

type Props = {
  tool: Tool
  setTool: (t: Tool) => void
}

export function Toolbar({ tool, setTool }: Props) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  const game = GAME_TOOLS.find((t) => t.id === tool) ?? null

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => !menu.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', away, true)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', away, true)
      window.removeEventListener('keydown', esc)
    }
  }, [open])

  const button = (t: ToolDef) => (
    <button
      key={t.id}
      type="button"
      className={`se-tool${tool === t.id ? ' is-on' : ''}`}
      aria-pressed={tool === t.id}
      aria-label={t.label}
      data-tour={`map-tool-${t.id}`}
      data-tip={`${t.label} · ${keyOf(t)}`}
      onClick={() => setTool(t.id)}
    >
      <t.icon aria-hidden="true" />
    </button>
  )
  const GameIcon = game?.icon ?? Swords

  return (
    <nav className="se-rail" aria-label="Инструменты" data-tour="map-editor-tools">
      {ART_TOOLS.map(button)}
      <span className="se-rail-sep" aria-hidden="true" />
      <div className="se-rail-menu" ref={menu}>
        <button
          type="button"
          className={`se-tool${game ? ' is-on' : ''}${open ? ' is-open' : ''}`}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={game ? `Игровое: ${game.label}` : 'Игровое'}
          data-tour="map-tool-game"
          data-tip={game ? `Игровое: ${game.label}` : 'Игровое: двери, жетоны, зоны…'}
          onClick={() => setOpen((v) => !v)}
        >
          <GameIcon aria-hidden="true" />
          <ChevronRight className="se-tool-more" aria-hidden="true" />
        </button>
        {open && (
          <div className="se-flyout" role="menu" aria-label="Игровое">
            <p className="se-flyout-title">Игровое</p>
            {GAME_TOOLS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="menuitemradio"
                aria-checked={tool === t.id}
                className={`se-flyout-item${tool === t.id ? ' is-on' : ''}`}
                data-tour={`map-tool-${t.id}`}
                onClick={() => {
                  setTool(t.id)
                  setOpen(false)
                }}
              >
                <t.icon aria-hidden="true" />
                <span>{t.label}</span>
                <kbd>{keyOf(t)}</kbd>
              </button>
            ))}
          </div>
        )}
      </div>
    </nav>
  )
}
