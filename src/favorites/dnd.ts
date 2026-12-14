/**
 * Перетаскивание в избранном (родной HTML drag and drop): записи и папки. Что тащат — в модуле,
 * а не в dataTransfer: во время dragover браузер его не отдаёт, а решать «можно ли сюда» надо сразу.
 *
 * Запись, брошенная на папку, переезжает туда из папки, откуда её взяли (с Alt/Ctrl — копируется);
 * из «Всего избранного» — просто кладётся. На «Всё избранное» — вынимается из папки. Папка, брошенная
 * на середину другой, ложится внутрь, на верхний или нижний край — встаёт рядом.
 */
import { useState, useSyncExternalStore } from 'react'
import type { DragEvent } from 'react'
import { planMove, type Place } from './folders'
import { moveCollection, moveFavorite, useFavorites, type Favorite } from './store'

export type Drag = { type: 'item'; fav: Favorite; from: string | null } | { type: 'folder'; id: string }

let current: Drag | null = null
const listeners = new Set<() => void>()
const set = (d: Drag | null) => {
  current = d
  listeners.forEach((l) => l())
}

/** Идёт ли перетаскивание — чтобы подсветить, куда можно бросить */
export function useDragging(): Drag | null {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => current,
    () => null,
  )
}

/** Свойства для того, что тащат */
export function dragSource(drag: Drag, label: string) {
  return {
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.stopPropagation()
      e.dataTransfer.effectAllowed = 'copyMove'
      // без данных Firefox не начинает перетаскивание
      e.dataTransfer.setData('text/plain', label)
      set(drag)
    },
    onDragEnd: () => set(null),
  }
}

const copying = (e: DragEvent) => e.altKey || e.ctrlKey || e.metaKey

/**
 * Куда можно бросить: папка target (null — «Всё избранное», корень). reorder — у строк дерева
 * края означают «рядом», середина — «внутрь».
 */
export function useDropTarget(target: string | null, reorder = false) {
  const { collections } = useFavorites()
  const [place, setPlace] = useState<Place | null>(null)

  const placeFor = (e: DragEvent, d: Drag): Place | null => {
    if (d.type === 'item') return target === d.from || (target === null && d.from === null) ? null : 'in'
    let p: Place = 'in'
    if (reorder && target) {
      const r = e.currentTarget.getBoundingClientRect()
      const y = (e.clientY - r.top) / r.height
      p = y < 0.28 ? 'before' : y > 0.72 ? 'after' : 'in'
    }
    if (target === d.id) return null
    return planMove(collections, d.id, target, p) ? p : null
  }

  const props = {
    onDragOver: (e: DragEvent) => {
      const d = current
      const p = d && placeFor(e, d)
      if (!d || !p) return setPlace(null)
      e.preventDefault()
      e.stopPropagation()
      e.dataTransfer.dropEffect = d.type === 'item' && (copying(e) || !d.from) ? 'copy' : 'move'
      if (p !== place) setPlace(p)
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPlace(null)
    },
    onDrop: (e: DragEvent) => {
      const d = current
      const p = d && placeFor(e, d)
      setPlace(null)
      set(null)
      if (!d || !p) return
      e.preventDefault()
      e.stopPropagation()
      if (d.type === 'folder') void moveCollection(d.id, target, p)
      else void moveFavorite(d.fav, d.from, target, copying(e))
    },
  }
  return { place, props, dropClass: place ? ` is-drop-${place}` : '' }
}
