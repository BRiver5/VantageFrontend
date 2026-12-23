/** Каталоги правил: готовые страницы разделов (классы, расы, черты, предыстории, заклинания, бестиарий, термины, снаряжение, предметы) поверх общего CatalogList. */
import { useEffect, useMemo, useState } from 'react'
import { Award, Backpack, BookOpen, Gem, Landmark, Skull, Sparkles, Swords, VenetianMask } from 'lucide-react'

import { getMetaEnums } from '../api'
import type { Creature, Equipment, Feat, GameClass, Background, Item, MetaEnums, Race, Spell, Termin } from '../api'
import { OTHER_CLASSES_LABEL, isCoreClass } from '../create/dnd5e'
import type { CatalogConfig } from './catalog/config'
import { backgroundFilters, creatureFilters, equipmentFilters, featFilters, itemFilters, spellFilters } from './catalog/filters'
import { creatureSorts, equipmentSorts, itemSorts, spellSorts } from './catalog/sorts'
import { creatureColumns, spellColumns } from './catalog/tables'
import { ItemSplitView } from './catalog/ItemSplitView'
import { classCard, raceCard, featCard, backgroundCard, spellCard, creatureCard, equipmentCard, terminCard, itemCard } from './catalog/cards/renderers'
import { CatalogList } from './catalog/CatalogList'

/* ---------- Готовые страницы разделов ---------- */

/** Оболочка каталога классов; `inlineDetail` задаётся снаружи (ClassDetailView). */
const CLASS_TRAILING_GROUP = {
  label: OTHER_CLASSES_LABEL,
  match: (c: GameClass) => !isCoreClass(c.class_name),
}

export function ClassesCatalog({
  inlineDetail,
}: {
  inlineDetail: NonNullable<CatalogConfig<GameClass>['inlineDetail']>
}) {
  return (
    <CatalogList<GameClass>
      cfg={{
        resource: 'classes',
        base: '/classes',
        title: 'Классы',
        emptyIcon: Swords,
        card: classCard,
        cardClass: 'card--portrait card--class',
        trailingGroup: CLASS_TRAILING_GROUP,
        inlineUrl: 'path',
        inlineDetail,
      }}
    />
  )
}

export const RacesPage = () => (
  <CatalogList<Race>
    cfg={{
      resource: 'races',
      base: '/races',
      title: 'Расы и Виды',
      emptyIcon: VenetianMask,
      card: raceCard,
      heroNav: true,
      noPaging: true,
    }}
  />
)

export const FeatsPage = () => (
  <CatalogList<Feat>
    cfg={{
      resource: 'feats',
      base: '/feats',
      title: 'Черты',
      emptyIcon: Award,
      card: featCard,
      filters: featFilters,
      groupByBook: (f) => f.book_source_id,
      subgroupBy: (f) => f.category_label,
      noPaging: true,
      progressiveImages: true,
    }}
  />
)

export const BackgroundsPage = () => (
  <CatalogList<Background>
    cfg={{
      resource: 'backgrounds',
      base: '/backgrounds',
      title: 'Предыстории',
      emptyIcon: Landmark,
      card: backgroundCard,
      filters: backgroundFilters,
      groupByBook: (bg) => bg.book_source_id,
      noPaging: true,
      progressiveImages: true,
    }}
  />
)

export const SpellsPage = () => (
  <CatalogList<Spell>
    cfg={{
      resource: 'spells',
      base: '/spells',
      title: 'Заклинания',
      emptyIcon: Sparkles,
      card: spellCard,
      cardClass: 'card--spell',
      table: spellColumns,
      sorts: spellSorts,
      defaultSort: 'level',
      filters: spellFilters,
    }}
  />
)

export const BestiaryPage = () => (
  <CatalogList<Creature>
    cfg={{
      resource: 'creatures',
      base: '/bestiary',
      title: 'Бестиарий',
      emptyIcon: Skull,
      card: creatureCard,
      cardClass: 'card--portrait card--race card--creature',
      table: creatureColumns,
      sorts: creatureSorts,
      filters: creatureFilters,
      heroNav: true,
      progressiveImages: true,
    }}
  />
)

export const TerminsPage = () => (
  <CatalogList<Termin>
    cfg={{
      resource: 'termins',
      base: '/termins',
      title: 'Термины',
      emptyIcon: BookOpen,
      card: terminCard,
    }}
  />
)

/**
 * Раздел не константа, как остальные: варианты фильтров приходят из
 * `/api/meta/enums`, поэтому нужен стейт. `filters` мемоизируем — массив входит
 * в зависимости эффекта загрузки внутри CatalogPage, и новая ссылка на каждый
 * рендер зациклила бы запросы.
 */
export function EquipmentPage() {
  const [enums, setEnums] = useState<MetaEnums | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    getMetaEnums()
      .then(setEnums)
      .finally(() => setReady(true))
  }, [])
  const filters = useMemo(() => equipmentFilters(enums), [enums])

  // Каталог монтируем только со готовыми справочниками: фильтры из адреса он
  // поднимает ОДИН раз при первом рендере, и без нужных групп ссылка «выбрать»
  // со страницы класса открыла бы список без фильтров.
  if (!ready) return <p className="status-line">Раскладываем снаряжение…</p>

  return (
    <CatalogList<Equipment>
      cfg={{
        resource: 'equipment',
        base: '/equipment',
        title: 'Снаряжение',
        emptyIcon: Backpack,
        card: equipmentCard,
        cardClass: 'card--equipment',
        sorts: equipmentSorts,
        filters,
        wide: true,
        progressiveImages: true,
      }}
    />
  )
}

export const ItemsPage = () => (
  <CatalogList<Item>
    cfg={{
      resource: 'items',
      base: '/items',
      title: 'Магические Предметы',
      emptyIcon: Gem,
      card: itemCard,
      cardClass: 'card--item',
      filters: itemFilters,
      wide: true,
      sorts: itemSorts,
      progressiveImages: true,
      inlineUrl: 'query',
      inlineDetail: (ctx) => <ItemSplitView {...ctx} />,
    }}
  />
)
