import {
  CLAY_BODIES,
  COLOURS,
  GLAZES,
  MATERIAL_LIBRARY,
  SURFACES,
  getClayBody,
  getColour,
  getGlaze,
  getSurface,
  resolveMaterial,
} from '../materials/index.js'

function LibraryPreview({ entry }) {
  const resolved = resolveMaterial(entry)
  const mark =
    entry.surface === 'vertical-ribbing'
      ? 'lab-preview__mark lab-preview__mark--vertical'
      : entry.surface === 'horizontal-grooves'
        ? 'lab-preview__mark lab-preview__mark--horizontal'
        : entry.surface === 'speckling'
          ? 'lab-preview__mark lab-preview__mark--speck'
          : entry.surface === 'irregular'
            ? 'lab-preview__mark lab-preview__mark--irregular'
            : 'lab-preview__mark'

  return (
    <span className="lab-preview" aria-hidden="true">
      <span className="lab-preview__clay" style={{ background: resolved.colors.clay }} />
      <span
        className="lab-preview__glaze"
        style={{
          background: resolved.colors.glaze,
          opacity: resolved.pbr.opacity,
          boxShadow:
            entry.glaze === 'glossy' || entry.glaze === 'transparent'
              ? 'inset -4px -6px 10px rgba(255,255,255,0.35)'
              : entry.glaze === 'matte'
                ? 'none'
                : 'inset -2px -3px 6px rgba(255,255,255,0.18)',
        }}
      />
      <span className={mark} style={{ borderColor: resolved.colors.rim }} />
    </span>
  )
}

function matchesLibrary(study, entry) {
  return (
    study.clayBody === entry.clayBody &&
    study.glaze === entry.glaze &&
    study.surface === entry.surface &&
    study.colourId === entry.colourId
  )
}

export default function MaterialsLab({ study, onChange, onChangeMany, onApplyRecipe }) {
  const clay = getClayBody(study.clayBody)
  const glaze = getGlaze(study.glaze)
  const surface = getSurface(study.surface)
  const colour = getColour(study.colourId)
  const resolved = resolveMaterial(study)

  return (
    <div className="materials-lab">
      <fieldset className="chooser">
        <legend>Library</legend>
        <div className="lab-library">
          {MATERIAL_LIBRARY.map((entry) => {
            const on = matchesLibrary(study, entry)
            return (
              <label key={entry.id} className={on ? 'lab-card lab-card--on' : 'lab-card'}>
                <input
                  type="radio"
                  name="material-library"
                  value={entry.id}
                  checked={on}
                  onChange={() => onApplyRecipe(entry)}
                />
                <LibraryPreview entry={entry} />
                <span className="lab-card__name">{entry.name}</span>
                <span className="lab-card__note">{entry.note}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="chooser">
        <legend>Clay body</legend>
        <div className="swatches swatches--clay">
          {CLAY_BODIES.map((body) => {
            const on = body.id === study.clayBody
            return (
              <label key={body.id} className={on ? 'swatch swatch--on' : 'swatch'}>
                <input
                  type="radio"
                  name="clay-body"
                  value={body.id}
                  checked={on}
                  onChange={() => onChange('clayBody', body.id)}
                />
                <span className="swatch__chip" style={{ background: body.color }} />
                <span className="swatch__clay" style={{ background: body.grit }} />
                <span className="swatch__name">{body.label}</span>
              </label>
            )
          })}
        </div>
        <p className="palette-note">
          <span>{clay.label}</span>
          {clay.note}
        </p>
      </fieldset>

      <fieldset className="chooser">
        <legend>Glaze</legend>
        <div className="chooser__row">
          {GLAZES.map((item) => {
            const on = item.id === study.glaze
            return (
              <label
                key={item.id}
                className={on ? 'choice choice--slim choice--on' : 'choice choice--slim'}
              >
                <input
                  type="radio"
                  name="glaze-finish"
                  value={item.id}
                  checked={on}
                  onChange={() => onChange('glaze', item.id)}
                />
                <span
                  className={`glaze-chip glaze-chip--${item.id}`}
                  style={{ background: resolved.colors.glaze }}
                  aria-hidden="true"
                />
                <span className="choice__label">{item.label}</span>
                <span className="choice__copy">{item.note}</span>
              </label>
            )
          })}
        </div>
        <p className="palette-note">
          <span>{glaze.label}</span>
          {glaze.note}
        </p>
      </fieldset>

      <fieldset className="chooser">
        <legend>Surface</legend>
        <div className="chooser__row">
          {SURFACES.map((item) => {
            const on = item.id === study.surface
            return (
              <label
                key={item.id}
                className={on ? 'choice choice--slim choice--on' : 'choice choice--slim'}
              >
                <input
                  type="radio"
                  name="surface-treatment"
                  value={item.id}
                  checked={on}
                  onChange={() => onChange('surface', item.id)}
                />
                <span className="choice__label">{item.label}</span>
                <span className="choice__copy">{item.note}</span>
              </label>
            )
          })}
        </div>
        <p className="palette-note">
          <span>{surface.label}</span>
          {surface.note}
        </p>
      </fieldset>

      <fieldset className="chooser">
        <legend>Colour</legend>
        <div className="swatches swatches--colour">
          {COLOURS.filter((item) => item.id !== 'custom').map((item) => {
            const on = item.id === study.colourId
            return (
              <label key={item.id} className={on ? 'swatch swatch--on' : 'swatch'}>
                <input
                  type="radio"
                  name="glaze-colour"
                  value={item.id}
                  checked={on}
                  onChange={() => onChange('colourId', item.id)}
                />
                <span className="swatch__chip" style={{ background: item.hex }} />
                <span className="swatch__name">{item.label}</span>
              </label>
            )
          })}
          <label
            className={
              study.colourId === 'custom' ? 'swatch swatch--on swatch--custom' : 'swatch swatch--custom'
            }
          >
            <input
              type="radio"
              name="glaze-colour"
              value="custom"
              checked={study.colourId === 'custom'}
              onChange={() => onChange('colourId', 'custom')}
            />
            <span className="swatch__chip swatch__chip--custom">
              <input
                type="color"
                className="lab-color"
                value={study.customColour}
                aria-label="Custom glaze colour"
                onChange={(event) => {
                  const customColour = event.target.value
                  if (onChangeMany) onChangeMany({ colourId: 'custom', customColour })
                  else {
                    onChange('customColour', customColour)
                    onChange('colourId', 'custom')
                  }
                }}
                onClick={(event) => event.stopPropagation()}
              />
            </span>
            <span className="swatch__name">Custom</span>
          </label>
        </div>
        <p className="palette-note">
          <span>{colour.id === 'custom' ? 'Custom' : colour.label}</span>
          {colour.note}
        </p>
      </fieldset>
    </div>
  )
}
