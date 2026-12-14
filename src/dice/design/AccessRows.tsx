/** Доступ к своему набору кубиков строками «Видят / Копии»: выбранное золотом, без выпадашек и галочек */
import type { DesignRecord, DesignVisibility } from './api'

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
      <dd role="radiogroup" aria-label={label}>
        {options
          .filter(([v]) => onPick || v === value)
          .map(([v, text]) =>
            onPick ? (
              <button key={text} type="button" role="radio" aria-checked={v === value} onClick={() => v !== value && onPick(v)}>
                {text}
              </button>
            ) : (
              <span key={text}>{text}</span>
            ),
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
