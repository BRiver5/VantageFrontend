/**
 * Туры за столом: первая комната мастера, стол игрока, редактор карты.
 */
import type { Tour } from '../types'
import { at, openLeaf, pickTool } from '../steps'

export const TABLE_TOURS: Tour[] = [
  {
    id: 'gm-room',
    title: 'Мастер: первая комната',
    summary: 'Приглашение, колонка мастера, карта на столе и начало боя',
    audience: 'gm',
    context: 'room-gm',
    steps: [
      {
        title: 'Ваша комната',
        text: 'Комнату создают на странице «Комнаты» кнопкой «Создать комнату». Здесь вы мастер.',
      },
      {
        selector: at('room-settings'),
        placement: 'bottom',
        title: 'Пригласите игроков',
        text: 'В «Комнате» на вкладке «Люди» — ссылка и код приглашения. Заявки подтверждаются там же.',
      },
      {
        selector: at('gm-screen'),
        placement: 'left',
        title: 'Разделы мастера',
        text: 'Их видите только вы. Значок открывает раздел панелью рядом.',
      },
      {
        selector: at('gm-leaf-creatures'),
        placement: 'left',
        title: 'Существа',
        text: 'Монстры из бестиария и свои. Строку можно перетащить на карту — существо выйдет к игрокам.',
      },
      {
        selector: at('gm-leaf-notes'),
        placement: 'left',
        title: 'Заметки',
        text: 'Заметки кампании: NPC, места, квесты и лавки. Любую страницу можно показать игрокам.',
      },
      {
        selector: at('maps-shelf'),
        before: [openLeaf('maps', 'maps-shelf')],
        placement: 'left',
        title: 'Карты',
        text: '«+» — карта из картинки, пустая или импорт .dd2vtt. Карандаш открывает редактор: биом, объекты, стены, пути, свет, этажи.',
      },
      {
        selector: at('map-to-table'),
        before: [openLeaf('maps', 'maps-shelf')],
        placement: 'left',
        title: 'Карта на стол',
        text: 'Нажатие на карту показывает её всем и ставит жетоны героев. Ещё одно — снова к пустому столу.',
      },
      {
        selector: at('gm-fight'),
        placement: 'left',
        title: 'В бой',
        text: 'Выберите участников. Порядок хода встанет сверху, портреты в нём можно переставлять.',
      },
    ],
  },
  {
    id: 'player-table',
    title: 'Игрок: за столом',
    summary: 'Лист героя, ход по карте, линейка, пинги и лента',
    audience: 'player',
    context: 'room',
    steps: [
      {
        selector: at('action-bar'),
        placement: 'top',
        title: 'Панель действий',
        text: 'Проверки, оружие, заклинания, сумка и полный лист. Выберите действие и нажмите на цель на карте. Esc или правый клик — отмена.',
      },
      {
        selector: at('map-field'),
        placement: 'center',
        title: 'Ход по карте',
        text: 'Нажмите на свой жетон, потом на клетку: путь и футы видны заранее. Можно и перетащить; пока тащите, {key:ruler.waypoint} ставит точку маршрута, {key:ruler.unwaypoint} убирает её.',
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
        selector: at('party-bar'),
        placement: 'right',
        title: 'Отряд',
        text: 'Хиты и состояния союзников. Нажатие открывает краткий лист, двойное — ведёт камеру к жетону.',
      },
      {
        selector: at('room-chat'),
        placement: 'bottom',
        title: 'Лента',
        text: 'Чат и броски одной лентой. Команда /r 1d20+5 бросает кубики, /w — шёпот. Свежие сообщения всплывают сами.',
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
