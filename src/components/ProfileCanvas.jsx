import { useEffect, useMemo, useRef, useState } from 'react'
import { DIMENSIONS } from '../constants.js'
import { curveToTension, hasCustomProfile, sampleCustomPolyline } from '../profile.js'
import { makeProfile } from '../geometry.js'

const PAD_WIDE = { top: 28, right: 28, bottom: 36, left: 52 }
const PAD_MID = { top: 24, right: 18, bottom: 30, left: 40 }
const PAD_NARROW = { top: 18, right: 12, bottom: 26, left: 32 }

function padForWidth(width) {
  if (width < 280) return PAD_NARROW
  if (width < 380) return PAD_MID
  return PAD_WIDE
}

function mapPoint(t, r, height, maxR, width, svgHeight, pad) {
  const plotW = width - pad.left - pad.right
  const plotH = svgHeight - pad.top - pad.bottom
  const x = pad.left + (r / maxR) * plotW
  const y = pad.top + (1 - t) * plotH
  return { x, y }
}

function unmapPoint(clientX, clientY, svg, height, maxR, width, svgHeight, pad) {
  const rect = svg.getBoundingClientRect()
  const x = ((clientX - rect.left) / rect.width) * width
  const y = ((clientY - rect.top) / rect.height) * svgHeight
  const plotW = width - pad.left - pad.right
  const plotH = svgHeight - pad.top - pad.bottom
  const r = ((x - pad.left) / plotW) * maxR
  const t = 1 - (y - pad.top) / plotH
  return {
    t: Math.min(1, Math.max(0, t)),
    r: Math.min(DIMENSIONS.opening.max / 2, Math.max(0.18, r)),
  }
}

export default function ProfileCanvas({
  study,
  selectedId,
  onSelect,
  onMovePoint,
  onAddPoint,
  addMode,
  labelledBy,
}) {
  const svgRef = useRef(null)
  const dragRef = useRef(null)
  const dragScaleRef = useRef(null)
  const [size, setSize] = useState({ width: 420, height: 520 })
  const [coarsePointer, setCoarsePointer] = useState(false)
  const [frozenMaxR, setFrozenMaxR] = useState(null)
  const [heldMaxR, setHeldMaxR] = useState(0)
  const baselineKey = study.profile?.baseline
    ? `${study.height}|${study.profile.baseline.map((point) => `${point.t}:${point.r}`).join('|')}`
    : `none|${study.height}`
  const [frameKey, setFrameKey] = useState(baselineKey)
  const pad = useMemo(() => padForWidth(size.width), [size.width])

  useEffect(() => {
    const node = svgRef.current?.parentElement
    if (!node) return undefined
    const sync = () => {
      const rect = node.getBoundingClientRect()
      setSize({
        width: Math.max(200, Math.floor(rect.width)),
        height: Math.max(160, Math.floor(rect.height)),
      })
    }
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const media = window.matchMedia('(pointer: coarse)')
    const sync = () => setCoarsePointer(media.matches)
    sync()
    media.addEventListener?.('change', sync)
    media.addListener?.(sync)
    return () => {
      media.removeEventListener?.('change', sync)
      media.removeListener?.(sync)
    }
  }, [])

  const points = study.profile?.points
  const tension = curveToTension(study.curve)
  const liveMaxR = useMemo(() => {
    let peak = Math.max(study.width / 2, study.opening / 2, 4)
    if (points) {
      for (const point of points) peak = Math.max(peak, point.r)
    }
    return peak * 1.18
  }, [points, study.opening, study.width])

  // Expand-only framing while editing; reset when the seeded baseline / height changes.
  if (frameKey !== baselineKey) {
    setFrameKey(baselineKey)
    setHeldMaxR(liveMaxR)
    setFrozenMaxR(null)
  } else if (liveMaxR > heldMaxR) {
    setHeldMaxR(liveMaxR)
  }

  const maxR = frozenMaxR ?? Math.max(heldMaxR, liveMaxR)
  const pointRadius = coarsePointer ? { idle: 9, selected: 11 } : { idle: 5.5, selected: 7 }
  const hitRadius = coarsePointer ? 18 : 14

  const polyline = useMemo(() => {
    if (!hasCustomProfile(study) || !points) {
      const radiusAt = makeProfile(study)
      const samples = []
      for (let index = 0; index <= 64; index += 1) {
        const t = index / 64
        samples.push({ t, r: radiusAt(t) })
      }
      return samples
    }
    return sampleCustomPolyline(points, tension, 72)
  }, [points, study, tension])

  const pathD = useMemo(() => {
    if (!polyline.length) return ''
    return polyline
      .map((sample, index) => {
        const { x, y } = mapPoint(sample.t, sample.r, study.height, maxR, size.width, size.height, pad)
        return `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`
      })
      .join(' ')
  }, [maxR, pad, polyline, size.height, size.width, study.height])

  const mirrorD = useMemo(() => {
    if (!polyline.length) return ''
    const axisX = pad.left
    return polyline
      .map((sample, index) => {
        const { x, y } = mapPoint(sample.t, sample.r, study.height, maxR, size.width, size.height, pad)
        const mx = axisX - (x - axisX)
        return `${index === 0 ? 'M' : 'L'} ${mx.toFixed(2)} ${y.toFixed(2)}`
      })
      .join(' ')
  }, [maxR, pad, polyline, size.height, size.width, study.height])

  function beginDrag(event, pointId) {
    event.preventDefault()
    event.stopPropagation()
    onSelect?.(pointId)
    dragRef.current = pointId
    dragScaleRef.current = maxR
    setFrozenMaxR(maxR)
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function onPointerMove(event) {
    if (!dragRef.current || !svgRef.current) return
    const scale = dragScaleRef.current ?? maxR
    const next = unmapPoint(
      event.clientX,
      event.clientY,
      svgRef.current,
      study.height,
      scale,
      size.width,
      size.height,
      pad,
    )
    // Keep the handle inside the frozen frame so release does not reframe the plot.
    const maxDragR = Math.max(0.4, scale / 1.18)
    onMovePoint?.(dragRef.current, next.t, Math.min(next.r, maxDragR))
  }

  function endDrag(event) {
    if (!dragRef.current) return
    const scale = dragScaleRef.current
    dragRef.current = null
    dragScaleRef.current = null
    if (scale != null) setHeldMaxR(scale)
    setFrozenMaxR(null)
    try {
      event.currentTarget.releasePointerCapture?.(event.pointerId)
    } catch {
      // ignore
    }
  }

  function onSvgDoubleClick(event) {
    if (!svgRef.current || !hasCustomProfile(study)) return
    if (event.target.closest('.profile-canvas__handle')) return
    const next = unmapPoint(
      event.clientX,
      event.clientY,
      svgRef.current,
      study.height,
      maxR,
      size.width,
      size.height,
      pad,
    )
    onAddPoint?.(next.t, next.r)
  }

  function onSvgClick(event) {
    if (!addMode || !svgRef.current || !hasCustomProfile(study)) return
    if (event.target.closest('.profile-canvas__handle')) return
    const next = unmapPoint(
      event.clientX,
      event.clientY,
      svgRef.current,
      study.height,
      maxR,
      size.width,
      size.height,
      pad,
    )
    onAddPoint?.(next.t, next.r)
  }

  const axisX = pad.left
  const topY = pad.top
  const bottomY = size.height - pad.bottom

  return (
    <div className="profile-canvas" aria-labelledby={labelledBy}>
      <svg
        ref={svgRef}
        className={addMode ? 'profile-canvas__svg profile-canvas__svg--add' : 'profile-canvas__svg'}
        viewBox={`0 0 ${size.width} ${size.height}`}
        width="100%"
        height="100%"
        role="img"
        aria-label="Vessel side profile editor"
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={onSvgDoubleClick}
        onClick={onSvgClick}
      >
        <rect className="profile-canvas__board" x="0" y="0" width={size.width} height={size.height} />
        <line
          className="profile-canvas__axis"
          x1={axisX}
          y1={topY}
          x2={axisX}
          y2={bottomY}
        />
        <text className="profile-canvas__label" x={axisX + 8} y={topY - 8}>
          Lip
        </text>
        <text className="profile-canvas__label" x={axisX + 8} y={bottomY + 18}>
          Foot · axis
        </text>
        <path className="profile-canvas__mirror" d={mirrorD} fill="none" />
        <path className="profile-canvas__curve" d={pathD} fill="none" />
        {(points ?? []).map((point) => {
          const { x, y } = mapPoint(point.t, point.r, study.height, maxR, size.width, size.height, pad)
          const selected = point.id === selectedId
          return (
            <g key={point.id} className="profile-canvas__handle">
              <circle
                className="profile-canvas__hit"
                cx={x}
                cy={y}
                r={hitRadius}
                tabIndex={0}
                role="button"
                aria-label={`Profile point at height ${(point.t * 100).toFixed(0)} percent, radius ${point.r.toFixed(1)} centimetres`}
                onPointerDown={(event) => beginDrag(event, point.id)}
                onFocus={() => onSelect?.(point.id)}
                onKeyDown={(event) => {
                  const stepT = event.shiftKey ? 0.02 : 0.008
                  const stepR = event.shiftKey ? 0.4 : 0.15
                  let nextT = point.t
                  let nextR = point.r
                  if (event.key === 'ArrowUp') nextT = point.t + stepT
                  else if (event.key === 'ArrowDown') nextT = point.t - stepT
                  else if (event.key === 'ArrowRight') nextR = point.r + stepR
                  else if (event.key === 'ArrowLeft') nextR = point.r - stepR
                  else return
                  event.preventDefault()
                  onMovePoint?.(point.id, nextT, nextR)
                }}
              />
              <circle
                className={selected ? 'profile-canvas__point profile-canvas__point--on' : 'profile-canvas__point'}
                cx={x}
                cy={y}
                r={selected ? pointRadius.selected : pointRadius.idle}
                aria-hidden="true"
              />
            </g>
          )
        })}
      </svg>
      <p className="profile-canvas__hint">
        Drag handles to reshape. Use Add point, then tap the curve. Select a point and tap Delete point to remove it.
      </p>
    </div>
  )
}
