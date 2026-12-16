/**
 * Состояние мультикласса на странице класса: уровень основного класса и
 * добавленные классы (уровень, подкласс). Живёт в адресе (?mc=…), чтобы сборку
 * можно было отправить ссылкой и чтобы «назад» со страницы заклинания
 * возвращал к ней. Данные добавленных классов подгружаются и кэшируются.
 *
 * Формат: mc=<уровень основного>~<id класса>.<уровень>.<id подкласса>~…
 *         mco=alt — уровни идут поочерёдно (по умолчанию — подряд).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { getClasses, getOne, getSubList } from '../api'
import type { GameClass, Subclass } from '../api'
import { shownEdition, type Edition } from '../editions/edition'
import { isHtmlDescription, parseFeatureEntries, type FeatureEntry } from '../classArticleHtml'
import { parseProgression, type ClassProgression, type LevelOrder } from './progression'
import { MAX_CHARACTER_LEVEL } from './rules'
import { systemPrefersReducedMotion } from '../settings/motion'

export interface ExtraSlot {
  classId: string
  level: number
  subId: string | null
}

export interface LoadedClass {
  cls: GameClass
  subs: Subclass[]
  features: FeatureEntry[]
  progression: ClassProgression | null
}

type VTDocument = Document & {
  startViewTransition?: (cb: () => void) => { finished: Promise<void> }
}

/** Смена раскладки сцены — через view-transition: портреты переезжают, а не прыгают. */
export function withStageTransition(fn: () => void) {
  const doc = document as VTDocument
  const reduce =
    document.documentElement.hasAttribute('data-reduce-motion') ||
    systemPrefersReducedMotion()
  if (!doc.startViewTransition || reduce) {
    fn()
    return
  }
  document.documentElement.dataset.mcMorph = '1'
  const t = doc.startViewTransition(() => flushSync(fn))
  const done = () => delete document.documentElement.dataset.mcMorph
  t.finished.then(done, done)
}

const clampLevel = (n: number) => Math.max(1, Math.min(MAX_CHARACTER_LEVEL, Math.round(n) || 1))

function parseMc(raw: string | null): { primary: number; extras: ExtraSlot[] } | null {
  if (!raw) return null
  const [head, ...rest] = raw.split('~')
  const extras: ExtraSlot[] = []
  for (const part of rest) {
    const [classId, lvl, subId] = part.split('.')
    if (!classId || extras.some((e) => e.classId === classId)) continue
    extras.push({ classId, level: clampLevel(Number(lvl)), subId: subId || null })
  }
  return { primary: clampLevel(Number(head)), extras }
}

function formatMc(primary: number, extras: ExtraSlot[]): string {
  return [String(primary), ...extras.map((e) => `${e.classId}.${e.level}.${e.subId ?? ''}`)].join('~')
}

/** Данные класса для мультикласса: объект, подклассы его редакции, умения и таблица развития. */
export function loadClass(cls: GameClass, subs: Subclass[]): LoadedClass {
  const html = cls.description && isHtmlDescription(cls.description) ? cls.description : null
  return {
    cls,
    subs,
    features: html ? parseFeatureEntries(html) : [],
    progression: parseProgression(html),
  }
}

export type ClassListItem = Pick<GameClass, 'id' | 'class_name' | 'is_caster' | 'hit_dice' | 'image_gallery' | 'editions'>

let classListCache: ClassListItem[] | null = null
const loadedCache = new Map<string, LoadedClass>()

export function useMulticlass(primaryId: string | undefined, edition: Edition, enabled: boolean) {
  const [params, setParams] = useSearchParams()
  const initial = useMemo(() => (enabled ? parseMc(params.get('mc')) : null), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [primaryLevel, setPrimaryLevelState] = useState(initial?.primary ?? 3)
  const [extras, setExtras] = useState<ExtraSlot[]>(initial?.extras ?? [])
  const [order, setOrderState] = useState<LevelOrder>(params.get('mco') === 'alt' ? 'alternate' : 'sequential')
  const [picking, setPicking] = useState(false)

  // другой класс — другая сборка (переход между классами в одной оболочке каталога)
  const lastPrimary = useRef(primaryId)
  useEffect(() => {
    if (lastPrimary.current === primaryId) return
    lastPrimary.current = primaryId
    const next = parseMc(new URLSearchParams(window.location.search).get('mc'))
    setPrimaryLevelState(next?.primary ?? 3)
    setExtras(next?.extras ?? [])
    setPicking(false)
  }, [primaryId])

  // состояние → адрес (replace: шаги счётчика не должны засорять историю)
  const active = extras.length > 0
  useEffect(() => {
    if (!enabled) return
    const want = active ? formatMc(primaryLevel, extras) : null
    const wantOrder = active && order === 'alternate' ? 'alt' : null
    const now = new URLSearchParams(window.location.search)
    if ((now.get('mc') ?? null) === want && (now.get('mco') ?? null) === wantOrder) return
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (want) p.set('mc', want)
        else p.delete('mc')
        if (wantOrder) p.set('mco', wantOrder)
        else p.delete('mco')
        return p
      },
      { replace: true, preventScrollReset: true },
    )
  }, [enabled, active, primaryLevel, extras, order, setParams])

  // список классов для выбора — один раз за сессию (он тяжёлый: в нём описания)
  const [classList, setClassList] = useState<ClassListItem[]>(classListCache ?? [])
  useEffect(() => {
    if (!enabled || (!picking && !active) || classListCache) return
    let alive = true
    getClasses()
      .then((list) => {
        classListCache = list.map((c) => ({
          id: c.id,
          class_name: c.class_name,
          is_caster: c.is_caster,
          hit_dice: c.hit_dice,
          image_gallery: c.image_gallery,
          editions: c.editions,
        }))
        if (alive) setClassList(classListCache)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [enabled, picking, active])

  // данные добавленных классов
  const [loaded, setLoaded] = useState<Record<string, LoadedClass>>(() =>
    Object.fromEntries(extras.flatMap((e) => (loadedCache.has(e.classId) ? [[e.classId, loadedCache.get(e.classId)!]] : []))),
  )
  const inflight = useRef(new Set<string>())
  useEffect(() => {
    for (const { classId } of extras) {
      if (loaded[classId] || inflight.current.has(classId)) continue
      const hit = loadedCache.get(classId)
      if (hit) {
        setLoaded((prev) => ({ ...prev, [classId]: hit }))
        continue
      }
      inflight.current.add(classId)
      getOne<GameClass>('classes', classId)
        .then((cls) =>
          getSubList<Subclass>('classes', classId, 'subclasses', shownEdition(cls.editions, edition)).then((subs) =>
            loadClass(cls, subs),
          ),
        )
        .then((data) => {
          loadedCache.set(classId, data)
          setLoaded((prev) => ({ ...prev, [classId]: data }))
        })
        .catch(() => {})
        .finally(() => inflight.current.delete(classId))
    }
  }, [extras, loaded, edition])

  const total = primaryLevel + extras.reduce((n, e) => n + e.level, 0)

  const setPrimaryLevel = useCallback(
    (n: number) =>
      setPrimaryLevelState((cur) => {
        const others = total - cur
        return Math.max(1, Math.min(MAX_CHARACTER_LEVEL - others, n))
      }),
    [total],
  )
  const setLevel = useCallback(
    (classId: string, n: number) =>
      setExtras((prev) => {
        const others = primaryLevel + prev.reduce((s, e) => s + (e.classId === classId ? 0 : e.level), 0)
        const level = Math.max(1, Math.min(MAX_CHARACTER_LEVEL - others, n))
        return prev.map((e) => (e.classId === classId ? { ...e, level } : e))
      }),
    [primaryLevel],
  )
  const setSub = useCallback(
    (classId: string, subId: string | null) =>
      setExtras((prev) => prev.map((e) => (e.classId === classId ? { ...e, subId } : e))),
    [],
  )
  const openPicker = useCallback(() => withStageTransition(() => setPicking(true)), [])
  const closePicker = useCallback(() => withStageTransition(() => setPicking(false)), [])
  const addClass = useCallback(
    (classId: string) =>
      withStageTransition(() => {
        setPicking(false)
        setExtras((prev) => {
          if (prev.some((e) => e.classId === classId)) return prev
          const used = primaryLevel + prev.reduce((s, e) => s + e.level, 0)
          if (used >= MAX_CHARACTER_LEVEL) return prev
          return [...prev, { classId, level: 1, subId: null }]
        })
      }),
    [primaryLevel],
  )
  const removeClass = useCallback(
    (classId: string) => withStageTransition(() => setExtras((prev) => prev.filter((e) => e.classId !== classId))),
    [],
  )
  const setOrder = useCallback((o: LevelOrder) => setOrderState(o), [])

  return {
    /** сцена мультикласса развёрнута (есть второй класс или открыт выбор) */
    staged: active || picking,
    active,
    picking,
    primaryLevel,
    extras,
    order,
    total,
    classList,
    loaded,
    setPrimaryLevel,
    setLevel,
    setSub,
    openPicker,
    closePicker,
    addClass,
    removeClass,
    setOrder,
  }
}

export type MulticlassState = ReturnType<typeof useMulticlass>
