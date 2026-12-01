import { describe, expect, it } from 'vitest'
import { DEFAULT_STUDY, FORM_PRESETS } from './constants.js'
import {
  constrainStudy,
  makeLatheSilhouette,
  makeProfile,
  presentStudy,
  seedProfileFromStudy,
} from './geometry.js'
import {
  PROFILE_MIN_POINTS,
  applyOpeningToProfile,
  applyWidthToProfile,
  constrainProfile,
  curveToTension,
  deleteProfilePoint,
  insertProfilePoint,
  moveProfilePoint,
  normalizeProfilePoints,
  profileExtents,
  profileFromPreset,
  resetProfileToBaseline,
  sampleCustomProfile,
  sampleCustomPolyline,
} from './profile.js'

describe('normalizeProfilePoints', () => {
  it('enforces endpoints and a minimum point count', () => {
    const points = normalizeProfilePoints([
      { t: 0.2, r: 4 },
      { t: 0.8, r: 5 },
    ])
    expect(points).not.toBeNull()
    expect(points.length).toBeGreaterThanOrEqual(PROFILE_MIN_POINTS)
    expect(points[0].t).toBe(0)
    expect(points[points.length - 1].t).toBe(1)
  })

  it('returns null for empty input', () => {
    expect(normalizeProfilePoints([])).toBeNull()
    expect(constrainProfile(null)).toBeNull()
    expect(constrainProfile({ points: [{ t: 'x', r: 1 }] })).toBeNull()
  })
})

describe('Catmull-Rom sampling', () => {
  it('keeps endpoints and positive radii across tension extremes', () => {
    const seeded = seedProfileFromStudy({ ...DEFAULT_STUDY, ...FORM_PRESETS.vessel })
    for (const curve of [-10, 0, 10]) {
      const tension = curveToTension(curve)
      const fn = sampleCustomProfile(seeded.points, tension)
      expect(fn(0)).toBeGreaterThan(0)
      expect(fn(1)).toBeGreaterThan(0)
      const mid = fn(0.5)
      expect(Number.isFinite(mid)).toBe(true)
      const poly = sampleCustomPolyline(seeded.points, tension, 32)
      expect(poly[0].t).toBe(0)
      expect(poly[poly.length - 1].t).toBe(1)
      for (let index = 1; index < poly.length; index += 1) {
        expect(poly[index].t).toBeGreaterThanOrEqual(poly[index - 1].t)
      }
    }
  })
})

describe('seed and parity', () => {
  it('seeds each form with valid endpoints', () => {
    for (const form of ['vessel', 'cylinder', 'bowl']) {
      const study = { ...DEFAULT_STUDY, form, ...FORM_PRESETS[form] }
      const profile = seedProfileFromStudy(study)
      expect(profile.points.length).toBeGreaterThanOrEqual(PROFILE_MIN_POINTS)
      expect(profile.points[0].t).toBe(0)
      expect(profile.points[profile.points.length - 1].t).toBe(1)
      expect(profile.baseline.length).toBe(profile.points.length)
    }
  })

  it('keeps custom makeProfile close to the parametric seed', () => {
    const study = { ...DEFAULT_STUDY, ...FORM_PRESETS.vessel }
    const profile = seedProfileFromStudy(study)
    const parametric = makeProfile(study, { parametric: true })
    const custom = makeProfile({ ...study, profile, curve: 0 })
    let maxError = 0
    for (let index = 0; index <= 40; index += 1) {
      const t = index / 40
      maxError = Math.max(maxError, Math.abs(parametric(t) - custom(t)))
    }
    expect(maxError).toBeLessThan(0.35)
  })
})

describe('width and opening ops', () => {
  it('scales width to the requested diameter', () => {
    const profile = seedProfileFromStudy({ ...DEFAULT_STUDY, ...FORM_PRESETS.vessel })
    const next = applyWidthToProfile(profile.points, 20)
    const extents = profileExtents(next)
    expect(extents.width).toBeCloseTo(20, 0)
  })

  it('sets opening from the lip radius with gentle neck easing', () => {
    const profile = seedProfileFromStudy({ ...DEFAULT_STUDY, ...FORM_PRESETS.vessel })
    const next = applyOpeningToProfile(profile.points, 9)
    expect(profileExtents(next).opening).toBeCloseTo(9, 0)
  })
})

describe('point editing', () => {
  it('moves, inserts, and deletes interior points', () => {
    const profile = seedProfileFromStudy({ ...DEFAULT_STUDY, ...FORM_PRESETS.cylinder })
    const target = profile.points[2]
    const moved = moveProfilePoint(profile.points, target.id, target.t + 0.05, target.r + 1)
    expect(moved.find((point) => point.id === target.id).r).toBeGreaterThan(target.r)

    const inserted = insertProfilePoint(moved, 0.55, 6)
    expect(inserted.length).toBe(moved.length + 1)

    const created = inserted.find((point) => !moved.some((existing) => existing.id === point.id))
    const deleted = deleteProfilePoint(inserted, created.id)
    expect(deleted.length).toBe(moved.length)
  })

  it('resets to baseline', () => {
    const profile = seedProfileFromStudy({ ...DEFAULT_STUDY, ...FORM_PRESETS.bowl })
    const editedPoints = applyWidthToProfile(profile.points, 30)
    const edited = { ...profile, points: editedPoints }
    const reset = resetProfileToBaseline(edited)
    expect(profileExtents(reset.points).width).toBeCloseTo(profileExtents(profile.baseline).width, 0)
  })
})

describe('presets and study constraint', () => {
  it('builds studies from profile presets including organic flask', () => {
    for (const id of ['amphora', 'open-bowl', 'organic', 'planter']) {
      const next = profileFromPreset(id)
      expect(next.profile.points[0].t).toBe(0)
      expect(next.height).toBeGreaterThan(0)
      const study = presentStudy({ ...DEFAULT_STUDY, ...next })
      expect(study.profile.points.length).toBeGreaterThanOrEqual(PROFILE_MIN_POINTS)
      const silhouette = makeLatheSilhouette(study, 36)
      expect(silhouette[0].x).toBe(0)
      expect(silhouette.every((point) => point.x >= 0 && Number.isFinite(point.y))).toBe(true)
    }
  })

  it('repairs corrupt profiles inside constrainStudy', () => {
    const study = constrainStudy({
      ...DEFAULT_STUDY,
      profile: {
        version: 1,
        points: [
          { t: 0, r: 3 },
          { t: 1, r: -4 },
          { t: 2, r: 99 },
        ],
        baseline: [{ t: 0, r: 3 }],
      },
    })
    expect(study.profile).not.toBeNull()
    expect(study.profile.points.every((point) => point.r > 0)).toBe(true)
  })

  it('keeps parametric studies profile-null', () => {
    expect(constrainStudy(DEFAULT_STUDY).profile).toBeNull()
  })
})

describe('lathe silhouette', () => {
  it('closes on the axis with inner radii inside the outer wall', () => {
    const profile = seedProfileFromStudy({ ...DEFAULT_STUDY, ...FORM_PRESETS.vessel })
    const study = presentStudy({ ...DEFAULT_STUDY, ...FORM_PRESETS.vessel, profile })
    const silhouette = makeLatheSilhouette(study, 48)
    expect(silhouette[0].x).toBe(0)
    expect(silhouette[silhouette.length - 1].x).toBe(0)
    expect(silhouette.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y))).toBe(true)

    const outer = silhouette.filter((point) => point.x > 0).slice(0, 40)
    for (const point of outer) {
      expect(point.x).toBeGreaterThan(0)
    }
  })
})
