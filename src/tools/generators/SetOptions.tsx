/** Настройки набора: подпись и список. У НИП — колонкой (на узком экране в окне), у остальных наборов — строкой над листом. */
import { useState, type ReactNode } from 'react'
import { SlidersHorizontal } from 'lucide-react'

import type { SetMeta, SetOption, ThemeMeta } from '../../api/namegen'
import { cx } from '../../ui/kit/cx'
import { Button, Modal, Select } from '../../ui/kit'
import { NO_THEME, RANDOM_THEME } from './setLinks'

export type SetOpts = Record<string, string>

export const defaultsOf = (meta: SetMeta): SetOpts => Object.fromEntries(meta.options.map((o) => [o.key, o.default]))

const BEARDED = ['any', 'dwarf']

/** Настройка, которая при остальных выбранных ни на что не влияет, не показывается */
function shown(o: SetOption, opts: SetOpts): boolean {
  if (o.key === 'origin') return ['any', 'human'].includes(opts.people)
  if (o.key === 'beard') return opts.gender !== 'f' || BEARDED.includes(opts.people)
  return true
}

interface Props {
  meta: SetMeta
  themes: ThemeMeta[]
  theme: string
  opts: SetOpts
  /** тема, которая выпала при «Любой» */
  rolled?: string | null
  onTheme: (t: string) => void
  onOpt: (key: string, value: string) => void
  onReset: () => void
  /** кнопки набора: у строки настроек — справа */
  children?: ReactNode
}

interface RowProps {
  label: string
  value: string
  options: { value: string; label: string }[]
  /** стоит обычное значение */
  plain: boolean
  onChange: (v: string) => void
}

function Row({ label, value, options, plain, onChange }: RowProps) {
  return (
    <div className={cx('gen-set-opt', !plain && 'is-set')}>
      <span aria-hidden="true">{label}</span>
      <Select label={label} look="bare" value={value} placeholder={options.find((o) => o.value === value)?.label} options={options} onChange={onChange} />
    </div>
  )
}

function Rows({ meta, themes, theme, opts, rolled, onTheme, onOpt, onReset }: Props) {
  const own = themes.filter((t) => meta.themes.includes(t.id))
  const fell = rolled && own.find((t) => t.id === rolled)?.label
  const row = (o: SetOption) => (
    <Row
      key={o.key}
      label={o.label}
      value={opts[o.key] ?? o.default}
      plain={(opts[o.key] ?? o.default) === o.default}
      options={o.choices.map((c) => ({ value: c.key, label: c.label }))}
      onChange={(v) => onOpt(o.key, v)}
    />
  )
  const visible = meta.options.filter((o) => shown(o, opts))
  const look = visible.filter((o) => o.group === 'look')
  return (
    <>
      <Row
        label="Край"
        value={theme}
        plain={theme === RANDOM_THEME}
        options={[
          { value: RANDOM_THEME, label: fell ? `Любой: ${fell.toLowerCase()}` : 'Любой' },
          { value: NO_THEME, label: 'Без края' },
          ...own.map((t) => ({ value: t.id, label: t.label })),
        ]}
        onChange={onTheme}
      />
      {visible.filter((o) => o.group !== 'look').map(row)}
      {look.length > 0 && <h3>Внешность</h3>}
      {look.map(row)}
      {changed(meta, theme, opts) > 1 && (
        <Button variant="link" className="gen-set-reset" onClick={onReset}>
          Сбросить
        </Button>
      )}
    </>
  )
}

/** Сколько настроек отличаются от обычных */
const changed = (meta: SetMeta, theme: string, opts: SetOpts) =>
  Number(theme !== RANDOM_THEME) + meta.options.filter((o) => shown(o, opts) && (opts[o.key] ?? o.default) !== o.default).length

export function SetOptions(props: Props) {
  const [open, setOpen] = useState(false)
  const rail = props.meta.options.some((o) => o.group === 'look')
  if (!rail)
    return (
      <div className="gen-set-opts is-row" role="group" aria-label="Настройки">
        <Rows {...props} />
        {props.children}
      </div>
    )
  const n = changed(props.meta, props.theme, props.opts)
  return (
    <>
      <div className="gen-set-opts is-rail" role="group" aria-label="Настройки">
        <Rows {...props} />
      </div>
      <Button variant="flat" className="gen-set-more" onClick={() => setOpen(true)}>
        <SlidersHorizontal aria-hidden="true" /> Настройки{n > 0 && ` · ${n}`}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Каким будет НИП"
        footer={
          <Button variant="frame" onClick={() => setOpen(false)}>
            Готово
          </Button>
        }
      >
        <div className="gen-set-opts is-rail is-in-modal">
          <Rows {...props} />
        </div>
      </Modal>
    </>
  )
}
