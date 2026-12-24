/**
 * Витрина UI-кита (6.2): все компоненты src/ui/kit во всех вариантах и состояниях, живые.
 * Эталон для перевода экранов: контролы раздела должны выглядеть как здесь.
 */
import { useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Bug,
  ChevronDown,
  Copy,
  Dices,
  Eye,
  EyeOff,
  Heart,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  Share2,
  ShieldPlus,
  Swords,
  Trash2,
  X,
} from 'lucide-react'
import {
  Button,
  buttonClass,
  Checkbox,
  CloseButton,
  IconButton,
  Menu,
  MenuItem,
  Modal,
  NumberStepper,
  Segmented,
  Select,
  Slider,
  Tabs,
  TextArea,
  TextField,
} from '../ui/kit'

const STAGES = [
  { value: 'site', label: 'Сайт' },
  { value: 'table', label: 'Стол комнаты' },
  { value: 'dice', label: 'Кубики' },
  { value: 'scene', label: 'Редактор сцены' },
  { value: 'atlas', label: 'Карта мира' },
  { value: 'parchment', label: 'Пергамент' },
] as const
type StageId = (typeof STAGES)[number]['value']

function Row({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <tr>
      <th>
        {title}
        {note && <small>{note}</small>}
      </th>
      <td>
        <div className="kit-row">{children}</div>
      </td>
    </tr>
  )
}

const SCHOOLS = [
  { value: 'evo', label: 'Воплощение' },
  { value: 'abj', label: 'Ограждение' },
  { value: 'ill', label: 'Иллюзия' },
  { value: 'nec', label: 'Некромантия' },
] as const
type School = (typeof SCHOOLS)[number]['value'] | ''

// список с картинкой, второй строкой и ценой справа; один пункт недоступен
const GEAR = [
  ['longsword', 'Длинный меч', '1к8 рубящий · универсальное', '15 зм', Swords],
  ['shortsword', 'Короткий меч', '1к6 колющий · фехтовальное, лёгкое', '10 зм', Swords],
  ['rapier', 'Рапира', '1к8 колющий · фехтовальное', '25 зм', Swords],
  ['shield', 'Щит', 'КД +2', '10 зм', ShieldPlus],
  ['dagger', 'Кинжал', '1к4 колющий · метательное, лёгкое', '2 зм', Swords],
  ['mace', 'Булава', '1к6 дробящий', '5 зм', Swords],
  ['spear', 'Копьё', '1к6 колющий · метательное', '1 зм', Swords],
  ['warhammer', 'Боевой молот', '1к8 дробящий · универсальное', '15 зм', Swords],
  ['heart', 'Амулет здоровья', 'Телосложение 19 · настройка', '—', Heart],
] as const
const GEAR_OPTIONS = GEAR.map(([value, label, hint, price, Icon]) => ({
  value,
  label,
  hint,
  image: <Icon aria-hidden="true" />,
  end: price,
  ...(value === 'heart' ? { disabled: true, title: 'уже есть' } : {}),
}))

export function KitShowcase() {
  const [stage, setStage] = useState<StageId>('site')
  const [tab, setTab] = useState('stats')
  const [tab2, setTab2] = useState('map')
  const [ed, setEd] = useState('2024')
  const [view, setView] = useState('grid')
  const [pick, setPick] = useState('item')
  const [on, setOn] = useState(true)
  const [tone, setTone] = useState<'' | 'adv' | 'dis' | 'dm'>('adv')
  const [chk, setChk] = useState({ a: true, b: false, c: true })
  const [text, setText] = useState('')
  const [area, setArea] = useState('')
  const [school, setSchool] = useState<School>('evo')
  const [school2, setSchool2] = useState<School>('')
  const [gear, setGear] = useState('')
  const [vol, setVol] = useState(60)
  const [n, setN] = useState({ chip: 3, hex: 12, slot: 15 })
  const [modal, setModal] = useState<'' | 'md' | 'wide' | 'drawer' | 'head' | 'bare'>('')

  return (
    <div className="kit">
      <div className="kit-bar">
        <span>Шкурка:</span>
        <Segmented label="Шкурка витрины" value={stage} options={STAGES} onChange={setStage} />
        <span className="kit-hint">
          Компоненты src/ui/kit. Шкурка подменяет только цвета и материал (styles/ui/skins.css); окна и списки берут шкурку экрана, из которого их открыли.
        </span>
      </div>
      <div className={`kit-stage kit-stage--${stage}`} data-skin={stage}>
        <table className="kit-table">
          <tbody>
            <Row title="Главная" note="primary · канон">
              <Button variant="primary">Создать персонажа</Button>
              <Button variant="primary" icon={<Dices aria-hidden="true" />}>
                Бросить
              </Button>
              <Button variant="primary" size="sm">
                Сохранить
              </Button>
              <Button variant="primary" disabled>
                Недоступно
              </Button>
            </Row>
            <Row title="Главная, рамкой" note="frame · новая">
              <Button variant="frame">Открыть атлас</Button>
              <Button variant="frame" icon={<Plus aria-hidden="true" />}>
                Добавить
              </Button>
              <Button variant="frame" size="sm">
                Применить
              </Button>
              <Button variant="frame" on={on} onClick={() => setOn((v) => !v)}>
                {on ? 'Выбрано' : 'Не выбрано'}
              </Button>
              <Button variant="frame" disabled>
                Недоступно
              </Button>
            </Row>
            <Row title="Второстепенная" note="secondary · канон">
              <Button variant="secondary">Отмена</Button>
              <Button variant="secondary" icon={<Share2 aria-hidden="true" />}>
                Поделиться
              </Button>
              <Button variant="secondary" size="sm">
                Сбросить
              </Button>
              <Button variant="secondary" on>
                Выбрано
              </Button>
              <Button variant="secondary" danger icon={<Trash2 aria-hidden="true" />}>
                Удалить
              </Button>
              <Button variant="secondary" disabled>
                Недоступно
              </Button>
            </Row>
            <Row title="Без рамки" note="bare">
              <Button variant="bare" icon={<Pencil aria-hidden="true" />}>
                12
              </Button>
              <Button variant="bare" on icon={<Copy aria-hidden="true" />}>
                3
              </Button>
              <IconButton shape="bare" label="Править">
                <Pencil aria-hidden="true" />
              </IconButton>
            </Row>
            <Row title="Тихая" note="quiet">
              <Button variant="quiet" icon={<Pencil aria-hidden="true" />}>
                Изменить
              </Button>
              <Button variant="quiet" icon={<Copy aria-hidden="true" />}>
                Копия
              </Button>
              <Button variant="quiet" on>
                Включено
              </Button>
              <Button variant="quiet" disabled>
                Недоступно
              </Button>
            </Row>
            <Row title="Плоская" note="flat · новая">
              <Button variant="flat">Ещё</Button>
              <Button variant="flat" icon={<Copy aria-hidden="true" />}>
                Копировать все
              </Button>
              <Button variant="flat" size="sm">
                Печать
              </Button>
              <Button variant="flat" on={on} onClick={() => setOn((v) => !v)}>
                {on ? 'Выбрано' : 'Не выбрано'}
              </Button>
              <Button variant="flat" danger icon={<Trash2 aria-hidden="true" />}>
                Удалить
              </Button>
              <Button variant="flat" disabled>
                Недоступно
              </Button>
            </Row>
            <Row title="Тона" note="tone · danger">
              <Button variant="quiet" tone="success" on={tone === 'adv'} onClick={() => setTone((t) => (t === 'adv' ? '' : 'adv'))}>
                Преимущество
              </Button>
              <Button variant="quiet" danger on={tone === 'dis'} onClick={() => setTone((t) => (t === 'dis' ? '' : 'dis'))}>
                Помеха
              </Button>
              <Button variant="quiet" tone="arcane" on={tone === 'dm'} icon={<EyeOff aria-hidden="true" />} onClick={() => setTone((t) => (t === 'dm' ? '' : 'dm'))}>
                Скрытый бросок
              </Button>
              <Button variant="frame" tone="success">
                Успех
              </Button>
              <Button variant="frame" tone="arcane" on>
                Тайное
              </Button>
              <IconButton label="Только мастеру" tone="arcane" on>
                <EyeOff aria-hidden="true" />
              </IconButton>
            </Row>
            <Row title="Ссылка" note="link">
              <Button variant="link" icon={<ArrowLeft aria-hidden="true" />}>
                Назад
              </Button>
              <Button variant="link">Все заклинания</Button>
              <a href="/dev/ui" className={buttonClass({ variant: 'secondary', size: 'sm' })}>
                Ссылка-кнопка
              </a>
            </Row>
            <Row title="Значок" note="square · hex">
              <IconButton label="Настройки">
                <Settings aria-hidden="true" />
              </IconButton>
              <IconButton label="Видно игрокам" on={on} onClick={() => setOn((v) => !v)}>
                <Eye aria-hidden="true" />
              </IconButton>
              <IconButton label="Удалить" danger>
                <Trash2 aria-hidden="true" />
              </IconButton>
              <IconButton label="Лечение" className="is-heal">
                <Heart aria-hidden="true" />
              </IconButton>
              <IconButton label="Временные хиты" className="is-temp">
                <ShieldPlus aria-hidden="true" />
              </IconButton>
              <IconButton label="Недоступно" disabled>
                <Pencil aria-hidden="true" />
              </IconButton>
              <IconButton label="Бой" shape="hex">
                <Swords aria-hidden="true" />
              </IconButton>
              <IconButton label="Кубики" shape="hex" on>
                <Dices aria-hidden="true" />
              </IconButton>
            </Row>
            <Row title="Крестик" note="md · sm">
              <CloseButton />
              <CloseButton disabled />
              <CloseButton size="sm" label="Убрать" />
            </Row>
            <Row title="Окно" note="md · wide · drawer">
              <Button variant="secondary" onClick={() => setModal('md')}>
                Открыть окно
              </Button>
              <Button variant="secondary" onClick={() => setModal('wide')}>
                Открыть широкое
              </Button>
              <Button variant="secondary" onClick={() => setModal('drawer')}>
                Боковая панель
              </Button>
            </Row>
            <Row title="Шапка окна" note="icon · sub · actions · bare">
              <Button variant="secondary" onClick={() => setModal('head')}>
                Значок и подпись
              </Button>
              <Button variant="secondary" onClick={() => setModal('bare')}>
                Без шапки
              </Button>
            </Row>
            <Row title="Меню" note="у кнопки">
              <Menu
                label="Действия"
                trigger={({ open, toggle }) => (
                  <IconButton label="Ещё" on={open} onClick={toggle} aria-haspopup="menu" aria-expanded={open}>
                    <MoreHorizontal aria-hidden="true" />
                  </IconButton>
                )}
              >
                <MenuItem icon={<Pencil aria-hidden="true" />}>Переименовать</MenuItem>
                <MenuItem icon={<Copy aria-hidden="true" />}>Сделать копию</MenuItem>
                <MenuItem icon={<Share2 aria-hidden="true" />}>Поделиться</MenuItem>
                <MenuItem icon={<Trash2 aria-hidden="true" />} danger>
                  Удалить
                </MenuItem>
              </Menu>
              <Menu
                label="Добавить"
                trigger={({ open, toggle }) => (
                  <Button variant="frame" size="sm" icon={<Plus aria-hidden="true" />} on={open} onClick={toggle} aria-haspopup="menu" aria-expanded={open}>
                    Добавить
                  </Button>
                )}
              >
                <MenuItem>Существо</MenuItem>
                <MenuItem>Предмет</MenuItem>
                <MenuItem>Заклинание</MenuItem>
                <MenuItem disabled>Мир (скоро)</MenuItem>
              </Menu>
              <Menu
                label="Раздел"
                trigger={({ open, toggle }) => (
                  <Button variant="quiet" onClick={toggle} aria-haspopup="menu" aria-expanded={open}>
                    Выбор <ChevronDown aria-hidden="true" />
                  </Button>
                )}
              >
                {[
                  ['creature', 'Существа'],
                  ['item', 'Предметы'],
                  ['spell', 'Заклинания'],
                ].map(([v, l]) => (
                  <MenuItem key={v} checked={pick === v} onClick={() => setPick(v)}>
                    {l}
                  </MenuItem>
                ))}
              </Menu>
              <Menu
                label="Свойства страницы"
                trigger={({ open, toggle }) => (
                  <Button variant="quiet" onClick={toggle} aria-haspopup="menu" aria-expanded={open}>
                    С полем
                  </Button>
                )}
              >
                <Select size="sm" label="Школа" value={school} options={SCHOOLS} onChange={setSchool} />
                <MenuItem icon={<Pencil aria-hidden="true" />}>Переименовать</MenuItem>
              </Menu>
            </Row>
            <Row title="Вкладки" note="line · канон; idPrefix и panelId связывают вкладки с панелью">
              <Tabs
                label="Разделы листа"
                value={tab}
                onChange={setTab}
                idPrefix="kit-sheet-tab"
                panelId="kit-sheet-panel"
                options={[
                  { value: 'stats', label: 'Характеристики' },
                  { value: 'spells', label: 'Заклинания' },
                  { value: 'gear', label: 'Снаряжение' },
                  { value: 'notes', label: 'Заметки' },
                  { value: 'soon', label: 'Скоро', disabled: true },
                ]}
              />
              <span id="kit-sheet-panel" role="tabpanel" aria-labelledby={`kit-sheet-tab-${tab}`} hidden />
            </Row>
            <Row title="Вкладки рамкой" note="box · вариант">
              <Tabs
                label="Слои атласа"
                variant="box"
                inline
                value={tab2}
                onChange={setTab2}
                data-tour="kit-tabs"
                options={[
                  {
                    value: 'map',
                    label: (
                      <>
                        Карта <small>297</small>
                      </>
                    ),
                  },
                  { value: 'time', label: 'Хронология' },
                  { value: 'lore', label: 'Лор', 'data-tour': 'kit-tab-lore' },
                ]}
              />
            </Row>
            <Row title="Сегменты" note="те же вкладки рамкой">
              <Segmented
                label="Редакция"
                value={ed}
                onChange={setEd}
                options={[
                  { value: '2014', label: '2014' },
                  { value: '2024', label: '2024' },
                ]}
              />
              <Segmented
                label="Вид"
                value={view}
                onChange={setView}
                options={[
                  { value: 'grid', label: 'Сетка' },
                  { value: 'list', label: 'Список' },
                  { value: 'table', label: 'Таблица' },
                ]}
              />
              <Segmented
                label="Вид значками"
                value={view}
                onChange={setView}
                options={[
                  { value: 'list', label: <List aria-hidden="true" />, title: 'Списком' },
                  { value: 'grid', label: <LayoutGrid aria-hidden="true" />, title: 'Плиткой' },
                ]}
              />
            </Row>
            <Row title="Чекбокс" note="крупный, квадратный">
              <Checkbox checked={chk.a} onChange={(a) => setChk((c) => ({ ...c, a }))}>
                Показывать игрокам
              </Checkbox>
              <Checkbox checked={chk.b} onChange={(b) => setChk((c) => ({ ...c, b }))}>
                Скрытый бросок
              </Checkbox>
              <Checkbox checked disabled onChange={() => {}}>
                Недоступно
              </Checkbox>
            </Row>
            <Row title="Чекбокс строкой" note="row · настройки">
              <div className="kit-col">
                <Checkbox row checked={chk.c} onChange={(c) => setChk((x) => ({ ...x, c }))} hint="Кубики катятся по столу, а не просто показывают число">
                  Анимация бросков
                </Checkbox>
                <Checkbox row checked={chk.b} onChange={(b) => setChk((c) => ({ ...c, b }))}>
                  Звук броска
                </Checkbox>
              </div>
            </Row>
            <Row title="Поле" note="gold · канон">
              <TextField
                aria-label="Поиск"
                placeholder="Найти заклинание"
                icon={<Search aria-hidden="true" />}
                value={text}
                onChange={(e) => setText(e.target.value)}
                type="search"
              />
              <TextField label="Имя героя" placeholder="Арвен" />
            </Row>
            <Row title="Поле, ровная рамка" note="plain · формы">
              <TextField look="plain" label="Почта" placeholder="name@mail.ru" type="email" />
              <TextField look="plain" size="sm" aria-label="Число" placeholder="Кол-во" inputMode="numeric" />
              <TextField
                look="plain"
                size="sm"
                aria-label="Поиск по названию"
                icon={<Search aria-hidden="true" />}
                value={text}
                onChange={(e) => setText(e.target.value)}
                end={
                  text && (
                    <IconButton label="Очистить" onClick={() => setText('')}>
                      <X aria-hidden="true" />
                    </IconButton>
                  )
                }
              />
              <TextField look="plain" label="Недоступно" disabled value="Только чтение" readOnly />
            </Row>
            <Row title="Список" note="без системного select">
              <Select label="Школа" value={school} onChange={setSchool} options={SCHOOLS} />
              <Select label="Школа" placeholder="Любая школа" value={school2} onChange={setSchool2} options={SCHOOLS} />
              <Select label="Школа" look="bare" value={school} onChange={setSchool} options={SCHOOLS} />
              <Select label="Школа" size="sm" value={school} onChange={setSchool} options={SCHOOLS} />
              <Select label="Школа" disabled value={school} onChange={setSchool} options={SCHOOLS} />
            </Row>
            <Row title="Список с картинкой и поиском" note="option image/hint/end/disabled, searchable: поиск по названию и второй строке">
              <Select
                label="Оружие"
                placeholder="Выберите оружие…"
                placeholderHint="выберите предмет"
                searchable
                searchPlaceholder="Найти предмет"
                value={gear}
                onChange={setGear}
                options={GEAR_OPTIONS}
              />
            </Row>
            <Row title="Многострочное">
              <TextArea aria-label="Заметка" placeholder="Заметка мастера…" rows={3} value={area} onChange={(e) => setArea(e.target.value)} />
            </Row>
            <Row title="Ползунок">
              <div className="kit-col kit-col--narrow">
                <Slider label="Громкость" showLabel value={vol} onChange={setVol} format={(v) => `${v}%`} />
                <Slider label="Туман" value={30} onChange={() => {}} disabled />
                <Slider label="Юг" showLabel after="Север" value={vol} onChange={setVol} format={null} />
                <Slider label="Накал (пишется по отпусканию)" value={vol} onChange={setVol} onRelease={() => {}} format={null} />
              </div>
            </Row>
            <Row title="Счётчик" note="chip · hex · slot · editable (вписать число) · disabled">
              <NumberStepper label="Количество" value={n.chip} min={0} max={20} onChange={(chip) => setN((x) => ({ ...x, chip }))} />
              <NumberStepper label="Хиты" look="hex" value={n.hex} min={0} onChange={(hex) => setN((x) => ({ ...x, hex }))} />
              <NumberStepper label="Сила" look="slot" value={n.slot} min={1} max={30} onChange={(slot) => setN((x) => ({ ...x, slot }))} />
              <NumberStepper label="Максимум хитов" editable value={n.hex} min={1} max={999} onChange={(hex) => setN((x) => ({ ...x, hex }))} />
              <NumberStepper label="Бонус (авто)" editable disabled value={3} format={(v) => (v >= 0 ? `+${v}` : `−${-v}`)} onChange={() => {}} />
            </Row>
          </tbody>
        </table>
      </div>

      <Modal
        open={modal === 'head'}
        onClose={() => setModal('')}
        icon={<Bug aria-hidden="true" />}
        title="Сообщить о баге"
        sub="Опишите, что случилось; скриншоты можно вставить из буфера."
        actions={
          <IconButton label="Настройки">
            <Settings aria-hidden="true" />
          </IconButton>
        }
      >
        <TextArea aria-label="Описание" placeholder="Что пошло не так" rows={4} />
      </Modal>
      <Modal open={modal === 'bare'} onClose={() => setModal('')} label="Окно без шапки" bare>
        <h3 className="kit-bare-title">Заголовок рисует содержимое</h3>
        <p>Крестик — в правом верхнем углу.</p>
      </Modal>
      <Modal
        open={modal === 'md' || modal === 'wide' || modal === 'drawer'}
        onClose={() => setModal('')}
        size={modal === 'wide' || modal === 'drawer' ? modal : 'md'}
        title={modal === 'wide' ? 'Лист персонажа' : modal === 'drawer' ? 'Снаряжение' : 'Новая встреча'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal('')}>
              Отмена
            </Button>
            <Button variant="primary" onClick={() => setModal('')}>
              Создать
            </Button>
          </>
        }
      >
        <div className="kit-form">
          <TextField look="plain" label="Название" placeholder="Засада на тракте" data-autofocus />
          <Select label="Сложность" value={school} onChange={setSchool} options={SCHOOLS} />
          <Checkbox checked={chk.a} onChange={(a) => setChk((c) => ({ ...c, a }))}>
            Показывать игрокам
          </Checkbox>
          <TextArea aria-label="Описание" placeholder="Что видят герои" rows={4} />
        </div>
      </Modal>
    </div>
  )
}
