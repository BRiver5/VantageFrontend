/** Портрет набора: снимок d20 (свой или официального набора), а пока снимка нет — старшая грань в 2D */
import type { DesignRecord } from './api'
import DesignThumb from './DesignThumb'
import { portraitOf } from './portraitUrl'

export default function SetPortrait({ rec, size }: { rec: DesignRecord; size: number }) {
  const src = portraitOf(rec)
  if (src) return <img className="dk-portrait" src={src} alt="" width={size} height={size} loading="lazy" decoding="async" draggable={false} />
  return (
    <span className="dk-portrait is-flat" style={{ width: size, height: size }}>
      <DesignThumb design={rec.data} size={Math.round(size * 0.62)} />
    </span>
  )
}
