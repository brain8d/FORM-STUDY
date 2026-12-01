import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { APP_NAME, DEFAULT_STUDY, FORM_PRESETS, getForm } from './constants.js'
import {
  curvePhrase,
  formatStudioValue,
  presentStudy,
  seedProfileFromStudy,
} from './geometry.js'
import { materialCaption } from './materials/index.js'
import {
  applyOpeningToProfile,
  applyWidthToProfile,
  deleteProfilePoint,
  hasCustomProfile,
  insertProfilePoint,
  moveProfilePoint,
  profileExtents,
  profileFromPreset,
  resetProfileToBaseline,
} from './profile.js'
import {
  STORAGE_KEY,
  createSavedStudy,
  loadStudies,
  persistStudies,
  untitledName,
} from './storage.js'
import DesignSheet, { SheetPage } from './components/DesignSheet.jsx'
import FormPicker from './components/FormPicker.jsx'
import Gallery from './components/Gallery.jsx'
import MaterialsLab from './components/MaterialsLab.jsx'
import ProfileCanvas from './components/ProfileCanvas.jsx'
import ProfileEditor from './components/ProfileEditor.jsx'
import StudyMeta from './components/StudyMeta.jsx'
import VesselIllustration from './components/VesselIllustration.jsx'
import VesselView3D from './components/VesselView3D.jsx'
import './App.css'

const CHAPTERS = [
  { id: 'form', label: 'Form' },
  { id: 'wall', label: 'Wall' },
  { id: 'surface', label: 'Surface' },
  { id: 'note', label: 'Note' },
]

function stashPreset(study) {
  return {
    height: study.height,
    width: study.width,
    opening: study.opening,
    curve: study.curve,
    profile: study.profile ?? null,
  }
}

export default function App() {
  const titleId = useId()
  const [study, setStudy] = useState(() => presentStudy(DEFAULT_STUDY))
  const [studies, setStudies] = useState(() => loadStudies().studies)
  const [storageError, setStorageError] = useState(() => loadStudies().error)
  const [status, setStatus] = useState('')
  const [sheetStudy, setSheetStudy] = useState(null)
  const [presets, setPresets] = useState(FORM_PRESETS)
  const [chapter, setChapter] = useState('wall')
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [stageView, setStageView] = useState('solid')
  const [selectedPointId, setSelectedPointId] = useState(null)
  const [addMode, setAddMode] = useState(false)
  const [profileEditorOpen, setProfileEditorOpen] = useState(false)

  useEffect(() => {
    function onStorage(event) {
      if (event.key !== STORAGE_KEY) return
      const loaded = loadStudies()
      setStudies(loaded.studies)
      setStorageError(loaded.error)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const current = useMemo(() => presentStudy(study), [study])
  const printable = sheetStudy ? presentStudy(sheetStudy) : current
  const profileMode = chapter === 'wall' && profileEditorOpen
  const customProfile = hasCustomProfile(current)

  const resolvedSelectedId = useMemo(() => {
    if (!customProfile) return null
    if (current.profile.points.some((point) => point.id === selectedPointId)) return selectedPointId
    return current.profile.points[Math.floor(current.profile.points.length / 2)]?.id ?? null
  }, [current.profile, customProfile, selectedPointId])

  useEffect(() => {
    function onKey(event) {
      if (!profileMode || !customProfile) return
      if (event.key !== 'Delete' && event.key !== 'Backspace') return
      const tag = event.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      event.preventDefault()
      handleDeleteSelected()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function commitStudy(next) {
    setStudy(presentStudy({ ...next, updatedAt: null }))
  }

  function update(field, value) {
    setStatus('')
    if (field === 'form' && value !== current.form) {
      const nextPresets = {
        ...presets,
        [current.form]: stashPreset(current),
      }
      setPresets(nextPresets)
      const restored = nextPresets[value] ?? FORM_PRESETS[value] ?? stashPreset(current)
      // Preserve form recipes: restore a stashed custom profile only when one exists.
      // Otherwise return to the parametric form preset (curve morph still works).
      let nextStudy = {
        ...current,
        form: value,
        height: restored.height,
        width: restored.width,
        opening: restored.opening,
        curve: restored.curve,
        profile: restored.profile ?? null,
        updatedAt: null,
      }
      if (restored.profile) {
        setStatus(`Restored custom profile for ${getForm(value).label}.`)
      } else if (profileEditorOpen) {
        const seeded = seedProfileFromStudy(nextStudy)
        nextStudy = { ...nextStudy, profile: seeded }
        setStatus(`Profile seeded from ${getForm(value).label}.`)
      } else {
        setStatus(`Loaded ${getForm(value).label} proportions.`)
      }
      setStudy(presentStudy(nextStudy))
      setSelectedPointId(null)
      setAddMode(false)
      return
    }

    if (field === 'width' && customProfile) {
      const points = applyWidthToProfile(current.profile.points, value)
      if (!points) return
      const extents = profileExtents(points)
      commitStudy({
        ...current,
        width: extents.width,
        opening: extents.opening,
        profile: { ...current.profile, points },
      })
      return
    }

    if (field === 'opening' && customProfile) {
      const points = applyOpeningToProfile(current.profile.points, value)
      if (!points) return
      const extents = profileExtents(points)
      commitStudy({
        ...current,
        width: Math.max(current.width, extents.width),
        opening: extents.opening,
        profile: { ...current.profile, points },
      })
      return
    }

    setStudy((prev) => presentStudy({ ...prev, [field]: value, updatedAt: null }))
  }

  function updateMaterial(partial) {
    setStatus('')
    setStudy((prev) => presentStudy({ ...prev, ...partial, updatedAt: null }))
  }

  function applyMaterialRecipe(entry) {
    updateMaterial({
      clayBody: entry.clayBody,
      glaze: entry.glaze,
      surface: entry.surface,
      colourId: entry.colourId,
    })
  }

  function ensureProfile() {
    if (hasCustomProfile(current)) return current.profile
    const profile = seedProfileFromStudy(current)
    commitStudy({ ...current, profile })
    setStatus('Profile seeded from the current form.')
    setSelectedPointId(profile.points[Math.floor(profile.points.length / 2)]?.id ?? null)
    return profile
  }

  function handleToggleProfileEditor() {
    if (profileEditorOpen) {
      setProfileEditorOpen(false)
      setAddMode(false)
      setStatus('Profile editor closed.')
      return
    }
    ensureProfile()
    setProfileEditorOpen(true)
    setStatus('Profile editor open.')
  }

  function handleResetProfile() {
    if (!customProfile) return
    const profile = resetProfileToBaseline(current.profile)
    if (!profile) return
    const extents = profileExtents(profile.points)
    commitStudy({
      ...current,
      width: extents.width,
      opening: extents.opening,
      profile,
    })
    setStatus('Profile reset to the seeded silhouette.')
  }

  function handleClearProfile() {
    if (!customProfile) return
    commitStudy({ ...current, profile: null })
    setSelectedPointId(null)
    setAddMode(false)
    setStatus(`Returned to the ${getForm(current.form).label} form recipe.`)
  }

  function handlePreset(presetId) {
    const next = profileFromPreset(presetId)
    if (!next) return
    commitStudy({
      ...current,
      height: next.height,
      width: next.width,
      opening: next.opening,
      curve: next.curve,
      profile: next.profile,
    })
    setSelectedPointId(next.profile.points[Math.floor(next.profile.points.length / 2)]?.id ?? null)
    setAddMode(false)
    setStatus(`Loaded “${next.preset.label}”.`)
  }

  function handleMovePoint(pointId, t, r) {
    if (!customProfile) return
    const points = moveProfilePoint(current.profile.points, pointId, t, r)
    if (!points) return
    const extents = profileExtents(points)
    commitStudy({
      ...current,
      width: extents.width,
      opening: extents.opening,
      profile: { ...current.profile, points },
    })
  }

  function handleAddPoint(t, r) {
    if (!customProfile) return
    const points = insertProfilePoint(current.profile.points, t, r)
    if (!points) return
    const extents = profileExtents(points)
    const created = points.find(
      (point) => !current.profile.points.some((existing) => existing.id === point.id),
    )
    commitStudy({
      ...current,
      width: extents.width,
      opening: extents.opening,
      profile: { ...current.profile, points },
    })
    if (created) setSelectedPointId(created.id)
    setAddMode(false)
  }

  function handleDeleteSelected() {
    const pointId =
      customProfile && current.profile.points.some((point) => point.id === selectedPointId)
        ? selectedPointId
        : current.profile?.points?.[Math.floor((current.profile?.points?.length || 0) / 2)]?.id
    if (!customProfile || !pointId) return
    const previousCount = current.profile.points.length
    const points = deleteProfilePoint(current.profile.points, pointId)
    if (!points || points.length === previousCount) return
    const extents = profileExtents(points)
    commitStudy({
      ...current,
      width: extents.width,
      opening: extents.opening,
      profile: { ...current.profile, points },
    })
    setSelectedPointId(points[Math.floor(points.length / 2)]?.id ?? null)
  }

  function saveArchive(next) {
    const result = persistStudies(next)
    if (result.error) {
      setStorageError(result.error)
      setStatus(result.error)
      return false
    }
    setStorageError(null)
    setStudies(next)
    return true
  }

  function handleSave(copy = false) {
    const name = current.name.trim() || untitledName(studies)
    const updating = !copy && current.id && studies.some((item) => item.id === current.id)
    const now = new Date().toISOString()
    const entry = updating
      ? presentStudy({
          ...current,
          name,
          createdAt: current.createdAt || now,
          updatedAt: now,
        })
      : createSavedStudy({ ...current, name })

    const next = updating
      ? [entry, ...studies.filter((item) => item.id !== entry.id)]
      : [entry, ...studies]
    if (!saveArchive(next)) return
    setStudy(presentStudy(entry))
    setStatus(updating ? `Updated “${entry.name}”.` : `Saved “${entry.name}”.`)
  }

  function handleOpen(entry) {
    const next = presentStudy(entry)
    setStudy(next)
    setPresets((prev) => ({
      ...prev,
      [next.form]: stashPreset(next),
    }))
    setStatus(`Reopened “${next.name}”.`)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.getElementById('studio')?.scrollIntoView({
      behavior: reduce ? 'auto' : 'smooth',
      block: 'start',
    })
  }

  const closeSheet = useCallback(() => setSheetStudy(null), [])

  function onChapterKey(event) {
    const order = CHAPTERS.map((item) => item.id)
    const index = order.indexOf(chapter)
    let next = index
    if (event.key === 'ArrowRight') next = (index + 1) % order.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + order.length) % order.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = order.length - 1
    else return
    event.preventDefault()
    const id = order[next]
    setChapterSafe(id)
    document.getElementById(`chapter-${id}`)?.focus()
  }

  function setChapterSafe(id) {
    setChapter(id)
    setArchiveOpen(false)
  }

  function handleDelete(id) {
    const next = studies.filter((item) => item.id !== id)
    if (!saveArchive(next)) return
    setStatus('Study removed from the archive.')
    if (sheetStudy?.id === id) setSheetStudy(null)
    setStudy((prev) => (prev.id === id ? presentStudy({ ...prev, id: null, createdAt: null, updatedAt: null }) : prev))
  }

  const captionCurve = customProfile
    ? 'Custom profile'
    : curvePhrase(current.form, current.curve)

  return (
    <div className="page">
      <a className="skip" href="#studio">
        Skip to studio
      </a>

      <header className="masthead no-print">
        <div className="masthead__brand">
          <p className="wordmark">{APP_NAME}</p>
          <p className="masthead__dedication">
            To my beloved wife, an extra playground for all your good ideas.
            Happy Birthday!
          </p>
        </div>
        <details className="dedication">
          <summary>For your birthday</summary>
          <p>
            You already think in clay before you think in words. This is a quiet
            desk for a vessel, a cylinder or a bowl — height against opening, glaze
            against clay — and a place to keep the studies that feel inevitable.
          </p>
        </details>
      </header>

      {storageError ? (
        <p className="banner no-print" role="alert">
          {storageError}
        </p>
      ) : null}

      <section
        className={profileMode ? 'folio folio--profile no-print' : 'folio no-print'}
        id="studio"
        aria-labelledby={titleId}
      >
        <div className="folio__instrument">
        <div className="folio__chapters" role="tablist" aria-label="Studio controls" onKeyDown={onChapterKey}>
          {CHAPTERS.map((item) => {
            const selected = chapter === item.id
            return (
              <button
                key={item.id}
                id={`chapter-${item.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="studio-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => setChapterSafe(item.id)}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="folio__band">
        <form
          id="studio-panel"
          className="folio__panel"
          role="tabpanel"
          aria-labelledby={`chapter-${chapter}`}
          hidden={archiveOpen}
          onSubmit={(event) => event.preventDefault()}
        >
          {chapter === 'form' ? (
            <FormPicker value={current.form} onChange={(value) => update('form', value)} />
          ) : null}
          {chapter === 'wall' ? (
            <ProfileEditor
              study={current}
              selectedId={resolvedSelectedId}
              addMode={addMode}
              editorOpen={profileEditorOpen}
              onToggleEditor={handleToggleProfileEditor}
              onToggleAddMode={() => {
                ensureProfile()
                setAddMode((value) => !value)
              }}
              onDeleteSelected={handleDeleteSelected}
              onReset={handleResetProfile}
              onClearProfile={handleClearProfile}
              onPreset={handlePreset}
              onChange={update}
            />
          ) : null}
          {chapter === 'surface' ? (
            <MaterialsLab
              study={current}
              onChange={update}
              onChangeMany={updateMaterial}
              onApplyRecipe={applyMaterialRecipe}
            />
          ) : null}
          {chapter === 'note' ? (
            <StudyMeta
              study={current}
              onChange={update}
              onSave={() => handleSave(false)}
              onSaveCopy={() => handleSave(true)}
              onSheet={() => setSheetStudy(current)}
            />
          ) : null}
        </form>

        <div id="archive" className="folio__panel folio__drawer" hidden={!archiveOpen}>
          <Gallery
            embedded
            studies={studies}
            onOpen={handleOpen}
            onDelete={handleDelete}
            onSheet={(entry) => setSheetStudy(presentStudy(entry))}
          />
        </div>
        </div>

        <div className="folio__foot">
          <p className="status" role="status" aria-live="polite">
            {status}
          </p>
          <button
            type="button"
            className="archive-toggle"
            aria-expanded={archiveOpen}
            aria-controls="archive"
            onClick={() => setArchiveOpen((open) => !open)}
          >
            Saved studies
            <span>{studies.length}</span>
          </button>
          <p className="folio__sign">
            Forms saved on this device, ready to reopen anytime.
          </p>
        </div>
        </div>

        <div className={profileMode ? 'folio__stage folio__stage--profile' : 'folio__stage'}>
          <div className="stage__rule" aria-hidden="true" />
          {profileMode ? null : (
            <div className="stage-view" role="tablist" aria-label="Stage view">
              <button
                type="button"
                role="tab"
                aria-selected={stageView === 'solid'}
                className={stageView === 'solid' ? 'stage-view__button stage-view__button--on' : 'stage-view__button'}
                onClick={() => setStageView('solid')}
              >
                3D
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={stageView === 'flat'}
                className={stageView === 'flat' ? 'stage-view__button stage-view__button--on' : 'stage-view__button'}
                onClick={() => setStageView('flat')}
              >
                Flat
              </button>
            </div>
          )}
          <h1 id={titleId}>{current.name.trim() || 'Untitled form'}</h1>
          {profileMode ? (
            <div className="profile-stage">
              <ProfileCanvas
                study={current}
                selectedId={resolvedSelectedId}
                onSelect={setSelectedPointId}
                onMovePoint={handleMovePoint}
                onAddPoint={handleAddPoint}
                addMode={addMode}
                labelledBy={titleId}
              />
              <VesselView3D study={current} labelledBy={titleId} />
            </div>
          ) : stageView === 'solid' ? (
            <VesselView3D study={current} labelledBy={titleId} />
          ) : (
            <VesselIllustration study={current} labelledBy={titleId} />
          )}
          <details className="stage-proportions">
            <summary>
              <span className="stage-proportions__label">Proportions</span>
              <span className="stage-proportions__brief">
                {formatStudioValue(current.height, 'cm')} · {formatStudioValue(current.width, 'cm')} ·{' '}
                {formatStudioValue(current.opening, 'cm')}
              </span>
            </summary>
            <dl className="measures">
              <div>
                <dt>Height</dt>
                <dd>{formatStudioValue(current.height, 'cm')}</dd>
              </div>
              <div>
                <dt>Width</dt>
                <dd>{formatStudioValue(current.width, 'cm')}</dd>
              </div>
              <div>
                <dt>Opening</dt>
                <dd>{formatStudioValue(current.opening, 'cm')}</dd>
              </div>
              <div>
                <dt>Curve</dt>
                <dd>{current.curve.toFixed(1)}</dd>
              </div>
            </dl>
            <p className="stage__caption">
              {profileMode
                ? 'Profile study'
                : stageView === 'solid'
                  ? '3D clay study'
                  : 'Flat vector study'}{' '}
              · {getForm(current.form).label} · {captionCurve} · {materialCaption(current)}
            </p>
          </details>
          {profileMode ? (
            <a className="profile-stage__continue" href="#studio-panel">
              Studio controls
            </a>
          ) : null}
        </div>
      </section>

      <div className="print-root" hidden>
        <SheetPage study={printable} />
      </div>

      {sheetStudy ? (
        <DesignSheet study={presentStudy(sheetStudy)} onClose={closeSheet} />
      ) : null}
    </div>
  )
}
