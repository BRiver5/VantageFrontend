/** Настройка пингов в шапке комнаты: щадящий режим и памятка по видам */
import { setPingCalmSetting, usePingCalm } from '../../maps/pingSettings'
import { Checkbox } from '../../ui/kit'

export function PingSettingsPanel({ isDm }: { isDm: boolean }) {
  const [manual, active] = usePingCalm()
  return (
    <section className="tb-pings" aria-label="Пинги на карте">
      <h3>Пинги на карте</h3>
      <Checkbox checked={manual} onChange={setPingCalmSetting}>
        Щадящий режим: медленный круг со стрелкой, без вспышек и мигания
      </Checkbox>
      {active && !manual && <p className="tb-drawer-text">Включён системой: в настройках устройства просили меньше движения.</p>}
      <ul className="tb-pings-help">
        <li>Долгое нажатие или правая кнопка — пинг</li>
        <li>Alt+клик — «внимание»</li>
        {isDm && <li>Shift+клик — «сюда»: камеры всех переедут в точку</li>}
      </ul>
    </section>
  )
}
