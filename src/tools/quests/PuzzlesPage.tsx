/**
 * Шифры и головоломки (/tools/puzzles): раздатка для игроков, подсказки и решение для мастера.
 * Головоломку собирает сервер по зерну (/api/quests/puzzle) — ссылка открывает ту же.
 * Свой текст можно зашифровать любым шифром; логические задачи проверены на единственность ответа.
 */
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Dices, Link2, Loader2, Printer } from 'lucide-react'
import { getPuzzle, getPuzzleKinds, type Puzzle, type PuzzleDifficulty, type PuzzleFamily, type PuzzleKind } from '../../api/quests'
import { PuzzleCard } from './Puzzle'
import { useCopy } from '../../hooks/useCopy'

const FAMILY_LABEL: Record<PuzzleFamily, string> = { cipher: 'Шифры', logic: 'Логика', riddle: 'Загадки' }
const DIFFS: { id: PuzzleDifficulty; label: string }[] = [
  { id: 'easy', label: 'Простая' },
  { id: 'medium', label: 'Средняя' },
  { id: 'hard', label: 'Трудная' },
]

type Script = { id: string; font: string; label: string }

export default function PuzzlesPage() {
  const [params, setParams] = useSearchParams()
  const [kinds, setKinds] = useState<PuzzleKind[]>([])
  const [scripts, setScripts] = useState<Script[]>([])
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const { copied, copy } = useCopy()

  const kind = params.get('k') ?? 'caesar'
  const seedRaw = params.get('s')
  const seed = seedRaw && /^\d+$/.test(seedRaw) ? Number(seedRaw) : undefined
  const diffRaw = params.get('d')
  const current = kinds.find((k) => k.id === kind)
  const difficulty = (DIFFS.some((d) => d.id === diffRaw) ? diffRaw : (current?.difficulty ?? 'medium')) as PuzzleDifficulty
  const message = params.get('m') ?? ''
  const script = params.get('sc') ?? 'common'
  const [draft, setDraft] = useState(message)

  useEffect(() => {
    getPuzzleKinds().then(
      (r) => {
        setKinds(r.kinds)
        setScripts(r.scripts)
      },
      () => setFailed(true),
    )
  }, [])

  useEffect(() => {
    let live = true
    setBusy(true)
    getPuzzle({ kind, seed, difficulty, message: message || undefined, script }).then(
      (p) => {
        if (!live) return
        setPuzzle(p)
        setBusy(false)
        setFailed(false)
        // зерно — в адрес: ссылка откроет ту же головоломку
        if (seed == null && p.seed != null) setParams((q) => ({ ...Object.fromEntries(q), s: String(p.seed) }), { replace: true })
      },
      () => {
        if (!live) return
        setFailed(true)
        setBusy(false)
      },
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, seed, difficulty, message, script])

  const change = (next: Record<string, string | null>) => {
    const p: Record<string, string> = Object.fromEntries(params)
    for (const [k, v] of Object.entries(next)) {
      if (v == null || v === '') delete p[k]
      else p[k] = v
    }
    setParams(p)
  }

  const groups = useMemo(() => {
    const out = new Map<PuzzleFamily, PuzzleKind[]>()
    for (const k of kinds) out.set(k.family, [...(out.get(k.family) ?? []), k])
    return [...out]
  }, [kinds])

  const isCipher = current?.family === 'cipher'

  return (
    <section className="qb-page pz-page">
      <header className="qb-head">
        <h1 className="section-title gold-text">Шифры и головоломки</h1>
      </header>
      <div className="pz-layout">
        <nav className="pz-kinds" aria-label="Вид головоломки">
          {groups.map(([family, list]) => (
            <div key={family}>
              <h2>{FAMILY_LABEL[family]}</h2>
              <ul>
                {list.map((k) => (
                  <li key={k.id}>
                    <button
                      type="button"
                      className={k.id === kind ? 'is-on' : ''}
                      aria-current={k.id === kind}
                      onClick={() => change({ k: k.id, s: null, d: null })}
                    >
                      <b>{k.label}</b>
                      <span>{k.about}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="pz-main">
          <div className="qb-bar" role="toolbar" aria-label="Настройки головоломки">
            <span className="it-seg" role="radiogroup" aria-label="Сложность">
              {DIFFS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  role="radio"
                  aria-checked={difficulty === d.id}
                  className={difficulty === d.id ? 'is-on' : ''}
                  onClick={() => change({ d: d.id })}
                >
                  {d.label}
                </button>
              ))}
            </span>
            {kind === 'runes' && (
              <label className="qb-field">
                <span>Письмо</span>
                <select value={script} onChange={(e) => change({ sc: e.target.value })}>
                  {scripts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <span className="qb-bar-gap" />
            <button type="button" className="it-btn is-main" disabled={busy} onClick={() => change({ s: null })}>
              {busy ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Другая
            </button>
            <button type="button" className="it-btn" onClick={() => copy(window.location.href, 'Ссылка на головоломку скопирована')}>
              {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />} Ссылка
            </button>
            <button type="button" className="it-btn" onClick={() => window.print()}>
              <Printer aria-hidden="true" /> Печать
            </button>
          </div>
          {isCipher && (
            <form
              className="pz-message"
              onSubmit={(e) => {
                e.preventDefault()
                change({ m: draft.trim() || null, s: null })
              }}
            >
              <label htmlFor="pz-msg">Свой текст</label>
              <input id="pz-msg" value={draft} maxLength={160} placeholder="Встреча в полночь у старого колодца" onChange={(e) => setDraft(e.target.value)} />
              <button type="submit" className="it-btn">
                Зашифровать
              </button>
            </form>
          )}
          {copied && (
            <p className="it-added" role="status">
              {copied}
            </p>
          )}
          {puzzle ? (
            <div className={busy ? 'pz-busy' : ''}>
              <PuzzleCard key={puzzle.id + difficulty + message + script} p={puzzle} />
            </div>
          ) : (
            <p className="qb-board-msg">{failed ? 'Не удалось связаться с сервером.' : 'Готовим головоломку…'}</p>
          )}
        </div>
      </div>
    </section>
  )
}
