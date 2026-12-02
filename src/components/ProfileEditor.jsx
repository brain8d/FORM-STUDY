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
  editorOpen,
  onToggleEditor,
  onToggleAddMode,
  onDeleteSelected,
  onReset,
  onClearProfile,
  onPreset,
  onChange,
}) {
  const custom = hasCustomProfile(study)
  const count = study.profile?.points?.length ?? 0
  const canDelete =
    custom &&
    selectedId &&
    count > PROFILE_MIN_POINTS &&
    study.profile.points.findIndex((point) => point.id === selectedId) > 0 &&
    study.profile.points.findIndex((point) => point.id === selectedId) < count - 1
  const opening = openingLimits(study.form, study.width, { custom })

  return (
    <div className="profile-editor">
      <DimensionControls
        study={study}
        onChange={onChange}
        customProfile={custom}
        openingLimitsOverride={custom ? opening : null}
        curveNoteText={curveNote(study.form, study.curve, { custom })}
        curvePhraseText={curvePhrase(study.form, study.curve, { custom })}
        compactNote={
          custom
            ? 'Height scales the vessel. Width and opening reshape the current profile. Curve softens or tightens the spline.'
            : undefined
        }
      />

      <fieldset className="profile-editor__tools">
        <legend>Profile editor</legend>
        <p className="field-note">
          Open the side profile to reshape the wall by hand. Close it to focus on the clay study while
          keeping your silhouette.
        </p>

        <button
          type="button"
          className={
            editorOpen
              ? 'profile-editor__primary profile-editor__primary--on'
              : 'profile-editor__primary'
          }
          aria-pressed={editorOpen}
          onClick={onToggleEditor}
        >
          {editorOpen ? 'Close profile editor' : 'Open profile editor'}
        </button>

        {editorOpen ? (
          <>
            <p className="field-note">
              Drag handles on the profile. Use Add point then tap the curve, or Delete point for the
              selected handle. Width and opening follow the silhouette; Curve sets spline tension.
            </p>

            <div className="profile-editor__row">
              <button type="button" onClick={onReset} disabled={!custom}>
                Reset
              </button>
              <button
                type="button"
                aria-pressed={addMode}
                className={
                  addMode ? 'profile-editor__toggle profile-editor__toggle--on' : 'profile-editor__toggle'
                }
                onClick={onToggleAddMode}
                disabled={!custom || count >= PROFILE_MAX_POINTS}
              >
                {addMode ? 'Tap curve to add' : 'Add point'}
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
                : 'Opening the editor seeds a profile from the current form.'}
            </p>
          </>
        ) : (
          <p className="field-note">
            {custom
              ? 'A custom profile is active on the vessel. Open the editor to reshape it.'
              : 'Proportions use the form recipe until you open the profile editor.'}
          </p>
        )}
      </fieldset>

      {editorOpen ? (
        <fieldset className="profile-editor__presets">
          <legend>Example profiles</legend>
          <div className="profile-editor__preset-grid">
            {PROFILE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="profile-editor__preset"
                onClick={() => onPreset(preset.id)}
              >
                <span className="profile-editor__preset-label">{preset.label}</span>
                <span className="profile-editor__preset-note">{preset.description}</span>
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}
    </div>
  )
}
