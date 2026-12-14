import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ReviewsPanel } from '../../reviews/Reviews'
import type { CSSProperties } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import {
  ArrowDown,
  ArrowLeft,
  Shield,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react'
import {
  cacheEntity,
  getSubList,
  realImage,
} from '../../api'
import type {
  GameClass,
  Subclass,
} from '../../api'
import { Divider } from '../../ornaments'
import {
  StartingEquipment,
  hasStartingEquipment,
} from '../StartingEquipment'
import { DIE_NUM_IMAGE_URLS, DieChipIcon, hitDieType } from '../../dice/diceAssets'
import { parseClassTable, stripClassTable } from '../../classTable'
import type { ClassTable } from '../../classTable'
import { ClassArticle, OpenLinksInNewTab } from '../../classArticle'
import { injectClassOptions, optionsHtml, type ClassResource } from '../../classOptions'
import { isHtmlDescription, resolveSubclassSectionHtml, parseSubclassFeatures, parseFeatureEntries } from '../../classArticleHtml'
import { shownEdition } from '../../editions/edition'
import { useMulticlass, loadClass, type LoadedClass } from '../../multiclass/useMulticlass'
import { MulticlassStage, MulticlassAddHex, SubclassSeal, type StageFigure } from '../../multiclass/MulticlassStage'
import { MulticlassBoard, type BoardClass } from '../../multiclass/MulticlassBoard'
import { hasClassProficiencies, parseClassProficiencies } from '../../classProficiencies'
import { Img } from '../../media'
import PageDiceSet from '../../dice/design/PageDiceSet'
import { Chip, DetailSection, DetailTopline, MobileFold, Rich, StatRow, ListBackLink } from './shared'
import { ElementEditionToggle } from '../../editions/EditionControls'
import { useEditionLink, useRecordEdition } from '../../editions/useEdition'
import { useOne } from './hooks'
import { SubclassHive } from './SubclassHive'

/** Список подклассов класса кэшируем — чтобы при возврате соты были на месте
 *  СРАЗУ (иначе перелёт-морф не находит цель, пока идёт запрос). */
const subclassListCache = new Map<string, Subclass[]>()

/* ---------- Таблица развития класса ---------- */

/** Умения, дающие выбор подкласса — кликом уводим к сотам подклассов ниже. */
const SUBCLASS_FEATURES = new Set([
  'Коллегия бардов',
  'Воинский архетип',
  'Магические традиции',
  'Круг друидов',
  'Божественный домен',
  'Специальность изобретателя',
  'Вариант договора',
  'Священная клятва',
  'Архетип плута',
  'Архетип следопыта',
  'Происхождение чародея',
  'Монастырская традиция',
  'Путь дикости',
])

function ClassProgressionTable({ table, onOpenSubclasses }: { table: ClassTable; onOpenSubclasses?: () => void }) {
  const nonSlot = table.columns.filter((c) => !c.slot)
  const slots = table.columns.filter((c) => c.slot)
  const span = slots.length ? 2 : 1
  return (
    <div className="ctable-wrap">
      <table className="ctable">
        <thead>
          <tr>
            {nonSlot.map((c) => (
              <th
                key={c.key}
                rowSpan={span}
                className={c.feat ? 'ctable-feat-h' : c.key === 'level' ? 'ctable-lvl-h' : 'ctable-num-h'}
              >
                {c.label}
              </th>
            ))}
            {slots.length > 0 && (
              <th colSpan={slots.length} className="ctable-group-h">Ячейки заклинаний</th>
            )}
          </tr>
          {slots.length > 0 && (
            <tr>
              {slots.map((c) => (
                <th key={c.key} className="ctable-num-h">{c.label}</th>
              ))}
            </tr>
          )}
        </thead>
        <tbody>
          {table.rows.map((r, ri) => (
            <tr key={ri}>
              {table.columns.map((c, ci) => {
                const v = r.cells[ci]
                if (c.feat) {
                  const feats = Array.isArray(v) ? v : []
                  return (
                    <td key={c.key} className="ctable-feat">
                      {feats.length ? (
                        feats.map((f, fi) =>
                          onOpenSubclasses && SUBCLASS_FEATURES.has(f) ? (
                            <button key={fi} type="button" className="ctable-feat-item ctable-feat-link" onClick={onOpenSubclasses}>
                              {f}
                            </button>
                          ) : (
                            <span key={fi} className="ctable-feat-item">{f}</span>
                          ),
                        )
                      ) : (
                        <span className="ctable-dash">—</span>
                      )}
                    </td>
                  )
                }
                const cls = c.key === 'level' ? 'ctable-lvl' : c.key === 'prof' ? 'ctable-prof' : 'ctable-num'
                return <td key={c.key} className={cls}>{String(v ?? '—')}</td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ClassDetailPortrait({ src, alt, vt = true }: { src: string | null; alt: string; vt?: boolean }) {
  const [broken, setBroken] = useState(false)
  return (
    <div className="class-detail-portrait">
      {src && !broken ? (
        <Img
          src={src}
          alt={alt}
          full
          style={vt ? ({ viewTransitionName: 'class-hero-img' } as CSSProperties) : undefined}
          onError={() => setBroken(true)}
        />
      ) : (
        <Swords className="class-detail-fallback" aria-hidden="true" />
      )}
    </div>
  )
}

/** Как называется группа подклассов у конкретного класса (термин dnd.su). */
const SUBCLASS_GROUP_LABEL: Record<string, string> = {
  Бард: 'Коллегии барда',
  Варвар: 'Пути дикости',
  Воин: 'Воинские архетипы',
  Волшебник: 'Магические традиции',
  Друид: 'Круги друидов',
  Жрец: 'Божественные домены',
  Изобретатель: 'Специализации изобретателя',
  Колдун: 'Потусторонние покровители',
  Монах: 'Монастырские традиции',
  Паладин: 'Священные клятвы',
  Плут: 'Архетипы плута',
  Следопыт: 'Архетипы следопыта',
  Чародей: 'Происхождения чародея',
}

/** подкласс в адресе — подкласс версии класса этой редакции; у другой версии его нет */
const CLASS_EDITION_DROP = ['subclass'] as const

/**
 * Деталь класса: id из оболочки/роута, onBack — reverse-VT в каталог (если задан).
 * `embedded` — показ внутри конструктора персонажа: без «назад» и мультикласса,
 * подкласс выбирается локально (не в адресе), переходы — в новой вкладке.
 */
export function ClassDetailView({
  id,
  onBack,
  embedded = false,
}: {
  id: string
  onBack?: () => void
  embedded?: boolean
}) {
  const location = useLocation()
  const { data: c, error } = useOne<GameClass>('classes', id)
  // подклассы — в той редакции, которую показывает класс
  const edition = useRecordEdition('classes', c)
  const editionLink = useEditionLink('subclasses')
  const listKey = `${id}:${edition}`
  // из кэша — чтобы при возврате с подкласса соты были на месте сразу (для морфа)
  const [subclasses, setSubclasses] = useState<Subclass[]>(() => subclassListCache.get(listKey) || [])

  // пока класса нет, его редакция неизвестна — ждём, чтобы не спросить не ту
  const ready = !!c
  useEffect(() => {
    if (!ready) return
    setSubclasses(subclassListCache.get(listKey) ?? [])
    getSubList<Subclass>('classes', id, 'subclasses', edition)
      .then((list) => {
        subclassListCache.set(listKey, list)
        // деталь подкласса откроется мгновенно (с обложкой) — нужно для морфа
        list.forEach((s) => cacheEntity('subclasses', s.id, s))
        setSubclasses(list)
      })
      .catch(() => {})
  }, [id, edition, listKey, ready])

  // у класса 2024 — ещё подклассы 2014, которых в 2024 нет или которые там переработаны
  const [legacySubs, setLegacySubs] = useState<Subclass[]>([])
  useEffect(() => {
    setLegacySubs([])
    if (!ready || edition !== '2024') return
    let alive = true
    getSubList<Subclass>('classes', id, 'subclasses', '2014')
      .then((list) => {
        if (!alive) return
        list.forEach((s) => cacheEntity('subclasses', s.id, s))
        setLegacySubs(list)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [id, edition, ready])
  const legacy = useMemo(() => {
    const ids = new Set(subclasses.map((s) => s.id))
    // пара 2024 ссылается на подкласс 2014 через variant_group (= его id)
    const renamed = new Map(subclasses.filter((s) => s.variant_group).map((s) => [s.variant_group!, s.subclass_name]))
    const list = legacySubs.filter((s) => !ids.has(s.id))
    const key = (s: Subclass) => s.variant_group || s.id
    // сначала те, которых в 2024 нет, потом переработанные
    list.sort((a, b) => Number(renamed.has(key(a))) - Number(renamed.has(key(b))))
    return {
      list,
      missing: list.filter((s) => !renamed.has(key(s))).length,
      pairs: list.filter((s) => renamed.has(key(s))).map((s) => [s.subclass_name, renamed.get(key(s))!] as const),
    }
  }, [legacySubs, subclasses])

  // подкласс, с которого вернулись (морф-перелёт в его соту); гасим имя через ~1.5 c
  const [returningSub, setReturningSub] = useState<string | undefined>(
    () => (location.state as { returningSubclass?: string } | null)?.returningSubclass,
  )
  useEffect(() => {
    const fromState = (location.state as { returningSubclass?: string } | null)?.returningSubclass
    if (fromState) setReturningSub(fromState)
  }, [location.state])
  useEffect(() => {
    if (!returningSub) return
    const t = setTimeout(() => setReturningSub(undefined), 1500)
    return () => clearTimeout(t)
  }, [returningSub])

  // варианты умений (метамагия, воззвания): в статьях 2024 их нет — таблицы собираем из ресурсов класса
  const [resources, setResources] = useState<ClassResource[]>([])
  useEffect(() => {
    setResources([])
    if (!ready) return
    let alive = true
    getSubList<ClassResource>('classes', id, 'resources', edition)
      .then((list) => alive && setResources(list))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [id, edition, ready])

  const isHtml = useMemo(() => isHtmlDescription(c?.description), [c?.description])
  const article = useMemo(
    () => (isHtml && c?.description ? injectClassOptions(c.description, resources) : null),
    [isHtml, c?.description, resources],
  )
  const proficiencies = useMemo(
    () => (isHtml && c?.description ? parseClassProficiencies(c.description) : {}),
    [isHtml, c?.description],
  )
  const table = useMemo(() => (isHtml ? null : parseClassTable(c?.description)), [c?.description, isHtml])
  const descText = useMemo(() => (isHtml ? '' : stripClassTable(c?.description)), [c?.description, isHtml])
  const subsRef = useRef<HTMLDivElement>(null)
  const scrollToSubclasses = () =>
    subsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  // возврат с подкласса: подводим соты в кадр ДО отрисовки, чтобы обложка
  // «прилетела» на видимую соту (снимок view-transition берётся уже с прокруткой).
  // Прыжок мгновенный — иначе плавный скролл сайта уводит цель из кадра снимка.
  useLayoutEffect(() => {
    if (returningSub && subclasses.length && subsRef.current) {
      const root = document.documentElement
      const prev = root.style.scrollBehavior
      root.style.scrollBehavior = 'auto'
      subsRef.current.scrollIntoView({ block: 'center' })
      root.style.scrollBehavior = prev
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returningSub, subclasses.length])

  // Выбранный подкласс (?subclass=): его умения вписываются в таблицу/список класса
  const [searchParams, setSearchParams] = useSearchParams()
  const [localSubclass, setLocalSubclass] = useState<string | null>(null)
  const subclassId = embedded ? localSubclass : searchParams.get('subclass')
  const heroRef = useRef<HTMLElement>(null)
  const { data: selectedSubDirect } = useOne<Subclass>('subclasses', subclassId ?? undefined)
  const selectedSub = useMemo(() => {
    if (!subclassId) return null
    const fromList = subclasses.find((s) => s.id === subclassId)
    if (fromList) return fromList
    // подкласс из URL мог не совпасть со списком ещё не загруженного класса
    return selectedSubDirect?.id === subclassId && selectedSubDirect.parent_class_id === id
      ? selectedSubDirect
      : null
  }, [subclasses, subclassId, selectedSubDirect, id])
  const subclassSection = useMemo(
    () =>
      selectedSub
        ? resolveSubclassSectionHtml(selectedSub.description, selectedSub.subclass_name, c?.description)
        : null,
    [selectedSub, c?.description],
  )
  const subclassFeatures = useMemo(
    () => (subclassSection ? parseSubclassFeatures(subclassSection) : undefined),
    [subclassSection],
  )
  const toggleSubclass = (nextId: string | null) => {
    const picked = !!nextId && nextId !== subclassId
    if (embedded) {
      setLocalSubclass(picked ? nextId : null)
      if (picked) heroRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    const p = new URLSearchParams(searchParams)
    if (picked) p.set('subclass', nextId!)
    else p.delete('subclass')
    setSearchParams(p, { replace: true })
    // выбор из сот внизу страницы — поднимаем к шапке, где виден бейдж подкласса
    if (picked) window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  /* ---------- Мультикласс: сцена в шапке + общая доска ниже ---------- */
  const mc = useMulticlass(c?.id, edition, !embedded)
  // подкласс основного класса из печати на сцене — без прокрутки к шапке (она и так на экране)
  const setPrimarySub = (nextId: string | null) =>
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev)
        if (nextId) p.set('subclass', nextId)
        else p.delete('subclass')
        return p
      },
      { replace: true, preventScrollReset: true },
    )
  const primaryLoaded = useMemo(() => (c ? loadClass(c, subclasses) : null), [c, subclasses])
  const boardClasses = useMemo<BoardClass[] | null>(() => {
    if (!primaryLoaded || !mc.active) return null
    const make = (key: string, data: LoadedClass, level: number, sub: Subclass | null, ed: typeof edition): BoardClass => {
      const subHtml = sub ? resolveSubclassSectionHtml(sub.description, sub.subclass_name, data.cls.description) : null
      return {
        key,
        cls: data.cls,
        name: data.cls.class_name,
        edition: ed,
        hitDie: data.cls.hit_dice,
        isCaster: !!data.cls.is_caster,
        subclassIsCaster: !!sub?.is_caster,
        subclassName: sub?.subclass_name ?? null,
        level,
        progression: data.progression,
        classFeatures: data.features,
        subFeatures: subHtml ? parseFeatureEntries(subHtml) : [],
      }
    }
    const list = [make('p', primaryLoaded, mc.primaryLevel, selectedSub, edition)]
    for (const [i, e] of mc.extras.entries()) {
      const data = mc.loaded[e.classId]
      // пока хоть один класс грузится — доску не собираем, иначе цвета и строки «прыгают»
      if (!data) return null
      const sub = data.subs.find((s) => s.id === e.subId) ?? null
      list.push(make(`c${i + 1}`, data, e.level, sub, shownEdition(data.cls.editions, edition)))
    }
    return list
  }, [primaryLoaded, mc.active, mc.primaryLevel, mc.extras, mc.loaded, selectedSub, edition])

  if (error) return <p className="status-line is-error">Класс не найден: {error}</p>
  if (!c) return <p className="status-line">Листаем хроники орденов…</p>

  const dieType = hitDieType(c.hit_dice)

  const vt = (name: string) =>
    embedded ? undefined : ({ viewTransitionName: name } as CSSProperties)

  const staged = mc.staged && !embedded
  const figures: StageFigure[] = staged
    ? [
        {
          key: 'primary',
          cls: c,
          subs: subclasses,
          sub: selectedSub,
          level: mc.primaryLevel,
          onLevel: mc.setPrimaryLevel,
          onSub: setPrimarySub,
        },
        ...mc.extras.flatMap((e): StageFigure[] => {
          const data = mc.loaded[e.classId]
          const cls = data?.cls ?? mc.classList.find((x) => x.id === e.classId)
          if (!cls) return []
          return [
            {
              key: e.classId,
              cls,
              subs: data?.subs ?? [],
              sub: data?.subs.find((s) => s.id === e.subId) ?? null,
              level: e.level,
              pending: !data,
              onLevel: (n) => mc.setLevel(e.classId, n),
              onSub: (id) => mc.setSub(e.classId, id),
              onRemove: () => mc.removeClass(e.classId),
            },
          ]
        }),
      ]
    : []

  return (
    <OpenLinksInNewTab.Provider value={embedded}>
      <section className="book-page class-detail-page">
        {embedded ? null : (
          <DetailTopline edition={<ElementEditionToggle resource="classes" id={c.id} record={c} dropParams={CLASS_EDITION_DROP} />} favorite={{ kind: 'classes', id: c.id, title: c.class_name }}>
            {onBack ? (
              <button type="button" className="back-link back-link--btn" onClick={onBack}>
                <ArrowLeft aria-hidden="true" /> к классам
              </button>
            ) : (
              <ListBackLink base="/classes">
                <ArrowLeft aria-hidden="true" /> к классам
              </ListBackLink>
            )}
          </DetailTopline>
        )}

        <header ref={heroRef} className={`class-detail-hero${c.is_caster ? ' is-caster' : ' is-martial'}${staged ? ' is-mc' : ''}`}>
          {!embedded && <PageDiceSet kind="classes" refId={c.id} />}
          {staged ? (
            <MulticlassStage figures={figures} mc={mc} edition={edition} />
          ) : (
          <div className="class-detail-stage">
            <div className="class-detail-aura" aria-hidden="true" />
            <Img
              className="class-detail-die"
              src={DIE_NUM_IMAGE_URLS[dieType]}
              alt=""
              aria-hidden="true"
              draggable={false}
              style={vt('class-hero-die')}
            />
            <ClassDetailPortrait src={realImage(c.image_gallery)} alt={c.class_name} vt={!embedded} />

            <div className="class-detail-meta">
              <h1 className="class-detail-name-plate" style={vt('class-hero-title')}>
                {c.class_name}
              </h1>
              <div className="card-chips class-detail-chips">
                <Chip icon={<DieChipIcon type={dieType} />}>к{c.hit_dice} хитов</Chip>
                {c.is_caster && <Chip icon={Sparkles}>заклинатель</Chip>}
              </div>
            </div>

            {selectedSub && (
              <div className="class-detail-subhex">
                <div className="class-detail-subhex-art">
                  <Link
                    to={editionLink(`/subclasses/${selectedSub.id}`, selectedSub)}
                    className="detail-hex detail-hex--sm"
                    title={selectedSub.subclass_name}
                    target={embedded ? '_blank' : undefined}
                    rel={embedded ? 'noopener' : undefined}
                  >
                    {realImage(selectedSub.image_gallery) ? (
                      <Img
                        className="detail-hex-cover"
                        src={realImage(selectedSub.image_gallery)!}
                        alt={selectedSub.subclass_name}
                      />
                    ) : (
                      <span className="detail-hex-fallback"><Shield aria-hidden="true" /></span>
                    )}
                  </Link>
                  <button
                    type="button"
                    className="hex-pick hex-pick--bottom"
                    onClick={() => toggleSubclass(null)}
                    title="Убрать подкласс"
                    aria-label="Убрать подкласс"
                  >
                    <X aria-hidden="true" />
                  </button>
                </div>
                <span className="class-detail-subhex-name">{selectedSub.subclass_name}</span>
              </div>
            )}

            {!embedded && !selectedSub && subclasses.length > 0 && (
              // та же печать «+ подкласс», что у портрета на сцене мультикласса: выбор подкласса прямо из шапки
              <div className="class-detail-seal">
                <SubclassSeal
                  fig={{ key: 'primary', cls: c, subs: subclasses, sub: null, level: 20, onLevel: () => {}, onSub: setPrimarySub }}
                  unlockAt={null}
                />
              </div>
            )}

            {!embedded && (
              <MulticlassAddHex className="class-detail-mc-add" onClick={mc.openPicker} label="Мультикласс" />
            )}
          </div>
          )}
        </header>

        <Divider />

        {mc.active && !embedded ? (
          boardClasses ? (
            <MulticlassBoard classes={boardClasses} order={mc.order} onOrder={mc.setOrder} />
          ) : (
            <p className="status-line">Сводим таблицы классов…</p>
          )
        ) : (
        <>

        <div className="class-cta-row">
          {c.is_caster && (
            <Link
              to={`/spells?class=${encodeURIComponent(c.class_name.toLowerCase())}`}
              className="spell-cta"
              target={embedded ? '_blank' : undefined}
              rel={embedded ? 'noopener' : undefined}
            >
              <Sparkles aria-hidden="true" />
              Заклинания класса
            </Link>
          )}
          {subclasses.length > 0 && (
            <button
              type="button"
              className="spell-cta spell-cta--ghost subclass-jump"
              onClick={scrollToSubclasses}
            >
              <Users aria-hidden="true" />
              {selectedSub
                ? 'Сменить архетип'
                : `${SUBCLASS_GROUP_LABEL[c.class_name] ?? 'Подклассы'} — ${subclasses.length}`}
              <ArrowDown aria-hidden="true" />
            </button>
          )}
        </div>

        {hasClassProficiencies(proficiencies) && (
          <div className="stat-rows">
            <StatRow label="Доспехи" value={proficiencies.armor} />
            <StatRow label="Оружие" value={proficiencies.weapons} />
            <StatRow label="Инструменты" value={proficiencies.tools} />
            <StatRow label="Спасброски" value={proficiencies.savingThrows} />
            <StatRow label="Навыки" value={proficiencies.skills} />
          </div>
        )}
        {hasStartingEquipment(c.starting_equipment, c.starting_equipment_text) && (
          <MobileFold title="Стартовое снаряжение">
            <StartingEquipment grants={c.starting_equipment} sourceText={c.starting_equipment_text} backLabel={c.class_name} />
          </MobileFold>
        )}
        {isHtml ? (
          <section className="detail-section">
            <ClassArticle
              html={article?.html ?? c.description!}
              subclassSectionHtml={subclassSection}
              subclassFeatures={subclassFeatures}
              isCaster={!!c.is_caster}
              backLabel={c.class_name}
            />
          </section>
        ) : (
          <>
            <DetailSection title="Описание">
              <Rich text={descText} />
            </DetailSection>
            {table && (
              <DetailSection title="Таблица развития">
                <ClassProgressionTable
                  table={table}
                  onOpenSubclasses={subclasses.length > 0 ? scrollToSubclasses : undefined}
                />
              </DetailSection>
            )}
          </>
        )}
        {isHtml && article && article.rest.length > 0 && (
          <section className="detail-section">
            <ClassArticle html={article.rest.map(optionsHtml).join('')} cutSubclasses={false} isCaster={!!c.is_caster} backLabel={c.class_name} />
          </section>
        )}
        {subclasses.length > 0 && (
          <div ref={subsRef}>
            <DetailSection title={`${SUBCLASS_GROUP_LABEL[c.class_name] ?? 'Подклассы'} — ${subclasses.length}`}>
              <SubclassHive
                subclasses={subclasses}
                selectedId={subclassId}
                returningId={returningSub}
                onToggle={toggleSubclass}
              />
            </DetailSection>
          </div>
        )}
        {legacy.list.length > 0 && (
          <DetailSection title={`${SUBCLASS_GROUP_LABEL[c.class_name] ?? 'Подклассы'} (2014) — ${legacy.list.length}`}>
            <p className="class-legacy-note">
              {legacy.missing > 0 && <>Нет в 2024: {legacy.missing}. </>}
              {legacy.pairs.length > 0 && (
                <>
                  Переработаны в 2024:{' '}
                  {legacy.pairs.map(([old2014, new2024], i) => (
                    <span key={old2014}>
                      {i > 0 && ', '}
                      «{old2014}» → «{new2024}»
                    </span>
                  ))}
                  .
                </>
              )}
            </p>
            <SubclassHive subclasses={legacy.list} selectedId={subclassId} onToggle={toggleSubclass} />
          </DetailSection>
        )}
        </>
        )}
        {!embedded && <ReviewsPanel entity="classes" id={c.id} />}
      </section>
    </OpenLinksInNewTab.Provider>
  )
}
