/**
 * Состояние колёс и всплывающих окон над холстом редактора сцены (что открыто и где), предпросмотр
 * времени суток и погоды, обстановка помещения пресетом и помещение под курсором.
 */
import { useRef, useState } from 'react'
import type { BattleMap, Pt } from '../maps/types'
import type { ObjectMenu, OpeningMenu, RoomFill, SpaceMenu, WallMenu } from './editorCtx'

export function useCanvasMenus() {
  // preview — пока тянут ручку времени в круговом меню
  const [dayPreview, setDayPreview] = useState<number | null>(null)
  const [radial, setRadial] = useState<{ x: number; y: number } | null>(null)
  /** колесо пространства (ПКМ внутри замкнутых стен) и выбор пола для него */
  const [spaceMenu, setSpaceMenu] = useState<SpaceMenu | null>(null)
  /** пресет «помещение»: помещение под курсором и обставленное, ждущее «принять / убрать / ещё раз» */
  const [roomHover, setRoomHover] = useState<Pt[] | null>(null)
  const roomProbe = useRef<{ p: Pt; t: number } | null>(null)
  const [fill, setFill] = useState<RoomFill | null>(null)
  /** ПКМ по объекту: колесо его свойств */
  const [objMenu, setObjMenu] = useState<ObjectMenu | null>(null)
  /** ПКМ по стене — что встроить; по двери/окну — его колесо */
  const [wallMenu, setWallMenu] = useState<WallMenu | null>(null)
  const [openMenu, setOpenMenu] = useState<OpeningMenu | null>(null)
  /** выбор двери/окна из библиотеки (из колеса проёма) */
  const [portalPop, setPortalPop] = useState<OpeningMenu | null>(null)
  /** картинка для контура объекта догрузилась — перерисовать наложение */
  const [outlineReady, setOutlineReady] = useState(0)
  const [floorPop, setFloorPop] = useState<SpaceMenu | null>(null)
  /** первая правка размера плитки пола — новая точка отмены, дальше — без */
  const tileDrag = useRef(true)
  const [weatherPreview, setWeatherPreview] = useState<BattleMap['weather'] | null>(null)
  return {
    dayPreview,
    setDayPreview,
    radial,
    setRadial,
    spaceMenu,
    setSpaceMenu,
    roomHover,
    setRoomHover,
    roomProbe,
    fill,
    setFill,
    objMenu,
    setObjMenu,
    wallMenu,
    setWallMenu,
    openMenu,
    setOpenMenu,
    portalPop,
    setPortalPop,
    outlineReady,
    setOutlineReady,
    floorPop,
    setFloorPop,
    tileDrag,
    weatherPreview,
    setWeatherPreview,
  }
}

export type CanvasMenusState = ReturnType<typeof useCanvasMenus>
