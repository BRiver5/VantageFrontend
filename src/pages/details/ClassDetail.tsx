/**
 * Деталь класса: внутри оболочки /classes, в конструкторе героя (embedded) и с мультиклассом в адресе.
 */
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ReviewsPanel } from '../../reviews/Reviews'
import { useLocation, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import type {
  GameClass,
  Subclass,
} from '../../api'
import { Divider } from '../../ornaments'
import { OpenLinksInNewTab } from '../../classArticle'
import { resolveSubclassSectionHtml, parseSubclassFeatures } from '../../classArticleHtml'
import { useMulticlass } from '../../multiclass/useMulticlass'
import { MulticlassStage } from '../../multiclass/MulticlassStage'
import { MulticlassBoard } from '../../multiclass/MulticlassBoard'
import PageDiceSet from '../../dice/design/PageDiceSet'
import { DetailTopline, ListBackLink } from './shared'
import { ElementEditionToggle } from '../../editions/EditionControls'
import { useEditionLink, useRecordEdition } from '../../editions/useEdition'
import { useOne } from './hooks'
import { useClassArticle, useClassSubclasses, useReturningSubclass } from './classDetail/classHooks'
import { stageFigures, useBoardClasses } from './classDetail/classMulticlass'
import { ClassHeroStage } from './classDetail/ClassHeroStage'
import { ClassSubclasses, ClassText } from './classDetail/ClassBody'
import { Button } from '../../ui/kit'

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
  // пока класса нет, его редакция неизвестна — ждём, чтобы не спросить не ту
  const ready = !!c
  const { subclasses, legacy } = useClassSubclasses(id, edition, ready)

  // подкласс, с которого вернулись (морф-перелёт в его соту); гасим имя через ~1.5 c
  const returningSub = useReturningSubclass(location.state)

  const doc = useClassArticle(c, id, edition, ready)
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
  const boardClasses = useBoardClasses(c, subclasses, mc, selectedSub, edition)

  if (error) return <p className="status-line is-error">Класс не найден: {error}</p>
  if (!c) return <p className="status-line">Листаем хроники орденов…</p>

  const staged = mc.staged && !embedded
  const figures = staged ? stageFigures(c, subclasses, selectedSub, mc, setPrimarySub) : []

  return (
    <OpenLinksInNewTab.Provider value={embedded}>
      <section className="book-page class-detail-page">
        {embedded ? null : (
          <DetailTopline edition={<ElementEditionToggle resource="classes" id={c.id} record={c} dropParams={CLASS_EDITION_DROP} />} favorite={{ kind: 'classes', id: c.id, title: c.class_name }}>
            {onBack ? (
              <Button variant="link" onClick={onBack}>
                <ArrowLeft aria-hidden="true" /> к классам
              </Button>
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
          <ClassHeroStage
            c={c}
            embedded={embedded}
            subclasses={subclasses}
            selectedSub={selectedSub}
            subLink={editionLink}
            onClearSub={() => toggleSubclass(null)}
            onPrimarySub={setPrimarySub}
            onMulticlass={mc.openPicker}
          />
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
        <ClassText
          c={c}
          embedded={embedded}
          doc={doc}
          subclasses={subclasses}
          selectedSub={selectedSub}
          subclassSection={subclassSection}
          subclassFeatures={subclassFeatures}
          onJumpToSubclasses={scrollToSubclasses}
        />
        <ClassSubclasses
          c={c}
          subclasses={subclasses}
          legacy={legacy}
          subclassId={subclassId}
          returningSub={returningSub}
          listRef={subsRef}
          onToggle={toggleSubclass}
        />
        </>
        )}
        {!embedded && <ReviewsPanel entity="classes" id={c.id} />}
      </section>
    </OpenLinksInNewTab.Provider>
  )
}
