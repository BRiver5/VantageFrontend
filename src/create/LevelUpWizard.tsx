/**
 * Повышение уровня сохранённого героя — тем же пошаговым мастером, что и
 * создание: класс (свой или новый — мультикласс), затем шаг «Прокачка» для
 * одного уровня (хиты, навыки, подкласс, усиление или черта, заговоры и
 * заклинания), для готовящих заклинателей — их набор. Отдельного итога нет:
 * всё, что дал уровень, показывает заставка при «Принять уровень», а кнопка
 * «Повысить уровень» стоит на последнем шаге и сразу ведёт обратно в лист.
 *
 * Отправка: один `POST /level-up` — класс, подкласс, бросок хитов, черта и
 * новые заклинания в одной ревизии; затем ответы на выборы способностей (ASI,
 * навык мультикласса) теми же решениями, что игрок принял на шагах. Требования
 * мультикласса (Сила 13…) проверяет сервер — его текст показывается как ошибка.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, GraduationCap, Loader2 } from 'lucide-react'
import { ApiError, levelUp, type Background, type GameClass } from '../api'
import { multiclassProblems, type AbilityKey } from '../multiclass/rules'
import { useCharacterEngine } from '../characters/useCharacterEngine'
import { useNames } from '../characters/useNames'
import { Divider } from '../ornaments'
import { normSpellName } from '../spellIndex'
import type { SpellKnown } from '../types/character'
import { autoResolveDecisions } from './autoDecisions'
import { casterKind, isPreparedCaster, type CasterPart } from './dnd5e'
import { draftFromCharacter } from './draftFromCharacter'
import type { CharacterDraft, DraftUpdate } from './draft'
import ClassStep from './steps/ClassStep'
import LevelUpStep from './steps/LevelUpStep'
import SpellsStep from './steps/SpellsStep'
import { useCatalogList } from './useCatalog'
import { useClassBundle, useSubclassFeatures } from './useClassBundle'
import { Button } from '../ui/kit'

type StepId = 'class' | 'levelup' | 'spells'

export default function LevelUpWizard() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { character, sheet, loadError } = useCharacterEngine(id)
  const { names, classes } = useNames(character)
  const { items: backgrounds } = useCatalogList<Background>('backgrounds', !!character?.background_id)
  const [draft, setDraft] = useState<CharacterDraft | null>(null)
  const [stepIdx, setStepIdx] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const update = useCallback<DraftUpdate>((patch) => setDraft((d) => (d ? { ...d, ...patch } : d)), [])
  const { bundle, loading: bundleLoading } = useClassBundle(draft?.cls?.id ?? null)
  const subclassFeatures = useSubclassFeatures(bundle, draft?.subclass?.id ?? null)

  const total = character?.classes.reduce((s, c) => s + c.level, 0) ?? 0
  const own = draft?.cls ? character?.classes.find((c) => c.class_id === draft.cls!.id) : undefined
  const multiclassEntry = !!draft?.cls && !own

  /** Выбор класса: черновик под него — прошлые уровни класса и новый */
  const pickClass = useCallback(
    (picked: GameClass) => {
      if (!character || !sheet) return
      // тот же класс другой редакции (Монах 2024 у Монаха 2014) — это рост своего класса, не мультикласс
      const key = (name: string | undefined) => (name ?? '').toLocaleLowerCase('ru').trim()
      const twin = character.classes.find(
        (c) => c.class_id !== picked.id && key(classes.find((x) => x.id === c.class_id)?.class_name) === key(picked.class_name),
      )
      const cls = (twin && classes.find((x) => x.id === twin.class_id)) || picked
      const mine = character.classes.find((c) => c.class_id === cls.id)
      const sub = mine?.subclass_id ? (bundle?.subs.find((s) => s.id === mine.subclass_id) ?? null) : null
      const bg = backgrounds.find((b) => b.id === character.background_id) ?? null
      setDraft(draftFromCharacter(character, sheet, cls, sub, bg))
    },
    [character, sheet, bundle, backgrounds, classes],
  )

  // подкласс своего класса подтягиваем, когда загрузятся подклассы
  useEffect(() => {
    if (!draft?.cls || draft.subclass || !own?.subclass_id || !bundle) return
    const sub = bundle.subs.find((s) => s.id === own.subclass_id)
    if (sub) update({ subclass: sub })
  }, [bundle, draft?.cls, draft?.subclass, own?.subclass_id, update])

  // сразу предлагаем основной класс героя
  useEffect(() => {
    if (draft || !character || !sheet || classes.length === 0) return
    const main = classes.find((c) => c.id === character.classes[0]?.class_id)
    if (main) pickClass(main)
  }, [draft, character, sheet, classes, pickClass])

  const steps = useMemo(() => {
    const list: { id: StepId; label: string }[] = [
      { id: 'class', label: 'Класс' },
      { id: 'levelup', label: 'Уровень' },
    ]
    if (draft?.cls && isPreparedCaster(draft.cls.class_name)) list.push({ id: 'spells', label: 'Заклинания' })
    return list
  }, [draft?.cls])

  // PHB: для нового класса характеристики должны подходить и ему, и уже имеющимся классам
  const mcProblems = useMemo(() => {
    if (!multiclassEntry || !draft?.cls || !character) return []
    const scores: Partial<Record<AbilityKey, number>> = {}
    for (const k of ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const) {
      const v = sheet?.values?.[`char.abilities.${k}.score`]
      if (typeof v === 'number') scores[k] = v
    }
    const own = character.classes.map((c) => names.cls(c.class_id)?.class_name ?? '').filter(Boolean)
    return multiclassProblems(draft.cls.class_name, own, scores)
  }, [multiclassEntry, draft?.cls, character, sheet?.values, names])

  const knownSpells = useMemo(() => new Set((character?.spells ?? []).map((s) => normSpellName(s.name))), [character?.spells])
  /** другие классы героя — для общих ячеек мультикласса */
  const otherCasters = useMemo<CasterPart[]>(
    () =>
      (character?.classes ?? [])
        .filter((c) => c.class_id !== draft?.cls?.id)
        .map((c) => {
          const doc = classes.find((x) => x.id === c.class_id)
          return {
            kind: casterKind(doc?.class_name ?? '', doc?.is_caster),
            level: c.level,
            edition: doc?.editions?.length === 1 ? doc.editions[0] : (character?.edition ?? '2014'),
          }
        }),
    [character?.classes, character?.edition, classes, draft?.cls?.id],
  )
  /** свои (не дарованные) заклинания — их можно заменить на новом уровне */
  const ownSpells = useMemo(
    () =>
      (character?.spells ?? [])
        .filter((s) => !(s.snapshot as { granted?: string } | null)?.granted)
        .map((s) => ({ name: s.name, level: s.level })),
    [character?.spells],
  )
  const ownSkills = useMemo(() => {
    const out = new Set<string>()
    for (const [path, v] of Object.entries(sheet?.values ?? {})) {
      const m = /^char\.skills\.([^.]+)\.prof$/.exec(path)
      if (m && typeof v === 'number' && v >= 1) out.add(m[1])
    }
    return out
  }, [sheet?.values])

  if (loadError) return <section className="cw"><p className="auth-error">{loadError}</p></section>
  if (!character || !sheet) {
    return (
      <section className="cw">
        <p className="muted cw-live-loading">
          <Loader2 className="cw-spin" aria-hidden="true" /> Загрузка героя…
        </p>
      </section>
    )
  }

  const step = steps[Math.min(stepIdx, steps.length - 1)]
  const newLevel = draft?.levels[draft.levels.length - 1]
  const canAdvance = step.id === 'class' ? !!draft?.cls && mcProblems.length === 0 : step.id === 'levelup' ? !!newLevel?.done : true
  const isLast = stepIdx >= steps.length - 1
  const go = (i: number) => {
    setStepIdx(Math.max(0, Math.min(steps.length - 1, i)))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const submit = async () => {
    if (!draft?.cls || !newLevel) return
    setBusy(true)
    setError(null)
    try {
      const subNow = draft.subclass && !own?.subclass_id ? draft.subclass.id : null
      // новые заговоры и заклинания и черта вместо усиления — тем же запросом, в одной ревизии
      const have = new Set(character.spells.map((sp) => normSpellName(sp.name)))
      const replacement = newLevel.forget ? (newLevel.replacement ?? []) : []
      if (newLevel.forget) have.delete(normSpellName(newLevel.forget))
      const spells: SpellKnown[] = [...newLevel.cantrips, ...newLevel.spells, ...replacement, ...draft.preparedSpells]
        .filter((sp) => !have.has(normSpellName(sp.spell_name)) && (have.add(normSpellName(sp.spell_name)), true))
        .map((sp) => ({ name: sp.spell_name, level: sp.spell_level, prepared: true, spell_source: sp.spell_source ?? null, snapshot: { spell_id: sp.id } }))
      const body = {
        class_id: draft.cls.id,
        subclass_id: subNow,
        hp_roll: newLevel.hpMode === 'average' || newLevel.hpRoll == null ? null : newLevel.hpRoll,
        feat_id: newLevel.featId && !character.feat_ids.includes(newLevel.featId) ? newLevel.featId : null,
        spells,
        forget_spells: newLevel.forget && replacement.length ? [newLevel.forget] : [],
      }
      await levelUp(character.id, body).catch((e: unknown) => {
        // 409 — лист обновили в другом месте: один повтор на свежей ревизии
        if (e instanceof ApiError && e.status === 409) return levelUp(character.id, body)
        throw e
      })
      // ASI и навыки нового уровня — ответами на выборы способностей
      await autoResolveDecisions(character.id, { ...draft, levels: [newLevel] }).catch(() => {})
      navigate(`/characters/${character.id}`, { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось повысить уровень')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="cw">
      <header className="cw-top">
        <Link to={`/characters/${character.id}`} className="back-link back-link--btn">
          <ChevronLeft aria-hidden="true" /> к листу
        </Link>
        <h1 className="section-title gold-text cw-title">
          <GraduationCap aria-hidden="true" /> {character.character_name}: уровень {total + 1}
        </h1>
      </header>

      <nav className="cw-rail" aria-label="Шаги повышения">
        {steps.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={`cw-rail-step ${i === stepIdx ? 'is-current' : i < stepIdx ? 'is-done' : ''}`}
            onClick={() => i <= stepIdx && go(i)}
            disabled={i > stepIdx}
          >
            <span className="cw-rail-hex">{i + 1}</span>
            <span className="cw-rail-label">{s.label}</span>
          </button>
        ))}
      </nav>

      <Divider />

      <div className="cw-stage">
        {step.id === 'class' && draft && (
          <>
            <div className="lvw-now">
              <span className="lvw-now-label">Сейчас</span>
              <span className="lvw-now-classes">
                {character.classes.map((c) => (
                  <span key={c.class_id} className={`lvw-now-cls${draft.cls?.id === c.class_id ? ' is-on' : ''}`}>
                    {names.cls(c.class_id)?.class_name ?? 'класс'}
                    <b className="hex-badge">
                      <span className="hex-badge-inner">{c.level}</span>
                    </b>
                  </span>
                ))}
              </span>
              <span className="lvw-now-hint">
                {multiclassEntry
                  ? `${draft.cls?.class_name} — новый класс: это мультикласс.`
                  : 'Выберите класс, в котором растёт герой, — другой класс станет мультиклассом.'}
              </span>
            </div>
            <ClassStep draft={draft} update={(p) => p.cls && pickClass(p.cls)} />
            {mcProblems.length > 0 && (
              <div className="auth-error cw-error lvw-mc-problems" role="alert">
                {mcProblems.map((m) => (
                  <p key={m}>{m}</p>
                ))}
              </div>
            )}
          </>
        )}
        {step.id === 'levelup' && draft && (
          <LevelUpStep
            draft={draft}
            update={update}
            bundle={bundle}
            bundleLoading={bundleLoading}
            subclassFeatures={subclassFeatures}
            granted={[]}
            options={{ characterLevel: total + 1, multiclassEntry, knownSpells, ownSkills, ownSpells, otherCasters, onlyLatest: true }}
          />
        )}
        {step.id === 'spells' && draft && <SpellsStep draft={draft} update={update} granted={[]} />}
      </div>

      {error && <p className="auth-error cw-error">{error}</p>}

      {createPortal(
        <footer className="cw-foot">
          <div className="cw-foot-inner">
            <Button variant="secondary" onClick={() => go(stepIdx - 1)} disabled={stepIdx === 0 || busy}>
              <ChevronLeft aria-hidden="true" /> Назад
            </Button>
            <span className="cw-foot-hint">
              {!canAdvance && step.id === 'levelup' && (isLast ? 'Примите уровень — и его можно записать в лист' : 'Примите уровень, чтобы продолжить')}
              {step.id === 'class' && mcProblems.length > 0 && 'Мультикласс недоступен по характеристикам'}
            </span>
            {isLast ? (
              <button type="button" className="auth-submit cw-create" onClick={() => void submit()} disabled={busy || !canAdvance}>
                {busy ? 'Повышаем…' : 'Повысить уровень'}
              </button>
            ) : (
              <Button variant="primary" className="cw-next" onClick={() => go(stepIdx + 1)} disabled={!canAdvance || busy}>
                Далее <ChevronRight aria-hidden="true" />
              </Button>
            )}
          </div>
        </footer>,
        document.body,
      )}
    </section>
  )
}
