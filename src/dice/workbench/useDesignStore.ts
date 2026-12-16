/**
 * Где живёт набор редактора кубиков: черновик в браузере, «Мои наборы» на сервере, сохранение
 * и выбор «бросать эти кубики», файлы .dce (кнопки и перетаскивание на стол), ссылки
 * ?design=id и ?preset=id, доступ к набору и удаление. Короткие сообщения — в status.
 */
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PRESETS } from '../design/presets'
import { baseSet } from '../design/baseSet'
import { DceError, decodeDce, downloadDce } from '../design/dce'
import { useAuth } from '../../auth/AuthContext'
import { ApiError } from '../../api/http'
import {
  ACCESS_NOT_SAVED,
  accessApplied,
  createDesign,
  deleteDesign,
  fetchDesign,
  listDesigns,
  rememberDesign,
  saveDraft,
  setDesignAccess,
  updateDesign,
  setDesignPortrait,
  type DesignRecord,
  type DesignVisibility,
} from '../design/api'
import { isLockedFinish, type DiceDesign } from '../design/types'
import type { LayerRef, useHistory } from './state'
import { useDelayedEffect } from '../../hooks/useDelayedEffect'
import { copyText } from '../../lib/clipboard'

interface StoreArgs {
  history: ReturnType<typeof useHistory>
  /** id набора из черновика: с ним редактор открылся */
  draftId: string | null
  /** администратору доступны закрытые отделки и секретные заготовки */
  admin: boolean
  setSelected: (ref: LayerRef | null) => void
}

export function useDesignStore({ history, draftId, admin, setSelected }: StoreArgs) {
  const { user, updateMe } = useAuth()
  const { design } = history
  const [designId, setDesignId] = useState<string | null>(draftId)
  const [mine, setMine] = useState<DesignRecord[]>([])
  const [status, setStatus] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const activeId = user?.preferences?.dice?.design_id || null

  // черновик в браузере — всегда, чтобы ничего не пропало
  useDelayedEffect(400, [design, designId], () => saveDraft({ id: designId, design }))

  const refreshMine = useCallback(() => {
    if (!user) return
    listDesigns()
      .then(setMine)
      .catch(() => setMine([]))
  }, [user])
  useEffect(refreshMine, [refreshMine])
  // набор класса не правится: если черновик остался от него — начинаем новый
  const draftIsClass = !!designId && !!mine.find((r) => r.id === designId)?.origin
  useEffect(() => {
    if (!draftIsClass) return
    history.reset(baseSet())
    setDesignId(null)
    setSelected(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftIsClass])
  const own = mine.filter((r) => !r.origin)

  const flash = (text: string) => {
    setStatus(text)
    setTimeout(() => setStatus((s) => (s === text ? null : s)), 3500)
  }

  const save = async () => {
    if (!user) return flash('Войдите, чтобы сохранить набор — черновик хранится в этом браузере')
    setSaving(true)
    try {
      const rec = designId ? await updateDesign(designId, design) : await createDesign(design)
      rememberDesign(rec)
      setDesignId(rec.id)
      refreshMine()
      flash('Сохранено')
      // снимок набора для витрины профиля — в фоне: сохранение его не ждёт
      void import('../design/portrait')
        .then(({ snapshotDesign }) => snapshotDesign(design))
        .then((shot) => setDesignPortrait(rec.id, shot))
        .then((next) => rememberDesign(next))
        .catch(() => undefined)
      return rec
    } catch (e) {
      flash(e instanceof ApiError && e.status === 404 ? 'Сервер ещё не умеет хранить наборы — черновик сохранён в браузере' : 'Не удалось сохранить')
      return null
    } finally {
      setSaving(false)
    }
  }

  /** Сохранить и сделать набор своими кубиками для бросков */
  const adoptAsMine = async () => {
    const rec = await save()
    if (!rec) return
    await updateMe({ preferences: { dice: { design_id: rec.id } } })
      .then(() => flash('Теперь это ваши кубики'))
      .catch(() => flash('Не удалось выбрать набор'))
  }

  /** Новый набор в редакторе: несохранённый, история правок с нуля */
  const startFrom = (next: DiceDesign, id: string | null) => {
    history.reset(next)
    setDesignId(id)
    setSelected(null)
  }
  const open = (rec: DesignRecord) => startFrom(rec.data, rec.id)
  const create = () => startFrom(baseSet(), null)

  /**
   * Чужой набор (копия по ссылке, файл .dce): закрытые отделки (хрусталь, матовое стекло, хром)
   * у не-администратора сменяются глянцем — их выдают за достижения, а не копированием.
   */
  const unlocked = (d: DiceDesign): DiceDesign => {
    if (admin || !isLockedFinish(d.finish)) return d
    setTimeout(() => flash('Эта отделка пока недоступна — набор открыт с глянцем'), 3600)
    return { ...d, finish: 'gloss' }
  }

  // ?preset=id — открыть заготовку (только в разработке). Списка заготовок в редакторе нет:
  // эти наборы забирают со страниц справочника (PageDiceSet), а presets.ts — исходник
  // для vantageserver/data/dice_sets/*.json
  const [params, setParams] = useSearchParams()
  const presetParam = params.get('preset')
  useEffect(() => {
    const p = import.meta.env.DEV ? PRESETS.find((x) => x.id === presetParam && !x.secret && (admin || !x.admin)) : undefined
    if (!p) return
    startFrom(p.make(), null)
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetParam])

  // ?design=id — открыть набор по ссылке: свой — как есть, чужой — копией
  const designParam = params.get('design')
  useEffect(() => {
    if (!designParam) return
    setParams({}, { replace: true })
    void fetchDesign(designParam).then((rec) => {
      if (!rec) return flash('Набор по ссылке не найден')
      if (user && rec.owner_id === user.id) return rec.origin ? flash(`«${rec.name}» — набор класса, его нельзя изменить`) : open(rec)
      // автор запретил забирать (или это набор с сайта): копию не открываем
      if (!rec.copyable) return flash(`«${rec.name}» забрать нельзя — автор закрыл копирование`)
      startFrom(unlocked(rec.data), null)
      flash('Открыта копия чужого набора — сохраните, чтобы он стал вашим')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [designParam])

  /* ---------- файлы .dce ---------- */
  const importFile = async (file: File | null) => {
    if (!file) return
    try {
      const dce = await decodeDce(file)
      startFrom(unlocked(dce.design), null)
      flash(dce.author ? `Открыт «${dce.name}» от @${dce.author.nickname} — сохраните, чтобы он стал вашим` : `Открыт «${dce.name}»`)
    } catch (e) {
      flash(e instanceof DceError ? e.message : 'Не удалось прочитать файл')
    }
  }
  // набор с сайта файлом не уносится — иначе его раздали бы мимо страницы, где он выдаётся
  const fromSite = !!mine.find((r) => r.id === designId)?.origin
  const exportFile = () =>
    fromSite
      ? flash('Набор с сайта нельзя скачать файлом')
      : void downloadDce(design, user ? { nickname: user.nickname, name: user.display_name || undefined } : null).catch(() => flash('Не удалось собрать файл'))
  // перетащить .dce на стол
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
    }
    const drop = (e: DragEvent) => {
      const f = e.dataTransfer?.files?.[0]
      if (!f) return
      e.preventDefault()
      void importFile(f)
    }
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
    }
  })

  /* ---------- «Мои наборы»: ссылка, доступ, удаление ---------- */
  const shareLink = async (rec: DesignRecord) => {
    const url = `${location.origin}/dice?design=${rec.id}`
    flash((await copyText(url)) ? 'Ссылка на набор скопирована' : url)
  }
  const changeAccess = async (rec: DesignRecord, access: { visibility?: DesignVisibility; copyable?: boolean }) => {
    const next = await setDesignAccess(rec.id, access).catch(() => null)
    if (!next) return flash('Не удалось изменить')
    setMine((list) => list.map((r) => (r.id === next.id ? next : r)))
    if (!accessApplied(next, access)) return flash(ACCESS_NOT_SAVED)
    if (access.visibility)
      flash(next.public ? 'Набор виден в вашем профиле' : next.visibility === 'private' ? 'Набор видите только вы' : 'Набор открывается по ссылке')
    else flash(next.copyable ? 'Другие смогут забрать копию' : 'Забрать копию больше нельзя')
  }
  const remove = async (rec: DesignRecord) => {
    if (!window.confirm(`Удалить набор «${rec.name}»?`)) return
    await deleteDesign(rec.id).catch(() => undefined)
    if (rec.id === designId) setDesignId(null)
    refreshMine()
  }

  return {
    user,
    designId,
    activeId,
    own,
    status,
    saving,
    flash,
    save,
    adoptAsMine,
    open,
    create,
    importFile,
    exportFile,
    shareLink,
    changeAccess,
    remove,
  }
}

export type DesignStore = ReturnType<typeof useDesignStore>
