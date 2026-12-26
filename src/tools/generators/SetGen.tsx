/** Генераторы: готовые наборы — НИП, таверна, лавка, поселение, банда, зацепка. */
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, Copy, Dices, Link2, Loader2 } from 'lucide-react'

import { generateSet, rerollSet, type GeneratedSet, type NpcRef, type SetMeta, type ThemeMeta } from '../../api/namegen'
import { refFrom, setRef } from '../../npc/npcRef'
import { CopiedNote, HistoryList, useRollHotkeys } from './kit'
import { NpcPortrait } from './NpcPortrait'
import { NpcTypePicker } from './NpcTypePicker'
import { SetOptions, defaultsOf, type SetOpts } from './SetOptions'
import { QuestButton, SetSheet } from './SetSheet'
import { writeString } from '../../lib/storage'
import { useCopy } from '../../hooks/useCopy'
import { usePreset } from './state'
import { Failed, Pending, RerollBtn } from './ui'
import { NO_THEME, RANDOM_THEME, THEME_KEY, linesOf, readTheme, setLink, setToText, setValueText } from './setLinks'
import { Button, IconButton } from '../../ui/kit'

/** Набор и то, с чем его просили собрать: ссылка повторяет просьбу, а не то, что на странице выбрано сейчас */
interface Rolled {
  set: GeneratedSet
  from: Partial<NpcRef>
}

const titleOf = (set: GeneratedSet) => setValueText(set.fields.find((f) => f.key === set.title_field)?.value ?? set.title)

export function SetGen({ meta, themes }: { meta: SetMeta; themes: ThemeMeta[] }) {
  const [params, setParams] = useSearchParams()
  const fits = (t: string) => t === RANDOM_THEME || t === NO_THEME || meta.themes.includes(t)
  const [theme, setTheme] = useState<string>(() => (fits(readTheme()) ? readTheme() : RANDOM_THEME))
  const [opts, setOpts] = useState<SetOpts>(() => defaultsOf(meta))
  const ask = (from: Partial<NpcRef>, avoid?: string[]) => () => generateSet(meta.id, { ...from, avoid }).then((set): Rolled => ({ set, from }))
  const make = (t = theme, o = opts): (() => Promise<Rolled>) =>
    ask({ theme: t, options: o }, linesOf([p.cur, ...p.history].flatMap((x) => (x ? [x.set] : []))))
  const p = usePreset<Rolled, string>(ask({ theme, options: opts }), ({ set, from }, field) => rerollSet(set, field).then((next) => ({ set: next, from })))
  const { copied, copy } = useCopy()

  useEffect(() => {
    // ссылка «Поделиться» и «Открыть как НИП»: зерно, тема, настройки, известные имя и народ
    const link = refFrom(params)
    if (!link) return p.roll(make())
    const t = link.theme && fits(link.theme) ? link.theme : link.fixed ? theme : RANDOM_THEME
    const o = { ...opts }
    for (const opt of meta.options) {
      const v = link.options?.[opt.key]
      if (v && opt.choices.some((c) => c.key === v)) o[opt.key] = v
    }
    setTheme(t)
    setOpts(o)
    p.roll(ask({ ...link, theme: t, options: o }))
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useRollHotkeys({ roll: () => !p.busy && p.roll(make()), row: () => undefined })

  const change = (t: string, o: SetOpts) => {
    setTheme(t)
    setOpts(o)
    writeString(THEME_KEY, t)
    p.roll(make(t, o))
  }

  const set = p.cur?.set
  const from = p.cur?.from ?? {}
  const head = set?.fields.find((f) => f.key === set.title_field)
  const rb = (key: string, what: string) => <RerollBtn what={what.toLowerCase()} busy={p.busy === key} onClick={() => p.rerollField(key)} />
  const npc = meta.id === 'npc'
  const look = set?.look?.people && set.face != null ? { tags: set.look, face: set.face } : null

  const actions = (
    <div className="gen-actions">
      <Button variant="frame" onClick={() => p.roll(make())} disabled={!!p.busy} title="Пробел">
        {p.busy === 'all' ? <Loader2 className="gen-spin" aria-hidden="true" /> : <Dices aria-hidden="true" />} Ещё
      </Button>
      {npc && <QuestButton npc={set ? setRef(set, from) : null} name={set ? titleOf(set) : ''} />}
      <IconButton label="Копировать текст" disabled={!set} onClick={() => set && copy(setToText(set))}>
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </IconButton>
      <IconButton
        label="Скопировать ссылку"
        disabled={!set || set.seed == null}
        onClick={() => set && copy(setLink(meta, set, from), npc ? 'Ссылка на этого НИП скопирована' : 'Ссылка на этот набор скопирована')}
      >
        <Link2 aria-hidden="true" />
      </IconButton>
      <CopiedNote text={p.failed && set ? 'Не удалось связаться с сервером — попробуйте ещё раз' : copied} />
    </div>
  )

  return (
    <div className={`gen-card${npc ? ' gen-npc-page' : ''}${p.busy === 'all' ? ' is-busy' : ''}`} aria-busy={!!p.busy}>
      <SetOptions
        meta={meta}
        themes={themes}
        theme={theme}
        opts={opts}
        rolled={set?.theme}
        onTheme={(t) => change(t, opts)}
        onOpt={(key, value) => change(theme, { ...opts, [key]: value })}
        onReset={() => change(RANDOM_THEME, defaultsOf(meta))}
      >
        {!npc && actions}
      </SetOptions>

      {!set ? (
        p.failed ? (
          <Failed retry={() => p.roll(make())} />
        ) : (
          <Pending text="Придумываем…" />
        )
      ) : (
        <>
          {npc && (
            <div className="gen-npc-face">
              {look && (
                <NpcPortrait
                  look={look.tags}
                  face={look.face}
                  theme={set.theme}
                  hint={set.portrait}
                  label={`Портрет: ${setValueText(set.fields.find((f) => f.key === 'appearance')?.value ?? '')}`}
                />
              )}
              {actions}
            </div>
          )}
          <div className="gen-set-body">
            {head && (
              <div className="gen-tavern-head">
                <h2 className={`gen-tavern-name${setValueText(head.value).length > 48 ? ' is-long' : ''}`}>{setValueText(head.value)}</h2>
                {rb(head.key, head.label)}
              </div>
            )}
            <SetSheet
              set={set}
              fields={set.fields.filter((f) => f !== head)}
              acts={(f) =>
                f.key === 'appearance' && set.state.type ? (
                  <span className="gen-line-acts">
                    <NpcTypePicker
                      set={set}
                      busy={!!p.busy}
                      onPick={(id) => p.rerollField(f.key, (cur) => rerollSet(cur.set, f.key, id).then((next) => ({ ...cur, set: next })))}
                    />
                    {rb(f.key, f.label)}
                  </span>
                ) : (
                  rb(f.key, f.label)
                )
              }
            />
            {meta.note && <p className="it-note">{meta.note}</p>}
            {meta.id === 'hook' && (
              <p className="it-note">
                <Link to="/tools/quests">Целое задание — с людьми, местами, боями и развилками — на доске заданий</Link>
              </p>
            )}
            <HistoryList items={p.history} label={({ set: x }) => `${titleOf(x)}${x.theme ? ` · ${x.theme_label}` : ''}`} onPick={p.pickHistory} />
          </div>
        </>
      )}
    </div>
  )
}
