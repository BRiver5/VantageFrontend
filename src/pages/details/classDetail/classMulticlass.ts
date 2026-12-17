/**
 * Мультикласс на детали класса: фигуры сцены в шапке (основной класс и добавленные) и классы
 * общей доски ниже. Состояние мультикласса — в multiclass/useMulticlass.
 */
import { useMemo } from 'react'
import type { GameClass, Subclass } from '../../../api'
import { resolveSubclassSectionHtml, parseFeatureEntries } from '../../../classArticleHtml'
import { shownEdition, type Edition } from '../../../editions/edition'
import { loadClass, type LoadedClass, type MulticlassState } from '../../../multiclass/useMulticlass'
import type { StageFigure } from '../../../multiclass/MulticlassStage'
import type { BoardClass } from '../../../multiclass/MulticlassBoard'

function boardClass(key: string, data: LoadedClass, level: number, sub: Subclass | null, ed: Edition): BoardClass {
  const subHtml = sub ? resolveSubclassSectionHtml(sub.description, sub.subclass_name, data.cls.description) : null
  return {
    key,
    cls: data.cls,
    name: data.cls.class_name,
    edition: ed,
    hitDie: data.cls.hit_dice,
    isCaster: !!data.cls.is_caster,
    subclassIsCaster: !!sub?.is_caster,
    subclassName: sub?.subclass_name ?? null,
    level,
    progression: data.progression,
    classFeatures: data.features,
    subFeatures: subHtml ? parseFeatureEntries(subHtml) : [],
  }
}

/** Классы общей доски; null — мультикласс выключен или какой-то класс ещё грузится. */
export function useBoardClasses(
  c: GameClass | null | undefined,
  subclasses: Subclass[],
  mc: MulticlassState,
  selectedSub: Subclass | null,
  edition: Edition,
): BoardClass[] | null {
  const primaryLoaded = useMemo(() => (c ? loadClass(c, subclasses) : null), [c, subclasses])
  return useMemo<BoardClass[] | null>(() => {
    if (!primaryLoaded || !mc.active) return null
    const list = [boardClass('p', primaryLoaded, mc.primaryLevel, selectedSub, edition)]
    for (const [i, e] of mc.extras.entries()) {
      const data = mc.loaded[e.classId]
      // пока хоть один класс грузится — доску не собираем, иначе цвета и строки «прыгают»
      if (!data) return null
      const sub = data.subs.find((s) => s.id === e.subId) ?? null
      list.push(boardClass(`c${i + 1}`, data, e.level, sub, shownEdition(data.cls.editions, edition)))
    }
    return list
  }, [primaryLoaded, mc.active, mc.primaryLevel, mc.extras, mc.loaded, selectedSub, edition])
}

/** Фигуры сцены мультикласса в шапке: основной класс, затем добавленные (ещё не загруженные — по списку классов). */
export function stageFigures(
  c: GameClass,
  subclasses: Subclass[],
  selectedSub: Subclass | null,
  mc: MulticlassState,
  setPrimarySub: (nextId: string | null) => void,
): StageFigure[] {
  return [
    {
      key: 'primary',
      cls: c,
      subs: subclasses,
      sub: selectedSub,
      level: mc.primaryLevel,
      onLevel: mc.setPrimaryLevel,
      onSub: setPrimarySub,
    },
    ...mc.extras.flatMap((e): StageFigure[] => {
      const data = mc.loaded[e.classId]
      const cls = data?.cls ?? mc.classList.find((x) => x.id === e.classId)
      if (!cls) return []
      return [
        {
          key: e.classId,
          cls,
          subs: data?.subs ?? [],
          sub: data?.subs.find((s) => s.id === e.subId) ?? null,
          level: e.level,
          pending: !data,
          onLevel: (n) => mc.setLevel(e.classId, n),
          onSub: (id) => mc.setSub(e.classId, id),
          onRemove: () => mc.removeClass(e.classId),
        },
      ]
    }),
  ]
}
