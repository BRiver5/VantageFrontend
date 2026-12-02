/**
 * Сцена мультикласса в шапке страницы класса: портреты классов в ряд, между
 * ними — золотой «+» (заклинатель + воин → вокруг него кружат две кометы,
 * фиолетовая и красная), под портретами — счётчики уровней, справа — «= сумма».
 * Подкласс каждого класса выбирается печатью-гексагоном у его портрета.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Check, Minus, Plus, Shield, Sparkles, Swords, X } from 'lucide-react'
import { realImage, type GameClass, type Subclass } from '../api'
import { Img } from '../media'
import { Corners } from '../ornaments'
import { DieChipIcon, hitDieType } from '../dice/diceAssets'
import { isCoreClass, OTHER_CLASSES_LABEL } from '../create/dnd5e'
import type { Edition } from '../editions/edition'
import { MAX_CHARACTER_LEVEL, multiclassPrereq } from './rules'
import type { ClassListItem, MulticlassState } from './useMulticlass'
import { accentOf } from './accents'


export interface StageFigure {
  key: string
  cls: Pick<GameClass, 'id' | 'class_name' | 'is_caster' | 'hit_dice' | 'image_gallery'>
  subs: Subclass[]
  sub: Subclass | null
  level: number
  /** данные класса ещё грузятся */
  pending?: boolean
  onLevel: (n: number) => void
  onSub: (id: string | null) => void
  onRemove?: () => void
}

/* ---------- Счётчик уровня ---------- */

function LevelCounter({ value, max, onChange, label }: { value: number; max: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="mc-counter" role="group" aria-label={`Уровень: ${label}`}>
      <button
        type="button"
        className="mc-counter-btn"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label="Понизить уровень"
      >
        <Minus aria-hidden="true" />
      </button>
      <span className="mc-counter-val" aria-live="polite">
        <b>{value}</b>
        <small>ур.</small>
      </span>
      <button
        type="button"
        className="mc-counter-btn"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Повысить уровень"
      >
        <Plus aria-hidden="true" />
      </button>
    </div>
  )
}

/* ---------- Печать подкласса ---------- */

function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close, ref])
}

export function SubclassSeal({ fig, unlockAt }: { fig: StageFigure; unlockAt: number | null }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(open, () => setOpen(false), ref)
  const cover = fig.sub ? realImage(fig.sub.image_gallery) : null
  const locked = !fig.sub && unlockAt != null && fig.level < unlockAt
  if (!fig.subs.length && !fig.pending) return null

  return (
    <div className={`mc-seal${fig.sub ? ' is-set' : ''}${locked ? ' is-locked' : ''}${open ? ' is-open' : ''}`} ref={ref}>
      <button
        type="button"
        className="mc-seal-hex"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={fig.sub ? `Подкласс: ${fig.sub.subclass_name}` : 'Выбрать подкласс'}
        disabled={fig.pending}
      >
        <span className="mc-seal-in">
          {fig.sub ? (
            cover ? <Img src={cover} alt="" sizeHint={120} /> : <Shield aria-hidden="true" />
          ) : (
            <Plus aria-hidden="true" />
          )}
        </span>
      </button>
      <span className="mc-seal-cap">
        {fig.sub ? fig.sub.subclass_name : locked ? `подкласс с ${unlockAt} ур.` : 'подкласс'}
      </span>

      {open && (
        <div className="mc-subpop" role="listbox" aria-label={`Подклассы: ${fig.cls.class_name}`}>
          <p className="mc-subpop-title">Подкласс · {fig.cls.class_name}</p>
          <div className="mc-subpop-list">
            {fig.subs.map((s) => {
              const img = realImage(s.image_gallery)
              const on = fig.sub?.id === s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  role="option"
                  aria-selected={on}
                  className={`mc-subpop-item${on ? ' is-on' : ''}`}
                  onClick={() => {
                    fig.onSub(on ? null : s.id)
                    setOpen(false)
                  }}
                >
                  <span className="mc-subpop-hex">
                    {img ? <Img src={img} alt="" sizeHint={80} /> : <Shield aria-hidden="true" />}
                  </span>
                  <span className="mc-subpop-name">{s.subclass_name}</span>
                  {s.level_available != null && s.level_available > fig.level && (
                    <span className="mc-subpop-lvl">с {s.level_available} ур.</span>
                  )}
                  {on && <Check className="mc-subpop-check" aria-hidden="true" />}
                </button>
              )
            })}
          </div>
          {fig.sub && (
            <button
              type="button"
              className="mc-subpop-clear"
              onClick={() => {
                fig.onSub(null)
                setOpen(false)
              }}
            >
              <X aria-hidden="true" /> Без подкласса
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/* ---------- Фигура класса ---------- */

function Figure({ fig, index, max }: { fig: StageFigure; index: number; max: number }) {
  const img = realImage(fig.cls.image_gallery)
  const [broken, setBroken] = useState(false)
  const primary = index === 0
  const unlockAt = fig.subs.reduce<number | null>(
    (m, s) => (s.level_available != null ? Math.min(m ?? 99, s.level_available) : m),
    null,
  )
  return (
    <div
      className={`mc-fig${fig.cls.is_caster ? ' is-caster' : ' is-martial'}${fig.pending ? ' is-pending' : ''}`}
      style={{ '--mc-accent': accentOf(index), viewTransitionName: primary ? undefined : `mc-fig-${fig.key}` } as CSSProperties}
    >
      <div className="mc-fig-art">
        <span className="mc-fig-aura" aria-hidden="true" />
        {img && !broken ? (
          <Img
            className="mc-fig-img"
            src={img}
            alt={fig.cls.class_name}
            onError={() => setBroken(true)}
            style={primary ? ({ viewTransitionName: 'class-hero-img' } as CSSProperties) : undefined}
          />
        ) : (
          <Swords className="mc-fig-fallback" aria-hidden="true" />
        )}
        <SubclassSeal fig={fig} unlockAt={unlockAt} />
        {fig.onRemove && (
          <button type="button" className="mc-fig-remove" onClick={fig.onRemove} title="Убрать класс" aria-label={`Убрать класс ${fig.cls.class_name}`}>
            <X aria-hidden="true" />
          </button>
        )}
      </div>
      <h2
        className="mc-fig-plate"
        style={primary ? ({ viewTransitionName: 'class-hero-title' } as CSSProperties) : undefined}
      >
        {fig.cls.class_name}
      </h2>
      <LevelCounter value={fig.level} max={max} onChange={fig.onLevel} label={fig.cls.class_name} />
    </div>
  )
}

/* ---------- Соединение «+» ---------- */

function Join({ comets, index }: { comets: boolean; index: number }) {
  return (
    <div className="mc-join" aria-hidden="true">
      <div className="mc-join-art">
        <span className={`mc-join-core${comets ? ' has-comets' : ''}`} style={{ viewTransitionName: `mc-join-${index}` } as CSSProperties}>
          {comets && (
            <span className="mc-orbit mc-orbit--back">
              <span className="mc-comet mc-comet--arcane" />
              <span className="mc-comet mc-comet--blood" />
            </span>
          )}
          <span className="mc-plus">
            <Plus />
          </span>
          {comets && (
            <span className="mc-orbit mc-orbit--front">
              <span className="mc-comet mc-comet--arcane" />
              <span className="mc-comet mc-comet--blood" />
            </span>
          )}
        </span>
      </div>
      <div className="mc-join-foot" />
    </div>
  )
}

/* ---------- Выбор класса ---------- */

function ClassPicker({
  classes,
  taken,
  edition,
  full,
  onPick,
  onClose,
  first,
}: {
  classes: ClassListItem[]
  taken: Set<string>
  edition: Edition
  full: boolean
  onPick: (id: string) => void
  onClose: () => void
  first: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const groups = useMemo(() => {
    // основные — той же редакции, что и основной класс; прочие (сеттинги) — любые
    const available = classes.filter((c) => !taken.has(c.id))
    const core = available.filter((c) => isCoreClass(c.class_name) && (c.editions ?? []).includes(edition))
    const other = available.filter((c) => !isCoreClass(c.class_name))
    const byName = (a: ClassListItem, b: ClassListItem) => a.class_name.localeCompare(b.class_name, 'ru')
    return [
      { title: null, list: core.sort(byName) },
      { title: OTHER_CLASSES_LABEL, list: other.sort(byName) },
    ].filter((g) => g.list.length)
  }, [classes, taken, edition])

  return (
    <div className="mc-picker" ref={ref} style={{ viewTransitionName: 'mc-picker' } as CSSProperties}>
      <Corners size={26} gold />
      <header className="mc-picker-head">
        <span className="mc-picker-kicker">Мультикласс</span>
        <h3 className="mc-picker-title gold-text">{first ? 'Второй класс' : 'Ещё один класс'}</h3>
        <button type="button" className="mc-picker-close" onClick={onClose} aria-label="Закрыть выбор класса">
          <X aria-hidden="true" />
        </button>
      </header>
      {full ? (
        <p className="mc-picker-note">Уровень персонажа уже 20 — сначала понизьте уровень одного из классов.</p>
      ) : groups.length === 0 ? (
        <p className="mc-picker-note">Листаем хроники орденов…</p>
      ) : (
        <div className="mc-picker-scroll">
          {groups.map((g) => (
            <section key={g.title ?? 'core'} className="mc-picker-group">
              {g.title && <h4 className="mc-picker-group-title">{g.title}</h4>}
              <div className="mc-picker-grid">
                {g.list.map((c) => {
                  const img = realImage(c.image_gallery)
                  const req = multiclassPrereq(c.class_name)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`mc-tile${c.is_caster ? ' is-caster' : ' is-martial'}`}
                      onClick={() => onPick(c.id)}
                    >
                      <span className="mc-tile-hex">
                        <span className="mc-tile-in">
                          {img ? <Img src={img} alt="" sizeHint={160} /> : <Swords aria-hidden="true" />}
                        </span>
                      </span>
                      <span className="mc-tile-name">{c.class_name}</span>
                      <span className="mc-tile-meta">
                        <DieChipIcon type={hitDieType(c.hit_dice)} />к{c.hit_dice}
                        {c.is_caster && <Sparkles className="mc-tile-spark" aria-label="заклинатель" />}
                      </span>
                      {req && <span className="mc-tile-req">{req}</span>}
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------- Кнопка «+» в пунктирном гексагоне ---------- */

export function MulticlassAddHex({ onClick, label, className = '' }: { onClick: () => void; label: string; className?: string }) {
  return (
    <button type="button" className={`mc-add-hex ${className}`} onClick={onClick} style={{ viewTransitionName: 'mc-add' } as CSSProperties}>
      <span className="mc-add-hex-shape" aria-hidden="true">
        <svg viewBox="0 0 87 100" preserveAspectRatio="none">
          <polygon points="43.5,2 85,26 85,74 43.5,98 2,74 2,26" />
        </svg>
        <Plus className="mc-add-hex-plus" />
      </span>
      <span className="mc-add-hex-label">{label}</span>
    </button>
  )
}

/* ---------- Сцена ---------- */

export function MulticlassStage({
  figures,
  mc,
  edition,
}: {
  figures: StageFigure[]
  mc: MulticlassState
  edition: Edition
}) {
  const n = figures.length
  const taken = useMemo(() => new Set(figures.map((f) => f.cls.id)), [figures])
  const full = mc.total >= MAX_CHARACTER_LEVEL
  // сколько «мест» в ряду: портреты + панель выбора — от этого высота фигур
  const seats = n + (mc.picking ? 2 : 0)

  return (
    <div className="mc-stage" data-seats={Math.min(seats, 7)}>
      <div className="mc-row">
        {figures.map((fig, i) => (
          <FigureWithJoin key={fig.key} fig={fig} index={i} prev={figures[i - 1]} max={fig.level + (MAX_CHARACTER_LEVEL - mc.total)} />
        ))}

        <div className={`mc-tail${mc.picking ? ' is-picking' : ''}`}>
          <div className="mc-tail-art">
            {mc.picking ? (
              <ClassPicker
                classes={mc.classList}
                taken={taken}
                edition={edition}
                full={full}
                first={n === 1}
                onPick={mc.addClass}
                onClose={mc.closePicker}
              />
            ) : (
              !full && <MulticlassAddHex onClick={mc.openPicker} label="Ещё класс" />
            )}
          </div>
          <div className="mc-sum" title="Уровень персонажа — сумма уровней классов">
            <span className="mc-sum-eq" aria-hidden="true">=</span>
            <span className="mc-sum-val">
              <b>{mc.total}</b>
              <small>уровень персонажа</small>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

function FigureWithJoin({ fig, index, prev, max }: { fig: StageFigure; index: number; prev?: StageFigure; max: number }) {
  return (
    <>
      {prev && <Join index={index} comets={!!prev.cls.is_caster !== !!fig.cls.is_caster} />}
      <Figure fig={fig} index={index} max={max} />
    </>
  )
}
