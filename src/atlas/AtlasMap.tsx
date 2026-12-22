/**
 * Интерактивная карта мира: пирамида тайлов (Leaflet, CRS.Simple — координаты
 * меток в пикселях исходной картинки, как у LoreMaps), слои меток, поиск и
 * карточка места: сводка, события хронологии со ссылкой на место и переход
 * к полной статье на всю страницу (AtlasReader).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Magnet, Route, Search, Undo2, X } from 'lucide-react'
import type { AtlasMap as MapData, AtlasMarker } from '../api/atlas'
import { useAtlas, useWorldParams } from './AtlasContext'
import { fmtDays, fmtKm, fmtMiles, labelLevel, routeMiles, scaleBar, styleOf, tierOf } from './mapLayers'
import type { RoutePoint } from './mapLayers'
import { areaLabel, pin, placeName, SNAP_PX, type LayerInfo } from './mapIcons'
import { MapLegend } from './MapLegend'
import { PlaceCard } from './PlaceCard'
import { Button, CloseButton, TextField } from '../ui/kit'

export default function AtlasMap() {
  const { world, map } = useAtlas()
  const { params, set } = useWorldParams()
  const placeId = params.get('place')
  if (!map) return <p className="status-line">Разворачиваем карту…</p>
  return <MapView key={world.world} data={map} placeId={placeId} onSelect={(id) => set({ place: id }, !placeId === !id)} />
}

function MapView({ data, placeId, onSelect }: { data: MapData; placeId: string | null; onSelect: (id: string | null) => void }) {
  const host = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markersRef = useRef(new Map<string, L.Marker>())
  const groupsRef = useRef(new Map<string, L.LayerGroup>())
  const syncRef = useRef<() => void>(() => undefined)
  const selectRef = useRef(onSelect)
  selectRef.current = onSelect
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [query, setQuery] = useState('')
  const [zoom, setZoom] = useState(0)
  // общий план: зум, при котором карта целиком в окне; ступени слоёв считаются от него
  const [fitZoom, setFitZoom] = useState(0)
  const level = zoom - fitZoom

  // маршрут
  const [routing, setRouting] = useState(false)
  const [route, setRoute] = useState<RoutePoint[]>([])
  const [cursor, setCursor] = useState<RoutePoint | null>(null)
  const routingRef = useRef(false)
  routingRef.current = routing
  const addPointRef = useRef<(p: RoutePoint) => void>(() => undefined)
  const routeLayerRef = useRef<L.LayerGroup | null>(null)

  const layers: LayerInfo[] = useMemo(() => {
    const base = data.layers.map((l) => ({ ...l, tier: tierOf(l), style: styleOf(l) }))
    const levels = [...new Set(base.map((l) => labelLevel(l.tier)))].sort((a, b) => a - b)
    return base.map((l) => ({ ...l, labelIdx: levels.indexOf(labelLevel(l.tier)) }))
  }, [data])
  const layerById = useMemo(() => new Map(layers.map((l) => [l.id, l])), [layers])
  const labelLevels = useMemo(() => [...new Set(layers.map((l) => labelLevel(l.tier)))].sort((a, b) => a - b), [layers])
  const colors = useMemo(() => new Map(data.layers.map((l) => [l.id, l.color])), [data])
  const byId = useMemo(() => new Map(data.markers.map((m) => [m.id, m])), [data])
  const selected = placeId ? byId.get(placeId) ?? null : null
  const example = useMemo(() => {
    const main = ['portcapitals', 'capitals', 'metropolis', 'domains'].find((l) => data.markers.some((x) => x.layer === l))
    const m = data.markers.find((x) => x.layer === main) ?? data.markers[0]
    return m ? (m.name_ru && m.name_ru !== m.name ? `${m.name_ru}, ${m.name}` : m.name) : ''
  }, [data])

  const iconFor = useCallback(
    (m: AtlasMarker, sel: boolean) => {
      const l = layerById.get(m.layer)
      return l?.style === 'label' ? areaLabel(placeName(m), m.layer, sel) : pin(colors.get(m.layer) ?? '#c49a3c', sel)
    },
    [layerById, colors],
  )

  // карта создаётся один раз на данные
  useEffect(() => {
    const el = host.current
    if (!el) return
    const img = data.image
    const map = L.map(el, {
      crs: L.CRS.Simple,
      minZoom: 0,
      maxZoom: img.max_zoom + 2,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 90,
      attributionControl: true,
      zoomControl: false,
    })
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'Приблизить', zoomOutTitle: 'Отдалить' }).addTo(map)
    map.attributionControl.setPrefix(false)
    const at = (x: number, y: number) => map.unproject([x, y], img.max_zoom)
    const bounds = L.latLngBounds(at(0, 0), at(img.width, img.height))
    L.tileLayer(img.tiles_url, {
      bounds,
      noWrap: true,
      minZoom: 0,
      maxZoom: img.max_zoom + 2,
      maxNativeZoom: img.max_zoom,
      attribution: img.attribution,
    }).addTo(map)
    map.setMaxBounds(bounds.pad(0.15))
    map.fitBounds(bounds)
    const fit = map.getZoom()
    map.setMinZoom(Math.max(0, fit - 0.5))
    setFitZoom(fit)

    // слои не добавляются на карту сразу: какие видны — решает эффект ниже (ступень зума + скрытые)
    const groups = new Map<string, L.LayerGroup>()
    for (const layer of layers) groups.set(layer.id, L.layerGroup())
    const markers = new Map<string, L.Marker>()
    for (const m of data.markers) {
      const info = layerById.get(m.layer)
      const marker = L.marker(at(m.x, m.y), { icon: iconFor(m, false), title: placeName(m), riseOnHover: true })
      if (info?.style !== 'label') {
        marker.bindTooltip(placeName(m), {
          permanent: true,
          direction: 'top',
          className: `atlas-label is-${m.layer} t${info?.labelIdx ?? 0}`,
        })
      }
      marker.on('click', () => {
        if (routingRef.current) addPointRef.current({ x: m.x, y: m.y, name: placeName(m) })
        else selectRef.current(m.id)
      })
      markers.set(m.id, marker)
    }
    routeLayerRef.current = L.layerGroup().addTo(map)

    const toPx = (ll: L.LatLng) => map.project(ll, img.max_zoom)
    // клик по карте в режиме маршрута: точка, примагниченная к ближайшей видимой метке
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!routingRef.current) return
      let best: { d: number; m: AtlasMarker } | null = null
      for (const m of data.markers) {
        const g = groups.get(m.layer)
        const mk = markers.get(m.id)!
        if (!g || !map.hasLayer(g) || !g.hasLayer(mk)) continue
        const p = map.latLngToContainerPoint(mk.getLatLng())
        const d = p.distanceTo(e.containerPoint)
        if (d <= SNAP_PX && (!best || d < best.d)) best = { d, m }
      }
      if (best) addPointRef.current({ x: best.m.x, y: best.m.y, name: placeName(best.m) })
      else {
        const p = toPx(e.latlng)
        addPointRef.current({ x: p.x, y: p.y })
      }
    })
    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      if (!routingRef.current) return
      const p = toPx(e.latlng)
      setCursor({ x: p.x, y: p.y })
    })
    map.on('mouseout', () => setCursor(null))

    const syncZoom = () => setZoom(map.getZoom())
    map.on('zoomend', syncZoom)
    // метки за краем экрана не держим в DOM: на сдвиге/зуме пересобираем видимые
    map.on('moveend', () => syncRef.current())
    syncZoom()
    mapRef.current = map
    markersRef.current = markers
    groupsRef.current = groups
    const ro = new ResizeObserver(() => map.invalidateSize())
    ro.observe(el)
    return () => {
      ro.disconnect()
      map.remove()
      mapRef.current = null
    }
    // iconFor/layers/layerById выводятся из data — карта пересоздаётся только при смене данных
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  // видимость: слой не скрыт и дорос до своей ступени (слой выбранного места — всегда); в DOM — только метки
  // в пределах экрана с запасом: так на карте Кринна вблизи десятки элементов, а не 845
  syncRef.current = () => {
    const map = mapRef.current
    if (!map) return
    const view = map.getBounds().pad(0.35)
    const lvl = map.getZoom() - fitZoom
    for (const [id, g] of groupsRef.current) {
      const info = layerById.get(id)
      const show = !hidden.has(id) && (lvl >= (info?.tier ?? 0) - 0.01 || selected?.layer === id)
      if (show && !map.hasLayer(g)) g.addTo(map)
      else if (!show && map.hasLayer(g)) g.removeFrom(map)
    }
    for (const m of data.markers) {
      const marker = markersRef.current.get(m.id)
      const g = groupsRef.current.get(m.layer)
      if (!marker || !g) continue
      const want = map.hasLayer(g) && (m.id === selected?.id || view.contains(marker.getLatLng()))
      if (want && !g.hasLayer(marker)) g.addLayer(marker)
      else if (!want && g.hasLayer(marker)) g.removeLayer(marker)
    }
  }
  useEffect(() => syncRef.current(), [hidden, level, layerById, selected, fitZoom])

  // выбранная метка: крупный значок и перелёт на ступень, где виден её слой
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selected) return
    const marker = markersRef.current.get(selected.id)
    if (!marker) return
    marker.setIcon(iconFor(selected, true))
    marker.setZIndexOffset(1000)
    if (hidden.has(selected.layer)) setHidden((h) => new Set([...h].filter((x) => x !== selected.layer)))
    const tier = layerById.get(selected.layer)?.tier ?? 0
    map.flyTo(marker.getLatLng(), Math.max(map.getZoom(), fitZoom + tier + 0.5), { duration: 0.8 })
    return () => {
      marker.setIcon(iconFor(selected, false))
      marker.setZIndexOffset(0)
    }
    // hidden/fitZoom намеренно не в зависимостях: перелёт — только при смене места
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, iconFor])

  // маршрут на карте: линия, точки, «резинка» до курсора
  addPointRef.current = (p: RoutePoint) => setRoute((r) => [...r, p])
  useEffect(() => {
    const map = mapRef.current
    const g = routeLayerRef.current
    if (!map || !g) return
    g.clearLayers()
    const at = (p: RoutePoint) => map.unproject([p.x, p.y], data.image.max_zoom)
    if (route.length > 1) L.polyline(route.map(at), { className: 'atlas-route-line', interactive: false }).addTo(g)
    if (routing && cursor && route.length) {
      L.polyline([at(route[route.length - 1]), at(cursor)], { className: 'atlas-route-rubber', interactive: false }).addTo(g)
    }
    route.forEach((p, i) =>
      L.circleMarker(at(p), { radius: i === 0 ? 6 : 5, className: `atlas-route-dot${i === 0 ? ' is-start' : ''}`, interactive: false }).addTo(g),
    )
  }, [route, cursor, routing, data])

  useEffect(() => {
    host.current?.classList.toggle('is-routing', routing)
    if (!routing) setCursor(null)
  }, [routing])

  const mpp = data.image.meters_per_pixel ?? 0
  const legs = useMemo(() => routeMiles(route, mpp), [route, mpp])
  const total = legs.reduce((a, b) => a + b, 0)
  const toCursor = routing && cursor && route.length ? routeMiles([route[route.length - 1], cursor], mpp)[0] : null

  // линейка масштаба
  const metersPerScreenPx = mpp * 2 ** (data.image.max_zoom - zoom)
  const scale = scaleBar(metersPerScreenPx)

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return data.markers
      .filter((m) => m.name.toLowerCase().includes(q) || (m.name_ru ?? '').toLowerCase().includes(q))
      .slice(0, 12)
  }, [query, data])

  const labelClass = labelLevels
    .map((lv, i) => (level >= lv - 0.01 ? `show-t${i}` : ''))
    .filter(Boolean)
    .join(' ')
  const toggle = (id: string) =>
    setHidden((h) => {
      const n = new Set(h)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  return (
    <div className="atlas-map-wrap">
      <MapLegend layers={layers} level={level} hidden={hidden} onToggle={toggle} />
      <div className="atlas-map-shell" data-tour="atlas-map">
        <div ref={host} className={`atlas-map ${labelClass}${level < 0.5 ? ' is-far' : level < 1.5 ? ' is-mid' : ''}`} />

        <div className="atlas-map-panel">
          <TextField
            className="atlas-search"
            size="sm"
            icon={<Search aria-hidden="true" />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={example ? `Найти место: ${example}…` : 'Найти место…'}
            aria-label="Найти место"
            end={query && <CloseButton size="sm" label="Очистить" onClick={() => setQuery('')} />}
          />
          {results.length > 0 && (
            <ul className="atlas-results">
              {results.map((m) => (
                <li key={m.id}>
                  <button type="button" className="ui-menu-item" onClick={() => { onSelect(m.id); setQuery('') }}>
                    <span className="atlas-dot" style={{ background: colors.get(m.layer) }} />
                    {placeName(m)}
                    {m.name_ru && <small>{m.name}</small>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {mpp > 0 && <div className="atlas-map-tools">
          {routing && (
            <section className="atlas-route" aria-label="Маршрут">
              <header>
                <Route aria-hidden="true" />
                <strong>Маршрут</strong>
                <span className="atlas-route-hint"><Magnet aria-hidden="true" /> точки липнут к меткам</span>
              </header>
              {route.length === 0 ? (
                <p className="atlas-muted">Щёлкайте по карте или по меткам — отрезки сложатся в путь.</p>
              ) : (
                <ol>
                  {route.map((p, i) => (
                    <li key={i}>
                      <span className="atlas-route-n">{i + 1}</span>
                      <span className="atlas-route-name">{p.name ?? 'Точка на карте'}</span>
                      {i > 0 && <span className="atlas-route-leg">+{fmtMiles(legs[i - 1])}</span>}
                    </li>
                  ))}
                </ol>
              )}
              {route.length > 1 && (
                <div className="atlas-route-total">
                  <b>{fmtMiles(total)}</b>
                  <span>{fmtKm(total)} · ≈ {fmtDays(total)}</span>
                </div>
              )}
              {toCursor !== null && <div className="atlas-route-cursor">до курсора: {fmtMiles(toCursor)} · {fmtKm(toCursor)}</div>}
              <footer>
                <Button size="sm" disabled={!route.length} onClick={() => setRoute((r) => r.slice(0, -1))}>
                  <Undo2 aria-hidden="true" /> Отменить
                </Button>
                <Button size="sm" disabled={!route.length} onClick={() => setRoute([])}>
                  Сбросить
                </Button>
              </footer>
            </section>
          )}
          <div className="atlas-tools-row">
            <Button
              variant="frame"
              className="atlas-route-btn"
              on={routing}
              data-tour="atlas-route"
              onClick={() => setRouting((r) => !r)}
              title={routing ? 'Закончить маршрут' : 'Проложить маршрут и измерить расстояние'}
            >
              {routing ? <X aria-hidden="true" /> : <Route aria-hidden="true" />}
              {routing ? 'Готово' : 'Маршрут'}
            </Button>
            <div className="atlas-scale" title="Масштаб">
              <span className="atlas-scale-bar" style={{ width: `${Math.round(scale.px)}px` }} />
              <span className="atlas-scale-label">{fmtMiles(scale.miles)} · {fmtKm(scale.miles)}</span>
            </div>
          </div>
        </div>}

        {selected && (
          <PlaceCard
            key={selected.id}
            place={selected}
            color={colors.get(selected.layer)}
            layerName={data.layers.find((l) => l.id === selected.layer)?.name_ru ?? ''}
            onClose={() => onSelect(null)}
            onFocus={() => {
              const m = markersRef.current.get(selected.id)
              const tier = layerById.get(selected.layer)?.tier ?? 0
              if (m) mapRef.current?.flyTo(m.getLatLng(), Math.max(fitZoom + tier + 1, mapRef.current.getZoom()), { duration: 0.6 })
            }}
          />
        )}
      </div>
    </div>
  )
}
