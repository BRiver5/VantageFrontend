/**
 * Верх доски заданий: вкладки «Задания / Кампании» и настройки партии (уровень, герои, тема, редакция).
 * Настройки живут в адресе, последние выбранные — в браузере: их подхватывают обе вкладки.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { request } from '../../api/http'
import { EDITIONS, type Edition } from '../../editions/edition'
import { clampInt } from '../../lib/math'
import { readJson, readString, writeJson, writeString } from '../../lib/storage'
import { NumberStepper, Segmented, Select, Tabs } from '../../ui/kit'

const PARTY_KEY = 'vantage.quests.party'
const THEME_KEY = 'vantage.generators.theme'
const RANDOM = 'random'
const NONE = 'none'

const PAGES = [
  { value: 'board', label: 'Задания' },
  { value: 'campaigns', label: 'Кампании' },
] as const

export interface Party {
  level: number
  size: number
  theme: string
  edition: Edition
}

type Theme = { id: string; label: string }

/** Настройки партии: из адреса, а чего там нет — из прошлого раза */
export function partyOf(params: URLSearchParams, globalEdition: Edition): Party {
  const last = readJson(PARTY_KEY) as { level?: number; size?: number } | null
  const ed = params.get('ed')
  return {
    level: clampInt(Number(params.get('l') ?? last?.level ?? 3), 1, 20),
    size: clampInt(Number(params.get('n') ?? last?.size ?? 4), 1, 8),
    theme: params.get('t') ?? (readString(THEME_KEY) || RANDOM),
    edition: ed === '2014' || ed === '2024' ? ed : globalEdition,
  }
}

/** Запомнить выбор. Тему — только если её сменили: из чужой ссылки она в браузере не остаётся */
export function rememberParty(p: Party, before: string) {
  writeJson(PARTY_KEY, { level: p.level, size: p.size })
  if (p.theme !== before) writeString(THEME_KEY, p.theme)
}

/** Настройки партии в адресе: одинаково у доски, кампаний и ссылок между ними */
export const partyQuery = (p: Party) => new URLSearchParams({ l: String(p.level), n: String(p.size), t: p.theme, ed: p.edition }).toString()

export function QuestsHead({ value, party }: { value: 'board' | 'campaigns'; party: Party }) {
  const navigate = useNavigate()
  return (
    <header className="qb-head">
      <h1 className="section-title gold-text">Доска заданий</h1>
      <Tabs
        label="Раздел"
        value={value}
        options={PAGES}
        onChange={(v) => navigate(`${v === 'board' ? '/tools/quests' : '/tools/quests/campaigns'}?${partyQuery(party)}`)}
        inline
      />
    </header>
  )
}

function useThemes(): Theme[] {
  const [themes, setThemes] = useState<Theme[]>([])
  useEffect(() => {
    request<{ themes: Theme[] }>('/quests/meta').then(
      (m) => setThemes(m.themes),
      () => setThemes([]),
    )
  }, [])
  return themes
}

/** Панель настроек; children — действие справа */
export function PartyBar({
  party,
  onChange,
  levelMax = 20,
  children,
}: {
  party: Party
  onChange: (p: Party) => void
  levelMax?: number
  children?: ReactNode
}) {
  const themes = useThemes()
  return (
    <div className="qb-bar" role="toolbar" aria-label="Партия и тема">
      <Stepper label="Уровень" value={Math.min(party.level, levelMax)} min={1} max={levelMax} onChange={(level) => onChange({ ...party, level })} />
      <Stepper label="Героев" value={party.size} min={1} max={8} onChange={(size) => onChange({ ...party, size })} />
      <span className="qb-field">
        <span>Тема</span>
        <Select
          label="Тема"
          value={party.theme}
          options={[{ value: RANDOM, label: 'Случайная' }, { value: NONE, label: 'Без темы' }, ...themes.map((t) => ({ value: t.id, label: t.label }))]}
          onChange={(theme) => onChange({ ...party, theme })}
        />
      </span>
      <Segmented
        label="Редакция правил"
        value={party.edition}
        options={EDITIONS.map((e) => ({ value: e, label: e }))}
        onChange={(edition) => onChange({ ...party, edition })}
      />
      <span className="qb-bar-gap" />
      {children}
    </div>
  )
}

export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <span className="qb-field">
      <span>{label}</span>
      <NumberStepper label={label} value={value} min={min} max={max} onChange={onChange} />
    </span>
  )
}
