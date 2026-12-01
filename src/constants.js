export const APP_NAME = 'FORM / STUDY'

export const DIMENSIONS = {
  height: { min: 8, max: 42, step: 0.1, unit: 'cm', label: 'Height' },
  width: { min: 7, max: 34, step: 0.1, unit: 'cm', label: 'Width' },
  opening: { min: 3, max: 48, step: 0.1, unit: 'cm', label: 'Opening' },
  curve: { min: -10, max: 10, step: 0.1, unit: '', label: 'Curve' },
}

export const FORMS = [
  {
    id: 'vessel',
    label: 'Vessel',
    kicker: 'Shouldered',
    description: 'A gathered neck over a fuller body.',
    openingNote: 'The mouth can sit inside the belly or flare wider than it.',
  },
  {
    id: 'cylinder',
    label: 'Cylinder',
    kicker: 'Upright',
    description: 'Quiet walls and a steady volume.',
    openingNote: 'The lip can match the wall, draw in, or flare past it.',
  },
  {
    id: 'bowl',
    label: 'Bowl',
    kicker: 'Open',
    description: 'A wide rim and a low, generous well.',
    openingNote: 'The rim can match the body or flare wider than it.',
  },
]

export { DEFAULT_MATERIAL } from './materials/index.js'

export const FORM_PRESETS = {
  vessel: { height: 22, width: 14, opening: 7.5, curve: 10 },
  cylinder: { height: 28, width: 11, opening: 11, curve: 0 },
  bowl: { height: 10, width: 26, opening: 24, curve: 10 },
}

export const DEFAULT_STUDY = {
  name: '',
  note: '',
  form: 'vessel',
  height: 22,
  width: 14,
  opening: 7.5,
  curve: 10,
  clayBody: 'cream-stoneware',
  glaze: 'satin',
  surface: 'smooth',
  colourId: 'sage',
  customColour: '#7fa392',
}

export function getForm(id) {
  return FORMS.find((item) => item.id === id) ?? FORMS[0]
}
