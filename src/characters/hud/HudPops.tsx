/** Всплывающее из шапки экрана героя (выборы, события, броски, привал) и меню за шевроном. */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Coffee, Dices, Expand, Home, Library, ListChecks, Moon, Users } from 'lucide-react'
import type { StageEngine } from '../HeroStage'
import type { HudControls, Pop } from './hudTypes'
import { CloseButton } from '../../ui/kit'

/** Окно из круглой кнопки шапки; закрывается подложкой */
export function HudPop({
  pop,
  setPop,
  controls,
  stage,
  rollLog,
  rollCount,
}: {
  pop: Exclude<Pop, null>
  setPop: (p: Pop) => void
  controls?: HudControls
  stage?: StageEngine
  rollLog: ReactNode
  rollCount: number
}) {
  const extra = controls?.extra
  const busy = !!stage?.busy
  const noticeCount = controls?.notices.length ?? 0
  const decisionCount = controls?.decisionCount ?? 0
  return (
    <>
      <button type="button" className="hud-scrim" aria-label="Закрыть" onClick={() => setPop(null)} />
      <div className={`hud-pop hud-pop--${pop}`} data-skin="site" role="dialog">
        {pop === 'decisions' && (
          <>
            <h3 className="hud-pop-title">
              <ListChecks aria-hidden="true" /> Нужно решить
            </h3>
            {decisionCount > 0 ? controls?.decisions : <p className="hud-pop-empty">Все выборы сделаны. Когда умение потребует решения, оно появится здесь.</p>}
          </>
        )}
        {pop === 'notices' && (
          <>
            <h3 className="hud-pop-title">
              <Bell aria-hidden="true" /> События
            </h3>
            {noticeCount > 0 ? controls?.notices : <p className="hud-pop-empty">Пока тихо: ни ошибок, ни предупреждений.</p>}
          </>
        )}
        {pop === 'rolls' && (
          <>
            <h3 className="hud-pop-title">
              <Dices aria-hidden="true" /> Последние броски
            </h3>
            {(extra?.rollCount ?? rollCount) > 0 ? (
              (extra?.rollLog ?? rollLog)
            ) : (
              <p className="hud-pop-empty">Бросков ещё не было. Нажмите на характеристику или кость атаки.</p>
            )}
          </>
        )}
        {pop === 'rest' && (
          <>
            <h3 className="hud-pop-title">
              <Moon aria-hidden="true" /> Привал
            </h3>
            <div className="hud-rest">
              <button
                type="button"
                className="hud-rest-tile"
                disabled={!stage?.onShortRest || busy}
                onClick={() => {
                  setPop(null)
                  stage?.onShortRest?.()
                }}
              >
                <Coffee aria-hidden="true" />
                <b>Короткий отдых</b>
                <i>кости хитов и ресурсы короткого отдыха</i>
              </button>
              <button
                type="button"
                className="hud-rest-tile"
                disabled={!controls?.onLongRest || busy}
                onClick={() => {
                  setPop(null)
                  controls?.onLongRest?.()
                }}
              >
                <Moon aria-hidden="true" />
                <b>Продолжительный отдых</b>
                <i>{controls?.longRestHint ?? 'хиты, ячейки, ресурсы и кости хитов'}</i>
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )
}

/** Меню за шевроном: назад, пункты страницы и комнаты, весь экран, Кодекс, главная; внизу — состояние сохранения */
export function HudSideMenu({ controls, onClose }: { controls?: HudControls; onClose: () => void }) {
  const extra = controls?.extra
  const canFullscreen = typeof document !== 'undefined' && !!document.documentElement.requestFullscreen
  return (
    <div className="hud-menu-layer" onClick={() => onClose()}>
      <aside className="hud-menu" aria-label="Меню" onClick={(e) => e.stopPropagation()}>
        <header>
          <b className="gold-text">Меню</b>
          <CloseButton className="hud-win-close" onClick={() => onClose()} />
        </header>
        <div className="hud-menu-list">
          <Link to={controls?.backTo?.to ?? '/characters'} className="hud-menu-item">
            <Users aria-hidden="true" /> {controls?.backTo?.label ?? 'К персонажам'}
          </Link>
          {controls?.menu}
          {extra?.menu}
          {canFullscreen && (
            <button
              type="button"
              className="hud-menu-item"
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen()
                else void document.documentElement.requestFullscreen().catch(() => {})
                onClose()
              }}
            >
              <Expand aria-hidden="true" /> На весь экран
            </button>
          )}
          <Link to="/classes" className="hud-menu-item">
            <Library aria-hidden="true" /> Кодекс
          </Link>
          <Link to="/" className="hud-menu-item">
            <Home aria-hidden="true" /> Главная
          </Link>
        </div>
        {controls?.status && <footer>{controls.status}</footer>}
      </aside>
    </div>
  )
}
