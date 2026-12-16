/**
 * Настройки инструментов редактора сцены: форма и вид стен, путь, кисти рельефа и воды, помещения,
 * объекты (ассет, его угол, россыпь), правила местности, жетон. Живут, пока открыт редактор.
 */
import { useEffect, useState } from 'react'
import { INTERIOR_LIGHT } from '../scene/interiors'
import type { Pick } from './pick'
import { RELIEF_BRUSH, type ReliefBrush } from './ReliefDock'
import { PATH_DEFAULTS, WALL_DEFAULTS, type PathDefaults, type WallDefaults } from './sceneOps'
import type { Brush, ObjectSettings, Stamp, WallMode } from './types'
import { WATER_BRUSH, type WaterBrush } from './WaterDock'

export function useToolSettings() {
  const [wallMode, setWallMode] = useState<WallMode>('line')
  const [wallDef, setWallDef] = useState<WallDefaults>(WALL_DEFAULTS)
  const [pathDef, setPathDef] = useState<PathDefaults>(PATH_DEFAULTS)
  const [reliefBrush, setReliefBrush] = useState<ReliefBrush>(RELIEF_BRUSH)
  const [waterBrush, setWaterBrush] = useState<WaterBrush>(WATER_BRUSH)
  /** помещения: выбранное и свет у новых */
  const [selRoom, setSelRoom] = useState<string | null>(null)
  const [roomLight, setRoomLight] = useState(INTERIOR_LIGHT)
  const [obj, setObj] = useState<ObjectSettings>({ snap: false, scatter: false, radius: 220, count: 6, preset: 'grove', density: 1 })
  const [brush, setBrush] = useState<Brush>('difficult')
  const [pick, setPick] = useState<Pick | null>(null)
  /** угол, с которым встанет выбранный ассет (колёсико над картой); новый ассет — с нуля */
  const [placeRot, setPlaceRot] = useState(0)
  useEffect(() => setPlaceRot(0), [pick])
  const [scatterSet, setScatterSet] = useState<Pick[]>([])
  const [stamp, setStamp] = useState<Stamp | null>(null)
  const [stampHidden, setStampHidden] = useState(false)
  return {
    wallMode,
    setWallMode,
    wallDef,
    setWallDef,
    pathDef,
    setPathDef,
    reliefBrush,
    setReliefBrush,
    waterBrush,
    setWaterBrush,
    selRoom,
    setSelRoom,
    roomLight,
    setRoomLight,
    obj,
    setObj,
    brush,
    setBrush,
    pick,
    setPick,
    placeRot,
    setPlaceRot,
    scatterSet,
    setScatterSet,
    stamp,
    setStamp,
    stampHidden,
    setStampHidden,
  }
}

export type ToolSettings = ReturnType<typeof useToolSettings>
