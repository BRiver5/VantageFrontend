/**
 * Типы своего контента (homebrew): виды, видимость, данные каждого вида (существо, заклинание, предмет,
 * раса, подкласс, черта, предыстория, книга, мир, квест) и запись целиком.
 */
import type { Quest } from './quests'

/* ---------- свой контент ---------- */

export type HomebrewKind = 'creature' | 'spell' | 'item' | 'race' | 'subclass' | 'feat' | 'background' | 'book' | 'setting' | 'quest'
/** Виды, которые выбираются в конструкторе героя */
export type HomebrewCharacterKind = 'race' | 'subclass' | 'feat' | 'background'
/** private — только автор; link — по ссылке; public — опубликовано: профиль автора, лента «Сообщество», главная */
export type HomebrewVisibility = 'private' | 'link' | 'public'

export interface HomebrewTrait {
  name: string
  description: string
}

export interface HomebrewCreatureData {
  name: string
  description?: string | null
  image?: string | null
  size: 'Tiny' | 'Small' | 'Medium' | 'Large' | 'Huge' | 'Gargantuan'
  creature_type?: string | null
  alignment?: string | null
  ac: number
  ac_source?: string | null
  hp: number
  hp_formula?: string | null
  speed?: number | null
  flight_speed?: number | null
  swim_speed?: number | null
  climb_speed?: number | null
  burrow_speed?: number | null
  strenght: number
  dexterity: number
  constitution: number
  intelligence: number
  wisdom: number
  charisma: number
  saving_throws?: Record<string, number> | null
  skills?: Record<string, number> | null
  damage_imunities?: string[] | null
  damage_resistances?: string[] | null
  damage_vulnerabilities?: string[] | null
  condition_imunities?: string[] | null
  night_vision?: number | null
  blind_vision?: number | null
  true_vision?: number | null
  languages?: string[] | null
  challenge_rating?: number | null
  proficiency_bonus?: number | null
  features: HomebrewTrait[]
  actions: HomebrewTrait[]
  bonus_actions: HomebrewTrait[]
  reactions: HomebrewTrait[]
  legendary_actions: HomebrewTrait[]
}

export interface HomebrewSpellData {
  name: string
  name_en?: string | null
  spell_level: number
  school?: string | null
  casting_time?: string | null
  range?: string | null
  duration?: string | null
  concentration: boolean
  ritual: boolean
  components: { verbal: boolean; somatic: boolean; material: boolean }
  material_components?: string | null
  description: string
  higher_levels?: string | null
  available_classes: string[]
  damage_types: string[]
  image?: string | null
}

export interface HomebrewItemData {
  name: string
  name_en?: string | null
  item_type?: string | null
  rarity: 'обычный' | 'необычный' | 'редкий' | 'очень редкий' | 'легендарный' | 'артефакт'
  attunement_required: boolean
  attunement_by?: string | null
  weight?: number | null
  cost_copper?: number | null
  description: string
  image?: string | null
  /** основа из каталога: при выдаче игрок получает настоящий предмет под этим именем */
  base_kind?: 'equipment' | 'magic_item' | null
  base_ref?: string | null
  base_name?: string | null
  /** штук основы в одном предмете */
  base_qty?: number
}

/** Ключ характеристики, как у движка */
export type AbilityShort = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'

export interface HomebrewRaceData {
  name: string
  description?: string | null
  image?: string | null
  size: 'Tiny' | 'Small' | 'Medium' | 'Large'
  speed: number
  flight_speed?: number | null
  swim_speed?: number | null
  climb_speed?: number | null
  darkvision: number
  /** фиксированные бонусы: { dex: 2, wis: 1 } */
  ability_bonuses: Partial<Record<AbilityShort, number>>
  /** «+2 и +1 или +1, +1 и +1 на выбор» */
  flexible_asi: boolean
  languages: string[]
  language_choices: number
  /** ключи навыков движка: athletics, stealth… */
  skill_proficiencies: string[]
  skill_choices: number
  tool_proficiencies: string[]
  traits: HomebrewTrait[]
}

export interface HomebrewFeature extends HomebrewTrait {
  level: number
}

export interface HomebrewSubclassData {
  name: string
  description?: string | null
  image?: string | null
  parent_class_id: string
  parent_class_name: string
  level_available: number
  features: HomebrewFeature[]
  /** всегда подготовленные заклинания: с какого уровня класса */
  spells: { level: number; name: string }[]
  /** в карточке ленты вместо списка заклинаний — их число */
  spell_count?: number
  /** в карточке ленты: названия особенностей по уровням */
  feature_list?: { level: number; name: string }[]
}

export interface HomebrewFeatData {
  name: string
  description: string
  image?: string | null
  prerequisite?: string | null
  level_required?: number | null
  category: 'general' | 'origin'
  repeatable: boolean
  /** «+1 к одной из» — пусто, если черта характеристики не повышает */
  ability_options: AbilityShort[]
}

export interface HomebrewBackgroundData {
  name: string
  description?: string | null
  image?: string | null
  skill_proficiencies: string[]
  tool_proficiencies: string[]
  languages: string[]
  equipment?: string | null
  feature_name?: string | null
  feature_description?: string | null
  /** 2024: три характеристики «+2 и +1 или +1, +1 и +1»; пусто — без повышения */
  ability_options: AbilityShort[]
  origin_feat_id?: string | null
  origin_feat_name?: string | null
}

/** Глава книги: Markdown, как страница базы знаний комнаты; @Embed[homebrew:<id>] — своя запись */
export interface HomebrewChapter {
  id: string
  title: string
  body: string
  image?: string | null
}

export interface HomebrewBookData {
  name: string
  description?: string | null
  /** обложка */
  image?: string | null
  level_range?: string | null
  setting_id?: string | null
  setting_name?: string | null
  chapters: HomebrewChapter[]
  /** только в карточках ленты: глав всего */
  chapter_count?: number
}

/** Раздел статьи мира: по нему строится дерево редактора и вкладки страницы мира */
export type WorldCategory = 'place' | 'people' | 'faction' | 'character' | 'deity' | 'lore' | 'other'

/** Статья мира: регион, город, народ, фракция… [[ссылки]] между статьями */
export interface HomebrewWikiPage {
  id: string
  title: string
  body: string
  image?: string | null
  tags: string[]
  category?: WorldCategory
  /** вложенность: город внутри региона */
  parent_id?: string | null
}

/** Событие хронологии мира */
export interface HomebrewTimelineEvent {
  id: string
  year: number
  title: string
  body: string
  page_id?: string | null
}

/** Эпоха хронологии: без конца — длится до сих пор */
export interface HomebrewEra {
  id: string
  name: string
  start: number
  end?: number | null
}

/** Для чего мир: от этого зависят подсказки мастера мира */
export type WorldPurpose = 'campaign' | 'oneshot' | 'book' | 'lore'

export type MapPinIcon = 'capital' | 'city' | 'town' | 'castle' | 'ruin' | 'dungeon' | 'temple' | 'port' | 'camp' | 'poi'

/**
 * Откуда объект карты: стадия генератора, устойчивый ключ, отпечаток сгенерированных полей.
 * Нет — поставлен руками, генератор его не трогает; отпечаток не совпал — правлен руками.
 */
export interface MapOrigin {
  stage: string
  key: string
  h: string
}

/** Координаты на карте — доли ширины и высоты (0…1) */
export interface HomebrewMapPin {
  id: string
  x: number
  y: number
  label: string
  icon: MapPinIcon
  page_id?: string | null
  /** королевство (HomebrewMapRealm.id): город берёт у него культуру */
  realm?: string | null
  /** карта города (WorldCity.id) */
  city_id?: string | null
  origin?: MapOrigin | null
}

/** Тип народа по месту, где выросла столица */
export type RealmKind = 'nomad' | 'highland' | 'naval' | 'lake' | 'river' | 'hunter' | 'generic'

/** Королевство: культура — код генератора названий поселений («settlements-slavic»…) */
export interface HomebrewMapRealm {
  id: string
  name: string
  culture?: string | null
  kind?: RealmKind | null
  people_page?: string | null
  origin?: MapOrigin | null
}

export type MapLabelStyle = 'realm' | 'region' | 'sea' | 'mountains' | 'forest' | 'city'

export interface HomebrewMapLabel {
  id: string
  x: number
  y: number
  text: string
  style: MapLabelStyle
  /** множитель размера шрифта */
  size: number
  /** наклон в градусах */
  angle: number
  /** изгиб дугой: 0 — прямо, ±1 — сильно */
  curve?: number
  /** разрядка букв: 0 — обычно, 1 — очень широко */
  spacing?: number
  origin?: MapOrigin | null
}

export interface HomebrewMapLine {
  id: string
  kind: 'river' | 'road' | 'border' | 'canyon'
  width: number
  points: [number, number][]
  origin?: MapOrigin | null
}

/**
 * Карта мира. Нарисованная: layers — PNG-маски кистей (RGB: [0] суша, горы, лес;
 * [1] пустыня, снег, болото), image — готовая картинка. Загруженная — только image.
 */
export interface HomebrewMapClimate {
  latitude: 'globe' | 'north' | 'south'
  /** −1…1: холоднее ↔ теплее */
  temperature: number
  /** −1…1: суше ↔ влажнее */
  humidity: number
  /** доля пути от полюса до полюса по высоте карты (вместо latitude, если задана) */
  share?: number | null
  /** широта середины карты: −1 — южный полюс, 0 — экватор, 1 — северный */
  center?: number | null
}

/** Что заперто при новом броске мира */
export type WorldRollPart = 'shape' | 'place' | 'warmth' | 'peoples'

/** Рецепт мира от сида: номер броска, замки, королевства и культура названий для «Заселить» */
export interface HomebrewMapGen {
  roll: number
  /** заготовка формы суши (сид формы — map.seed) */
  preset?: 'continent' | 'archipelago' | 'twin' | 'inland' | null
  locks: WorldRollPart[]
  realms: number
  culture?: string | null
}

/** Набросок карандашом: виден только в редакторе */
export interface HomebrewMapSketch {
  id: string
  color: 'red' | 'blue' | 'graphite'
  points: [number, number][]
}

/** Картинка под картой (обвести карту из книги): видна только в редакторе */
export interface HomebrewMapUnderlay {
  url: string
  /** левый верхний угол картинки — доли карты; scale — ширина картинки в долях ширины карты */
  x: number
  y: number
  scale: number
  /** поворот вокруг левого верхнего угла, градусы */
  angle: number
  opacity: number
  visible: boolean
}

export type TravelMode = 'foot' | 'horse' | 'cart' | 'ship'
export type TravelPace = 'fast' | 'normal' | 'slow'

/** Маршрут путешествия: точки остановок в долях карты; виден только в редакторе */
export interface HomebrewMapRoute {
  id: string
  name: string
  mode: TravelMode
  pace: TravelPace
  stops: [number, number][]
}

export interface HomebrewWorldMap {
  width: number
  height: number
  layers: string[]
  image?: string | null
  style: 'painted' | 'parchment'
  seed: number
  roughness: number
  pins: HomebrewMapPin[]
  labels: HomebrewMapLabel[]
  lines: HomebrewMapLine[]
  /** 2 — у карты есть слой высот; 1 (или нет) — только маски */
  version?: number
  /** высоты в метрах: 16-битная PNG размера маски (старший байт в R, младший в G), 0…65535 ↔ height_min…height_max */
  heightmap?: string | null
  height_min?: number
  height_max?: number
  /** уровень моря и снеговая линия, м */
  sea_level?: number
  snow_line?: number | null
  /** масштаб: км на пиксель карты */
  km_per_px?: number | null
  /** шаг горизонталей, м (null — без них) */
  contour_step?: number | null
  /** климат генератора: где холодно, теплее/холоднее, суше/влажнее */
  climate?: HomebrewMapClimate | null
  gen?: HomebrewMapGen | null
  sketch?: HomebrewMapSketch[]
  underlay?: HomebrewMapUnderlay | null
  routes?: HomebrewMapRoute[]
  /** убранные мосты: пересечение дороги и реки рядом с точкой рисуется бродом */
  fords?: [number, number][]
  /** картинка рельефа без названий и линий (для тумана в комнате) */
  terrain?: string | null
  realms?: HomebrewMapRealm[]
}

export interface HomebrewSettingData {
  name: string
  description?: string | null
  /** баннер */
  image?: string | null
  /** старое поле: загруженная картинка карты (новое — map.image) */
  map_image?: string | null
  map?: HomebrewWorldMap | null
  pages: HomebrewWikiPage[]
  /** летоисчисление: «ЛД», «год Долин» */
  era?: string | null
  timeline?: HomebrewTimelineEvent[]
  /** жанр и тон: id из мастера мира («classic», «dark»…) или свой текст */
  genre?: string | null
  purpose?: WorldPurpose[]
  /** «сейчас идёт 1492 ЛД» */
  current_year?: number | null
  eras?: HomebrewEra[]
  /** только в карточках ленты */
  page_count?: number
  page_counts?: Partial<Record<WorldCategory, number>>
  event_count?: number
  pin_count?: number
  book_count?: number
}

export interface HomebrewDataByKind {
  creature: HomebrewCreatureData
  spell: HomebrewSpellData
  item: HomebrewItemData
  race: HomebrewRaceData
  subclass: HomebrewSubclassData
  feat: HomebrewFeatData
  background: HomebrewBackgroundData
  book: HomebrewBookData
  setting: HomebrewSettingData
  quest: HomebrewQuestData
}

/** Задание с доски: параметры и снимок досье. Мастер правит название и заметки (description). */
export interface HomebrewQuestData {
  name: string
  description?: string | null
  image?: string | null
  seed: number
  trope: string
  trope_label?: string
  level: number
  size: number
  theme?: string
  edition: '2014' | '2024'
  quest: Quest
}

interface HomebrewBase {
  id: string
  name: string
  visibility: HomebrewVisibility
  owner_id: string
  owner_name: string
  /** ник автора — ссылка на его профиль (нет у старого сервера и удалённых авторов) */
  owner_nickname?: string | null
  /** аватар автора — в ленте «Сообщество» */
  owner_avatar?: string | null
  is_mine: boolean
  created_at: string
  updated_at: string
  /** подпись и теги для ленты */
  summary?: string
  tags?: string[]
  /** когда впервые опубликована (visibility=public) */
  published_at?: string | null
  likes?: number
  liked_by_me?: boolean
  /** комментарии к опубликованной записи */
  comments?: number
  /** снято с публикации администратором по жалобам */
  hidden?: boolean
}

export type Homebrew = { [K in HomebrewKind]: HomebrewBase & { kind: K; data: HomebrewDataByKind[K] } }[HomebrewKind]
export type HomebrewOf<K extends HomebrewKind> = Extract<Homebrew, { kind: K }>

export type HomebrewFeedSort = 'new' | 'top'
