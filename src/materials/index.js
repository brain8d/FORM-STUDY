export {
  CLAY_BODIES,
  COLOURS,
  DEFAULT_MATERIAL,
  GLAZES,
  MATERIAL_LIBRARY,
  SURFACES,
  getClayBody,
  getColour,
  getGlaze,
  getLibraryEntry,
  getSurface,
  migrateLegacyMaterial,
} from './catalog.js'

export {
  constrainMaterial,
  geometryAffectsMesh,
  glazeHue,
  materialCaption,
  mixHex,
  normalizeHex,
  resolveMaterial,
} from './resolve.js'
