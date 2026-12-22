/**
 * Подложка редактора карты: картинка под картой (карта из книги, набросок на бумаге), чтобы обвести.
 * Видна только в редакторе. Совмещение по двум точкам: щёлкнуть место на подложке, потом где оно на карте —
 * и так дважды; подложка сдвигается, поворачивается и масштабируется разом.
 */
import { useEffect, useRef } from 'react'

import { splitFrame, type HomebrewMapUnderlay } from '../../../api'
import { ImagePicker } from '../../fields'
import { Button, Checkbox, Slider } from '../../../ui/kit'

export function UnderlayMenu({
  value,
  onChange,
  onAlign,
  onClose,
}: {
  value: HomebrewMapUnderlay | null
  onChange: (u: HomebrewMapUnderlay | null) => void
  onAlign: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  // клик мимо панели или Esc — закрыть
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const el = ref.current
      if (el && !el.parentElement?.contains(e.target as Node)) onClose()
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', down)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', down)
      document.removeEventListener('keydown', key)
    }
  }, [onClose])
  return (
    <div ref={ref} className="ui-menu wm-menu-list wm-relief" role="dialog" aria-label="Подложка">
      <h3>Подложка</h3>
      <p className="wm-scale-note">Картинка под картой, чтобы обвести, — например, карта из книги. Её видите только вы, в редакторе.</p>
      {!value ? (
        <ImagePicker
          value={null}
          shape="map"
          label="Картинка подложки"
          onChange={(v) => {
            // кадр галереи не нужен: подложка всегда целиком
            const url = splitFrame(v).src
            if (url) onChange({ url, x: 0, y: 0, scale: 1, angle: 0, opacity: 0.5, visible: true })
          }}
        />
      ) : (
        <>
          <Slider
            label="Прозрачность"
            showLabel
            min={0.1}
            max={1}
            step={0.05}
            value={value.opacity}
            onChange={(opacity) => onChange({ ...value, opacity })}
            format={(v) => `${Math.round(v * 100)}%`}
          />
          <Checkbox checked={value.visible} onChange={(visible) => onChange({ ...value, visible })}>
            Показывать
          </Checkbox>
          <div className="wm-relief-acts">
            <Button variant="quiet" onClick={onAlign} title="Подогнать подложку к карте по двум точкам">
              Совместить по 2 точкам
            </Button>
            <Button variant="quiet" onClick={() => onChange({ ...value, x: 0, y: 0, scale: 1, angle: 0 })}>
              Во всю ширину
            </Button>
            <Button variant="quiet" onClick={() => onChange(null)}>
              Убрать подложку
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
