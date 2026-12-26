/** Генераторы: готовые наборы — НИП, таверна, лавка, поселение, банда, зацепка. */
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, Copy, Dices, Link2, Loader2, UserRound } from 'lucide-react'

import { generateSet, rerollSet, type GeneratedSet, type SetPerson, type SetMeta, type ThemeMeta } from '../../api/namegen'
import { CopiedNote, HistoryList, Seg, useRollHotkeys } from './kit'
import { GoodsList } from './GoodsList'
import { NpcPortrait } from './NpcPortrait'
import { NpcTypePicker } from './NpcTypePicker'
import { writeString } from '../../lib/storage'
import { useCopy } from '../../hooks/useCopy'
import { usePreset } from './state'
import { Failed, Pending, RerollBtn } from './ui'
import { NO_THEME, RANDOM_THEME, THEME_KEY, goodsSource, npcHref, readTheme, setLink, setToText, setValueText } from './setLinks'
import { Button, Segmented } from '../../ui/kit'

export function PersonLink({ p, set }: { p: SetPerson; set: GeneratedSet }) {
  return (
    <Link
      className="gen-person"
      to={npcHref(p, set)}
      title={`Открыть как НИП: ${p.name} — внешность, характер, тайна…`}
      aria-label={`Открыть как НИП: ${p.name}`}
    >
      <UserRound aria-hidden="true" />
    </Link>
  )
}

export function SetGen({ meta, themes }: { meta: SetMeta; themes: ThemeMeta[] }) {
  const [params, setParams] = useSearchParams()
  const own = themes.filter((t) => meta.themes.includes(t.id))
  const fits = (t: string) => t === RANDOM_THEME || t === NO_THEME || meta.themes.includes(t)
  const [theme, setTheme] = useState<string>(() => (fits(readTheme()) ? readTheme() : RANDOM_THEME))
  const [opts, setOpts] = useState<Record<string, string>>(() => Object.fromEntries(meta.options.map((o) => [o.key, o.default])))
  const make =
    (t = theme, o = opts, seed?: number) =>
    () =>
      generateSet(meta.id, { theme: t, options: o, seed })
  const p = usePreset<GeneratedSet, string>(make(), rerollSet)
  const { copied, copy } = useCopy()

  useEffect(() => {
    // ссылка «Поделиться»: ?seed=…&theme=…&o.people=… — тот же набор
    const seed = Number(params.get('seed'))
    const linkTheme = params.get('theme')
    const person = params.get('person')
    if (meta.id === 'npc' && person) {
      // «Открыть как НИП» из другого набора: тот же человек целиком, в теме того набора
      const t = linkTheme && fits(linkTheme) ? linkTheme : theme
      const sex = params.get('sex') === 'f' ? 'f' : 'm'
      const role = params.get('role')
      setTheme(t)
      p.roll(() =>
        generateSet('npc', {
          theme: t,
          options: opts,
          fixed: { name: person, ...(role ? { occupation: role } : {}) },
          state: { people: params.get('people') ?? '', sex, gen: params.get('gen') ?? '' },
        }),
      )
      setParams({}, { replace: true })
    } else if (params.has('seed') && Number.isInteger(seed) && seed >= 0) {
      const t = linkTheme && fits(linkTheme) ? linkTheme : RANDOM_THEME
      const o = { ...opts }
      for (const opt of meta.options) {
        const v = params.get(`o.${opt.key}`)
        if (v && opt.choices.some((c) => c.key === v)) o[opt.key] = v
      }
      setTheme(t)
      setOpts(o)
      p.roll(make(t, o, seed))
      setParams({}, { replace: true })
    } else p.roll(make())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useRollHotkeys({ roll: () => !p.busy && p.roll(make()), row: () => undefined })

  const chooseTheme = (t: string) => {
    setTheme(t)
    writeString(THEME_KEY, t)
    p.roll(make(t))
  }
  const chooseOpt = (key: string, value: string) => {
    const o = { ...opts, [key]: value }
    setOpts(o)
    p.roll(make(theme, o))
  }

  const set = p.cur
  const head = set?.fields.find((f) => f.key === set.title_field)
  const rest = set?.fields.filter((f) => f !== head) ?? []
  const rb = (key: string, what: string) => <RerollBtn what={what.toLowerCase()} busy={p.busy === key} onClick={() => p.rerollField(key)} />
  const look = set?.look?.people && set.face != null ? { tags: set.look, face: set.face } : null
  const rolled = theme === RANDOM_THEME ? set?.theme : null

  return (
    <div className={`gen-card${p.busy === 'all' ? ' is-busy' : ''}`} aria-busy={!!p.busy}>
      <div className="gen-opts">
        <Segmented
          className="gen-themes"
          label="Тема набора"
          value={theme}
          options={[
            { id: RANDOM_THEME, label: 'Случайная', description: 'Каждый раз новая тема' },
            { id: NO_THEME, label: 'Без темы', description: 'Всё вперемешку, как в любом краю' },
            ...own,
          ].map((t) => ({
            value: t.id,
            label: (
              <span
                className={rolled === t.id ? 'gen-rolled' : undefined}
                title={rolled === t.id ? `Выпала эта тема. ${t.description} Нажмите, чтобы оставить её.` : t.description}
              >
                {t.label}
              </span>
            ),
          }))}
          onChange={chooseTheme}
        />
        {meta.options.length > 0 && (
          <div className="gen-opts-row">
            {meta.options.map((o) =>
              o.choices.length <= 4 ? (
                <Seg key={o.key} value={opts[o.key] ?? o.default} options={o.choices} label={o.label} onChange={(v) => chooseOpt(o.key, v)} />
              ) : (
                <Segmented
                  key={o.key}
                  label={o.label}
                  value={opts[o.key] ?? ''}
                  options={o.choices.map((c) => ({ value: c.key, label: c.label }))}
                  onChange={(v) => chooseOpt(o.key, v)}
                />
              ),
            )}
          </div>
        )}
      </div>

      {!set ? (
        p.failed ? (
          <Failed retry={() => p.roll(make())} />
        ) : (
          <Pending text="Придумываем…" />
        )
      ) : (
        <div className={look ? 'gen-npc' : 'gen-set-body'}>
          {look && (
            <NpcPortrait
              look={look.tags}
              face={look.face}
              theme={set.theme}
              label={`Портрет: ${setValueText(set.fields.find((f) => f.key === 'appearance')?.value ?? '')}`}
            />
          )}
          {head && (
            <div className="gen-tavern-head">
              <h2 className={`gen-tavern-name${setValueText(head.value).length > 48 ? ' is-long' : ''}`}>{setValueText(head.value)}</h2>
              {rb(head.key, head.label)}
            </div>
          )}

          <dl className="gen-sheet">
            {rest.map((f) => (
              <div key={f.key} className="gen-line">
                <dt>{f.label}</dt>
                <dd>
                  {Array.isArray(f.value) && f.items ? (
                    <GoodsList values={f.value} items={f.items} source={goodsSource(set)} />
                  ) : Array.isArray(f.value) ? (
                    <ul className="gen-set-list">
                      {f.value.map((x, i) => (
                        <li key={i}>
                          {x}
                          {f.persons
                            ?.filter((w) => w.line === i)
                            .map((w) => (
                              <PersonLink key={w.name} p={w} set={set} />
                            ))}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <>
                      {f.value}
                      {f.persons
                        ?.filter((x) => x.line == null)
                        .map((x) => (
                          <PersonLink key={x.name} p={x} set={set} />
                        ))}
                    </>
                  )}
                </dd>
                {f.key === 'appearance' && set.state.type ? (
                  <span className="gen-line-acts">
                    <NpcTypePicker set={set} busy={!!p.busy} onPick={(id) => p.rerollField(f.key, (cur) => rerollSet(cur, f.key, id))} />
                    {rb(f.key, f.label)}
                  </span>
                ) : (
                  rb(f.key, f.label)
                )}
              </div>
            ))}
          </dl>
        </div>
      )}

      <div className="gen-actions">
        <Button variant="flat" onClick={() => p.roll(make())} disabled={!!p.busy}>
          {p.busy === 'all' ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Ещё
        </Button>
        <Button variant="flat" disabled={!set} onClick={() => set && copy(setToText(set))}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Копировать
        </Button>
        <Button
          variant="flat"
          disabled={!set || set.seed == null}
          onClick={() => set && copy(setLink(meta, set, theme), 'Ссылка на этот набор скопирована')}
          title={set && set.seed == null ? 'После переброса строки набор не повторить ссылкой — нажмите «Ещё»' : 'Ссылка откроет этот же набор'}
        >
          <Link2 aria-hidden="true" /> Ссылка
        </Button>
        <span className="it-note gen-keys">
          <kbd>Пробел</kbd> ещё
        </span>
      </div>
      <CopiedNote text={p.failed && set ? 'Не удалось связаться с сервером — попробуйте ещё раз' : copied} />
      {meta.note && <p className="it-note">{meta.note}</p>}
      {meta.id === 'hook' && (
        <p className="it-note">
          <Link to="/tools/quests">Целое задание — с людьми, местами, боями и развилками — на доске заданий</Link>
        </p>
      )}

      <HistoryList
        items={p.history}
        label={(x) => `${setValueText(x.fields.find((f) => f.key === x.title_field)?.value ?? x.title)}${x.theme ? ` · ${x.theme_label}` : ''}`}
        onPick={p.pickHistory}
      />
    </div>
  )
}
