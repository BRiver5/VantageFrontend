/**
 * Тексты туров. Якоря — атрибуты data-tour в разметке; если якоря нет на
 * экране (другая роль, телефон, пустая комната), шаг тихо пропускается.
 * Клавиши — `{key:id}`: при показе подставляется текущая комбинация (tours/keys.ts).
 */
import type { Tour, TourContextId } from './types'

/** Селектор якоря `[data-tour="…"]` */
export const at = (name: string): string => `[data-tour="${name}"]`

const openLeaf = (leaf: string, shown: string) => ({ click: at(`gm-leaf-${leaf}`), unless: at(shown) })
const pickTool = (tool: string) => ({ click: at(`map-tool-${tool}`), unless: `${at(`map-tool-${tool}`)}[aria-pressed="true"]` })

/** Открыть окно настроек через меню «Все разделы» и выбрать вкладку. Стоит у
 *  каждого шага: тур можно продолжить с середины, когда окно уже закрыто */
const inSettings = (tab: 'settings' | 'controls') => [
  { click: at('sidebar-nav'), unless: `${at('settings-dialog')}, ${at('sidebar-settings')}` },
  { click: at('sidebar-settings'), unless: at('settings-dialog') },
  { click: at(`settings-tab-${tab}`), unless: `${at(`settings-tab-${tab}`)}[aria-selected="true"]` },
]

/* Миры. Атлас (лор, связи, карта, хронология) полнее всего у Забытых Королевств —
   тур ведёт туда; если такого мира нет — в первый попавшийся. */
const FAERUN = `${at('world-open')}[data-world="forgotten realms"]`
const ON_WORLD_OR_BOOK = '^/(settings|books)/'
/** На страницу мира: с главной — через карточку, со страницы книги — ссылкой «к миру» */
const toWorld = [
  { navigate: '/', unlessPath: ON_WORLD_OR_BOOK },
  { click: at('book-back'), unless: at('world-tabs') },
  { click: FAERUN, unless: at('world-tabs'), wait: 8000 },
  { click: at('world-open'), unless: at('world-tabs'), wait: 1500 },
]
const onWorldTab = (tab: string) => [
  ...toWorld,
  { click: at(`world-tab-${tab}`), unless: `${at(`world-tab-${tab}`)}[aria-selected="true"]`, wait: 8000 },
]
/** На страницу первой книги мира (если уже на странице книги — остаёмся) */
const toBook = [
  { navigate: '/', unlessPath: ON_WORLD_OR_BOOK },
  { click: FAERUN, unless: `${at('world-tabs')}, ${at('book-back')}`, wait: 8000 },
  { click: at('world-open'), unless: `${at('world-tabs')}, ${at('book-back')}`, wait: 1500 },
  { click: at('world-tab-overview'), unless: `${at('world-tab-overview')}[aria-selected="true"], ${at('book-back')}`, wait: 8000 },
  { click: at('world-tome'), unless: at('book-back'), wait: 8000 },
]

export const TOURS: Tour[] = [
  {
    id: 'first-visit',
    title: 'Первый вход',
    summary: 'Справочник, поиск по {key:search.open} и ваши персонажи',
    audience: 'all',
    context: 'site',
    steps: [
      {
        title: 'Добро пожаловать в Vantage',
        text: 'Справочник D&D 5e, создание героев и общий стол для игры — в одном месте. Покажем главное, это займёт минуту.',
      },
      {
        selector: at('sidebar-nav'),
        placement: 'right',
        title: 'Все разделы',
        text: 'Эта кнопка открывает меню со всем сайтом: игра, классы, расы, заклинания, снаряжение, бестиарий, а ещё профиль, настройки и обучение. Логотип ведёт на главную.',
      },
      {
        selector: at('sidebar-search'),
        placement: 'right',
        title: 'Поиск по всему сайту',
        text: 'Заклинание, монстр или термин находятся за пару букв. С любой страницы — {key:search.open}.',
      },
      {
        selector: at('nav-characters'),
        before: [{ click: at('sidebar-nav'), unless: at('nav-characters') }],
        placement: 'right',
        title: 'Ваши персонажи',
        text: 'Создание героя по шагам, лист персонажа и повышение уровня. Играть вместе — «Комнаты» рядом. Про конструктор есть отдельный тур «Создание персонажа».',
      },
      {
        selector: at('sidebar-edition'),
        placement: 'right',
        title: 'Редакция правил',
        text: '2024 сверху, 2014 снизу: переключатель меняет редакцию справочника на всём сайте. Профиль с аватаром и цветом кубиков — в меню «Все разделы».',
      },
      {
        selector: at('sidebar-tours'),
        before: [{ click: at('sidebar-nav'), unless: at('sidebar-tours') }],
        placement: 'right',
        title: 'Обучение',
        text: 'Здесь все туры: пройти заново, продолжить с места остановки или сбросить прогресс.',
      },
    ],
  },
  {
    id: 'create-character',
    title: 'Создание персонажа',
    summary: 'Конструктор героя по шагам: редакция правил, раса, класс, характеристики и итог',
    audience: 'all',
    context: 'site',
    steps: [
      {
        before: [{ navigate: '/characters/new' }],
        title: 'Конструктор героя',
        text: 'Герой собирается по шагам — от расы до снаряжения. Всё, что выбрано, можно поменять позже в «Правке листа».',
      },
      {
        selector: at('create-edition'),
        placement: 'bottom',
        title: 'Правила героя: 2014 или 2024',
        text: 'Редакция, по которой считается лист. У каталога каждого шага свой переключатель — расу можно взять из 2014, а класс из 2024.',
      },
      {
        selector: at('create-steps'),
        placement: 'bottom',
        title: 'Шаги',
        text: 'Раса, класс, предыстория, характеристики, снаряжение, имя, уровень. На пройденный шаг можно вернуться кликом.',
      },
      {
        selector: at('create-stage'),
        placement: 'top',
        title: 'Выбор на шаге',
        text: 'Карточки открывают подробности: умения, бонусы, владения. Выбранное сразу попадает в предпросмотр листа.',
      },
      {
        selector: at('create-foot'),
        placement: 'top',
        title: 'Дальше и назад',
        text: '«Далее» загорается, когда шаг заполнен; подсказка слева скажет, чего не хватает. На последнем шаге — «Создать героя».',
      },
      {
        title: 'После создания',
        text: 'Решения, которые остались (языки, умения черт), появятся плашкой «Требует решения» над листом. Новый уровень — кнопкой «Новый уровень».',
      },
    ],
  },
  {
    id: 'settings',
    title: 'Настройки',
    summary: 'Шрифт, звук, производительность, редакция правил, доступность и горячие клавиши',
    audience: 'all',
    context: 'site',
    steps: [
      {
        selector: at('settings-tabs'),
        before: inSettings('settings'),
        placement: 'bottom',
        title: 'Центр настроек',
        text: 'Открывается из меню «Все разделы» → «Настройки». Две вкладки: «Настройки» — вид, звук и правила, «Управление» — горячие клавиши. Всё применяется сразу, кнопки «Сохранить» нет.',
      },
      {
        selector: at('settings-search'),
        before: inSettings('settings'),
        placement: 'bottom',
        title: 'Поиск настройки',
        text: 'Не помните, где что лежит, — начните вводить: «звук», «fps», «вспышки». Ищется и по подписям, и по смыслу.',
      },
      {
        selector: at('settings-device'),
        before: inSettings('settings'),
        placement: 'right',
        title: 'Это устройство',
        text: 'Эти настройки живут только в этом браузере: на телефоне и на компьютере они могут быть разными. Кнопка внизу блока возвращает их по умолчанию.',
      },
      {
        selector: at('setting-font'),
        before: inSettings('settings'),
        placement: 'right',
        title: 'Размер шрифта',
        text: 'Масштаб текста во всём интерфейсе — от листа героя до справочника.',
      },
      {
        selector: at('setting-perf'),
        before: inSettings('settings'),
        placement: 'right',
        title: 'Производительность',
        text: 'Если карта тормозит или ноутбук греется: режим производительности рисует карту попроще, без погоды и мерцания света, а «Предел кадров» ниже снижает нагрузку ещё сильнее.',
      },
      {
        selector: at('setting-music'),
        before: inSettings('settings'),
        placement: 'right',
        title: 'Громкость',
        text: 'Три ползунка: музыка и звуки, которые включает мастер, фон местности на карте и звуки интерфейса — стук кубиков. Это ваша громкость, другим игрокам она не меняется.',
      },
      {
        selector: at('settings-profile'),
        before: inSettings('settings'),
        placement: 'right',
        title: 'Мой профиль',
        text: 'Эти настройки едут с вами на все устройства, где вы вошли. Без входа они хранятся только здесь.',
      },
      {
        selector: at('setting-edition'),
        before: inSettings('settings'),
        placement: 'right',
        title: 'Редакция правил',
        text: '2014 или 2024 для всего сайта. У отдельного раздела можно выбрать свою редакцию — тогда здесь появится кнопка, которая вернёт все разделы к общей.',
      },
      {
        selector: at('setting-motion'),
        before: inSettings('settings'),
        placement: 'right',
        title: 'Доступность',
        text: '«Меньше движения» убирает анимации и плавные переходы. «Фоточувствительность» ниже выключает вспышки и мигание: на бросках, в листе героя и на карте.',
      },
      {
        selector: at('setting-visibility'),
        before: inSettings('settings'),
        placement: 'right',
        title: 'Видимость персонажей',
        text: 'Кто увидит нового героя сразу после создания: только вы, все, у кого есть ссылка, или все.',
      },
      {
        selector: at('settings-room'),
        before: inSettings('settings'),
        placement: 'right',
        title: 'Эта комната',
        text: 'Название, описание, обложка и правила стола меняет мастер — из шестерёнки в шапке самой комнаты. Там же этот блок оживает.',
      },
      {
        selector: at('controls-search'),
        before: inSettings('controls'),
        placement: 'bottom',
        title: 'Управление',
        text: 'Все горячие клавиши сайта и стола по разделам. Искать можно по действию, разделу или самой клавише — например, «R» или «линейка».',
      },
      {
        selector: `${at('settings-dialog')} .st-action:not(.is-locked)`,
        before: inSettings('controls'),
        placement: 'bottom',
        title: 'Своё сочетание',
        text: '«изменить» — и нажмите новые клавиши, Esc отменит. «+» добавляет второе сочетание, крестик удаляет. Если клавиша уже занята, появится жёлтое предупреждение — назначить всё равно можно. Замок — клавиша закреплена.',
      },
      {
        selector: at('controls-reset'),
        before: inSettings('controls'),
        placement: 'bottom',
        title: 'Сбросить всё',
        text: 'Вернёт все клавиши по умолчанию — после подтверждения. Отдельное действие сбрасывается своей стрелкой в строке.',
      },
      {
        selector: `${at('settings-dialog')} .st-help`,
        before: inSettings('settings'),
        placement: 'bottom',
        title: 'Вернуться к туру',
        text: 'Кнопка «?» в шапке настроек запускает этот тур снова. Остальные туры — в меню «Все разделы» → «Обучение».',
      },
    ],
  },
  {
    id: 'worlds',
    title: 'Сеттинги и миры',
    summary: 'Страница мира, книги и чтение, лор, схема связей, карта с маршрутами и хронология',
    audience: 'all',
    context: 'site',
    steps: [
      {
        selector: at('home-worlds'),
        before: [{ navigate: '/' }],
        wait: 8000,
        placement: 'bottom',
        title: 'Миры D&D',
        text: 'На главной — карточки сеттингов: Забытые Королевства, Эберрон, Кринн и другие. Клик по карточке показывает ниже книги этого мира, «Открыть мир ⟶» ведёт на его страницу. Откроем Забытые Королевства.',
      },
      {
        selector: at('world-hero'),
        before: toWorld,
        wait: 8000,
        placement: 'bottom',
        title: 'Страница мира',
        text: 'Описание сеттинга и сводка: сколько у него книг, мест на карте и событий в летописи.',
      },
      {
        selector: at('world-tabs'),
        before: onWorldTab('overview'),
        wait: 8000,
        placement: 'bottom',
        title: 'Пять разделов',
        text: '«Обзор» — книги и нововведения, «Лор» — статьи о мире, «Связи» — схема того, как статьи ссылаются друг на друга, «Карта» и «Хронология». Раздел, место и год попадают в адрес страницы — ссылкой можно поделиться.',
      },
      {
        selector: at('world-tomes'),
        before: onWorldTab('overview'),
        wait: 8000,
        placement: 'bottom',
        title: 'Тома мира',
        text: 'Все книги сеттинга. Нажмите обложку — откроется страница книги, а оттуда её можно читать прямо на сайте. Это покажем в конце тура.',
      },
      {
        selector: at('world-loot'),
        before: onWorldTab('overview'),
        wait: 8000,
        placement: 'top',
        title: 'Нововведения мира',
        text: 'Всё, что книги мира добавляют в игру: расы, классы, заклинания, предметы, монстры. Нажмите раздел — страница прокрутится к нему.',
      },
      {
        selector: at('lore-toc'),
        before: onWorldTab('lore'),
        wait: 8000,
        placement: 'right',
        title: 'Лор',
        text: 'Оглавление по темам: мир, боги, земли, былые державы, события, фракции. Справа — статья целиком. Золотые ссылки в тексте ведут на карту, в хронологию и к другим статьям.',
      },
      {
        selector: at('atlas-lang'),
        before: onWorldTab('lore'),
        wait: 8000,
        placement: 'bottom',
        title: 'Перевод и оригинал',
        text: 'RU — перевод, EN — английский оригинал из вики мира. Где перевода пока нет, показан оригинал.',
      },
      {
        selector: at('graph-views'),
        before: onWorldTab('graph'),
        wait: 8000,
        placement: 'bottom',
        title: 'Схема связей',
        text: 'Статьи мира ссылаются друг на друга — здесь эти ссылки видны схемой. Два вида: «Сеть» — все статьи сразу, «Одуванчик» — одна статья и её окружение.',
      },
      {
        selector: at('graph-net'),
        before: [...onWorldTab('graph'), { click: at('graph-view-web'), unless: `${at('graph-view-web')}.is-on`, wait: 8000 }],
        wait: 8000,
        placement: 'center',
        title: 'Сеть',
        text: 'Связанные статьи притягиваются друг к другу. Колесо — зум, тянуть фон — двигать, тянуть точку — переставить, клик — выбрать статью и подсветить её связи. «Скрыть мелкие» убирает статьи с парой связей, «Вся сеть» возвращает обзор, «Встряхнуть» пересобирает раскладку.',
      },
      {
        selector: at('graph-flower'),
        before: [...onWorldTab('graph'), { click: at('graph-view-flower'), unless: `${at('graph-view-flower')}.is-on`, wait: 8000 }],
        wait: 8000,
        placement: 'right',
        title: 'Одуванчик',
        text: 'Выбранная статья — в центре, вокруг — связанные: золотом те, на которые она ссылается, серебром те, где она упоминается, ярче — взаимные. Наведите на узел — появится фраза со ссылкой, клик переносит узел в центр.',
      },
      {
        selector: at('graph-side'),
        before: onWorldTab('graph'),
        wait: 8000,
        placement: 'left',
        title: 'Карточка статьи',
        text: 'Поиск любой статьи мира и карточка выбранной: «Читать», «На карте» и события в хронологии. Ниже — где статья упоминается и на что ссылается, с цитатами.',
      },
      {
        selector: at('atlas-map'),
        before: onWorldTab('map'),
        wait: 8000,
        placement: 'center',
        title: 'Карта мира',
        text: 'Колесо — приближение: мелкие метки появляются по мере зума. Поиск места — в углу. Клик по метке открывает карточку места: сводка, события и полная статья.',
      },
      {
        selector: at('atlas-legend'),
        before: onWorldTab('map'),
        wait: 8000,
        placement: 'bottom',
        title: 'Слои',
        text: 'Столицы, города, порты, храмы, крепости, руины. Нажмите слой, чтобы скрыть или показать его метки; рядом видно, с какого приближения слой появляется.',
      },
      {
        selector: at('atlas-route'),
        before: onWorldTab('map'),
        wait: 8000,
        placement: 'top',
        title: 'Маршрут',
        text: 'Проложите путь щелчками по карте или по меткам — точки липнут к меткам. Видно расстояние каждого отрезка и всего пути в милях и километрах и примерно сколько дней идти.',
      },
      {
        selector: at('tl-eras'),
        before: onWorldTab('timeline'),
        wait: 8000,
        placement: 'bottom',
        title: 'Хронология: эпохи',
        text: 'История мира разбита на эпохи. Нажмите эпоху — откроются её годы и краткое описание, «Об эпохе подробнее» разворачивает полную статью.',
      },
      {
        selector: at('tl-bar'),
        before: onWorldTab('timeline'),
        wait: 8000,
        placement: 'bottom',
        title: 'Поиск по истории',
        text: 'Поиск по всем событиям всех эпох, переход «К году» и «Рубрики»: политика, войны, магия, рождения и смерти. Выбранные фильтры видны чипами, их легко снять.',
      },
      {
        selector: at('tl-years'),
        before: onWorldTab('timeline'),
        wait: 8000,
        placement: 'top',
        title: 'Летопись',
        text: 'Годы по порядку, события в каждом сгруппированы по рубрикам. Золотые ссылки ведут на карту, в лор и к другим годам. Кнопка «в хронологии» в карточке места или статьи открывает только связанные с ней события.',
      },
      {
        selector: at('book-cover'),
        before: toBook,
        wait: 8000,
        placement: 'right',
        title: 'Страница книги',
        text: 'Обложка открывает книгу. Ниже — иллюстрации из неё и всё, что она добавляет в игру. «К миру» вверху вернёт на страницу сеттинга.',
      },
      {
        selector: at('book-read'),
        before: toBook,
        wait: 8000,
        placement: 'bottom',
        title: 'Чтение',
        text: '«Начать читать» открывает книгу прямо на сайте (нужен вход), страница запоминается — потом будет «Продолжить чтение». В читалке: режимы «Лента», «Страница» и «Разворот», зум (Ctrl + колесо или щипок), поиск по тексту, панель страниц и оглавления, весь экран — F. PDF можно и скачать.',
      },
    ],
  },
  {
    id: 'gm-room',
    title: 'Мастер: первая комната',
    summary: 'Приглашение, ширма мастера, карта на столе и начало боя',
    audience: 'gm',
    context: 'room-gm',
    steps: [
      {
        title: 'Ваша комната',
        text: 'Комнату создают на странице «Комнаты» кнопкой «Создать комнату». Здесь вы мастер: стол, ширма и решения — ваши.',
      },
      {
        selector: at('room-members'),
        placement: 'bottom',
        title: 'Пригласите игроков',
        text: 'В «Участниках» — ссылка и код приглашения. Отправьте их игрокам, а заявки подтвердите здесь же.',
      },
      {
        selector: at('gm-screen'),
        placement: 'top',
        title: 'Ширма мастера',
        text: 'Створки внизу видите только вы. Нажмите створку, чтобы раскрыть её, ещё раз — чтобы сложить.',
      },
      {
        selector: at('gm-leaf-creatures'),
        placement: 'top',
        title: 'Существа и добыча',
        text: '«Существа» — монстры из бестиария и свои, готовые к бою. «Добыча» — предметы и монеты для партии.',
      },
      {
        selector: at('gm-leaf-notes'),
        placement: 'top',
        title: 'Кодекс',
        text: 'Заметки, NPC, квесты и лавки. Любую страницу можно показать игрокам.',
      },
      {
        selector: at('gm-leaf-tables'),
        placement: 'top',
        title: 'Таблицы и сцена',
        text: 'Случайные таблицы бросаются в один клик. «Сцена» показывает всем картинку, реплику или рассказ.',
      },
      {
        selector: at('gm-leaf-archive'),
        placement: 'top',
        title: 'Архив',
        text: 'Выгрузка комнаты пакетом приключения, загрузка чужих пакетов и снимки для отката.',
      },
      {
        selector: at('maps-shelf'),
        before: [openLeaf('maps', 'maps-shelf')],
        placement: 'top',
        title: 'Карты',
        text: 'Карта из картинки, пустая или импорт .dd2vtt. Карандаш открывает редактор: биом, объекты, стены, пути, свет, этажи.',
      },
      {
        selector: at('map-to-table'),
        before: [openLeaf('maps', 'maps-shelf')],
        placement: 'top',
        title: 'Карта на стол',
        text: '«На стол» показывает карту всем и ставит жетоны героев. «Убрать» — снова к пустому столу.',
      },
      {
        selector: at('gm-fight'),
        before: [{ click: at('gm-screen-close') }],
        placement: 'top',
        title: 'В бой',
        text: 'Выберите участников — стол сменится сценой боя с инициативой и ходами.',
      },
      {
        selector: at('room-tours'),
        placement: 'bottom',
        title: 'Подсказки рядом',
        text: 'Кнопка «?» открывает туры. «Игрок: за столом» покажет, что видят ваши игроки, «Редактор карт» — редактор сцены.',
      },
    ],
  },
  {
    id: 'player-table',
    title: 'Игрок: за столом',
    summary: 'Лист героя, ход по карте, линейка, пинги и быстрые действия',
    audience: 'player',
    context: 'room',
    steps: [
      {
        selector: at('room-sheet'),
        placement: 'bottom',
        title: 'Лист героя',
        text: 'Характеристики, заклинания и снаряжение вашего героя открываются поверх стола.',
      },
      {
        selector: at('map-field'),
        placement: 'center',
        title: 'Ход по карте',
        text: 'Перетащите свой жетон. Пока тащите, {key:ruler.waypoint} ставит точку маршрута, {key:ruler.unwaypoint} убирает её — цена пути видна сразу.',
      },
      {
        selector: at('map-field'),
        placement: 'center',
        title: 'Панель жетона',
        text: 'Правый клик по жетону открывает его панель: хиты, состояния и действия.',
      },
      {
        selector: at('ruler'),
        placement: 'left',
        title: 'Линейка',
        text: '{key:ruler.toggle} включает линейку: клики ставят точки, {key:ruler.up} и {key:ruler.down} меняют высоту. Правый клик или Esc — сбросить.',
      },
      {
        selector: at('map-field'),
        placement: 'center',
        title: 'Пинги',
        text: 'Долгое нажатие на карту — пинг, его увидят все. Alt+клик — сигнал «Внимание!».',
      },
      {
        selector: at('hotbar'),
        placement: 'top',
        title: 'Быстрые действия',
        text: 'Перетащите сюда заклинание, атаку или предмет из листа. Клавиши 1–0 запускают ячейки.',
      },
      {
        selector: at('party-bar'),
        placement: 'right',
        title: 'Отряд',
        text: 'Портреты партии: хиты и эффекты союзников. Нажмите портрет, чтобы увидеть подробности.',
      },
      {
        selector: at('room-chat'),
        placement: 'bottom',
        title: 'Чат и броски',
        text: 'Пишите партии и мастеру. Команда /r 1d20+5 бросает кубики, /w — шёпот.',
      },
      {
        selector: at('room-tours'),
        placement: 'bottom',
        title: 'Подсказки рядом',
        text: 'Если мастер поставил игру на паузу, стол замрёт до его команды. А туры всегда здесь, под «?».',
      },
    ],
  },
  {
    id: 'map-editor',
    title: 'Редактор карт',
    summary: 'Биомы, объекты и россыпь, стены, пути с мостами, свет, этажи и импорт .dd2vtt',
    audience: 'gm',
    context: 'room-gm',
    steps: [
      {
        selector: at('map-import'),
        before: [openLeaf('maps', 'maps-shelf')],
        skipIf: at('map-editor'),
        placement: 'top',
        title: 'Импорт .dd2vtt',
        text: 'Карты из Dungeondraft, DungeonFog и других редакторов приезжают сразу со стенами, дверями и светом.',
      },
      {
        selector: at('map-blank'),
        skipIf: `${at('map-editor')}, ${at('map-edit')}`,
        placement: 'top',
        title: 'Сначала карта',
        text: 'Создайте карту — пустую или из картинки — и запустите тур снова: дальше он покажет редактор.',
      },
      {
        selector: at('map-editor-tools'),
        before: [{ click: at('map-edit'), unless: at('map-editor') }],
        placement: 'right',
        title: 'Инструменты',
        text: 'Слева — колонка инструментов: выбор, объекты, стены, пути, свет, мир. Игровое — двери, окна, жетоны, зоны, находки, метки, звуки, правила местности — в меню под ними. Справа — настройки того, что выбрано, или активного инструмента. Клавиша — в подсказке у кнопки.',
      },
      {
        selector: at('map-tool-world'),
        before: [pickTool('world')],
        placement: 'right',
        title: 'Мир и биом',
        text: 'Биом меняет землю, свет и все растения сцены разом: летний лес становится зимним. Здесь же свет мира, тени и ветер.',
      },
      {
        selector: at('map-editor-assets'),
        before: [pickTool('object')],
        placement: 'left',
        title: 'Объекты',
        text: 'Ассеты — в панели справа. Клик по ассету и по карте — поставить, или перетащите. Ctrl+клик собирает набор для кисти россыпи: так быстро сажается лес.',
      },
      {
        selector: at('map-tool-wall'),
        before: [pickTool('wall')],
        placement: 'right',
        title: 'Стены',
        text: 'От руки, линией, прямоугольником или кругом; текстура и декор вроде зубцов — в панели справа. Двери и окна — проёмами в свойствах стены. Обзор и ход стена режет сама.',
      },
      {
        selector: at('map-tool-path'),
        before: [pickTool('path')],
        placement: 'right',
        title: 'Пути',
        text: 'Кликами или протяжкой — дорога сглаживается сама. Мост или лестница — участком пути в его свойствах.',
      },
      {
        selector: at('map-levels'),
        before: [pickTool('select')],
        placement: 'left',
        title: 'Этажи',
        text: 'У этажа — высота от и до в футах и своя подложка. Лестница — зона со ссылкой на другой этаж.',
      },
      {
        selector: `${at('map-editor')} .se-head`,
        placement: 'bottom',
        title: 'Сохранение',
        text: 'Правки сохраняются сами, Ctrl+Z отменяет. Крестик закрывает редактор и возвращает к полке карт.',
      },
    ],
  },
]

export const tourById = (id: string): Tour | undefined => TOURS.find((t) => t.id === id)

export const CONTEXT_HINT: Record<TourContextId, string> = {
  site: 'Запускается на страницах сайта, вне комнаты',
  room: 'Запускается за столом в комнате',
  'room-gm': 'Запускается в комнате, где вы мастер',
}

export const AUDIENCE_LABEL = { all: 'Всем', gm: 'Мастеру', player: 'Игроку' } as const
