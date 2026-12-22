/** Доступ к своему набору кубиков строками «Видят / Копии»: выбор сегментами кита */
import type { DesignRecord, DesignVisibility } from './api'
import { Segmented } from '../../ui/kit'

export type DesignAccessPatch = { visibility?: DesignVisibility; copyable?: boolean }

const SEEN: [DesignVisibility, string][] = [
  ['private', 'Только я'],
  ['unlisted', 'По ссылке'],
  ['public', 'Все'],
]
const COPY: [boolean, string][] = [
  [false, 'Нельзя'],
  [true, 'Можно'],
]

function Choice<T>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick?: (v: T) => void }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>
        {onPick ? (
          <Segmented
            label={label}
            value={String(value)}
            options={options.map(([v, text]) => ({ value: String(v), label: text }))}
            onChange={(s) => {
              const hit = options.find(([v]) => String(v) === s)
              if (hit && hit[0] !== value) onPick(hit[0])
            }}
          />
        ) : (
          options.filter(([v]) => v === value).map(([, text]) => <span key={text}>{text}</span>)
        )}
      </dd>
    </>
  )
}

export default function AccessRows({ rec, onChange, children }: { rec: DesignRecord; onChange: (a: DesignAccessPatch) => void; children?: React.ReactNode }) {
  // наборы классов всегда видны всем, а копию выдают только на странице класса
  const fixed = !!rec.origin
  return (
    <dl className="dice-props">
      <Choice label="Видят" value={rec.visibility} options={SEEN} onPick={fixed ? undefined : (v) => onChange({ visibility: v })} />
      <Choice label="Копии" value={!fixed && rec.copyable} options={COPY} onPick={fixed ? undefined : (v) => onChange({ copyable: v })} />
      {children}
    </dl>
  )
}
