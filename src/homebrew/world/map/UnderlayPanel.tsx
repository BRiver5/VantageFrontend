/**
 * Подложка редактора карты: картинка под картой (карта из книги, набросок на бумаге), чтобы обвести.
 * Видна только в редакторе. Совмещение по двум точкам: щёлкнуть место на подложке, потом где оно на карте —
 * и так дважды; подложка сдвигается, поворачивается и масштабируется разом.
 */
import { splitFrame, type HomebrewMapUnderlay } from '../../../api'
import { ImagePicker } from '../../fields'
import { Button, Checkbox, Slider } from '../../../ui/kit'

export function UnderlayPanel({
  value,
  onChange,
  onAlign,
}: {
  value: HomebrewMapUnderlay | null
  onChange: (u: HomebrewMapUnderlay | null) => void
  onAlign: () => void
}) {
  return (
    <>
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
            label="Плотность"
            showLabel
            min={0.1}
            max={1}
            step={0.05}
            value={value.opacity}
            onChange={(opacity) => onChange({ ...value, opacity })}
            format={(v) => `${Math.round(v * 100)}%`}
          />
          <Checkbox row checked={value.visible} onChange={(visible) => onChange({ ...value, visible })}>
            Показывать
          </Checkbox>
          <div className="wm-acts">
            <Button variant="flat" size="sm" onClick={onAlign} title="Подогнать подложку к карте по двум точкам">
              Совместить по 2 точкам
            </Button>
            <Button variant="flat" size="sm" onClick={() => onChange({ ...value, x: 0, y: 0, scale: 1, angle: 0 })}>
              Во всю ширину
            </Button>
            <Button variant="quiet" danger onClick={() => onChange(null)}>
              Убрать подложку
            </Button>
          </div>
        </>
      )}
    </>
  )
}
