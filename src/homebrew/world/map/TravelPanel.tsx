/** Панель «Путешествие»: способ и темп, итог по правилам 5e, ночлеги по дням, сохранённые маршруты. */
import type { HomebrewMapRoute, TravelMode, TravelPace } from '../../../api'
import { fmtKm } from './relief'
import { GenInput } from '../../../tools/generators/genField'
import { DIFFICULT, MODES, PACES, TERRAIN_LABEL, fmtDuration, plural, speedOf, type Plan, type Terrain } from './travel'
import { SEASONS, terrainNote, type DayLog, type Season } from './journey'

export function TravelPanel({
  mode,
  pace,
  name,
  stops,
  plan,
  busy,
  kmPerPx,
  routes,
  routeId,
  season,
  days,
  day,
  onSeason,
  onDay,
  onReroll,
  onMode,
  onPace,
  onName,
  onClear,
  onSave,
  onOpen,
  onDelete,
}: {
  mode: TravelMode
  pace: TravelPace
  name: string
  stops: number
  plan: Plan | null
  busy: boolean
  kmPerPx: number | null
  routes: HomebrewMapRoute[]
  routeId: string | null
  season: Season
  /** дорога по дням: погода, встречи, ночлеги */
  days: DayLog[]
  /** выбранный день — отряд на карте */
  day: number | null
  onSeason: (s: Season) => void
  onDay: (d: number | null) => void
  onReroll: () => void
  onMode: (m: TravelMode) => void
  onPace: (p: TravelPace) => void
  onName: (n: string) => void
  onClear: () => void
  onSave: () => void
  onOpen: (id: string) => void
  onDelete: () => void
}) {
  const { hoursPerDay } = speedOf(mode, pace)
  const miles = (km: number) => Math.round(km / 1.609344)
  const terr = plan ? (Object.entries(plan.byTerrain) as [Terrain, number][]).filter(([, km]) => km >= 0.5).sort((a, b) => b[1] - a[1]) : []
  return (
    // щелчки по панели не должны ставить остановки на карте под ней
    <aside className="wm-travel" aria-label="Путешествие" onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
      <h3>Путешествие</h3>
      <div className="wm-modes" role="radiogroup" aria-label="Как едут">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={mode === m.id}
            className={mode === m.id ? 'is-on' : ''}
            title={m.note}
            onClick={() => onMode(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>
      {mode !== 'ship' && (
        <div className="wm-modes" role="radiogroup" aria-label="Темп">
          {PACES.map((p) => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={pace === p.id}
              className={pace === p.id ? 'is-on' : ''}
              title={p.note}
              onClick={() => onPace(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      <p className="wm-travel-note">
        {mode === 'ship' ? MODES[3].note : `${PACES.find((p) => p.id === pace)!.note}. ${MODES.find((m) => m.id === mode)!.note}`}
      </p>
      {!kmPerPx && <p className="wm-travel-warn">Задайте масштаб в меню «Рельеф» — без него не посчитать дни пути.</p>}
      {stops < 2 ? (
        <p className="wm-travel-note">
          Щёлкайте по карте: откуда, через какие места, куда. Щелчок рядом с меткой — остановка в этом месте. Правая кнопка убирает последнюю остановку.
        </p>
      ) : busy && !plan ? (
        <p className="wm-travel-note">Прокладываю путь…</p>
      ) : plan ? (
        <>
          {plan.broken && <p className="wm-travel-warn">Между некоторыми остановками пути нет (красный пунктир): вода, горы или повозка не проедет.</p>}
          <dl className="wm-travel-sum">
            <dt>Путь</dt>
            <dd>
              {fmtKm(plan.km)}{' '}
              <small>
                ({miles(plan.km)} {plural(miles(plan.km), 'миля', 'мили', 'миль')})
              </small>
            </dd>
            <dt>В пути</dt>
            <dd>
              {fmtDuration(plan.hours, hoursPerDay)}
              {mode !== 'ship' && <small> · по 8 ч в день</small>}
            </dd>
            {plan.fords > 0 && (
              <>
                <dt>Броды</dt>
                <dd>
                  {plan.fords} <small>(+1 ч каждый)</small>
                </dd>
              </>
            )}
            <dt>Припасы</dt>
            <dd>
              {Math.max(1, Math.ceil(plan.days))} {plural(Math.max(1, Math.ceil(plan.days)), 'рацион', 'рациона', 'рационов')}, {plan.water} гал. воды{' '}
              <small>на каждого</small>
            </dd>
          </dl>
          {terr.length > 0 && (
            <ul className="wm-travel-terr">
              {terr.map(([t, km]) => (
                <li key={t} className={DIFFICULT.has(t) ? 'is-hard' : ''} title={DIFFICULT.has(t) ? 'Труднопроходимая местность: вдвое медленнее' : undefined}>
                  {TERRAIN_LABEL[t]} {fmtKm(km)}
                </li>
              ))}
            </ul>
          )}
          {plan.nav.length > 0 && (
            <p className="wm-travel-note">
              Не заблудиться (Мудрость (Выживание)): {plan.nav.map((n) => `${TERRAIN_LABEL[n.terrain]} СЛ ${n.dc}`).join(', ')}. По дороге — без проверки.
            </p>
          )}
          {mode !== 'ship' && (
            <p className="wm-travel-note">
              Больше 8 часов в день — форсированный марш: за каждый лишний час спасбросок Телосложения СЛ 10 + 1 за час сверх восьми, провал — истощение.
            </p>
          )}
          {days.length > 0 && plan.km > 0 && (
            <>
              <div className="wm-travel-head">
                <h4>Дорога по дням</h4>
                <select value={season} onChange={(e) => onSeason(e.target.value as Season)} aria-label="Время года">
                  {SEASONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <button type="button" className="wm-btn" onClick={onReroll} title="Другая погода и встречи">
                  Перебросить
                </button>
              </div>
              <ol className="wm-travel-days">
                {days.slice(0, 60).map((d) => (
                  <li key={d.day} className={day === d.day ? 'is-on' : ''}>
                    <button type="button" onClick={() => onDay(day === d.day ? null : d.day)} title="Показать, где отряд к вечеру">
                      <b>День {d.day}</b> · {terrainNote(d.terrain)} · {fmtKm(d.km)}
                    </button>
                    <div className={`wm-travel-weather is-${d.weather.id}`} title={d.weather.rule || undefined}>
                      {d.weather.label}
                      {d.weather.rule && <small> — {d.weather.rule}</small>}
                    </div>
                    {d.encounter && <div className="wm-travel-enc">Встреча: {d.encounter}</div>}
                    {d.where && <div className="wm-travel-night">Ночь: {d.where}</div>}
                    {d.night && <div className="wm-travel-enc">Ночью: {d.night}</div>}
                  </li>
                ))}
                {days.length > 60 && <li>…и ещё {days.length - 60}</li>}
              </ol>
            </>
          )}
        </>
      ) : null}
      <div className="wm-travel-save">
        <GenInput
          gen="geography-road"
          hint="Название маршрута"
          what="название маршрута"
          value={name}
          maxLength={120}
          aria-label="Название маршрута"
          onValue={onName}
        />
        <button type="button" className="wm-btn" onClick={onSave} disabled={stops < 2} title="Маршрут сохранится с картой; его видите только вы">
          Сохранить
        </button>
      </div>
      <div className="wm-relief-acts">
        {routes.length > 0 && (
          <select value={routeId ?? ''} onChange={(e) => e.target.value && onOpen(e.target.value)} aria-label="Сохранённые маршруты">
            <option value="">Сохранённые маршруты…</option>
            {routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name || 'Без названия'}
              </option>
            ))}
          </select>
        )}
        <button type="button" className="wm-btn" onClick={onClear} disabled={!stops && !routeId}>
          Новый маршрут
        </button>
        {routeId && (
          <button type="button" className="wm-btn wm-danger" onClick={onDelete}>
            Удалить
          </button>
        )}
      </div>
    </aside>
  )
}
