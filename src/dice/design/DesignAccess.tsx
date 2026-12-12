/** Доступ к своему набору кубиков: кто видит (как у героев) и можно ли забрать копию */
import { Lock } from 'lucide-react'
import { VISIBILITY } from '../../characters/VisibilityPicker'
import type { DesignRecord, DesignVisibility } from './api'

const ORDER: DesignVisibility[] = ['private', 'unlisted', 'public']
const HINT: Record<DesignVisibility, string> = {
  private: 'Только вы. Если бросаете этим набором, в комнате его всё равно видят',
  unlisted: 'Откроет тот, у кого есть ссылка',
  public: 'Виден всем и показан в вашем профиле',
}

export default function DesignAccess({
  rec,
  onChange,
}: {
  rec: DesignRecord
  onChange: (access: { visibility?: DesignVisibility; copyable?: boolean }) => void
}) {
  const Icon = VISIBILITY[rec.visibility].icon
  const official = !!rec.origin
  if (official) {
    const Pub = VISIBILITY.public.icon
    return (
      <span className="dice-access">
        <span className="dice-access-vis is-fixed" title="Наборы классов всегда публичные: видны в профиле, но забрать их можно только на странице класса">
          <Pub aria-hidden="true" /> {VISIBILITY.public.label}
        </span>
        <span className="dice-access-lock" title="Набор с сайта: забрать его можно только там же, где получили вы">
          <Lock aria-hidden="true" /> не забрать
        </span>
      </span>
    )
  }
  return (
    <span className="dice-access">
      <label className="dice-access-vis" title={HINT[rec.visibility]}>
        <Icon aria-hidden="true" />
        <select value={rec.visibility} onChange={(e) => onChange({ visibility: e.target.value as DesignVisibility })} aria-label="Кто видит набор">
          {ORDER.map((v) => (
            <option key={v} value={v}>
              {VISIBILITY[v].label}
            </option>
          ))}
        </select>
      </label>
      <label title="Другие смогут открыть копию в редакторе и скачать файл .dce">
        <input type="checkbox" checked={rec.copyable} onChange={(e) => onChange({ copyable: e.target.checked })} /> можно забирать
      </label>
    </span>
  )
}
