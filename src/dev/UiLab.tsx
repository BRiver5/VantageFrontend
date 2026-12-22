/**
 * /dev/ui — лаборатория контролов (только dev, план «6. UI-кит», задача 6.1).
 * По каждой роли — живые кандидаты: настоящая разметка и классы сайта, со всеми их состояниями.
 * Пользователь отмечает канон (один на роль) и что оставить вариантом; выбор хранится в localStorage
 * и выгружается кнопкой «Скопировать выбор» — по нему собирается кит (6.2).
 * Кандидаты, которым нужен свой экран (стол комнаты, лист, редактор сцены), стоят на его фоне и с его переменными.
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Check, ChevronRight, ChevronsDownUp, Dices, Eye, Menu as MenuIcon, Minus, Pencil, Plus, Search, Settings, Swords, Trash2, X } from 'lucide-react'
import { Dropdown } from '../ui/Dropdown'
import { EditionToggle } from '../ui/EditionToggle'
import type { Edition } from '../editions/edition'
import { KitShowcase } from './KitShowcase'
import { Segmented } from '../ui/kit'
import './ui-lab.css'

type Stage = 'site' | 'room' | 'hud' | 'scene'
interface Cand {
  id: string
  /** где живёт на сайте и сколько раз встречается */
  where: string
  stage?: Stage
  render: () => ReactNode
}
interface Role {
  id: string
  title: string
  cands: Cand[]
}

const KEY = 'vantage-uilab-picks'
type Picks = Record<string, { canon?: string; keep: string[]; note: string }>
const load = (): Picks => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Picks
  } catch {
    return {}
  }
}

/* ---------- живые части ---------- */

function States({ children }: { children: (s: 'normal' | 'on' | 'off') => ReactNode }) {
  return (
    <>
      <figure className="lab-state">
        {children('normal')}
        <figcaption>обычная</figcaption>
      </figure>
      <figure className="lab-state">
        {children('on')}
        <figcaption>выбрана</figcaption>
      </figure>
      <figure className="lab-state">
        {children('off')}
        <figcaption>недоступна</figcaption>
      </figure>
    </>
  )
}

function Seg({ wrap, item, items = ['Все', 'Мои', 'Избранное'] }: { wrap: string; item?: string; items?: string[] }) {
  const [on, setOn] = useState(0)
  return (
    <span className={wrap} role="radiogroup" aria-label="Пример">
      {items.map((t, i) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={on === i}
          className={[item, on === i ? 'is-on' : ''].filter(Boolean).join(' ') || undefined}
          onClick={() => setOn(i)}
        >
          {t}
        </button>
      ))}
    </span>
  )
}

function Tabs({
  wrap,
  tab,
  onCls = 'is-on',
  items = ['Обзор', 'Снаряжение', 'Заклинания'],
  aria = false,
}: {
  wrap: string
  tab?: string
  onCls?: string
  items?: string[]
  aria?: boolean
}) {
  const [on, setOn] = useState(0)
  return (
    <div className={wrap} role="tablist" aria-label="Пример">
      {items.map((t, i) => (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={on === i}
          className={[tab, on === i && !aria ? onCls : ''].filter(Boolean).join(' ') || undefined}
          onClick={() => setOn(i)}
        >
          {t}
        </button>
      ))}
    </div>
  )
}

function Counter({ wrap, value: v0 = 3, b = 'b', btnCls, valCls }: { wrap: string; value?: number; b?: 'b' | 'span'; btnCls?: string; valCls?: string }) {
  const [v, setV] = useState(v0)
  const Val = b
  return (
    <span className={wrap} role="group" aria-label="Пример">
      <button type="button" className={btnCls} onClick={() => setV(v - 1)} aria-label="Меньше">
        <Minus aria-hidden="true" />
      </button>
      <Val className={valCls}>{v}</Val>
      <button type="button" className={btnCls} onClick={() => setV(v + 1)} aria-label="Больше">
        <Plus aria-hidden="true" />
      </button>
    </span>
  )
}

function CheckRow({ cls, label = 'Показывать игрокам' }: { cls: string; label?: string }) {
  const [c, setC] = useState(true)
  return (
    <label className={cls}>
      <input type="checkbox" checked={c} onChange={(e) => setC(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}

function Range({ cls, wrap }: { cls?: string; wrap?: string }) {
  const [v, setV] = useState(40)
  const input = (
    <input
      type="range"
      className={cls}
      min={0}
      max={100}
      value={v}
      onChange={(e) => setV(Number(e.target.value))}
      style={{ '--pct': `${v}%` } as CSSProperties}
      aria-label="Пример"
    />
  )
  return wrap ? (
    <label className={wrap}>
      <span>Громкость</span>
      {input}
      <output>{v}%</output>
    </label>
  ) : (
    input
  )
}

function Opener({ children, label = 'Открыть окно' }: { children: (close: () => void) => ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  return (
    <>
      <button type="button" className="lab-open" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && children(() => setOpen(false))}
    </>
  )
}

const LOREM = 'Хозяин таверны — Тоблен Каменный Холм. Слышал, что Красноплащие держат город в страхе, а в старой усадьбе кто-то поселился.'

/* ---------- кандидаты ---------- */

const ROLES: Role[] = [
  {
    id: 'primary',
    title: 'Главная кнопка',
    cands: [
      {
        id: 'cs-btn',
        where: 'cs-btn · 83 раза, 36 файлов (лист, создание героя, окна)',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className="cs-btn" disabled={s === 'off'}>
                <Dices aria-hidden="true" /> Бросить
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'auth-submit',
        where: 'auth-submit · вход, регистрация, мастер героя',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className="auth-submit" disabled={s === 'off'}>
                Войти
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'tb-goldbtn',
        where: 'tb-goldbtn · 13 раз, стол комнаты',
        stage: 'room',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className="tb-goldbtn" disabled={s === 'off'}>
                <Swords aria-hidden="true" /> Начать бой
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'it-btn is-main',
        where: 'it-btn is-main · инструменты (инициатива, встречи)',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`it-btn is-main${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'}>
                <Plus aria-hidden="true" /> Добавить
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'atlas-btn',
        where: 'atlas-btn · 13 раз, атлас миров',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className="atlas-btn" disabled={s === 'off'}>
                <Eye aria-hidden="true" /> Показать на карте
              </button>
            )}
          </States>
        ),
      },
    ],
  },
  {
    id: 'secondary',
    title: 'Второстепенная кнопка',
    cands: [
      {
        id: 'st-btn',
        where: 'st-btn · настройки: квадратная серая',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className="st-btn" disabled={s === 'off'}>
                <Settings aria-hidden="true" /> Сбросить вид
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'cs-btn--ghost',
        where: 'cs-btn--ghost · тёмный шестигранник',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`cs-btn cs-btn--ghost${s === 'on' ? ' is-active' : ''}`} disabled={s === 'off'}>
                Отмена
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'ed-btn',
        where: 'ed-btn · редакторы листа',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`ed-btn${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'}>
                <Plus aria-hidden="true" /> Атака
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'it-btn',
        where: 'it-btn · 52 раза, 22 файла (инструменты, Мастерская)',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`it-btn${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'}>
                <Pencil aria-hidden="true" /> Изменить
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'wm-btn',
        where: 'wm-btn · 52 раза, редактор карты мира и города',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`wm-btn${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'}>
                <Pencil aria-hidden="true" /> Слои
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'cmty-btn',
        where: 'cmty-btn · лента и профиль',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`cmty-btn${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'}>
                Подписаться
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'se-bbtn',
        where: 'se-bbtn · 14 раз, редактор сцены (бронза)',
        stage: 'scene',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`se-bbtn${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'} style={{ padding: '8px 12px' }}>
                <Plus aria-hidden="true" /> Объект
              </button>
            )}
          </States>
        ),
      },
    ],
  },
  {
    id: 'quiet',
    title: 'Тихая кнопка (маленькая, текстом)',
    cands: [
      {
        id: 'cw-mini-btn',
        where: 'cw-mini-btn · 49 раз, 20 файлов: «случайно», «варианты»',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`cw-mini-btn${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'}>
                <Dices aria-hidden="true" /> Случайно
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'tb-linkbtn',
        where: 'tb-linkbtn · 16 раз, стол комнаты: подчёркнутая ссылка',
        stage: 'room',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className="tb-linkbtn" disabled={s === 'off'}>
                показать всем
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'fav-text-btn',
        where: 'fav-text-btn · подборки',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className="fav-text-btn" disabled={s === 'off'}>
                Сохранить к себе
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'back-link',
        where: 'back-link · «назад» в разделах',
        render: () => (
          <button type="button" className="back-link">
            <ChevronRight aria-hidden="true" style={{ transform: 'scaleX(-1)' }} /> на главную
          </button>
        ),
      },
    ],
  },
  {
    id: 'icon',
    title: 'Кнопка-значок',
    cands: [
      {
        id: 'ed-btn--icon',
        where: 'ed-btn--icon · 17 раз, лист',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`ed-btn ed-btn--icon${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'} aria-label="Изменить">
                <Pencil aria-hidden="true" />
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'it-icon-btn',
        where: 'it-icon-btn · 11 раз, инструменты и Мастерская',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`it-icon-btn${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'} aria-label="Удалить">
                <Trash2 aria-hidden="true" />
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'dir-icon-btn',
        where: 'dir-icon-btn · списки-каталоги',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`dir-icon-btn${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'} aria-label="Свернуть всё">
                <ChevronsDownUp aria-hidden="true" />
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'reader-btn',
        where: 'reader-btn · читалка',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`reader-btn${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'} aria-label="Поиск">
                <Search aria-hidden="true" />
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'wm-icon',
        where: 'wm-icon · 11 раз, карта мира',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`wm-icon${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'} aria-label="Слои">
                <Eye aria-hidden="true" />
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'sidebar-rail-btn',
        where: 'sidebar-rail-btn · боковая панель сайта (шестигранник)',
        render: () => (
          <States>
            {(s) => (
              <button type="button" className={`sidebar-rail-btn${s === 'on' ? ' is-on' : ''}`} disabled={s === 'off'} aria-label="Меню">
                <MenuIcon aria-hidden="true" />
              </button>
            )}
          </States>
        ),
      },
      {
        id: 'tb-round',
        where: 'tb-round · стол комнаты (круглая, кожа)',
        stage: 'room',
        render: () => (
          <div className="tb-top lab-inline">
            <States>
              {(s) => (
                <button type="button" className="tb-round" disabled={s === 'off'} aria-label="Меню">
                  <ChevronRight aria-hidden="true" />
                </button>
              )}
            </States>
          </div>
        ),
      },
    ],
  },
  {
    id: 'close',
    title: 'Крестик «Закрыть»',
    cands: [
      {
        id: 'win-close',
        where: 'win-close · окна сайта (круг с тонкой обводкой)',
        render: () => (
          <button type="button" className="win-close" aria-label="Закрыть">
            <X aria-hidden="true" />
          </button>
        ),
      },
      {
        id: 'hud-win-close',
        where: 'hud-win-close · окна листа героя',
        stage: 'hud',
        render: () => (
          <button type="button" className="hud-win-close" aria-label="Закрыть">
            <X aria-hidden="true" />
          </button>
        ),
      },
      {
        id: 'tb-card-x',
        where: 'tb-card-x · 8 раз, карточки на столе',
        stage: 'room',
        render: () => (
          <span className="lab-rel">
            <button type="button" className="tb-card-x" aria-label="Закрыть" style={{ position: 'static' }}>
              <X aria-hidden="true" />
            </button>
          </span>
        ),
      },
      {
        id: 'tp-x',
        where: 'tp-x · панели комнаты (заметки)',
        stage: 'room',
        render: () => (
          <button type="button" className="tp-x" aria-label="Закрыть">
            <X aria-hidden="true" />
          </button>
        ),
      },
      {
        id: 'se-win-x',
        where: 'se-win-x · окна редактора сцены',
        stage: 'scene',
        render: () => (
          <button type="button" className="se-win-x" aria-label="Закрыть">
            <X aria-hidden="true" />
          </button>
        ),
      },
      {
        id: 'tour-x',
        where: 'tour-x · обучение',
        render: () => (
          <button type="button" className="tour-x" aria-label="Закрыть">
            <X aria-hidden="true" />
          </button>
        ),
      },
    ],
  },
  {
    id: 'window',
    title: 'Окно',
    cands: [
      {
        id: 'cw-modal',
        where: 'cw-modal · окна листа и создания героя (рамка и тень — токены --window-*)',
        render: () => (
          <Opener>
            {(close) => (
              <div className="cw-modal-layer" onClick={close}>
                <div className="cw-modal" role="dialog" aria-label="Таверна" onClick={(e) => e.stopPropagation()} style={{ width: 'min(620px, 100%)' }}>
                  <button type="button" className="cw-modal-close" onClick={close} aria-label="Закрыть">
                    <X aria-hidden="true" />
                  </button>
                  <div className="cw-modal-scroll">
                    <h2 className="cw-modal-title">Таверна «Каменный холм»</h2>
                    <div className="cw-modal-body">
                      <p>{LOREM}</p>
                    </div>
                    <section className="cw-modal-section">
                      <h3 className="cw-modal-section-title">Слухи</h3>
                      <p>{LOREM}</p>
                    </section>
                  </div>
                  <div className="cw-modal-foot">
                    <button type="button" className="cs-btn" onClick={close}>
                      Готово
                    </button>
                  </div>
                </div>
              </div>
            )}
          </Opener>
        ),
      },
      {
        id: 'bug-dialog',
        where: 'bug-dialog · отчёт об ошибке (широкое окно с полями)',
        render: () => (
          <Opener>
            {(close) => (
              <>
                <button type="button" className="bug-scrim" aria-label="Закрыть" onClick={close} />
                <form className="bug-dialog" role="dialog" aria-label="Сообщить об ошибке" onSubmit={(e) => e.preventDefault()}>
                  <header className="bug-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ margin: 0, font: 'var(--window-title)' }}>Сообщить об ошибке</h2>
                    <button type="button" className="win-close" onClick={close} aria-label="Закрыть">
                      <X aria-hidden="true" />
                    </button>
                  </header>
                  <label className="bug-field">
                    <span>Что случилось</span>
                    <input placeholder="Кратко" />
                  </label>
                  <label className="bug-field">
                    <span>Подробнее</span>
                    <textarea rows={4} placeholder="Что делали, что ждали" />
                  </label>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" className="cs-btn">
                      Отправить
                    </button>
                  </div>
                </form>
              </>
            )}
          </Opener>
        ),
      },
      {
        id: 'hud-win',
        where: 'hud-win · разделы листа героя (золотая шапка)',
        render: () => (
          <Opener>
            {(close) => (
              <section className="hud-win" role="dialog" aria-label="Снаряжение" style={{ '--u': '1.1px', '--rail': '0px' } as CSSProperties}>
                <header className="hud-win-head">
                  <h2>Снаряжение</h2>
                  <button type="button" className="hud-win-close" onClick={close} aria-label="Закрыть">
                    <X aria-hidden="true" />
                  </button>
                </header>
                <div className="hud-win-body" style={{ padding: 14 }}>
                  <p style={{ margin: 0 }}>{LOREM}</p>
                </div>
              </section>
            )}
          </Opener>
        ),
      },
      {
        id: 'se-win',
        where: 'se-win · окна редактора сцены (камень и бронза)',
        stage: 'scene',
        render: () => (
          <section className="se-win lab-static" role="dialog" aria-label="Свет" style={{ width: 320 }}>
            <header className="se-win-head">
              <h2>Свет</h2>
              <button type="button" className="se-win-x" aria-label="Закрыть">
                <X aria-hidden="true" />
              </button>
            </header>
            <div className="se-win-body" style={{ padding: 12 }}>
              <p style={{ margin: 0 }}>{LOREM}</p>
            </div>
          </section>
        ),
      },
    ],
  },
  {
    id: 'menu',
    title: 'Всплывающее меню и список выбора',
    cands: [
      {
        id: 'ui-dd',
        where: 'ui-dd · общий Dropdown (src/ui/Dropdown.tsx), меню — токены --menu-*',
        render: () => <DdDemo />,
      },
      {
        id: 'cw-burger-pop',
        where: 'cw-burger-pop · меню листа героя',
        render: () => (
          <div className="cw-burger-pop lab-static" role="menu" aria-label="Пример">
            <button type="button" role="menuitem" className="cw-burger-item">
              <Pencil aria-hidden="true" /> Изменить
            </button>
            <button type="button" role="menuitem" className="cw-burger-item">
              <Eye aria-hidden="true" /> Кто видит лист
            </button>
            <button type="button" role="menuitem" className="cw-burger-item is-danger">
              <Trash2 aria-hidden="true" /> Удалить
            </button>
          </div>
        ),
      },
      {
        id: 'ws-menu-list',
        where: 'ws-menu-list · меню записи Мастерской',
        render: () => (
          <span className="ws-menu lab-inline">
            <span className="ws-menu-list lab-static" role="menu">
              <button type="button" role="menuitem">
                <Pencil aria-hidden="true" /> Изменить
              </button>
              <button type="button" role="menuitem">
                <Eye aria-hidden="true" /> Видимость
              </button>
              <button type="button" role="menuitem" className="is-danger">
                <Trash2 aria-hidden="true" /> Удалить
              </button>
            </span>
          </span>
        ),
      },
    ],
  },
  {
    id: 'tabs',
    title: 'Вкладки',
    cands: [
      { id: 'cw-tabs', where: 'cw-tabs · лист, инициатива (чертой)', render: () => <Tabs wrap="cw-tabs" tab="cw-tab" /> },
      { id: 'st-tabs', where: 'st-tabs · настройки', render: () => <Tabs wrap="st-tabs" tab="st-tab" /> },
      { id: 'atlas-tabs', where: 'atlas-tabs · атлас миров', render: () => <Tabs wrap="atlas-tabs" tab="atlas-tab" onCls="is-active" /> },
      {
        id: 'reader-tabs',
        where: 'reader-tabs · читалка',
        render: () => (
          <div className="reader-panel lab-static">
            <Tabs wrap="reader-tabs" items={['Страницы', 'Оглавление']} />
          </div>
        ),
      },
    ],
  },
  {
    id: 'seg',
    title: 'Переключатель из нескольких (сегменты)',
    cands: [
      { id: 'it-seg', where: 'it-seg · инструменты, генераторы, квесты', render: () => <Seg wrap="it-seg" /> },
      { id: 'cw-seg', where: 'cw-seg · создание героя', render: () => <Seg wrap="cw-seg" item="cw-seg-btn" /> },
      { id: 'edition', where: 'EditionToggle · переключатель редакции 2014 ⇄ 2024', render: () => <EdDemo /> },
    ],
  },
  {
    id: 'switch',
    title: 'Тумблер и чекбокс',
    cands: [
      { id: 'st-toggle', where: 'st-toggle · настройки (тумблер)', render: () => <SwitchDemo /> },
      { id: 'hb-check', where: 'hb-check · Мастерская', render: () => <CheckRow cls="hb-check" /> },
      { id: 'gen-check', where: 'gen-check · генераторы', render: () => <CheckRow cls="gen-check" label="С фамилией" /> },
      { id: 'rm-check', where: 'rm-check · лобби комнаты', render: () => <CheckRow cls="rm-check" label="Игроки могут бросать скрыто" /> },
      { id: 'ck-check', where: 'ck-check · часы комнаты', stage: 'room', render: () => <CheckRow cls="ck-check" label="снять с концом боя" /> },
      { id: 'browser', where: 'без класса · браузерный чекбокс (так 80 мест из 80)', render: () => <CheckRow cls="lab-plain" /> },
    ],
  },
  {
    id: 'field',
    title: 'Поле ввода',
    cands: [
      {
        id: 'ed-input',
        where: 'ed-input · 24 раза, редакторы листа',
        render: () => <input className="ed-input" placeholder="Название" aria-label="Пример" style={{ width: 260 }} />,
      },
      {
        id: 'auth-field',
        where: 'auth-field · вход и регистрация',
        render: () => (
          <form className="auth-form lab-static" style={{ width: 300 }} onSubmit={(e) => e.preventDefault()}>
            <label className="auth-field">
              <span>Email</span>
              <input type="email" placeholder="you@example.com" />
            </label>
          </form>
        ),
      },
      {
        id: 'ct-search',
        where: 'ct-search · поиск в каталогах',
        render: () => (
          <label className="ct-search" style={{ width: 320 }}>
            <Search aria-hidden="true" />
            <input type="search" placeholder="Искать в разделе…" />
          </label>
        ),
      },
      {
        id: 'bt-in',
        where: 'bt-in · 19 раз, бой и ширма',
        stage: 'room',
        render: () => <input className="bt-in" placeholder="Урон" aria-label="Пример" style={{ width: 200 }} />,
      },
      {
        id: 'se-search',
        where: 'se-search · редактор сцены',
        stage: 'scene',
        render: () => <input className="se-search" placeholder="Искать ассет" aria-label="Пример" style={{ width: 240 }} />,
      },
    ],
  },
  {
    id: 'select',
    title: 'Выпадающий список',
    cands: [
      { id: 'ui-dd', where: 'Dropdown · общий компонент', render: () => <DdDemo /> },
      {
        id: 'ed-input',
        where: 'ed-input select · редакторы листа',
        render: () => (
          <select className="ed-input" aria-label="Пример" style={{ width: 220 }}>
            <option>Сила</option>
            <option>Ловкость</option>
          </select>
        ),
      },
      {
        id: 'hb-select',
        where: 'hb-select · Мастерская',
        render: () => (
          <div className="hb-page lab-bare">
            <select className="hb-select" aria-label="Пример" style={{ width: 220 }}>
              <option>Обычный</option>
              <option>Редкий</option>
            </select>
          </div>
        ),
      },
      {
        id: 'bt-in',
        where: 'bt-in select · бой',
        stage: 'room',
        render: () => (
          <select className="bt-in" aria-label="Пример" style={{ width: 200 }}>
            <option>Огонь</option>
            <option>Холод</option>
          </select>
        ),
      },
    ],
  },
  {
    id: 'textarea',
    title: 'Многострочное поле',
    cands: [
      {
        id: 'hb-area',
        where: 'hb-area · Мастерская',
        render: () => (
          <div className="hb-page lab-bare">
            <textarea className="hb-area" rows={3} placeholder="Описание" aria-label="Пример" style={{ width: 360 }} />
          </div>
        ),
      },
      {
        id: 'ed-input',
        where: 'ed-input textarea · редакторы листа',
        render: () => <textarea className="ed-input" rows={3} placeholder="Описание" aria-label="Пример" style={{ width: 360 }} />,
      },
      {
        id: 'bt-in',
        where: 'bt-in textarea · ширма',
        stage: 'room',
        render: () => <textarea className="bt-in" rows={3} placeholder="Заметка" aria-label="Пример" style={{ width: 320 }} />,
      },
    ],
  },
  {
    id: 'range',
    title: 'Ползунок',
    cands: [
      {
        id: 'cw-range',
        where: 'cw-range · внешность героя (дорожка с заливкой)',
        render: () => (
          <span style={{ width: 300, display: 'inline-block' }}>
            <Range cls="cw-range" />
          </span>
        ),
      },
      {
        id: 'wm-slider',
        where: 'wm-slider · карта мира (подпись, дорожка, число)',
        render: () => (
          <span style={{ width: 340, display: 'inline-block' }}>
            <Range wrap="wm-slider" />
          </span>
        ),
      },
      { id: 'plain', where: 'без класса · браузерный (44 места)', render: () => <Range /> },
    ],
  },
  {
    id: 'stepper',
    title: 'Счётчик «− N +»',
    cands: [
      { id: 'it-stepper', where: 'it-stepper · инструменты', render: () => <Counter wrap="it-stepper" /> },
      { id: 'beast-stepper', where: 'beast-stepper · бестиарий', render: () => <Counter wrap="beast-stepper" /> },
      {
        id: 'mc-counter',
        where: 'mc-counter · мультикласс',
        render: () => <Counter wrap="mc-counter" btnCls="mc-counter-btn" valCls="mc-counter-val" b="span" />,
      },
      {
        id: 'cw-ability-stepper',
        where: 'cw-ability-stepper · характеристики героя',
        render: () => <Counter wrap="cw-ability-stepper" valCls="cw-ability-slot is-static" b="span" value={13} />,
      },
    ],
  },
]

function DdDemo() {
  const [v, setV] = useState<'str' | 'dex' | 'con'>('dex')
  return (
    <Dropdown
      label="Характеристика"
      value={v}
      onChange={setV}
      options={[
        { value: 'str', label: 'Сила' },
        { value: 'dex', label: 'Ловкость' },
        { value: 'con', label: 'Телосложение' },
      ]}
    />
  )
}
function EdDemo() {
  const [v, setV] = useState<Edition>('2024')
  return <EditionToggle value={v} onChange={setV} />
}
function SwitchDemo() {
  const [c, setC] = useState(true)
  return (
    <label className="st-row st-toggle lab-static" htmlFor="lab-sw" style={{ width: 360 }}>
      <span className="st-row-text">
        <b>Звук бросков</b>
      </span>
      <input id="lab-sw" type="checkbox" role="switch" checked={c} onChange={(e) => setC(e.target.checked)} />
    </label>
  )
}

/* ---------- страница ---------- */

export default function UiLab() {
  const [mode, setMode] = useState<'kit' | 'pick'>(() => (localStorage.getItem(KEY + '-mode') === 'pick' ? 'pick' : 'kit'))
  useEffect(() => localStorage.setItem(KEY + '-mode', mode), [mode])
  const modes = (
    <Segmented
      label="Раздел лаборатории"
      value={mode}
      onChange={setMode}
      options={[
        { value: 'kit', label: 'Кит' },
        { value: 'pick', label: 'Выбор канона' },
      ]}
    />
  )
  if (mode === 'kit')
    return (
      <main className="lab-page">
        <header className="lab-head">
          <h1>UI-кит</h1>
          {modes}
        </header>
        <KitShowcase />
      </main>
    )
  return <CanonPicker modes={modes} />
}

function CanonPicker({ modes }: { modes: ReactNode }) {
  const [picks, setPicks] = useState<Picks>(load)
  const [copied, setCopied] = useState(false)
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(picks)), [picks])
  const set = (role: string, fn: (p: Picks[string]) => Picks[string]) => setPicks((all) => ({ ...all, [role]: fn(all[role] ?? { keep: [], note: '' }) }))
  const done = ROLES.filter((r) => picks[r.id]?.canon).length
  const copy = () => {
    void navigator.clipboard?.writeText(JSON.stringify(picks, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }
  return (
    <main className="lab-page">
      <header className="lab-head">
        <h1>Контролы: выбор канона</h1>
        {modes}
        <span className="lab-count">
          выбрано {done} из {ROLES.length}
        </span>
        <nav className="lab-nav">
          {ROLES.map((r) => (
            <a key={r.id} href={`#${r.id}`} className={picks[r.id]?.canon ? 'is-done' : undefined}>
              {r.title}
            </a>
          ))}
        </nav>
        <button type="button" className="st-btn" onClick={copy}>
          {copied ? <Check aria-hidden="true" /> : null} {copied ? 'Скопировано' : 'Скопировать выбор'}
        </button>
      </header>
      {ROLES.map((r) => {
        const p = picks[r.id] ?? { keep: [], note: '' }
        return (
          <section key={r.id} id={r.id} className="lab-role">
            <h2>{r.title}</h2>
            <table className="lab-table">
              <tbody>
                {r.cands.map((c) => (
                  <tr key={c.id} className={p.canon === c.id ? 'is-canon' : p.keep.includes(c.id) ? 'is-keep' : undefined}>
                    <td className="lab-pick">
                      <label>
                        <input
                          type="radio"
                          name={`lab-${r.id}`}
                          checked={p.canon === c.id}
                          onChange={() => set(r.id, (x) => ({ ...x, canon: c.id, keep: x.keep.filter((k) => k !== c.id) }))}
                        />{' '}
                        канон
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={p.keep.includes(c.id)}
                          disabled={p.canon === c.id}
                          onChange={(e) => set(r.id, (x) => ({ ...x, keep: e.target.checked ? [...x.keep, c.id] : x.keep.filter((k) => k !== c.id) }))}
                        />{' '}
                        вариант
                      </label>
                    </td>
                    <td>
                      <div className={`lab-stage lab-stage--${c.stage ?? 'site'}${c.stage === 'scene' ? ' se-shell' : ''}`}>{c.render()}</div>
                    </td>
                    <td className="lab-where">{c.where}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <textarea
              className="lab-note"
              rows={1}
              placeholder="Комментарий (необязательно): что поправить в каноне"
              value={p.note}
              onChange={(e) => set(r.id, (x) => ({ ...x, note: e.target.value }))}
            />
          </section>
        )
      })}
    </main>
  )
}
