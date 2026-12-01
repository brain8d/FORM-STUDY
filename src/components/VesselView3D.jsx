import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { resolveMaterial } from '../materials/index.js'
import { makeProfile } from '../geometry.js'

function smoothstep(edge0, edge1, value) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function hashNoise(x, y, z = 0) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453
  return n - Math.floor(n)
}

function makeOuterProfile(study, surfaceKind, steps = 72) {
  const radiusAt = makeProfile(study)
  const height = study.height
  const half = height / 2
  const footRise = Math.max(0.45, height * 0.035)
  const points = [new THREE.Vector2(Math.max(0.4, radiusAt(0) * 0.78), -half)]

  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps
    const y = -half + footRise + t * (height - footRise)
    let radius = Math.max(0.18, radiusAt(t))
    const fade = smoothstep(0.08, 0.28, t) * (1 - smoothstep(0.84, 0.98, t))

    if (surfaceKind === 'horizontal') {
      const rings = study.form === 'bowl' ? 7 : 10
      radius += Math.sin(t * Math.PI * rings * 2) * 0.11 * fade
    } else if (surfaceKind === 'noise') {
      const wobble =
        (hashNoise(t * 18.2, study.width * 0.13) - 0.5) * 0.14 +
        (hashNoise(t * 41.7, study.height * 0.07) - 0.5) * 0.06
      radius += wobble * fade
    }

    points.push(new THREE.Vector2(radius, y))
  }

  return points
}

function makeLatheSilhouette(study, surfaceKind, steps = 72) {
  const outer = makeOuterProfile(study, surfaceKind, steps)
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

function applySurfaceNoise(geometry, study) {
  const position = geometry.getAttribute('position')
  const half = study.height / 2

  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const y = position.getY(index)
    const z = position.getZ(index)
    const radius = Math.hypot(x, z)
    if (radius < 0.05) continue

    const t = (y + half) / study.height
    const fade = smoothstep(0.06, 0.2, t) * (1 - smoothstep(0.88, 0.99, t))
    const n =
      (hashNoise(x * 2.4, y * 3.1, z * 2.1) - 0.5) * 0.09 +
      (hashNoise(x * 7.2, y * 5.5, z * 6.3) - 0.5) * 0.035
    const next = Math.max(0.08, radius + n * fade)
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

function disposeObject(object) {
  object.traverse((child) => {
    if (child.geometry) child.geometry.dispose()
    if (child.material) {
      const materials = Array.isArray(child.material) ? child.material : [child.material]
      materials.forEach((material) => {
        if (material.map) material.map.dispose()
        material.dispose()
      })
    }
  })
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

function geometryKey(study) {
  const displacement = resolveMaterial(study).displacement
  return [
    study.form,
    study.height,
    study.width,
    study.opening,
    study.curve,
    displacement,
  ].join('|')
}

function materialKey(study) {
  return [study.clayBody, study.glaze, study.colourId, study.customColour, study.surface].join('|')
}

function applyMaterialToMeshes(api, study) {
  const resolved = resolveMaterial(study)
  const { vessel, rim, clayFoot } = api.meshes
  if (!vessel || !rim) return

  if (vessel.material.map) {
    vessel.material.map.dispose()
    vessel.material.map = null
  }

  const useMap = resolved.showSpeckling
  if (useMap) {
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
  rim.material.metalness = 0.02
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
  const lastGeometryKey = useRef('')
  const lastMaterialKey = useRef('')

  const profileBounds = useMemo(() => {
    const radiusAt = makeProfile({
      form: study.form,
      height: study.height,
      width: study.width,
      opening: study.opening,
      curve: study.curve,
    })
    let radius = Math.max(radiusAt(0), radiusAt(1))
    for (let index = 1; index < 60; index += 1) radius = Math.max(radius, radiusAt(index / 60))
    return { radius, height: study.height }
  }, [study.form, study.height, study.width, study.opening, study.curve])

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
    controls.maxDistance = Math.max(profileBounds.radius * 7, 34)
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

    const vesselGroup = new THREE.Group()
    scene.add(vesselGroup)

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

    apiRef.current = {
      camera,
      controls,
      plane,
      renderer,
      scene,
      vesselGroup,
      meshes: { vessel: null, rim: null, clayFoot: null },
    }

    return () => {
      active = false
      observer.disconnect()
      controls.dispose()
      plane.geometry.dispose()
      plane.material.dispose()
      disposeObject(vesselGroup)
      renderer.dispose()
      apiRef.current = null
      lastGeometryKey.current = ''
      lastMaterialKey.current = ''
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initialize the Three scene once; study changes update the existing scene below.
  }, [])

  useEffect(() => {
    const api = apiRef.current
    if (!api) return undefined

    const nextGeometryKey = geometryKey(study)
    const nextMaterialKey = materialKey(study)
    const geometryChanged = nextGeometryKey !== lastGeometryKey.current
    const materialChanged = nextMaterialKey !== lastMaterialKey.current
    const resolved = resolveMaterial(study)

    if (geometryChanged) {
      disposeObject(api.vesselGroup)
      while (api.vesselGroup.children.length) {
        api.vesselGroup.remove(api.vesselGroup.children[0])
      }

      const segments = resolved.displacement === 'vertical' ? 160 : 112
      const geometry = new THREE.LatheGeometry(
        makeLatheSilhouette(study, resolved.displacement),
        segments,
      )
      geometry.computeVertexNormals()

      if (resolved.displacement === 'vertical') applyVerticalRibs(geometry, study)
      if (resolved.displacement === 'noise') applySurfaceNoise(geometry, study)

      const material = new THREE.MeshPhysicalMaterial({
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

      const vessel = new THREE.Mesh(geometry, material)
      vessel.castShadow = true
      vessel.receiveShadow = false
      api.vesselGroup.add(vessel)

      const lipRadius = makeProfile(study)(1)
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(Math.max(lipRadius - 0.06, 0.4), 0.05, 18, 120),
        new THREE.MeshStandardMaterial({
          color: resolved.colors.rim,
          roughness: Math.min(0.92, resolved.pbr.roughness + 0.08),
          metalness: 0.02,
        }),
      )
      rim.rotation.x = Math.PI / 2
      rim.position.y = study.height / 2 - 0.08
      rim.castShadow = true
      api.vesselGroup.add(rim)

      const footRadius = Math.max(0.55, makeProfile(study)(0) * 0.82)
      const clayFoot = new THREE.Mesh(
        new THREE.CylinderGeometry(footRadius * 0.92, footRadius, 0.22, 48),
        new THREE.MeshStandardMaterial({
          color: resolved.colors.clay,
          roughness: 0.92,
          metalness: 0.01,
        }),
      )
      clayFoot.position.y = -study.height / 2 + 0.08
      clayFoot.castShadow = true
      api.vesselGroup.add(clayFoot)

      api.meshes = { vessel, rim, clayFoot }
      lastGeometryKey.current = nextGeometryKey
      lastMaterialKey.current = ''
    }

    if (materialChanged || geometryChanged) {
      applyMaterialToMeshes(api, study)
      lastMaterialKey.current = nextMaterialKey
    }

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

    return undefined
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
