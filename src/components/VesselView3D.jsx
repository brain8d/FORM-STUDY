import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { getFinish, getPalette } from '../constants.js'
import { makeProfile } from '../geometry.js'

function smoothstep(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function mixHex(from, to, amount) {
  const a = new THREE.Color(from)
  const b = new THREE.Color(to)
  return `#${a.lerp(b, amount).getHexString()}`
}

function makeOuterProfile(study, steps = 72) {
  const radiusAt = makeProfile(study)
  const height = study.height
  const half = height / 2
  const finish = getFinish(study.finish).id
  const footRise = Math.max(0.45, height * 0.035)
  const points = [new THREE.Vector2(Math.max(0.4, radiusAt(0) * 0.78), -half)]

  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps
    const y = -half + footRise + t * (height - footRise)
    let radius = Math.max(0.18, radiusAt(t))
    if (finish === 'ribbed') {
      const fade = smoothstep(0.08, 0.28, t) * (1 - smoothstep(0.84, 0.98, t))
      const rings = study.form === 'bowl' ? 6 : 9
      radius += Math.sin(t * Math.PI * rings * 2) * 0.09 * fade
    }
    points.push(new THREE.Vector2(radius, y))
  }

  return points
}

function makeLatheSilhouette(study, steps = 72) {
  const outer = makeOuterProfile(study, steps)
  const top = outer[outer.length - 1]
  const half = study.height / 2
  const wall = Math.max(0.28, Math.min(0.95, Math.min(study.width, study.opening) * 0.05))
  const floor = Math.max(0.5, Math.min(1.25, study.height * 0.08))
  const insetTopY = top.y - Math.max(0.2, wall * 0.28)
  const inner = []

  for (let index = steps; index >= 0; index -= 1) {
    const t = index / steps
    const source = outer[index + 1]
    const taper = smoothstep(0, 0.16, t)
    const lip = smoothstep(0.88, 1, t)
    const thickness = wall * (0.92 + lip * 0.42 - taper * 0.08)
    const radius = Math.max(0.14, source.x - thickness)
    const y = index === steps ? insetTopY : Math.max(-half + floor, source.y - floor * (1 - taper) * 0.18)
    inner.push(new THREE.Vector2(radius, y))
  }

  return [
    new THREE.Vector2(0, -half),
    ...outer,
    new THREE.Vector2(Math.max(0.16, top.x - wall * 0.58), insetTopY),
    ...inner,
    new THREE.Vector2(0, -half + floor),
  ]
}

function addSpeckles(geometry, palette) {
  const position = geometry.getAttribute('position')
  const base = new THREE.Color(palette.glaze)
  const speck = new THREE.Color(palette.speck)
  const colors = new Float32Array(position.count * 3)

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const y = position.getY(index)
    const z = position.getZ(index)
    const seed = Math.sin(x * 7.31 + y * 3.17 + z * 5.91)
    const fleck = seed > 0.84 ? 0.42 : seed > 0.73 ? 0.18 : 0
    const color = base.clone().lerp(speck, fleck)
    colors[index * 3] = color.r
    colors[index * 3 + 1] = color.g
    colors[index * 3 + 2] = color.b
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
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
  return (bound / Math.sin(limitingHalfFov)) * 1.08
}

function moveCameraWithTarget(camera, controls, nextTarget, minDistance, maxDistance, fitDistance) {
  const offset = camera.position.clone().sub(controls.target)
  const preferredDistance = offset.length() || minDistance
  const distance = Math.max(minDistance, Math.min(maxDistance, Math.max(preferredDistance, fitDistance)))
  controls.target.copy(nextTarget)
  camera.position.copy(nextTarget.clone().add(offset.setLength(distance)))
  camera.lookAt(nextTarget)
}

export default function VesselView3D({ study, labelledBy }) {
  const hostRef = useRef(null)
  const canvasRef = useRef(null)
  const apiRef = useRef(null)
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

    const scene = new THREE.Scene()

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200)
    frameCamera(camera, profileBounds.radius, profileBounds.height)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enablePan = false
    controls.enableDamping = true
    controls.autoRotate = false
    controls.minDistance = Math.max(profileBounds.radius * 1.8, 8)
    controls.maxDistance = Math.max(profileBounds.radius * 7, 34)
    controls.maxPolarAngle = Math.PI * 0.98
    controls.minPolarAngle = Math.PI * 0.02
    controls.target.set(0, profileBounds.height * 0.04, 0)

    const hemi = new THREE.HemisphereLight('#fff9f1', '#b8a48b', 1.5)
    scene.add(hemi)

    const key = new THREE.DirectionalLight('#fff6eb', 2.1)
    key.position.set(7.5, 10, 9.5)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.camera.near = 0.5
    key.shadow.camera.far = 40
    key.shadow.camera.left = -12
    key.shadow.camera.right = 12
    key.shadow.camera.top = 12
    key.shadow.camera.bottom = -12
    scene.add(key)

    const fill = new THREE.DirectionalLight('#b7c8df', 1.2)
    fill.position.set(-7, 4, -8)
    scene.add(fill)

    const plane = new THREE.Mesh(
      new THREE.CircleGeometry(1, 72),
      new THREE.ShadowMaterial({ color: '#2a2622', opacity: 0.14 }),
    )
    plane.rotation.x = -Math.PI / 2
    plane.position.y = -study.height / 2 - 0.02
    plane.receiveShadow = true
    scene.add(plane)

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

    apiRef.current = { camera, controls, plane, renderer, scene }

    return () => {
      active = false
      observer.disconnect()
      controls.dispose()
      plane.geometry.dispose()
      plane.material.dispose()
      renderer.dispose()
      apiRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initialize the Three scene once; study changes update the existing scene below.
  }, [])

  useEffect(() => {
    const api = apiRef.current
    if (!api) return undefined

    const palette = getPalette(study.paletteId)
    const finish = getFinish(study.finish).id
    const geometry = new THREE.LatheGeometry(makeLatheSilhouette(study), 112)
    geometry.computeVertexNormals()

    if (finish === 'speckled') addSpeckles(geometry, palette)

    const material = new THREE.MeshPhysicalMaterial({
      color: finish === 'speckled' ? '#ffffff' : palette.glaze,
      vertexColors: finish === 'speckled',
      roughness: finish === 'matte' ? 0.94 : 0.5,
      metalness: 0.02,
      clearcoat: finish === 'matte' ? 0.04 : 0.72,
      clearcoatRoughness: finish === 'matte' ? 0.86 : 0.2,
      sheen: finish === 'matte' ? 0.08 : 0.24,
      sheenRoughness: 0.56,
      sheenColor: mixHex(palette.glaze, palette.rim, 0.4),
    })

    const vessel = new THREE.Mesh(geometry, material)
    vessel.castShadow = true
    vessel.receiveShadow = false
    api.scene.add(vessel)

    const lipRadius = makeProfile(study)(1)
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(Math.max(lipRadius - 0.06, 0.4), 0.05, 18, 120),
      new THREE.MeshStandardMaterial({
        color: palette.rim,
        roughness: 0.58,
        metalness: 0.02,
      }),
    )
    rim.rotation.x = Math.PI / 2
    rim.position.y = study.height / 2 - 0.08
    rim.castShadow = true
    api.scene.add(rim)

    api.plane.scale.setScalar(Math.max(profileBounds.radius * 0.42, 1.4))
    api.plane.position.y = -study.height / 2 - 0.02
    const minDistance = Math.max(profileBounds.radius * 1.8, 8)
    const maxDistance = Math.max(profileBounds.radius * 7, 34)
    const fitDistance = fitDistanceForBounds(api.camera, profileBounds.radius, study.height)
    api.controls.minDistance = minDistance
    api.controls.maxDistance = maxDistance
    moveCameraWithTarget(
      api.camera,
      api.controls,
      new THREE.Vector3(0, study.height * 0.04, 0),
      minDistance,
      maxDistance,
      fitDistance,
    )
    api.controls.update()

    return () => {
      api.scene.remove(vessel)
      api.scene.remove(rim)
      geometry.dispose()
      material.dispose()
      rim.geometry.dispose()
      rim.material.dispose()
    }
  }, [profileBounds.radius, study])

  return (
    <div className="plate plate--3d" aria-labelledby={labelledBy}>
      <div ref={hostRef} className="turntable">
        <canvas ref={canvasRef} className="turntable__canvas" />
        <div className="turntable__wash" aria-hidden="true" />
      </div>
    </div>
  )
}
