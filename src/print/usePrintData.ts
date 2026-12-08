/**
 * Данные для печати: документ героя, вычисленный лист и каталоги для подписей.
 * В отличие от экрана, здесь важно знать, что загружено ВСЁ (печать стартует
 * сама), поэтому каталоги грузятся одним обещанием, а не хуками по отдельности.
 * Чужой лист «по ссылке» открывается без входа — запросы с необязательным токеном.
 */
import { useEffect, useMemo, useState } from 'react'
import {
  fetchAll,
  getCharacter,
  getEngineCatalog,
  getEngineDictionaries,
  getSheet,
  type Background,
  type EngineDictionaries,
  type Feat,
  type GameClass,
  type Race,
  type Spell,
  type Subclass,
  type Subrace,
} from '../api'
import { buildSheetView } from '../characters/sheetView'
import { makeNames, type NameLists } from '../characters/useNames'
import type { Character, Sheet, SheetView, SpellKnown } from '../types/character'
import { spellLookup } from './spellCards'

export interface PrintData {
  character: Character
  sheet: Sheet
  view: SheetView
  feats: Feat[]
  lookup: (sp: SpellKnown) => Spell | null
}

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: PrintData }

/** Обе редакции каталога без повторов; ошибка каталога — пустой список, а не сломанная печать */
async function both<T extends { id: string }>(resource: string, enabled = true): Promise<T[]> {
  if (!enabled) return []
  const lists = await Promise.all(
    (['2024', '2014'] as const).map((edition) => fetchAll<T>(resource, { edition }).catch(() => [] as T[])),
  )
  const seen = new Set<string>()
  return lists.flat().filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)))
}

interface Loaded {
  character: Character
  sheet: Sheet
  lists: NameLists
  spells: Spell[]
  dict: EngineDictionaries | null
  labels: Record<string, string>
}

async function load(id: string, withSpells: boolean): Promise<Loaded> {
  const [character, sheet] = await Promise.all([getCharacter(id), getSheet(id)])
  const [races, subraces, backgrounds, classes, subclasses, feats, spells, dict, catalog] = await Promise.all([
    both<Race>('races', !!character.race_id),
    both<Subrace>('subraces', !!character.subrace_id),
    both<Background>('backgrounds', !!character.background_id),
    both<GameClass>('classes'),
    both<Subclass>('subclasses', character.classes.some((c) => c.subclass_id)),
    both<Feat>('feats', character.feat_ids.length > 0),
    both<Spell>('spells', withSpells),
    getEngineDictionaries().catch(() => null),
    getEngineCatalog(character.id).catch(() => null),
  ])
  return {
    character,
    sheet,
    lists: { races, subraces, backgrounds, classes, subclasses, feats },
    spells,
    dict: catalog?.dictionaries ?? dict,
    labels: catalog?.labels ?? {},
  }
}

export function usePrintData(id: string | undefined, withSpells = true): State {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let alive = true
    setLoaded(null)
    setError(null)
    load(id, withSpells)
      .then((l) => alive && setLoaded(l))
      .catch((e: unknown) => {
        if (!alive) return
        const msg = e instanceof Error ? e.message : String(e)
        setError(/not found|404/i.test(msg) ? 'Лист не найден или закрыт владельцем' : msg)
      })
    return () => {
      alive = false
    }
  }, [id, withSpells])

  return useMemo<State>(() => {
    if (error) return { status: 'error', message: error }
    if (!loaded) return { status: 'loading' }
    const { character, sheet, lists, spells, dict, labels } = loaded
    const names = makeNames(lists, character.edition ?? '2014')
    return {
      status: 'ready',
      data: {
        character,
        sheet,
        view: buildSheetView(character, sheet, names, dict, labels),
        feats: lists.feats,
        lookup: spellLookup(spells, character.edition ?? '2014'),
      },
    }
  }, [loaded, error])
}

/**
 * Документ печати: светлый фон страницы на время маршрута и автозапуск печати
 * (`?auto=1`), когда всё отрисовано и шрифты готовы.
 */
export function usePrintDocument(ready: boolean, auto: boolean, title: string | null) {
  useEffect(() => {
    const root = document.documentElement
    root.classList.add('print-doc')
    return () => root.classList.remove('print-doc')
  }, [])

  useEffect(() => {
    if (!title) return
    const before = document.title
    // имя файла при «Сохранить как PDF» берётся из заголовка
    document.title = title
    return () => {
      document.title = before
    }
  }, [title])

  useEffect(() => {
    if (!ready || !auto) return
    let alive = true
    const go = async () => {
      if (document.fonts?.ready) await document.fonts.ready
      await new Promise((r) => setTimeout(r, 300))
      if (alive) window.print()
    }
    void go()
    return () => {
      alive = false
    }
  }, [ready, auto])
}
