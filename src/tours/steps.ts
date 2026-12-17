/**
 * Помощники шагов туров: селектор якоря и готовые цепочки «как туда попасть»
 * (лист мастера, инструмент карты, окно настроек, мир и его книга). Каждая
 * цепочка пропускает уже выполненные шаги — тур можно продолжить с середины.
 */

/** Селектор якоря `[data-tour="…"]` */
export const at = (name: string): string => `[data-tour="${name}"]`

export const openLeaf = (leaf: string, shown: string) => ({ click: at(`gm-leaf-${leaf}`), unless: at(shown) })
export const pickTool = (tool: string) => ({ click: at(`map-tool-${tool}`), unless: `${at(`map-tool-${tool}`)}[aria-pressed="true"]` })

/** Открыть окно настроек через меню «Все разделы» и выбрать вкладку. Стоит у
 *  каждого шага: тур можно продолжить с середины, когда окно уже закрыто */
export const inSettings = (tab: 'settings' | 'controls') => [
  { click: at('sidebar-nav'), unless: `${at('settings-dialog')}, ${at('sidebar-settings')}` },
  { click: at('sidebar-settings'), unless: at('settings-dialog') },
  { click: at(`settings-tab-${tab}`), unless: `${at(`settings-tab-${tab}`)}[aria-selected="true"]` },
]

/* Миры. Атлас (лор, связи, карта, хронология) полнее всего у Забытых Королевств —
   тур ведёт туда; если такого мира нет — в первый попавшийся. */
const FAERUN = `${at('world-open')}[data-world="forgotten realms"]`
const ON_WORLD_OR_BOOK = '^/(settings|books)/'
/** На страницу мира: с главной — через карточку, со страницы книги — ссылкой «к миру» */
export const toWorld = [
  { navigate: '/', unlessPath: ON_WORLD_OR_BOOK },
  { click: at('book-back'), unless: at('world-tabs') },
  { click: FAERUN, unless: at('world-tabs'), wait: 8000 },
  { click: at('world-open'), unless: at('world-tabs'), wait: 1500 },
]
export const onWorldTab = (tab: string) => [
  ...toWorld,
  { click: at(`world-tab-${tab}`), unless: `${at(`world-tab-${tab}`)}[aria-selected="true"]`, wait: 8000 },
]
/** На страницу первой книги мира (если уже на странице книги — остаёмся) */
export const toBook = [
  { navigate: '/', unlessPath: ON_WORLD_OR_BOOK },
  { click: FAERUN, unless: `${at('world-tabs')}, ${at('book-back')}`, wait: 8000 },
  { click: at('world-open'), unless: `${at('world-tabs')}, ${at('book-back')}`, wait: 1500 },
  { click: at('world-tab-overview'), unless: `${at('world-tab-overview')}[aria-selected="true"], ${at('book-back')}`, wait: 8000 },
  { click: at('world-tome'), unless: at('book-back'), wait: 8000 },
]
