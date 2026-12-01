import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { resolveMaterial } from '../materials/index.js'
import { makeLatheSilhouette, makeProfile } from '../geometry.js'

function hashNoise(x, y, z = 0) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453
  return n - Math.floor(n)
}

function smoothstep(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function lathePoints(study, steps = 72) {
  return makeLatheSilhouette(study, steps).map((point) => new THREE.Vector2(point.x, point.y))
}

function applyVerticalRibs(geometry, study) {
  const position = geometry.getAttribute('position')
  const half = study.height / 2
  const ribs = study.form === 'bowl' ? 16 : 20
  const amplitude = Math.min(0.16, Math.max(0.07, study.width * 0.008))

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const y = position.getY(index)
    const z = position.getZ(index)
    const radius = Math.hypot(x, z)
    if (radius < 0.05) continue

    const t = (y + half) / study.height
    const fade = smoothstep(0.08, 0.26, t) * (1 - smoothstep(0.86, 0.98, t))
    const angle = Math.atan2(z, x)
    const offset = Math.cos(angle * ribs) * amplitude * fade
    const next = Math.max(0.08, radius + offset)
    const scale = next / radius
    position.setXYZ(index, x * scale, y, z * scale)
  }

  position.needsUpdate = true
  geometry.computeVertexNormals()
}

function makeSpeckleMap(resolved, size = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = resolved.colors.glaze
  ctx.fillRect(0, 0, size, size)

  const speck = resolved.colors.speck
  const grit = resolved.colors.grit
  const count = Math.round(180 + resolved.clayGrit * 420 + (resolved.surface.id === 'speckling' ? 260 : 0))

  for (let index = 0; index < count; index += 1) {
    const x = hashNoise(index * 0.17, 1.3) * size
    const y = hashNoise(index * 0.41, 2.7) * size
    const large = hashNoise(index, 9.1) > 0.88
    const r = large ? 1.4 + hashNoise(index, 4.2) * 1.8 : 0.4 + hashNoise(index, 5.5) * 1.1
    ctx.fillStyle = hashNoise(index, 7.7) > 0.55 ? speck : grit
    ctx.globalAlpha = large ? 0.35 + hashNoise(index, 3.3) * 0.35 : 0.12 + hashNoise(index, 8.8) * 0.28
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(2.4, 3.2)
  texture.needsUpdate = true
  return texture
}

function frameCamera(camera, radius, height) {
  const distance = Math.max(radius * 4.5, height * 1.6, 16)
  camera.position.set(distance * 0.72, height * 0.28, distance * 1.08)
  camera.lookAt(0, height * 0.04, 0)
}

function fitDistanceForBounds(camera, radius, height) {
  const bound = Math.hypot(radius, height * 0.5)
  const verticalHalfFov = THREE.MathUtils.degToRad(camera.fov) / 2
  const horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * camera.aspect)
  const limitingHalfFov = Math.min(verticalHalfFov, horizontalHalfFov)
  // Extra margin on narrow/tall viewports so cylinders clear the stage edges.
  const aspectPad = camera.aspect < 0.9 ? 1.36 : 1.2
  return (bound / Math.sin(limitingHalfFov)) * aspectPad
}

function moveCameraWithTarget(camera, controls, nextTarget, minDistance, maxDistance, fitDistance) {
  const offset = camera.position.clone().sub(controls.target)
  const preferredDistance = offset.length() || minDistance
  const distance = Math.max(minDistance, Math.min(maxDistance, Math.max(preferredDistance, fitDistance)))
  controls.target.copy(nextTarget)
  camera.position.copy(nextTarget.clone().add(offset.setLength(distance)))
  camera.lookAt(nextTarget)
}

function geometryKey(study) {
  const displacement = resolveMaterial(study).displacement
  return [
    study.form,
    study.height,
    study.width,
    study.opening,
    study.curve,
    study.profile ? JSON.stringify(study.profile.points) : 'parametric',
    displacement,
  ].join('|')
}

function materialKey(study) {
  return [study.clayBody, study.glaze, study.colourId, study.customColour, study.surface].join('|')
}

function buildMaterial(resolved) {
  return new THREE.MeshPhysicalMaterial({
    color: resolved.colors.glaze,
    roughness: resolved.pbr.roughness,
    metalness: resolved.pbr.metalness,
    clearcoat: resolved.pbr.clearcoat,
    clearcoatRoughness: resolved.pbr.clearcoatRoughness,
    sheen: resolved.pbr.sheen,
    sheenRoughness: resolved.pbr.sheenRoughness,
    sheenColor: resolved.colors.rim,
    transmission: resolved.pbr.transmission,
    thickness: resolved.pbr.transmission > 0 ? 0.85 : 0,
    ior: resolved.pbr.ior,
    transparent: resolved.pbr.opacity < 0.999 || resolved.pbr.transmission > 0,
    opacity: resolved.pbr.opacity,
  })
}

function applyResolvedMaterial(vessel, rim, clayFoot, study) {
  const resolved = resolveMaterial(study)

  if (vessel.material.map) {
    vessel.material.map.dispose()
    vessel.material.map = null
  }

  if (resolved.showSpeckling) {
    vessel.material.map = makeSpeckleMap(resolved)
    vessel.material.color.set('#ffffff')
  } else {
    vessel.material.color.set(resolved.colors.glaze)
  }

  vessel.material.roughness = resolved.pbr.roughness
  vessel.material.metalness = resolved.pbr.metalness
  vessel.material.clearcoat = resolved.pbr.clearcoat
  vessel.material.clearcoatRoughness = resolved.pbr.clearcoatRoughness
  vessel.material.sheen = resolved.pbr.sheen
  vessel.material.sheenRoughness = resolved.pbr.sheenRoughness
  vessel.material.sheenColor.set(resolved.colors.rim)
  vessel.material.transmission = resolved.pbr.transmission
  vessel.material.thickness = resolved.pbr.transmission > 0 ? 0.85 : 0
  vessel.material.ior = resolved.pbr.ior
  vessel.material.transparent = resolved.pbr.opacity < 0.999 || resolved.pbr.transmission > 0
  vessel.material.opacity = resolved.pbr.opacity
  vessel.material.needsUpdate = true

  rim.material.color.set(resolved.colors.rim)
  rim.material.roughness = Math.min(0.92, resolved.pbr.roughness + 0.08)
  rim.material.needsUpdate = true

  if (clayFoot) {
    clayFoot.material.color.set(resolved.colors.clay)
    clayFoot.material.roughness = 0.92
    clayFoot.material.needsUpdate = true
  }
}

export default function VesselView3D({ study, labelledBy }) {
  const hostRef = useRef(null)
  const canvasRef = useRef(null)
  const apiRef = useRef(null)
  const frameRef = useRef(0)
  const lastFitRef = useRef({ radius: 0, height: 0 })
  const lastGeometryKey = useRef('')
  const lastMaterialKey = useRef('')

  const profileBounds = useMemo(() => {
    const radiusAt = makeProfile(study)
    let radius = Math.max(radiusAt(0), radiusAt(1))
    for (let index = 1; index < 60; index += 1) radius = Math.max(radius, radiusAt(index / 60))
    return { radius, height: study.height }
  }, [study])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      canvas: canvasRef.current,
      powerPreference: 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05

    const scene = new THREE.Scene()

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200)
    frameCamera(camera, profileBounds.radius, profileBounds.height)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enablePan = false
    controls.enableDamping = true
    controls.autoRotate = false
    controls.minDistance = Math.max(profileBounds.radius * 1.8, 8)
    controls.maxDistance = Math.max(
      profileBounds.radius * 7,
      34,
      fitDistanceForBounds(camera, profileBounds.radius, profileBounds.height) * 1.15,
    )
    controls.maxPolarAngle = Math.PI * 0.98
    controls.minPolarAngle = Math.PI * 0.02
    controls.target.set(0, profileBounds.height * 0.04, 0)

    const hemi = new THREE.HemisphereLight('#fff8ef', '#a89880', 1.15)
    scene.add(hemi)

    const key = new THREE.DirectionalLight('#fff4e6', 2.35)
    key.position.set(7.2, 11, 8.4)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.camera.near = 0.5
    key.shadow.camera.far = 40
    key.shadow.camera.left = -12
    key.shadow.camera.right = 12
    key.shadow.camera.top = 12
    key.shadow.camera.bottom = -12
    key.shadow.bias = -0.0002
    scene.add(key)

    const fill = new THREE.DirectionalLight('#c5d3e6', 1.05)
    fill.position.set(-8, 3.5, -6.5)
    scene.add(fill)

    const rimLight = new THREE.DirectionalLight('#ffe8c8', 0.55)
    rimLight.position.set(-2.5, 6, 10)
    scene.add(rimLight)

    const bounce = new THREE.DirectionalLight('#e8dcc8', 0.45)
    bounce.position.set(2, -4, 3)
    scene.add(bounce)

    const plane = new THREE.Mesh(
      new THREE.CircleGeometry(1, 72),
      new THREE.ShadowMaterial({ color: '#2a2622', opacity: 0.14 }),
    )
    plane.rotation.x = -Math.PI / 2
    plane.position.y = -study.height / 2 - 0.02
    plane.receiveShadow = true
    scene.add(plane)

    const resolved = resolveMaterial(study)
    const vessel = new THREE.Mesh(new THREE.BufferGeometry(), buildMaterial(resolved))
    vessel.castShadow = true
    vessel.receiveShadow = false
    scene.add(vessel)

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.05, 18, 120),
      new THREE.MeshStandardMaterial({
        color: resolved.colors.rim,
        roughness: 0.58,
        metalness: 0.02,
      }),
    )
    rim.rotation.x = Math.PI / 2
    rim.castShadow = true
    scene.add(rim)

    const clayFoot = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 0.22, 48),
      new THREE.MeshStandardMaterial({
        color: resolved.colors.clay,
        roughness: 0.92,
        metalness: 0.01,
      }),
    )
    clayFoot.castShadow = true
    scene.add(clayFoot)

    const resize = () => {
      const width = host.clientWidth || 1
      const height = host.clientHeight || 1
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(host)

    let active = true
    const tick = () => {
      if (!active) return
      controls.update()
      renderer.render(scene, camera)
      requestAnimationFrame(tick)
    }
    tick()

    apiRef.current = { camera, controls, plane, renderer, scene, vessel, rim, clayFoot }
    lastFitRef.current = { radius: 0, height: 0 }
    lastGeometryKey.current = ''
    lastMaterialKey.current = ''

    return () => {
      active = false
      observer.disconnect()
      controls.dispose()
      plane.geometry.dispose()
      plane.material.dispose()
      if (vessel.material.map) vessel.material.map.dispose()
      vessel.geometry.dispose()
      vessel.material.dispose()
      rim.geometry.dispose()
      rim.material.dispose()
      clayFoot.geometry.dispose()
      clayFoot.material.dispose()
      renderer.dispose()
      apiRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initialize the Three scene once; study changes update the existing scene below.
  }, [])

  useEffect(() => {
    const api = apiRef.current
    if (!api) return undefined

    cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => {
      const current = apiRef.current
      if (!current) return

      const nextGeometryKey = geometryKey(study)
      const nextMaterialKey = materialKey(study)
      const geometryChanged = nextGeometryKey !== lastGeometryKey.current
      const materialChanged = nextMaterialKey !== lastMaterialKey.current
      const resolved = resolveMaterial(study)

      if (geometryChanged) {
        const segments = resolved.displacement === 'vertical' ? 160 : 112
        const geometry = new THREE.LatheGeometry(lathePoints(study), segments)
        geometry.computeVertexNormals()
        if (resolved.displacement === 'vertical') applyVerticalRibs(geometry, study)

        const previousGeometry = current.vessel.geometry
        current.vessel.geometry = geometry
        previousGeometry.dispose()

        const lipRadius = makeProfile(study)(1)
        const previousRimGeometry = current.rim.geometry
        current.rim.geometry = new THREE.TorusGeometry(Math.max(lipRadius - 0.06, 0.4), 0.05, 18, 120)
        previousRimGeometry.dispose()
        current.rim.position.y = study.height / 2 - 0.08

        const footRadius = Math.max(0.55, makeProfile(study)(0) * 0.82)
        const previousFootGeometry = current.clayFoot.geometry
        current.clayFoot.geometry = new THREE.CylinderGeometry(footRadius * 0.92, footRadius, 0.22, 48)
        previousFootGeometry.dispose()
        current.clayFoot.position.y = -study.height / 2 + 0.08

        lastGeometryKey.current = nextGeometryKey
      }

      if (materialChanged || geometryChanged) {
        applyResolvedMaterial(current.vessel, current.rim, current.clayFoot, study)
        lastMaterialKey.current = nextMaterialKey
      }

      current.plane.scale.setScalar(Math.max(profileBounds.radius * 0.42, 1.4))
      current.plane.position.y = -study.height / 2 - 0.02

      const minDistance = Math.max(profileBounds.radius * 1.8, 8)
      const fitDistance = fitDistanceForBounds(current.camera, profileBounds.radius, study.height)
      const maxDistance = Math.max(profileBounds.radius * 7, 34, fitDistance * 1.15)
      current.controls.minDistance = minDistance
      current.controls.maxDistance = maxDistance

      const previous = lastFitRef.current
      const radiusDelta = Math.abs(profileBounds.radius - previous.radius) / Math.max(previous.radius, 1)
      const heightChanged = Math.abs(profileBounds.height - previous.height) > 0.05
      const needsFit = !previous.radius || heightChanged || radiusDelta > 0.18
      if (needsFit) {
        moveCameraWithTarget(
          current.camera,
          current.controls,
          new THREE.Vector3(0, study.height * 0.04, 0),
          minDistance,
          maxDistance,
          fitDistance,
        )
        lastFitRef.current = { radius: profileBounds.radius, height: profileBounds.height }
      } else {
        current.controls.target.set(0, study.height * 0.04, 0)
      }
      current.controls.update()
    })

    return () => cancelAnimationFrame(frameRef.current)
  }, [profileBounds.height, profileBounds.radius, study])

  return (
    <div className="plate plate--3d" aria-labelledby={labelledBy}>
      <div ref={hostRef} className="turntable">
        <canvas ref={canvasRef} className="turntable__canvas" />
        <div className="turntable__wash" aria-hidden="true" />
      </div>
    </div>
  )
}
