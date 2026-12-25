/** Список туров: поиск, фильтр «кому», запуск, продолжение и сброс */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { CheckCircle2, GraduationCap, Play, RotateCcw, Search } from 'lucide-react'
import { AUDIENCE_LABEL, CONTEXT_HINT, TOURS } from './content'
import { contextReady } from './dom'
import { closeToursPanel, progressStore, startTour, useTourProgress } from './store'
import type { TourAudience } from './types'

import { formatKeys } from './keys'
import { countLabel } from '../lib/plural'
import { Button, IconButton, Modal, Segmented, TextField } from '../ui/kit'
import { focusSearch } from '../input/touch'

type Filter = 'any' | Exclude<TourAudience, 'all'>

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'any', label: 'Все' },
  { id: 'gm', label: 'Мастеру' },
  { id: 'player', label: 'Игроку' },
]

export function TourPanel() {
  const progress = useTourProgress()
  const { pathname } = useLocation()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('any')
  const search = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    if (focusSearch()) search.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopImmediatePropagation()
      closeToursPanel()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      if (before && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [])

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return TOURS.filter((t) => filter === 'any' || t.audience === filter || t.audience === 'all').filter(
      (t) => !needle || `${t.title} ${t.summary} ${t.steps.map((s) => s.title).join(' ')}`.toLowerCase().includes(needle),
    )
  }, [q, filter])

  const anyProgress = Object.values(progress).some((p) => p.status !== 'offered')

  // Escape и возврат фокуса — свои (выше): перехват на window, раньше горячих клавиш страницы
  return (
    <Modal
      open
      onClose={closeToursPanel}
      level="over"
      icon={<GraduationCap aria-hidden="true" />}
      title="Обучение"
      sub="Короткие туры по интерфейсу. Закроете посреди — продолжите с того же шага."
      bodyClassName="tour-panel"
      footer={
        <Button
          disabled={!anyProgress}
          onClick={() => confirm('Сбросить прогресс всех туров?') && progressStore.resetAll()}
          icon={<RotateCcw aria-hidden="true" />}
        >
          Сбросить все
        </Button>
      }
    >
      <div className="tour-panel-tools">
        <TextField
          ref={search}
          className="tour-search"
          size="sm"
          icon={<Search aria-hidden="true" />}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Найти тур"
          aria-label="Найти тур"
        />
        <Segmented label="Кому" value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ value: f.id, label: f.label }))} />
      </div>

      <ul className="tour-list">
        {list.map((t) => {
          const p = progress[t.id]
          const done = p?.status === 'completed'
          const paused = p?.status === 'in_progress'
          const here = contextReady(t.context, pathname)
          // туры сайта из комнаты запускаются на главной
          const ready = here || t.context === 'site'
          const label = done ? 'Пройти снова' : paused ? 'Продолжить' : 'Начать'
          return (
            <li key={t.id} className={`tour-item${done ? ' is-done' : ''}`}>
              <div className="tour-item-main">
                <h3>
                  {done && <CheckCircle2 aria-label="Пройден" className="tour-done-ico" />}
                  {t.title}
                  <span className="tour-tag">{AUDIENCE_LABEL[t.audience]}</span>
                </h3>
                <p>{formatKeys(t.summary)}</p>
                <p className="tour-item-state">
                  {done
                    ? 'Пройден'
                    : paused
                      ? `Остановились на шаге ${Math.min(p.step + 1, t.steps.length)} из ${t.steps.length}`
                      : countLabel(t.steps.length, ['шаг', 'шага', 'шагов'])}
                  {!ready && <> · {CONTEXT_HINT[t.context]}</>}
                </p>
              </div>
              <div className="tour-item-acts">
                <Button variant="primary" size="sm" disabled={!ready} onClick={() => startTour(t.id, done)} title={ready ? undefined : CONTEXT_HINT[t.context]}>
                  <Play aria-hidden="true" /> {here || t.context !== 'site' ? label : `${label} на главной`}
                </Button>
                {p && p.status !== 'offered' && (
                  <IconButton onClick={() => progressStore.reset(t.id)} label={`Сбросить прогресс: ${t.title}`} title="Сбросить прогресс">
                    <RotateCcw aria-hidden="true" />
                  </IconButton>
                )}
              </div>
            </li>
          )
        })}
        {list.length === 0 && <li className="tour-empty">Ничего не нашлось</li>}
      </ul>
    </Modal>
  )
}
