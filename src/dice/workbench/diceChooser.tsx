/**
 * Левая колонка редактора кубиков (на телефоне — шторка «Кубик и наборы»): вкладки кубиков набора,
 * форма, вращение и свет превью, пробный бросок, перенос оформления на другие кубики и «Мои наборы».
 */
import type { Dispatch, SetStateAction } from 'react'
import { Dices, Trash2 } from 'lucide-react'
import AccessRows from '../design/AccessRows'
import { DieImage } from '../diceAssets'
import { DIE_KINDS, type DiceDesign, type DieKind } from '../design/types'
import { STAGES, STAGE_TITLES, type Stage } from './stage'
import { ShapeSwitch } from './bodyPanel'
import { paintCss } from './panelUtils'
import { ownDesignParts } from './state'
import type { DesignStore } from './useDesignStore'

/** Перенос оформления: на какие кубики (null — окошко закрыто) и у каких из них уже своё */
export interface CopyState {
  copyTo: DieKind[] | null
  setCopyTo: Dispatch<SetStateAction<DieKind[] | null>>
  copyOwn: (readonly [DieKind, string[]])[]
  copyDesign: () => void
}

interface ChooserProps {
  design: DiceDesign
  die: DieKind
  admin: boolean
  onDie: (d: DieKind) => void
  onShape: (d: DiceDesign) => void
  autoRotate: boolean
  setAutoRotate: (on: boolean) => void
  stage: Stage
  setStage: (s: Stage) => void
  tryRoll: (notation: string | string[]) => void
  copy: CopyState
  store: DesignStore
}

export function DiceChooser({ design, die, admin, onDie, onShape, autoRotate, setAutoRotate, stage, setStage, tryRoll, copy, store }: ChooserProps) {
  return (
    <>
      <div className="dw-dice" role="tablist" aria-label="Кубик набора">
        {DIE_KINDS.map((d) => {
          const own = ownDesignParts(design.dice[d])
          return (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={d === die}
              className={`${d === die ? 'is-on' : ''}${own.length ? ' has-own' : ''}`}
              title={own.length ? `У ${d} своё оформление: ${own.join(', ')}` : undefined}
              onClick={() => onDie(d)}
            >
              <DieImage type={Number(d.slice(1)) as 4} size={30} />
              <span>{d}</span>
            </button>
          )
        })}
      </div>
      <div className="dw-left-rows">
        <ShapeSwitch design={design} die={die} admin={admin} onChange={onShape} />
        <label className="dw-inline">
          <input type="checkbox" checked={autoRotate} onChange={(e) => setAutoRotate(e.target.checked)} />
          Вращать сам
        </label>
        <label className="dw-inline">
          Свет
          <select value={stage} onChange={(e) => setStage(e.target.value as Stage)} aria-label="Свет и фон превью">
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_TITLES[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="dw-try" role="group" aria-label="Пробный бросок">
        <button type="button" onClick={() => tryRoll(`1${die}`)} title="Бросить этот кубик на стол — как в игре">
          <Dices size={15} /> Бросить {die}
        </button>
        <button type="button" onClick={() => tryRoll(DIE_KINDS.map((d) => `1${d}`))} title="Бросить весь набор">
          Весь набор
        </button>
      </div>
      <CopyBox design={design} die={die} copy={copy} />
      {store.user && store.own.length > 0 && <MineList store={store} />}
    </>
  )
}

/** «Перенести оформление d20…»: выбрать кубики, предупредить о замене их своего оформления */
function CopyBox({ design, die, copy }: { design: DiceDesign; die: DieKind; copy: CopyState }) {
  const { copyTo, setCopyTo, copyOwn, copyDesign } = copy
  return (
    <div className="dw-copy">
      <button type="button" className="dw-link" aria-expanded={!!copyTo} onClick={() => setCopyTo((c) => (c ? null : DIE_KINDS.filter((d) => d !== die)))}>
        Перенести оформление {die}…
      </button>
      {copyTo && (
        <div className="dw-copy-box">
          <p>Корпус, числа, форма, слои и слова на гранях {die} заменят оформление выбранных кубиков:</p>
          <div className="dw-copy-dice">
            {DIE_KINDS.filter((d) => d !== die).map((d) => (
              <label key={d} className={`dw-inline${ownDesignParts(design.dice[d]).length ? ' has-own' : ''}`}>
                <input
                  type="checkbox"
                  checked={copyTo.includes(d)}
                  onChange={(e) => setCopyTo((c) => (c ? (e.target.checked ? [...c, d] : c.filter((x) => x !== d)) : c))}
                />
                {d}
              </label>
            ))}
          </div>
          {copyOwn.length > 0 && (
            <p className="dw-copy-warn" role="alert">
              Уже своё оформление, будет заменено:
              {copyOwn.map(([d, p]) => (
                <span key={d}>
                  <b>{d}</b> — {p.join(', ')}
                </span>
              ))}
            </p>
          )}
          <span className="dw-inline">
            <button type="button" className="dw-primary" disabled={!copyTo.length} onClick={copyDesign}>
              Перенести
            </button>
            <button type="button" className="dw-link" onClick={() => setCopyTo(null)}>
              Отмена
            </button>
          </span>
        </div>
      )}
    </div>
  )
}

/** Свои сохранённые наборы: открыть, удалить; у открытого — доступ и ссылка */
function MineList({ store }: { store: DesignStore }) {
  const { own, designId, activeId } = store
  return (
    <div className="dw-mine">
      <h4>Мои наборы</h4>
      <ul>
        {own.map((r) => (
          <li key={r.id} className={r.id === designId ? 'is-on' : ''}>
            <div className="dw-mine-row">
              <button type="button" onClick={() => store.open(r)} aria-current={r.id === designId || undefined}>
                <span className="dw-set-swatch" style={{ background: paintCss(r.data.body) }} />
                {r.name}
                {r.id === activeId && <em>бросаю</em>}
              </button>
              <button
                type="button"
                className="dw-icon dw-mine-icon"
                onClick={() => void store.remove(r)}
                title="Удалить набор"
                aria-label={`Удалить набор «${r.name}»`}
              >
                <Trash2 size={15} />
              </button>
            </div>
            {r.id === designId && (
              <AccessRows rec={r} onChange={(a) => void store.changeAccess(r, a)}>
                {/* закрытый набор по ссылке никому не откроется — копировать нечего */}
                {r.visibility !== 'private' && (
                  <>
                    <dt>Ссылка</dt>
                    <dd>
                      <button type="button" className="is-act" onClick={() => void store.shareLink(r)}>
                        Скопировать
                      </button>
                    </dd>
                  </>
                )}
              </AccessRows>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
