import { getForm } from '../constants.js'
import {
  PROFILE_MAX_POINTS,
  PROFILE_MIN_POINTS,
  PROFILE_PRESETS,
  hasCustomProfile,
} from '../profile.js'
import { curveNote, curvePhrase, openingLimits } from '../geometry.js'
import DimensionControls from './DimensionControls.jsx'

export default function ProfileEditor({
  study,
  selectedId,
  addMode,
  onToggleAddMode,
  onDeleteSelected,
  onReset,
  onClearProfile,
  onPreset,
  onChange,
  onEnsureProfile,
}) {
  const custom = hasCustomProfile(study)
  const count = study.profile?.points?.length ?? 0
  const canDelete =
    custom &&
    selectedId &&
    count > PROFILE_MIN_POINTS &&
    study.profile.points.findIndex((point) => point.id === selectedId) > 0 &&
    study.profile.points.findIndex((point) => point.id === selectedId) < count - 1
  const opening = openingLimits(study.form, study.width, { custom: true })

  return (
    <div className="profile-editor">
      <fieldset className="profile-editor__tools">
        <legend>Profile editor</legend>
        <p className="field-note">
          Draw the vessel’s radial cross-section. The wall revolves around the vertical axis into the
          live clay study on the right. Width and opening follow the silhouette; Curve sets spline
          tension.
        </p>

        {!custom ? (
          <button type="button" className="profile-editor__primary" onClick={onEnsureProfile}>
            Start from {getForm(study.form).label.toLowerCase()}
          </button>
        ) : null}

        <div className="profile-editor__row">
          <button type="button" onClick={onReset} disabled={!custom}>
            Reset
          </button>
          <button
            type="button"
            aria-pressed={addMode}
            className={addMode ? 'profile-editor__toggle profile-editor__toggle--on' : 'profile-editor__toggle'}
            onClick={onToggleAddMode}
            disabled={!custom || count >= PROFILE_MAX_POINTS}
          >
            {addMode ? 'Click curve to add' : 'Add point'}
          </button>
          <button type="button" onClick={onDeleteSelected} disabled={!canDelete}>
            Delete point
          </button>
        </div>

        {custom ? (
          <button type="button" className="profile-editor__secondary" onClick={onClearProfile}>
            Use {getForm(study.form).label.toLowerCase()} recipe
          </button>
        ) : null}

        <p className="field-note">
          {custom
            ? `${count} control points · ${PROFILE_MIN_POINTS}–${PROFILE_MAX_POINTS} allowed`
            : 'Seed a profile to begin editing the wall. Form presets stay available until you customise.'}
        </p>
      </fieldset>

      <fieldset className="profile-editor__presets">
        <legend>Example profiles</legend>
        <div className="profile-editor__preset-grid">
          {PROFILE_PRESETS.map((preset) => (
            <button key={preset.id} type="button" className="profile-editor__preset" onClick={() => onPreset(preset.id)}>
              <span className="profile-editor__preset-label">{preset.label}</span>
              <span className="profile-editor__preset-note">{preset.description}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <DimensionControls
        study={study}
        onChange={onChange}
        customProfile={custom}
        openingLimitsOverride={opening}
        curveNoteText={curveNote(study.form, study.curve, { custom: true })}
        curvePhraseText={curvePhrase(study.form, study.curve, { custom: true })}
        compactNote={
          custom
            ? 'Height scales the vessel. Width and opening reshape the current profile. Curve softens or tightens the spline.'
            : undefined
        }
      />
    </div>
  )
}
