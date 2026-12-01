import {
  DEFAULT_MATERIAL,
  getClayBody,
  getColour,
  getGlaze,
  getSurface,
  migrateLegacyMaterial,
} from './catalog.js'

function clamp01(value) {
  return Math.min(1, Math.max(0, value))
}

function channel(hex, index) {
  const safe = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#888888'
  return Number.parseInt(safe.slice(1 + index * 2, 3 + index * 2), 16)
}

export function mixHex(from, to, amount) {
  const t = clamp01(amount)
  const mixed = [0, 1, 2].map((index) =>
    Math.round(channel(from, index) + (channel(to, index) - channel(from, index)) * t),
  )
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`
}

export function normalizeHex(value, fallback = DEFAULT_MATERIAL.customColour) {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase()
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toLowerCase()}`
  return fallback
}

export function constrainMaterial(input = {}) {
  const migrated = migrateLegacyMaterial(input)
  const clayBody = getClayBody(migrated.clayBody).id
  const glaze = getGlaze(migrated.glaze).id
  const surface = getSurface(migrated.surface).id
  const colour = getColour(migrated.colourId)
  const colourId = colour.id
  const customColour = normalizeHex(migrated.customColour)

  return { clayBody, glaze, surface, colourId, customColour }
}

export function glazeHue(study) {
  const colour = getColour(study.colourId)
  if (colour.id === 'custom' || !colour.hex) {
    return normalizeHex(study.customColour)
  }
  return colour.hex
}

/**
 * Resolve a study's material fields into colours and render params for 2D/3D.
 */
export function resolveMaterial(study) {
  const material = constrainMaterial(study)
  const clay = getClayBody(material.clayBody)
  const glaze = getGlaze(material.glaze)
  const surface = getSurface(material.surface)
  const colour = getColour(material.colourId)
  const hue = glazeHue(material)

  const coverage = glaze.id === 'transparent' ? 0.42 : glaze.id === 'opaque' ? 1 : 0.92
  const glazeColor = mixHex(clay.color, hue, coverage)
  const interior = mixHex(clay.color, hue, Math.max(0.55, coverage * 0.85))
  const rim = mixHex(glazeColor, clay.color, glaze.id === 'transparent' ? 0.35 : 0.18)
  const speck =
    clay.gritAmount > 0.2
      ? clay.grit
      : mixHex(hue, clay.grit, 0.55)

  return {
    ...material,
    clay,
    glaze,
    surface,
    colour,
    hue,
    colors: {
      clay: clay.color,
      glaze: glazeColor,
      interior,
      rim,
      speck,
      grit: clay.grit,
    },
    pbr: {
      roughness: glaze.roughness,
      clearcoat: glaze.clearcoat,
      clearcoatRoughness: glaze.clearcoatRoughness,
      sheen: glaze.sheen,
      sheenRoughness: glaze.sheenRoughness,
      transmission: glaze.transmission,
      opacity: glaze.opacity,
      ior: glaze.ior,
      metalness: 0.02,
    },
    displacement: surface.geometry,
    showSpeckling: surface.id === 'speckling' || clay.id === 'speckled-clay',
    clayGrit: clay.gritAmount,
    labels: {
      clay: clay.label,
      glaze: glaze.label,
      surface: surface.label,
      colour: colour.id === 'custom' ? 'Custom' : colour.label,
    },
  }
}

export function materialCaption(study) {
  const resolved = resolveMaterial(study)
  return `${resolved.labels.colour} · ${resolved.labels.glaze} · ${resolved.labels.surface}`
}

export function geometryAffectsMesh(surfaceId) {
  const surface = getSurface(surfaceId)
  return surface.geometry !== 'none'
}
