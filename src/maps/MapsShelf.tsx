/**
 * Раздел «Карты» колонки мастера: поиск и строки боевых карт. Нажатие кладёт
 * карту на стол, карандаш открывает редактор, «+» создаёт новую.
 */
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { FileInput, Map as MapIcon, PenLine, Plus, Search, Trash2, Upload, X } from 'lucide-react'
import { ApiError, uploadMedia } from '../api'
import { Img } from '../media'
import { useRoom } from '../rooms/RoomProvider'
import { activateMap, createMap, deleteMap, importUvtt, listMaps, patchMap } from './api'
import { SceneEditor } from '../scene-editor/SceneEditor'
import { blankMap, blankSceneMap } from './newMaps'
import type { BattleMap } from './types'

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Не получилось')

const sizeOf = (f: File) =>
  new Promise<{ w: number; h: number }>((ok, fail) => {
    const url = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => {
      ok({ w: img.naturalWidth, h: img.naturalHeight })
      URL.revokeObjectURL(url)
    }
    img.onerror = () => fail(new Error('Картинка не читается'))
    img.src = url
  })

export function MapsShelf() {
  const { roomId, data } = useRoom()
  const [items, setItems] = useState<BattleMap[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [q, setQ] = useState('')
  const active = data?.room.active_map_id ?? data?.activeMap?.id ?? null

  const reload = useCallback(
    () =>
      listMaps(roomId).then(setItems, (e) => {
        if (!(e instanceof ApiError && (e.status === 404 || e.status === 405))) setError(errText(e))
        setItems([])
      }),
    [roomId],
  )
  useEffect(() => {
    void reload()
  }, [reload])

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      await reload()
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }
  const create = (fn: () => Promise<BattleMap>) => {
    setAdding(false)
    void act(async () => setEditing((await fn()).id))
  }
  const needle = q.trim().toLowerCase()
  const shown = (items ?? []).filter((m) => !needle || m.name.toLowerCase().includes(needle))

  return (
    <div className="tp-maps" data-tour="maps-shelf">
      <div className="tp-names-head">
        <label className="tp-search">
          <Search aria-hidden="true" />
          <input type="search" value={q} placeholder="Найти карту" onChange={(e) => setQ(e.target.value)} aria-label="Найти карту" />
          {q && (
            <button type="button" onClick={() => setQ('')} aria-label="Очистить">
              <X aria-hidden="true" />
            </button>
          )}
        </label>
        <button
          type="button"
          className={`tp-iconbtn${adding ? ' is-on' : ''}`}
          aria-expanded={adding}
          onClick={() => setAdding((v) => !v)}
          aria-label="Новая карта"
          title="Новая карта"
          data-tour="map-blank"
        >
          <Plus aria-hidden="true" />
        </button>
      </div>
      {adding && (
        <ul className="tp-list">
          <li>
            <label className="tp-row">
              <Upload aria-hidden="true" /> Из картинки
              <input
                type="file"
                accept="image/*"
                hidden
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (!f) return
                  create(async () => {
                    const [{ url }, size] = await Promise.all([uploadMedia(f), sizeOf(f)])
                    return createMap(roomId, blankMap(f.name.replace(/\.[^.]+$/, '') || 'Карта', { url, ...size }))
                  })
                }}
              />
            </label>
          </li>
          <li>
            <button type="button" className="tp-row" disabled={busy} onClick={() => create(async () => createMap(roomId, await blankSceneMap('Пустая карта')))}>
              <MapIcon aria-hidden="true" /> Пустая
            </button>
          </li>
          <li>
            <label className="tp-row" data-tour="map-import" title="Universal VTT из Dungeondraft, DungeonFog и других: картинка, стены, двери и свет">
              <FileInput aria-hidden="true" /> Импорт .dd2vtt
              <input
                type="file"
                accept=".dd2vtt,.uvtt,.df2vtt,application/json"
                hidden
                disabled={busy}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) create(() => importUvtt(roomId, f))
                }}
              />
            </label>
          </li>
        </ul>
      )}
      <ul className="tp-list">
        {shown.map((m) => {
          const bg = m.layers?.find((l) => l.kind === 'background')?.image_url
          const on = m.id === active
          return (
            <li key={m.id}>
              <div className={`tp-row tp-map${on ? ' is-on' : ''}`}>
                <button
                  type="button"
                  className="tp-map-main"
                  disabled={busy}
                  data-tour="map-to-table"
                  title={on ? 'Убрать со стола' : 'На стол'}
                  onClick={() =>
                    void act(() => (on ? patchMap(roomId, m.id, { revealed: false, revision: m.revision } as Partial<BattleMap>) : activateMap(roomId, m.id)))
                  }
                >
                  <span className="tp-thumb">{bg ? <Img src={bg} alt="" loading="lazy" draggable={false} /> : <MapIcon aria-hidden="true" />}</span>
                  <span className="tp-map-name">{m.name}</span>
                </button>
                <button
                  type="button"
                  className="tp-iconbtn"
                  aria-label={`Редактор: ${m.name}`}
                  title="Редактор"
                  data-tour="map-edit"
                  onClick={() => setEditing(m.id)}
                >
                  <PenLine aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="tp-iconbtn is-danger"
                  aria-label={`Удалить: ${m.name}`}
                  title="Удалить"
                  disabled={busy}
                  onClick={() => confirm(`Удалить карту «${m.name}»?`) && void act(() => deleteMap(roomId, m.id))}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {items && items.length === 0 && !adding && <p className="tp-empty">Карт пока нет</p>}
      {items && items.length > 0 && shown.length === 0 && <p className="tp-empty">Ничего не нашли</p>}
      {error && <p className="tb-err">{error}</p>}
      {editing &&
        createPortal(
          <SceneEditor
            mapId={editing}
            onClose={() => {
              setEditing(null)
              void reload()
            }}
          />,
          document.body,
        )}
    </div>
  )
}
