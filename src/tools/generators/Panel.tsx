/**
 * Генераторы: панель справа — «Ещё», все настройки инструмента строками «подпись — значение» и недавние броски.
 * На телефоне панель — полоса над результатом, настройки открываются боковым окном, недавние стоят под результатом.
 */
import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Dices, Loader2, RotateCcw, SlidersHorizontal } from 'lucide-react'

import type { NpcRef, SetMeta, SetOption, ThemeMeta } from '../../api/namegen'
import { Button, Checkbox, IconButton, Modal, Select } from '../../ui/kit'
import { cx } from '../../ui/kit/cx'
import { GENDERS, LENGTHS, type NameRoll } from './kit'
import type { Ask } from './rolls'
import { NO_THEME, RANDOM_THEME } from './setLinks'
import { genHref, type Place } from './tools'

const NARROW = '(max-width: 760px)'
function useNarrow(): boolean {
  return useSyncExternalStore(
    (l) => {
      const m = window.matchMedia(NARROW)
      m.addEventListener('change', l)
      return () => m.removeEventListener('change', l)
    },
    () => window.matchMedia(NARROW).matches,
    () => false,
  )
}

interface SettingProps<T extends string> {
  label: string
  value: T
  options: readonly { value: T; label: string; group?: string }[]
  onChange: (v: T) => void
  /** обычное значение: выбор, отличный от него, заметнее */
  plain?: T
}

/** Строка настроек: подпись и значение; нажатие на значение открывает список, длинный — с поиском */
export function Setting<T extends string>({ label, value, options, onChange, plain }: SettingProps<T>) {
  return (
    <div className={cx('gen-set', plain !== undefined && value !== plain && 'is-set')}>
      <span aria-hidden="true">{label}</span>
      {/* у «любого» на сервере бывает пустое значение: список считает его невыбранным и показывает placeholder */}
      <Select look="bare" label={label} value={value} placeholder={options.find((o) => o.value === value)?.label} options={options} onChange={onChange} />
    </div>
  )
}

interface PanelProps {
  roll: () => void
  busy: boolean
  back?: () => void
  forward?: () => void
  /** сколько настроек отличается от обычных */
  changed: number
  onReset: () => void
  /** недавние броски */
  recent?: ReactNode
  children: ReactNode
}

export function Panel({ roll, busy, back, forward, changed, onReset, recent, children }: PanelProps) {
  const narrow = useNarrow()
  const [open, setOpen] = useState(false)
  const body = (
    <div className="gen-sets">
      {children}
      {changed > 0 && (
        <Button variant="bare" className="gen-reset" onClick={onReset}>
          <RotateCcw aria-hidden="true" /> Сбросить
        </Button>
      )}
    </div>
  )
  const bar = (
    <aside className="gen-panel" aria-label="Настройки">
      <div className="gen-rollbar">
        <IconButton shape="bare" label="Назад" title="Назад (←)" disabled={!back} onClick={back}>
          <ChevronLeft aria-hidden="true" />
        </IconButton>
        <IconButton shape="bare" label="Вперёд" title="Вперёд (→)" disabled={!forward} onClick={forward}>
          <ChevronRight aria-hidden="true" />
        </IconButton>
        {narrow && (
          <Button variant="flat" className="gen-panel-open" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <SlidersHorizontal aria-hidden="true" /> Настройки{changed ? ` · ${changed}` : ''}
          </Button>
        )}
        <Button variant="frame" className="gen-roll" onClick={roll} disabled={busy} title="Пробел">
          {busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Ещё
        </Button>
      </div>
      {narrow ? (
        <Modal open={open} onClose={() => setOpen(false)} size="drawer" title="Настройки" bodyClassName="gen-page">
          {body}
        </Modal>
      ) : (
        <div className="gen-panel-body">
          {body}
          {recent}
        </div>
      )}
    </aside>
  )
  return (
    <>
      {bar}
      {narrow && recent}
    </>
  )
}

/* ---------- настройки набора ---------- */

const choices = (o: SetOption) => o.choices.map((c) => ({ value: c.key, label: c.label, group: c.section }))

/** Настройки набора: общие, край, у НИП — ещё внешность. Любая смена сразу бросает заново */
export function SetSettings({ meta, themes, ask, onChange }: { meta: SetMeta; themes: ThemeMeta[]; ask: Ask; onChange: (from: Partial<NpcRef>) => void }) {
  const line = (o: SetOption) => (
    <Setting
      key={o.key}
      label={o.label}
      value={ask.opts[o.key] ?? o.default}
      plain={o.default}
      options={choices(o)}
      onChange={(v) => onChange(ask.pickOpt(o.key, v))}
    />
  )
  const look = ask.shown.filter((o) => o.group === 'look')
  const main = ask.shown.filter((o) => o.group !== 'look')
  const fit = themes.filter((t) => meta.themes.includes(t.id))
  return (
    <>
      <section aria-label="Настройки">
        {main.map(line)}
        {fit.length > 0 && (
          <Setting
            label="Край"
            value={ask.theme}
            plain={RANDOM_THEME}
            options={[{ value: RANDOM_THEME, label: 'Любой' }, ...fit.map((t) => ({ value: t.id, label: t.label })), { value: NO_THEME, label: 'Без края' }]}
            onChange={(t) => onChange(ask.pickTheme(t))}
          />
        )}
      </section>
      {look.length > 0 && (
        <section aria-label="Внешность">
          <h2>Внешность</h2>
          {look.map(line)}
        </section>
      )}
    </>
  )
}

/* ---------- настройки названий ---------- */

const RU = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ'.split('')
const EN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

/** Настройки названий: вид и вариант (народ и ветвь, оружие и меч), пол, длина, первая буква */
export function NameSettings({ place, roll }: { place: Place; roll: NameRoll }) {
  const navigate = useNavigate()
  const { tool, kind, gen } = place
  if (!kind || !gen) return null
  const o = roll.opts
  const go = (id: string) => id !== gen.id && navigate(genHref(id), { replace: true, state: { keepScroll: true } })
  const abc = gen.latin && o.latin ? EN : RU
  return (
    <>
      {tool.kinds.length > 1 && (
        <Setting
          label={tool.kindLabel}
          value={kind.id}
          options={tool.kinds.map((k) => ({ value: k.id, label: k.label, group: k.group }))}
          onChange={(v) => go(tool.kinds.find((k) => k.id === v)!.variants[0].id)}
        />
      )}
      {kind.variants.length > 1 && (
        <Setting label={kind.variantLabel} value={gen.id} options={kind.variants.map((v) => ({ value: v.id, label: v.label, group: v.group }))} onChange={go} />
      )}
      {gen.gendered && <Setting label="Пол" value={o.gender} plain="any" options={GENDERS} onChange={(gender) => roll.change({ gender })} />}
      <Setting label="Длина" value={o.length} plain="any" options={LENGTHS} onChange={(length) => roll.change({ length })} />
      <Setting
        label="На букву"
        value={o.starts}
        plain=""
        options={[{ value: '', label: 'Любую' }, ...abc.map((c) => ({ value: c, label: c }))]}
        onChange={(starts) => roll.change({ starts })}
      />
      {(gen.family_label || gen.latin) && (
        <div className="gen-checks">
          {gen.family_label && (
            <Checkbox checked={o.family} onChange={(family) => roll.change({ family })}>
              {gen.family_label}
            </Checkbox>
          )}
          {gen.latin && (
            <Checkbox checked={o.latin} onChange={(latin) => roll.change({ latin, starts: '' })}>
              Латиницей
            </Checkbox>
          )}
        </div>
      )}
    </>
  )
}
