/**
 * Действия комнаты для палитры Ctrl+K: лист, стол, линейка, статьи, лента, а мастеру —
 * разделы колонки, заметки и звук. Каждое действие вызывает то же, что кнопка
 * на экране: переход, команду колонке или тот же запрос к серверу.
 * Ничего не рисует; пока смонтирован, палитра открывается и в комнате.
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AudioLines,
  BookOpen,
  CloudRain,
  ExternalLink,
  Hexagon,
  LayoutList,
  Map as MapIcon,
  MessageCircle,
  Music,
  Ruler,
  ScrollText,
  Skull,
  Swords,
  UserRound,
  VolumeX,
} from 'lucide-react'
import { emitRoomCommand } from '../commands'
import { useRoom } from '../RoomProvider'
import { listNotes } from '../roomsApi'
import { openPopout } from '../../popout/store'
import { applyMix, playPad, silence, soundMixes } from '../audio/actions'
import type { SoundMix } from '../roomsApi'
import { onPaletteOpen, setPaletteCommands, type PaletteCommand } from '../../search/paletteCommands'

const ACT = 'Действия'
const DM = 'Мастер'
const PAGES = 'Статьи'
const HEROES = 'Герои'
const SOUND = 'Звук'

export function RoomCommands() {
  const { roomId, data, isDm } = useRoom()
  const navigate = useNavigate()
  const [dmNotes, setDmNotes] = useState<{ id: string; title: string; folder: string | null }[]>([])
  const [mixes, setMixes] = useState<SoundMix[]>([])

  // атмосферы мастера: свежие при каждом открытии палитры
  useEffect(() => {
    if (!isDm) return
    let alive = true
    const load = (fresh: boolean) => void soundMixes(fresh).then((list) => alive && setMixes(list))
    load(false)
    const off = onPaletteOpen(() => load(true))
    return () => {
      alive = false
      off()
    }
  }, [isDm])

  // страницы кодекса мастера: свежие при каждом открытии палитры
  useEffect(() => {
    if (!isDm) return
    let alive = true
    const load = () =>
      listNotes(roomId).then(
        (list) => alive && setDmNotes(list.map((n) => ({ id: n.id, title: n.title, folder: n.folder }))),
        () => undefined,
      )
    void load()
    const off = onPaletteOpen(() => void load())
    return () => {
      alive = false
      off()
    }
  }, [isDm, roomId])

  const mine = data?.me.room_character_id ?? null
  const inCombat = !!data?.combat && data.combat.status !== 'ended'
  const hasMap = !!data?.activeMap
  const shared = data?.sharedNotes
  const characters = data?.characters
  const audio = data?.room.audio

  const list = useMemo<PaletteCommand[]>(() => {
    const out: PaletteCommand[] = []
    const heroName = (id: string) => characters?.find((c) => c.id === id)?.name ?? 'Лист героя'
    if (mine) {
      out.push({
        id: 'sheet.me',
        group: ACT,
        label: 'Открыть мой лист',
        icon: UserRound,
        keywords: ['персонаж', 'герой', 'character sheet'],
        run: () => navigate(`/rooms/${roomId}?hero=me`),
      })
      out.push({
        id: 'sheet.me.popout',
        group: ACT,
        label: 'Вынести мой лист в окно',
        icon: ExternalLink,
        keywords: ['окно', 'второй экран', 'pop out'],
        run: () => openPopout('sheet', mine, heroName(mine)),
      })
    }
    out.push({
      id: 'feed',
      group: ACT,
      label: 'Лента: чат и броски',
      icon: MessageCircle,
      keywords: ['чат', 'журнал', 'сообщение', 'chat'],
      run: () => emitRoomCommand({ type: 'panel.open', tab: 'feed' }),
    })
    out.push({
      id: 'go.table',
      group: ACT,
      label: inCombat ? 'К схватке' : 'К столу и карте',
      icon: inCombat ? Swords : Hexagon,
      keywords: ['карта', 'сцена', 'стол', 'map'],
      run: () => navigate(`/rooms/${roomId}`),
    })
    if (hasMap)
      out.push({
        id: 'ruler',
        group: ACT,
        label: 'Линейка: включить или выключить',
        icon: Ruler,
        hint: 'R',
        keywords: ['измерить', 'расстояние', 'ruler'],
        run: () => emitRoomCommand({ type: 'ruler.toggle' }),
      })
    if (isDm) {
      out.push({
        id: 'dm.creatures',
        group: DM,
        label: 'Разместить существо',
        icon: Skull,
        hint: 'мастер',
        keywords: ['монстр', 'бестиарий', 'добавить', 'creature'],
        run: () => emitRoomCommand({ type: 'screen.leaf', leaf: 'creatures' }),
      })
      out.push({
        id: 'dm.maps',
        group: DM,
        label: 'Карты',
        icon: MapIcon,
        hint: 'мастер',
        keywords: ['карта', 'локация', 'map'],
        run: () => emitRoomCommand({ type: 'screen.leaf', leaf: 'maps' }),
      })
      out.push({
        id: 'dm.sound',
        group: DM,
        label: 'Звуки и музыка',
        icon: Music,
        hint: 'мастер',
        keywords: ['музыка', 'атмосфера', 'саундборд'],
        run: () => emitRoomCommand({ type: 'screen.leaf', leaf: 'sound' }),
      })
      out.push({
        id: 'dm.screen',
        group: DM,
        label: 'Ширма: отряд, имена, часы',
        icon: LayoutList,
        hint: 'мастер',
        keywords: ['пассивная внимательность', 'имя', 'генератор', 'часы'],
        run: () => emitRoomCommand({ type: 'screen.leaf', leaf: 'screen' }),
      })
      out.push({
        id: 'dm.kb',
        group: DM,
        label: 'Заметки кампании',
        icon: BookOpen,
        hint: 'мастер',
        keywords: ['кодекс', 'база знаний', 'заметки', 'kb'],
        run: () => emitRoomCommand({ type: 'kb.open' }),
      })
      for (const m of mixes) {
        out.push({
          id: `sound.mix.${m.id}`,
          group: SOUND,
          label: `Атмосфера: ${m.title}`,
          icon: CloudRain,
          hint: audio?.mix_id === m.id ? 'звучит' : m.mine ? 'своя' : undefined,
          keywords: ['звук', 'фон', 'атмосфера', 'эмбиент', ...m.layers.map((l) => l.name)],
          run: () => void applyMix(roomId, m).catch(() => undefined),
        })
      }
      if (audio?.layers?.length) {
        out.push({
          id: 'sound.silence',
          group: SOUND,
          label: 'Атмосфера: тишина',
          icon: VolumeX,
          keywords: ['звук', 'выключить фон', 'стоп'],
          run: () => void silence(roomId).catch(() => undefined),
        })
      }
      for (const p of audio?.pads ?? []) {
        out.push({
          id: `sound.pad.${p.id}`,
          group: SOUND,
          label: `Звук: ${p.label}`,
          icon: AudioLines,
          keywords: ['эффект', 'саундборд', 'sfx'],
          run: () => void playPad(roomId, p.id).catch(() => undefined),
        })
      }
      for (const c of characters ?? []) {
        out.push({ id: `hero.${c.id}`, group: HEROES, label: `Лист: ${c.name}`, icon: UserRound, run: () => navigate(`/rooms/${roomId}?hero=${c.id}`) })
      }
    }
    const pages = isDm ? dmNotes : (shared ?? [])
    for (const n of pages) {
      out.push({
        id: `page.${n.id}`,
        group: PAGES,
        label: n.title || 'Без названия',
        icon: ScrollText,
        hint: n.folder ?? undefined,
        keywords: ['статья', 'страница', ...(n.folder ? [n.folder] : [])],
        run: () => emitRoomCommand({ type: 'article.open', id: n.id }),
      })
    }
    return out
  }, [mine, inCombat, hasMap, isDm, characters, dmNotes, shared, navigate, roomId, mixes, audio])

  useEffect(() => {
    setPaletteCommands(list)
  }, [list])
  useEffect(() => () => setPaletteCommands(null), [])
  return null
}
