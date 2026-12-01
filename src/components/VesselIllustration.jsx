import { useId } from 'react'
import { DIMENSIONS, getForm } from '../constants.js'
import { curvePhrase, formatStudioValue, getIllustration, getSpeckles } from '../geometry.js'
import { mixHex, resolveMaterial } from '../materials/index.js'

export default function VesselIllustration({ study, compact = false, labelledBy }) {
  const uid = useId().replace(/:/g, '')
  const descId = useId()
  const material = resolveMaterial(study)
  const palette = material.colors
  const art = getIllustration(study, { crop: compact })
  const speckles =
    material.showSpeckling || material.surface.id === 'speckling'
      ? getSpeckles(study, art, material.clayGrit > 0.2 ? 58 : 46)
      : []
  const clipId = `formClip-${uid}`
  const shadeId = `shade-${uid}`
  const matte = material.glaze.id === 'matte'
  const glossy = material.glaze.id === 'glossy' || material.glaze.id === 'transparent'
  const sheen = matte ? 0.1 : glossy ? 0.34 : 0.2
  const edge = matte ? 0.2 : glossy ? 0.48 : 0.32
  const light = matte ? 0.08 : glossy ? 0.4 : 0.22
  const bodyOpacity = material.glaze.id === 'transparent' ? 0.78 : 1

  const stops = matte
    ? [
        ['0%', mixHex(palette.glaze, palette.rim, 0.22)],
        ['50%', palette.glaze],
        ['100%', mixHex(palette.glaze, palette.rim, 0.28)],
      ]
    : [
        ['0%', mixHex(palette.glaze, palette.rim, edge)],
        ['24%', palette.glaze],
        ['42%', mixHex(palette.glaze, '#faf7f1', light)],
        ['70%', palette.glaze],
        ['100%', mixHex(palette.glaze, palette.rim, edge + 0.12)],
      ]

  const description = [
    `Flat vector study of a ${getForm(study.form).label.toLowerCase()}.`,
    `Height ${formatStudioValue(study.height, DIMENSIONS.height.unit)},`,
    `width ${formatStudioValue(study.width, DIMENSIONS.width.unit)},`,
    `opening ${formatStudioValue(study.opening, DIMENSIONS.opening.unit)},`,
    `${curvePhrase(study.form, study.curve).toLowerCase()}.`,
    `${material.labels.clay}, ${material.labels.colour.toLowerCase()} ${material.labels.glaze.toLowerCase()}, ${material.labels.surface.toLowerCase()}.`,
    'Sketch proportions only, not a throwing plan or a firing prediction.',
  ].join(' ')

  return (
    <div className={compact ? 'plate plate--compact' : 'plate'}>
      {compact ? null : (
        <p id={descId} className="visually-hidden">
          {description}
        </p>
      )}
      <svg
        className={compact ? 'illustration illustration--compact' : 'illustration'}
        viewBox={art.viewBox}
        role={compact ? undefined : 'img'}
        aria-hidden={compact ? true : undefined}
        aria-labelledby={compact ? undefined : labelledBy}
        aria-describedby={compact ? undefined : descId}
      >
        <defs>
          <linearGradient id={shadeId} x1="0%" y1="0%" x2="100%" y2="0%">
            {stops.map(([offset, color]) => (
              <stop key={offset} offset={offset} stopColor={color} />
            ))}
          </linearGradient>
          <clipPath id={clipId}>
            <path d={art.bodyPath} />
          </clipPath>
        </defs>

        <line
          className="illustration__ground"
          x1={art.ground.x1}
          y1={art.ground.y}
          x2={art.ground.x2}
          y2={art.ground.y}
        />

        <ellipse
          cx={art.rim.cx}
          cy={art.rim.cy}
          rx={art.rim.rx}
          ry={art.rim.ry}
          fill={palette.rim}
        />

        <path d={art.foot.d} fill={palette.clay} />
        <path d={art.bodyPath} fill={`url(#${shadeId})`} opacity={bodyOpacity} />

        {material.glaze.id === 'transparent' ? (
          <path d={art.bodyPath} fill={palette.clay} opacity="0.22" />
        ) : null}

        <g clipPath={`url(#${clipId})`}>
          {material.surface.id === 'horizontal-grooves'
            ? art.ribs.map((rib) => (
                <ellipse
                  key={`${rib.cy.toFixed(2)}-${rib.rx.toFixed(2)}`}
                  cx={rib.cx}
                  cy={rib.cy}
                  rx={rib.rx}
                  ry={rib.ry}
                  fill="none"
                  stroke={palette.rim}
                  strokeOpacity="0.58"
                  strokeWidth="1.35"
                />
              ))
            : null}
          {material.surface.id === 'vertical-ribbing'
            ? art.verticalRibs.map((rib, index) => (
                <path
                  key={index}
                  d={rib.d}
                  fill="none"
                  stroke={palette.rim}
                  strokeOpacity="0.38"
                  strokeWidth="1.05"
                />
              ))
            : null}
          {material.surface.id === 'irregular' ? (
            <path
              d={art.highlightPath}
              fill="none"
              stroke={palette.rim}
              strokeOpacity="0.2"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray="2 7 3 5 1 6"
            />
          ) : null}
          {speckles.length
            ? speckles.map((dot, index) => (
                <circle
                  key={index}
                  cx={dot.cx}
                  cy={dot.cy}
                  r={dot.r}
                  fill={palette.speck}
                  opacity={dot.opacity}
                />
              ))
            : null}
          <path
            d={art.highlightPath}
            fill="none"
            stroke="#faf7f1"
            strokeOpacity={sheen}
            strokeWidth={matte ? 2 : glossy ? 3.4 : 2.6}
            strokeLinecap="round"
          />
        </g>

        <ellipse
          cx={art.opening.cx}
          cy={art.opening.cy}
          rx={art.opening.rx}
          ry={art.opening.ry}
          fill={palette.interior}
        />
        <ellipse
          cx={art.rim.cx}
          cy={art.rim.cy}
          rx={art.rim.rx}
          ry={art.rim.ry}
          fill="none"
          stroke={palette.rim}
          strokeWidth="1.35"
        />
      </svg>
    </div>
  )
}
