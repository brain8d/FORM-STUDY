export const CLAY_BODIES = [
  {
    id: 'porcelain',
    label: 'White porcelain',
    note: 'Fine, cool white body',
    color: '#efe6d6',
    grit: '#c9b89a',
    gritAmount: 0.04,
  },
  {
    id: 'cream-stoneware',
    label: 'Cream stoneware',
    note: 'Warm buff clay',
    color: '#e0d0b4',
    grit: '#9a8160',
    gritAmount: 0.12,
  },
  {
    id: 'red-terracotta',
    label: 'Red terracotta',
    note: 'Earthen red body',
    color: '#c9845c',
    grit: '#8a4428',
    gritAmount: 0.16,
  },
  {
    id: 'dark-stoneware',
    label: 'Dark stoneware',
    note: 'Reduced iron body',
    color: '#5a4a3e',
    grit: '#c9b39a',
    gritAmount: 0.14,
  },
  {
    id: 'speckled-clay',
    label: 'Speckled clay',
    note: 'Iron flecks in the body',
    color: '#d8ccb6',
    grit: '#3f342c',
    gritAmount: 0.32,
  },
]

export const GLAZES = [
  {
    id: 'matte',
    label: 'Matte',
    note: 'Still, chalky surface',
    roughness: 0.94,
    clearcoat: 0.04,
    clearcoatRoughness: 0.9,
    sheen: 0.1,
    sheenRoughness: 0.7,
    transmission: 0,
    opacity: 1,
    ior: 1.4,
  },
  {
    id: 'satin',
    label: 'Satin',
    note: 'Soft, low sheen',
    roughness: 0.62,
    clearcoat: 0.28,
    clearcoatRoughness: 0.45,
    sheen: 0.18,
    sheenRoughness: 0.55,
    transmission: 0,
    opacity: 1,
    ior: 1.45,
  },
  {
    id: 'glossy',
    label: 'Glossy',
    note: 'Bright studio shine',
    roughness: 0.22,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    sheen: 0.28,
    sheenRoughness: 0.35,
    transmission: 0,
    opacity: 1,
    ior: 1.5,
  },
  {
    id: 'transparent',
    label: 'Transparent',
    note: 'Thin glaze over clay',
    roughness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    sheen: 0.16,
    sheenRoughness: 0.4,
    transmission: 0.72,
    opacity: 0.78,
    ior: 1.52,
  },
  {
    id: 'opaque',
    label: 'Opaque',
    note: 'Full, covering glaze',
    roughness: 0.48,
    clearcoat: 0.35,
    clearcoatRoughness: 0.38,
    sheen: 0.2,
    sheenRoughness: 0.5,
    transmission: 0,
    opacity: 1,
    ior: 1.45,
  },
]

export const SURFACES = [
  {
    id: 'vertical-ribbing',
    label: 'Vertical ribbing',
    note: 'Thrown flutes held in the wall',
    geometry: 'vertical',
  },
  {
    id: 'horizontal-grooves',
    label: 'Horizontal grooves',
    note: 'Rings pressed into the wall',
    geometry: 'horizontal',
  },
  {
    id: 'speckling',
    label: 'Speckling',
    note: 'Iron flecks in the glaze',
    geometry: 'none',
  },
  {
    id: 'irregular',
    label: 'Subtle irregularities',
    note: 'Hand-touched unevenness',
    geometry: 'noise',
  },
  {
    id: 'smooth',
    label: 'Smooth surfaces',
    note: 'Even, quiet wall',
    geometry: 'none',
  },
]

export const COLOURS = [
  {
    id: 'cobalt',
    label: 'Cobalt',
    note: 'Studio blue',
    hex: '#2c4a8c',
  },
  {
    id: 'sage',
    label: 'Sage',
    note: 'Quiet celadon green',
    hex: '#7fa392',
  },
  {
    id: 'ochre',
    label: 'Ochre',
    note: 'Warm mineral yellow',
    hex: '#c4923c',
  },
  {
    id: 'terracotta',
    label: 'Terracotta',
    note: 'Burnished earthen red',
    hex: '#b85a36',
  },
  {
    id: 'chalk',
    label: 'Chalk',
    note: 'Pale porcelain wash',
    hex: '#f3ece0',
  },
  {
    id: 'charcoal',
    label: 'Charcoal',
    note: 'Deep reduced grey',
    hex: '#2c2622',
  },
  {
    id: 'custom',
    label: 'Custom',
    note: 'Your own glaze hue',
    hex: null,
  },
]

export const MATERIAL_LIBRARY = [
  {
    id: 'kaolin-quiet',
    name: 'Kaolin Quiet',
    note: 'Porcelain under a chalk satin',
    clayBody: 'porcelain',
    glaze: 'satin',
    surface: 'smooth',
    colourId: 'chalk',
  },
  {
    id: 'celadon-rib',
    name: 'Celadon Rib',
    note: 'Sage glaze over cream ribs',
    clayBody: 'cream-stoneware',
    glaze: 'glossy',
    surface: 'vertical-ribbing',
    colourId: 'sage',
  },
  {
    id: 'iron-groove',
    name: 'Iron Groove',
    note: 'Charcoal rings on dark stoneware',
    clayBody: 'dark-stoneware',
    glaze: 'opaque',
    surface: 'horizontal-grooves',
    colourId: 'charcoal',
  },
  {
    id: 'terra-matte',
    name: 'Terra Matte',
    note: 'Earthen body, dry terracotta wash',
    clayBody: 'red-terracotta',
    glaze: 'matte',
    surface: 'smooth',
    colourId: 'terracotta',
  },
  {
    id: 'cobalt-gloss',
    name: 'Cobalt Gloss',
    note: 'Bright blue over porcelain',
    clayBody: 'porcelain',
    glaze: 'glossy',
    surface: 'smooth',
    colourId: 'cobalt',
  },
  {
    id: 'speckled-ochre',
    name: 'Speckled Ochre',
    note: 'Mineral flecks in warm glaze',
    clayBody: 'speckled-clay',
    glaze: 'satin',
    surface: 'speckling',
    colourId: 'ochre',
  },
  {
    id: 'ash-window',
    name: 'Ash Window',
    note: 'Transparent glaze revealing clay',
    clayBody: 'cream-stoneware',
    glaze: 'transparent',
    surface: 'irregular',
    colourId: 'chalk',
  },
  {
    id: 'ink-flute',
    name: 'Ink Flute',
    note: 'Vertical ribs under charcoal satin',
    clayBody: 'dark-stoneware',
    glaze: 'satin',
    surface: 'vertical-ribbing',
    colourId: 'charcoal',
  },
]

export const DEFAULT_MATERIAL = {
  clayBody: 'cream-stoneware',
  glaze: 'satin',
  surface: 'smooth',
  colourId: 'sage',
  customColour: '#7fa392',
}

export function getClayBody(id) {
  return CLAY_BODIES.find((item) => item.id === id) ?? CLAY_BODIES[1]
}

export function getGlaze(id) {
  return GLAZES.find((item) => item.id === id) ?? GLAZES[1]
}

export function getSurface(id) {
  return SURFACES.find((item) => item.id === id) ?? SURFACES[4]
}

export function getColour(id) {
  return COLOURS.find((item) => item.id === id) ?? COLOURS[1]
}

export function getLibraryEntry(id) {
  return MATERIAL_LIBRARY.find((item) => item.id === id) ?? null
}

/** Map legacy paletteId + finish into the layered material model. */
export function migrateLegacyMaterial(input = {}) {
  const paletteMap = {
    kaolin: { clayBody: 'porcelain', colourId: 'chalk', glaze: 'satin' },
    ash: { clayBody: 'cream-stoneware', colourId: 'charcoal', glaze: 'opaque' },
    iron: { clayBody: 'dark-stoneware', colourId: 'charcoal', glaze: 'matte' },
    celadon: { clayBody: 'cream-stoneware', colourId: 'sage', glaze: 'satin' },
    cobalt: { clayBody: 'porcelain', colourId: 'cobalt', glaze: 'glossy' },
    terra: { clayBody: 'red-terracotta', colourId: 'terracotta', glaze: 'matte' },
    ochre: { clayBody: 'cream-stoneware', colourId: 'ochre', glaze: 'opaque' },
    ink: { clayBody: 'cream-stoneware', colourId: 'charcoal', glaze: 'satin' },
  }

  const finishMap = {
    matte: { glaze: 'matte', surface: 'smooth' },
    ribbed: { surface: 'horizontal-grooves' },
    speckled: { surface: 'speckling' },
  }

  const fromPalette = paletteMap[input.paletteId] ?? {}
  const fromFinish = finishMap[input.finish] ?? {}

  return {
    clayBody: input.clayBody ?? fromPalette.clayBody ?? DEFAULT_MATERIAL.clayBody,
    glaze: input.glaze ?? fromFinish.glaze ?? fromPalette.glaze ?? DEFAULT_MATERIAL.glaze,
    surface: input.surface ?? fromFinish.surface ?? DEFAULT_MATERIAL.surface,
    colourId: input.colourId ?? fromPalette.colourId ?? DEFAULT_MATERIAL.colourId,
    customColour: input.customColour ?? DEFAULT_MATERIAL.customColour,
  }
}
