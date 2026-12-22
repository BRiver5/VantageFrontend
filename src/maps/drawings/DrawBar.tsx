/** Панель рисования на карте стола: инструменты, стиль, порядок, очистка, разрешение игрокам */
import { useState } from 'react'
import { ArrowDownToLine, ArrowUpToLine, Circle, Eraser, Eye, EyeOff, Hand, Hexagon, PenLine, Pencil, Square, Trash2, Type, X } from 'lucide-react'
import type { DrawToolApi, DrawTool } from './useDrawTool'
import { Button, Checkbox, IconButton, Slider, TextField } from '../../ui/kit'

const TOOLS: { id: DrawTool; label: string; icon: typeof Hand }[] = [
  { id: 'select', label: 'Выбор', icon: Hand },
  { id: 'freehand', label: 'От руки', icon: PenLine },
  { id: 'rect', label: 'Прямоугольник', icon: Square },
  { id: 'ellipse', label: 'Эллипс', icon: Circle },
  { id: 'polygon', label: 'Многоугольник', icon: Hexagon },
  { id: 'text', label: 'Текст', icon: Type },
]

const HINT: Record<DrawTool, string> = {
  select: 'Нажмите на рисунок, чтобы выбрать и сдвинуть',
  freehand: 'Ведите по карте — линия сгладится',
  rect: 'Тяните; Shift — квадрат',
  ellipse: 'Тяните; Shift — круг',
  polygon: 'Клики — точки, двойной клик или Enter — готово, правый клик — убрать точку',
  text: 'Нажмите, где будет текст',
}

export function DrawBar({ draw, playersCanDraw, onPlayersCanDraw }: { draw: DrawToolApi; playersCanDraw: boolean; onPlayersCanDraw?: (v: boolean) => void }) {
  const [text, setText] = useState('')
  const { style, setStyle, selected } = draw
  if (!draw.canDraw && draw.mineCount === 0) return null
  return (
    <>
      <IconButton className="ly-toggle" label="Рисовать на карте" on={draw.active} onClick={() => draw.setActive(!draw.active)}>
        <Pencil aria-hidden="true" />
      </IconButton>
      {draw.active && (
        <div className="ly-bar" role="toolbar" aria-label="Рисование">
          <div className="ly-row">
            {TOOLS.filter((t) => draw.canDraw || t.id === 'select').map(({ id, label, icon: Icon }) => (
              <IconButton key={id} label={label} on={draw.tool === id} onClick={() => draw.setTool(id)}>
                <Icon aria-hidden="true" />
              </IconButton>
            ))}
            <IconButton label="Закончить рисовать" onClick={() => draw.setActive(false)}>
              <X aria-hidden="true" />
            </IconButton>
          </div>
          {draw.canDraw && (
            <div className="ly-row ly-style">
              {draw.tool === 'text' || selected?.kind === 'text' ? (
                <>
                  <label title="Цвет текста">
                    <input type="color" value={style.text_color} onChange={(e) => setStyle({ text_color: e.target.value })} aria-label="Цвет текста" />
                  </label>
                  <Slider
                    className="ly-range"
                    label="кегль"
                    showLabel
                    format={null}
                    min={10}
                    max={120}
                    step={2}
                    value={style.font_size}
                    onChange={(v) => setStyle({ font_size: v })}
                  />
                </>
              ) : (
                <>
                  <label title="Цвет линии">
                    <input type="color" value={style.stroke_color} onChange={(e) => setStyle({ stroke_color: e.target.value })} aria-label="Цвет линии" />
                  </label>
                  <Slider
                    className="ly-range"
                    label="толщина"
                    showLabel
                    format={null}
                    min={0}
                    max={24}
                    step={1}
                    value={style.stroke_width}
                    onChange={(v) => setStyle({ stroke_width: v })}
                  />
                  <Slider
                    className="ly-range"
                    label="прозрачность"
                    showLabel
                    format={null}
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={style.stroke_opacity}
                    onChange={(v) => setStyle({ stroke_opacity: v })}
                  />
                  {draw.tool !== 'freehand' && selected?.kind !== 'freehand' && (
                    <>
                      <Checkbox className="ly-check" checked={style.fill === 'solid'} onChange={(v) => setStyle({ fill: v ? 'solid' : 'none' })}>
                        заливка
                      </Checkbox>
                      {style.fill === 'solid' && (
                        <>
                          <label title="Цвет заливки">
                            <input type="color" value={style.fill_color} onChange={(e) => setStyle({ fill_color: e.target.value })} aria-label="Цвет заливки" />
                          </label>
                          <Slider
                            className="ly-range"
                            label="Непрозрачность заливки"
                            format={null}
                            min={0.05}
                            max={1}
                            step={0.05}
                            value={style.fill_opacity}
                            onChange={(v) => setStyle({ fill_opacity: v })}
                          />
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          )}
          {draw.textAt && (
            <form
              className="ly-row"
              onSubmit={(e) => {
                e.preventDefault()
                draw.placeText(text)
                setText('')
              }}
            >
              <TextField
                look="plain"
                size="sm"
                className="ly-text"
                autoFocus
                value={text}
                maxLength={500}
                placeholder="Текст на карте"
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && draw.cancelText()}
                aria-label="Текст на карте"
              />
              <Button type="submit" variant="frame" size="sm">
                Поставить
              </Button>
            </form>
          )}
          {selected && (
            <div className="ly-row">
              {draw.isDm && (
                <>
                  <IconButton label={selected.hidden ? 'Показать игрокам' : 'Скрыть от игроков'} onClick={() => draw.toggleHidden(selected)}>
                    {selected.hidden ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                  </IconButton>
                  <IconButton label="На передний план" title="Вперёд" onClick={() => draw.reorder(selected, 'front')}>
                    <ArrowUpToLine aria-hidden="true" />
                  </IconButton>
                  <IconButton label="На задний план" title="Назад" onClick={() => draw.reorder(selected, 'back')}>
                    <ArrowDownToLine aria-hidden="true" />
                  </IconButton>
                </>
              )}
              <IconButton label="Стереть рисунок" danger onClick={() => draw.remove(selected.id)}>
                <Trash2 aria-hidden="true" />
              </IconButton>
            </div>
          )}
          <p className="ly-hint">{draw.canDraw ? HINT[draw.tool] : 'Мастер не разрешил рисовать: свои рисунки можно только стереть'}</p>
          <div className="ly-row">
            <Button
              variant="quiet"
              icon={<Eraser aria-hidden="true" />}
              disabled={draw.mineCount === 0}
              onClick={() => confirm(`Стереть ваши рисунки на этой карте (${draw.mineCount})?`) && draw.clear('mine')}
            >
              Очистить мои
            </Button>
            {draw.isDm && (
              <Button variant="quiet" danger onClick={() => confirm('Стереть все рисунки на этой карте, включая рисунки игроков?') && draw.clear('all')}>
                Очистить все
              </Button>
            )}
          </div>
          {draw.isDm && onPlayersCanDraw && (
            <Checkbox className="ly-check" checked={playersCanDraw} onChange={onPlayersCanDraw}>
              Игроки могут рисовать
            </Checkbox>
          )}
        </div>
      )}
    </>
  )
}
