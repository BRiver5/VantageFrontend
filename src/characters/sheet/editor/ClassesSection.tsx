/** Раздел «Класс и уровень»: классы, подклассы, мультикласс */
import { edLabel } from '../editorData'
import { GraduationCap, Plus, Trash2 } from 'lucide-react'
import type { GameClass, Subclass } from '../../../api'
import type { Character, ClassLevel } from '../../../types/character'
import { EdField, EdSection, Stepper } from '../../editorFields'
import { Button, IconButton, Select } from '../../../ui/kit'

type Props = {
  c: Character
  level: number
  classCatalog: GameClass[]
  subclasses: Record<string, Subclass[]>
  setClasses: (fn: (list: ClassLevel[]) => ClassLevel[]) => void
  setClass: (i: number, patch: Partial<ClassLevel>) => void
}

export function ClassesSection({ c, level, classCatalog, subclasses, setClasses, setClass }: Props) {
  return (
    <EdSection
      id="classes"
      icon={GraduationCap}
      title="Класс и уровень"
      lead="Обычно уровень повышают пунктом «Новый уровень» в меню ☰ на листе: там бросок хитов, выбор подкласса и список новых умений. Здесь — правка вручную."
      actions={
        <Button
          variant="frame"
          size="sm"
          onClick={() => setClasses((list) => [...list, { class_id: '', level: 1, subclass_id: null, hp_rolls: [] }])}
          disabled={level >= 20}
        >
          <Plus aria-hidden="true" /> мультикласс
        </Button>
      }
    >
      <div className="ed-table ed-table--classes">
        <div className="ed-tr ed-th">
          <span>Класс</span>
          <span>Подкласс</span>
          <span>Уровень</span>
          <span>Кость хитов</span>
          <span />
        </div>
        {c.classes.map((cl, i) => {
          const cat = classCatalog.find((x) => x.id === cl.class_id)
          const subs = subclasses[cl.class_id] ?? []
          return (
            <div key={i} className="ed-tr">
              <Select
                size="sm"
                label="Класс"
                placeholder="— класс —"
                value={cl.class_id}
                options={[{ value: '', label: '— класс —' }, ...classCatalog.map((x) => ({ value: x.id, label: edLabel(x.class_name, x.editions) }))]}
                onChange={(v) => setClass(i, { class_id: v, subclass_id: null })}
              />
              <Select
                size="sm"
                label="Подкласс"
                placeholder={cat?.subclass_level && cl.level < cat.subclass_level ? `с ${cat.subclass_level} ур.` : 'нет'}
                value={cl.subclass_id ?? ''}
                disabled={subs.length === 0}
                options={[
                  { value: '', label: cat?.subclass_level && cl.level < cat.subclass_level ? `с ${cat.subclass_level} ур.` : 'нет' },
                  ...subs.map((s) => ({ value: s.id, label: s.subclass_name })),
                ]}
                onChange={(v) => setClass(i, { subclass_id: v || null })}
              />
              <Stepper
                label="Уровень"
                value={cl.level}
                min={1}
                max={20 - (level - cl.level)}
                onChange={(v) =>
                  // броски хитов — по одному на уровень после первого
                  setClass(i, { level: v, hp_rolls: cl.hp_rolls.slice(0, Math.max(0, i === 0 ? v - 1 : v)) })
                }
              />
              <span className="ed-readout">к{cat?.hit_dice ?? '—'}</span>
              <IconButton danger label="Убрать класс" onClick={() => setClasses((list) => list.filter((_, j) => j !== i))} disabled={c.classes.length <= 1}>
                <Trash2 aria-hidden="true" />
              </IconButton>
            </div>
          )
        })}
      </div>
      <div className="ed-grid">
        <EdField label="Общий уровень" hint="сумма классов">
          <span className="ed-readout">{level}</span>
        </EdField>
      </div>
    </EdSection>
  )
}
