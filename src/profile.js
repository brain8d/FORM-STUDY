import { DIMENSIONS } from './constants.js'

export const PROFILE_MIN_POINTS = 4
export const PROFILE_MAX_POINTS = 24
export const PROFILE_MIN_RADIUS = 0.18

const SAMPLE_STEPS = 96

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function round1(value) {
  return Math.round(value * 10) / 10
}

function round3(value) {
  return Math.round(value * 1000) / 1000
}

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function makePointId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `pt-${Date.now()}-${Math.round(Math.random() * 1e6)}`
}

export function curveToTension(curve) {
  const value = Number.isFinite(curve) ? curve : 0
  // -10 → nearly polygonal (0.05), 0 → moderate (0.5), +10 → smooth (1)
  return clamp((value + 10) / 20, 0.05, 1)
}

function clonePlainPoints(points) {
  return points.map((point) => ({ t: point.t, r: point.r }))
}

function withIds(points) {
  return points.map((point) => ({
    id: typeof point.id === 'string' && point.id ? point.id : makePointId(),
    t: point.t,
    r: point.r,
  }))
}

function enforceEndpoints(points) {
  if (!points.length) return points
  const next = points.map((point) => ({ ...point }))
  next[0] = { ...next[0], t: 0 }
  next[next.length - 1] = { ...next[next.length - 1], t: 1 }
  return next
}

function sortAndSpace(points) {
  const sorted = [...points].sort((a, b) => a.t - b.t || a.r - b.r)
  const spaced = enforceEndpoints(sorted)
  const minGap = 0.012
  for (let index = 1; index < spaced.length - 1; index += 1) {
    const floor = spaced[index - 1].t + minGap
    const ceil = spaced[spaced.length - 1].t - minGap * (spaced.length - 1 - index)
    spaced[index] = {
      ...spaced[index],
      t: clamp(spaced[index].t, floor, Math.max(floor, ceil)),
    }
  }
  for (let index = spaced.length - 2; index >= 1; index -= 1) {
    const ceil = spaced[index + 1].t - minGap
    spaced[index] = {
      ...spaced[index],
      t: clamp(spaced[index].t, spaced[index - 1].t + minGap, ceil),
    }
  }
  return spaced
}

export function normalizeProfilePoints(points, options = {}) {
  const maxRadius = options.maxRadius ?? DIMENSIONS.opening.max / 2
  const minRadius = options.minRadius ?? PROFILE_MIN_RADIUS
  if (!Array.isArray(points) || points.length < 2) return null

  const cleaned = []
  for (const entry of points) {
    if (!isRecord(entry)) continue
    const t = Number(entry.t)
    const r = Number(entry.r)
    if (!Number.isFinite(t) || !Number.isFinite(r)) continue
    cleaned.push({
      id: typeof entry.id === 'string' && entry.id ? entry.id : makePointId(),
      t: clamp(t, 0, 1),
      r: clamp(r, minRadius, maxRadius),
    })
  }

  if (cleaned.length < 2) return null

  let spaced = sortAndSpace(cleaned)
  while (spaced.length > PROFILE_MAX_POINTS) {
    // Drop the least consequential interior point (smallest local radius delta).
    let dropIndex = 1
    let dropScore = Infinity
    for (let index = 1; index < spaced.length - 1; index += 1) {
      const score = Math.abs(spaced[index].r - spaced[index - 1].r) + Math.abs(spaced[index].r - spaced[index + 1].r)
      if (score < dropScore) {
        dropScore = score
        dropIndex = index
      }
    }
    spaced = sortAndSpace(spaced.filter((_, index) => index !== dropIndex))
  }

  while (spaced.length < PROFILE_MIN_POINTS) {
    const insertAt = Math.max(1, Math.floor(spaced.length / 2))
    const prev = spaced[insertAt - 1]
    const next = spaced[insertAt]
    spaced = sortAndSpace([
      ...spaced.slice(0, insertAt),
      {
        id: makePointId(),
        t: (prev.t + next.t) / 2,
        r: (prev.r + next.r) / 2,
      },
      ...spaced.slice(insertAt),
    ])
  }

  return spaced.map((point) => ({
    id: point.id,
    t: round3(point.t),
    r: round3(point.r),
  }))
}

export function constrainProfile(input) {
  if (input == null) return null
  if (!isRecord(input)) return null
  const points = normalizeProfilePoints(input.points)
  if (!points) return null
  const baselineSource = Array.isArray(input.baseline) ? input.baseline : points
  const baseline =
    normalizeProfilePoints(baselineSource.map((point) => ({ t: point.t, r: point.r }))) || points
  return {
    version: 1,
    points: withIds(points),
    baseline: clonePlainPoints(baseline),
  }
}

export function hasCustomProfile(study) {
  return Boolean(study?.profile?.points?.length)
}

export function profileExtents(points) {
  if (!points?.length) {
    return { width: DIMENSIONS.width.min, opening: DIMENSIONS.opening.min, maxRadius: PROFILE_MIN_RADIUS }
  }
  let maxRadius = points[0].r
  for (const point of points) maxRadius = Math.max(maxRadius, point.r)
  const opening = round1(points[points.length - 1].r * 2)
  const width = round1(maxRadius * 2)
  return {
    maxRadius,
    width: clamp(width, DIMENSIONS.width.min, DIMENSIONS.width.max),
    opening: clamp(opening, DIMENSIONS.opening.min, DIMENSIONS.opening.max),
  }
}

function catmullRom(p0, p1, p2, p3, u, tension) {
  const t = tension
  const u2 = u * u
  const u3 = u2 * u
  return (
    0.5 *
    ((2 * p1) +
      (-p0 + p2) * t * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t * u3)
  )
}

function paddedPoints(points) {
  if (points.length === 1) return [points[0], points[0], points[0], points[0]]
  const first = points[0]
  const second = points[1]
  const last = points[points.length - 1]
  const prevLast = points[points.length - 2]
  const head = {
    t: first.t - (second.t - first.t),
    r: Math.max(PROFILE_MIN_RADIUS, first.r - (second.r - first.r)),
  }
  const tail = {
    t: last.t + (last.t - prevLast.t),
    r: Math.max(PROFILE_MIN_RADIUS, last.r + (last.r - prevLast.r)),
  }
  return [head, ...points, tail]
}

function linearRadiusAt(points, t) {
  if (t <= points[0].t) return points[0].r
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1]
    const next = points[i]
    if (t <= next.t) {
      const span = Math.max(1e-6, next.t - prev.t)
      const local = clamp((t - prev.t) / span, 0, 1)
      return prev.r + (next.r - prev.r) * local
    }
  }
  return points[points.length - 1].r
}

function clampSampleRadius(r, points, t) {
  const linear = linearRadiusAt(points, t)
  const band = Math.max(0.35, Math.abs(linear) * 0.22)
  let minR = points[0].r
  let maxR = points[0].r
  for (const point of points) {
    minR = Math.min(minR, point.r)
    maxR = Math.max(maxR, point.r)
  }
  const lo = Math.max(PROFILE_MIN_RADIUS, minR - band * 0.25)
  const hi = maxR + band
  return clamp(r, lo, hi)
}

export function sampleCustomPolyline(points, tension = 0.5, steps = SAMPLE_STEPS) {
  const normalized = normalizeProfilePoints(points)
  if (!normalized) return []
  if (normalized.length === 2 || tension <= 0.08) {
    const line = []
    for (let index = 0; index <= steps; index += 1) {
      const t = index / steps
      line.push({ t, r: Math.max(PROFILE_MIN_RADIUS, linearRadiusAt(normalized, t)) })
    }
    return line
  }

  const padded = paddedPoints(normalized)
  const samples = []
  const segmentCount = normalized.length - 1
  for (let index = 0; index <= steps; index += 1) {
    const tTarget = index / steps
    // Find segment whose t-range contains tTarget using the control points.
    let seg = 0
    for (let i = 0; i < segmentCount; i += 1) {
      if (tTarget <= normalized[i + 1].t || i === segmentCount - 1) {
        seg = i
        break
      }
    }
    const p0 = padded[seg]
    const p1 = padded[seg + 1]
    const p2 = padded[seg + 2]
    const p3 = padded[seg + 3]
    const span = Math.max(1e-6, p2.t - p1.t)
    const u = clamp((tTarget - p1.t) / span, 0, 1)
    // Blend toward linear when tension is low.
    const curvedR = catmullRom(p0.r, p1.r, p2.r, p3.r, u, 1)
    const linearR = p1.r + (p2.r - p1.r) * u
    const blended = linearR + (curvedR - linearR) * tension
    const r = clampSampleRadius(blended, normalized, tTarget)
    samples.push({ t: tTarget, r: Math.max(PROFILE_MIN_RADIUS, r) })
  }
  return samples
}

export function sampleCustomProfile(points, tension = 0.5) {
  const polyline = sampleCustomPolyline(points, tension)
  if (!polyline.length) {
    return () => PROFILE_MIN_RADIUS
  }
  return (tRaw) => {
    const t = clamp(Number(tRaw) || 0, 0, 1)
    if (t <= polyline[0].t) return polyline[0].r
    if (t >= polyline[polyline.length - 1].t) return polyline[polyline.length - 1].r
    let lo = 0
    let hi = polyline.length - 1
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1
      if (polyline[mid].t <= t) lo = mid
      else hi = mid
    }
    const a = polyline[lo]
    const b = polyline[hi]
    const span = Math.max(1e-6, b.t - a.t)
    const local = (t - a.t) / span
    return a.r + (b.r - a.r) * local
  }
}

export function seedPointsFromRadiusFn(radiusAt, count = 11) {
  const safeCount = clamp(Math.round(count) || 11, PROFILE_MIN_POINTS, PROFILE_MAX_POINTS)
  const points = []
  for (let index = 0; index < safeCount; index += 1) {
    const t = index / (safeCount - 1)
    points.push({
      id: makePointId(),
      t,
      r: Math.max(PROFILE_MIN_RADIUS, radiusAt(t)),
    })
  }
  return normalizeProfilePoints(points)
}

export function seedProfileFromRadiusFn(radiusAt, count = 11) {
  const points = seedPointsFromRadiusFn(radiusAt, count)
  if (!points) return null
  return {
    version: 1,
    points: withIds(points),
    baseline: clonePlainPoints(points),
  }
}

export function resetProfileToBaseline(profile) {
  const constrained = constrainProfile(profile)
  if (!constrained) return null
  const points = normalizeProfilePoints(constrained.baseline.map((point) => ({ ...point, id: makePointId() })))
  if (!points) return null
  return {
    version: 1,
    points: withIds(points),
    baseline: clonePlainPoints(constrained.baseline),
  }
}

export function applyWidthToProfile(points, width) {
  const normalized = normalizeProfilePoints(points)
  if (!normalized) return null
  const target = clamp(Number(width) || DIMENSIONS.width.min, DIMENSIONS.width.min, DIMENSIONS.width.max) / 2
  const currentMax = normalized.reduce((max, point) => Math.max(max, point.r), PROFILE_MIN_RADIUS)
  const scale = target / Math.max(PROFILE_MIN_RADIUS, currentMax)
  return normalizeProfilePoints(
    normalized.map((point) => ({
      ...point,
      r: Math.max(PROFILE_MIN_RADIUS, point.r * scale),
    })),
  )
}

export function applyOpeningToProfile(points, opening) {
  const normalized = normalizeProfilePoints(points)
  if (!normalized) return null
  const target = clamp(Number(opening) || DIMENSIONS.opening.min, DIMENSIONS.opening.min, DIMENSIONS.opening.max) / 2
  const next = normalized.map((point) => ({ ...point }))
  const last = next.length - 1
  const previous = next[last].r
  next[last] = { ...next[last], r: Math.max(PROFILE_MIN_RADIUS, target) }
  // Ease the nearest one or two points so the neck does not kink.
  const delta = next[last].r - previous
  if (last >= 2 && Math.abs(delta) > 1e-6) {
    next[last - 1] = {
      ...next[last - 1],
      r: Math.max(PROFILE_MIN_RADIUS, next[last - 1].r + delta * 0.45),
    }
  }
  if (last >= 3 && Math.abs(delta) > 1e-6) {
    next[last - 2] = {
      ...next[last - 2],
      r: Math.max(PROFILE_MIN_RADIUS, next[last - 2].r + delta * 0.18),
    }
  }
  return normalizeProfilePoints(next)
}

export function moveProfilePoint(points, pointId, nextT, nextR, options = {}) {
  const normalized = normalizeProfilePoints(points)
  if (!normalized) return null
  const index = normalized.findIndex((point) => point.id === pointId)
  if (index < 0) return null
  const minRadius = options.minRadius ?? PROFILE_MIN_RADIUS
  const maxRadius = options.maxRadius ?? DIMENSIONS.opening.max / 2
  const updated = normalized.map((point) => ({ ...point }))
  const isEnd = index === 0 || index === updated.length - 1
  const lo = index === 0 ? 0 : updated[index - 1].t + 0.012
  const hi = index === updated.length - 1 ? 1 : updated[index + 1].t - 0.012
  updated[index] = {
    ...updated[index],
    t: isEnd ? updated[index].t : clamp(nextT, lo, hi),
    r: clamp(nextR, minRadius, maxRadius),
  }
  return normalizeProfilePoints(updated, { minRadius, maxRadius })
}

export function insertProfilePoint(points, t, r) {
  const normalized = normalizeProfilePoints(points)
  if (!normalized) return null
  if (normalized.length >= PROFILE_MAX_POINTS) return normalized
  const targetT = clamp(t, 0.02, 0.98)
  const next = [
    ...normalized,
    {
      id: makePointId(),
      t: targetT,
      r: Math.max(PROFILE_MIN_RADIUS, r),
    },
  ]
  return normalizeProfilePoints(next)
}

export function deleteProfilePoint(points, pointId) {
  const normalized = normalizeProfilePoints(points)
  if (!normalized) return null
  if (normalized.length <= PROFILE_MIN_POINTS) return normalized
  const index = normalized.findIndex((point) => point.id === pointId)
  if (index <= 0 || index >= normalized.length - 1) return normalized
  return normalizeProfilePoints(normalized.filter((point) => point.id !== pointId))
}

export const PROFILE_PRESETS = [
  {
    id: 'shouldered',
    label: 'Shouldered vessel',
    description: 'A gathered neck over a fuller body.',
    height: 22,
    curve: 8,
    points: [
      { t: 0, r: 3.8 },
      { t: 0.12, r: 5.2 },
      { t: 0.28, r: 6.8 },
      { t: 0.45, r: 7.1 },
      { t: 0.62, r: 5.4 },
      { t: 0.78, r: 3.9 },
      { t: 0.9, r: 3.5 },
      { t: 1, r: 3.7 },
    ],
  },
  {
    id: 'straight',
    label: 'Straight cylinder',
    description: 'Quiet walls and a steady volume.',
    height: 28,
    curve: 0,
    points: [
      { t: 0, r: 5.0 },
      { t: 0.08, r: 5.4 },
      { t: 0.35, r: 5.5 },
      { t: 0.7, r: 5.5 },
      { t: 0.9, r: 5.5 },
      { t: 1, r: 5.5 },
    ],
  },
  {
    id: 'open-bowl',
    label: 'Open bowl',
    description: 'A wide rim and a low, generous well.',
    height: 10,
    curve: 8,
    points: [
      { t: 0, r: 4.2 },
      { t: 0.18, r: 7.5 },
      { t: 0.4, r: 11.2 },
      { t: 0.62, r: 12.8 },
      { t: 0.82, r: 12.6 },
      { t: 1, r: 12.2 },
    ],
  },
  {
    id: 'amphora',
    label: 'Amphora neck',
    description: 'A tall shoulder with a narrow mouth.',
    height: 30,
    curve: 9,
    points: [
      { t: 0, r: 3.2 },
      { t: 0.1, r: 4.6 },
      { t: 0.28, r: 7.4 },
      { t: 0.48, r: 8.0 },
      { t: 0.66, r: 5.8 },
      { t: 0.8, r: 3.4 },
      { t: 0.9, r: 2.6 },
      { t: 1, r: 2.8 },
    ],
  },
  {
    id: 'planter',
    label: 'Wide planter',
    description: 'A broad, organic silhouette with a soft belly.',
    height: 16,
    curve: 6,
    points: [
      { t: 0, r: 5.5 },
      { t: 0.15, r: 8.2 },
      { t: 0.35, r: 11.0 },
      { t: 0.55, r: 12.4 },
      { t: 0.75, r: 11.6 },
      { t: 0.9, r: 10.4 },
      { t: 1, r: 10.8 },
    ],
  },
  {
    id: 'organic',
    label: 'Organic flask',
    description: 'An uneven silhouette with a low belly and soft waist.',
    height: 24,
    curve: 7,
    points: [
      { t: 0, r: 2.8 },
      { t: 0.08, r: 3.6 },
      { t: 0.22, r: 6.9 },
      { t: 0.34, r: 8.4 },
      { t: 0.48, r: 7.1 },
      { t: 0.58, r: 5.2 },
      { t: 0.7, r: 4.4 },
      { t: 0.82, r: 5.6 },
      { t: 0.92, r: 4.1 },
      { t: 1, r: 3.4 },
    ],
  },
]

export function profileFromPreset(presetId) {
  const preset = PROFILE_PRESETS.find((item) => item.id === presetId) ?? PROFILE_PRESETS[0]
  const points = normalizeProfilePoints(preset.points.map((point) => ({ ...point, id: makePointId() })))
  if (!points) return null
  const extents = profileExtents(points)
  return {
    profile: {
      version: 1,
      points: withIds(points),
      baseline: clonePlainPoints(points),
    },
    height: preset.height,
    width: extents.width,
    opening: extents.opening,
    curve: preset.curve,
    preset,
  }
}
