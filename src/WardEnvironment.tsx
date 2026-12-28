import { Component, Suspense, useContext, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { useAnimations, useGLTF, useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ChapterIdContext, registerChapterAsset } from './systems/assetCache'
import { LEDGE, PRESSURE_PLATE, assetUrl } from './wardData'

type Vec3 = [number, number, number]

class EnvErrorBoundary extends Component<{ label: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err: Error) { console.error(`[Echoes of Us] Env asset failed (${this.props.label}):`, err) }
  render() { return this.state.failed ? null : this.props.children }
}

function EnvModel({
  file, position = [0, 0, 0], rotation = [0, 0, 0], scale = 1,
  castShadow = true, receiveShadow = true, polygonOffset = false,
}: {
  file: string; position?: Vec3; rotation?: Vec3; scale?: number | Vec3;
  castShadow?: boolean; receiveShadow?: boolean; polygonOffset?: boolean
}) {
  const chapter = useContext(ChapterIdContext)
  const url = assetUrl(`models/${file}`)
  const { scene } = useGLTF(url)
  useEffect(() => { registerChapterAsset(chapter, url, scene) }, [chapter, url, scene])
  const root = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((node) => {
      if (!(node as THREE.Mesh).isMesh) return
      const mesh = node as THREE.Mesh
      mesh.castShadow = castShadow
      mesh.receiveShadow = receiveShadow
      if (polygonOffset) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        const cloned = mats.map((m) => {
          const mc = m.clone()
          mc.polygonOffset = true
          mc.polygonOffsetFactor = -2
          mc.polygonOffsetUnits = -2
          mc.depthWrite = false
          return mc
        })
        mesh.material = cloned.length === 1 ? cloned[0] : cloned
      }
    })
    return clone
  }, [scene, castShadow, receiveShadow, polygonOffset])

  return (
    <primitive object={root} position={position} rotation={rotation} scale={scale} />
  )
}

function EnvAsset(props: {
  label: string; file: string; position?: Vec3; rotation?: Vec3; scale?: number | Vec3;
  castShadow?: boolean; receiveShadow?: boolean; polygonOffset?: boolean
}) {
  const { label, ...rest } = props
  return (
    <EnvErrorBoundary label={label}>
      <Suspense fallback={null}>
        <EnvModel {...rest} />
      </Suspense>
    </EnvErrorBoundary>
  )
}

function AnimatedPressurePlate({ pressed }: { pressed: boolean }) {
  const group = useRef<THREE.Group>(null)
  const chapter = useContext(ChapterIdContext)
  const url = assetUrl('models/puzzle/pressure-plate.glb')
  const { scene, animations } = useGLTF(url)
  useEffect(() => { registerChapterAsset(chapter, url, scene) }, [chapter, url, scene])
  const model = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((n) => {
      if ((n as THREE.Mesh).isMesh) {
        const m = n as THREE.Mesh
        m.castShadow = true
        m.receiveShadow = true
        if (m.name.includes('Plate_LED') || (n.parent && n.parent.name.includes('Plate_LED'))) {
          const mat = (m.material as THREE.MeshStandardMaterial).clone()
          m.material = mat
          m.userData.isPlateLed = true
        }
      }
    })
    return clone
  }, [scene])
  const { actions } = useAnimations(animations, group)
  const wasPressed = useRef<boolean | null>(null)

  useEffect(() => {
    if (wasPressed.current === pressed) return
    wasPressed.current = pressed
    const next = pressed ? actions.Depress : actions.Release
    const prev = pressed ? actions.Release : actions.Depress
    if (prev) prev.fadeOut(0.12)
    if (next) {
      next.reset().setLoop(THREE.LoopOnce, 1)
      next.clampWhenFinished = true
      next.fadeIn(0.08).play()
    }
    model.traverse((n) => {
      const m = n as THREE.Mesh
      if (m.isMesh && m.userData.isPlateLed) {
        const mat = m.material as THREE.MeshStandardMaterial
        if (pressed) {
          mat.color.set('#96f2e8')
          mat.emissive.set('#4adbd1')
          mat.emissiveIntensity = 2.0
        } else {
          mat.color.set('#55818a')
          mat.emissive.set('#225c66')
          mat.emissiveIntensity = 0.55
        }
      }
    })
  }, [pressed, actions, model])

  return (
    <group ref={group} position={[PRESSURE_PLATE.x, 0, PRESSURE_PLATE.z]}>
      <primitive object={model} />
    </group>
  )
}

function AnimatedSealedDoor({ solved }: { solved: boolean }) {
  const group = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(assetUrl('models/puzzle/sealed-door.glb'))
  const model = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((n) => {
      if ((n as THREE.Mesh).isMesh) {
        const m = n as THREE.Mesh
        m.castShadow = true
        m.receiveShadow = true
        if (m.name.includes('Door_Status_LED') || (n.parent && n.parent.name.includes('Door_Status_LED'))) {
          m.material = (m.material as THREE.MeshStandardMaterial).clone()
          m.userData.isDoorLed = true
        }
      }
    })
    return clone
  }, [scene])
  const { actions } = useAnimations(animations, group)
  const prevSolved = useRef<boolean | null>(null)

  useEffect(() => {
    if (prevSolved.current === solved) return
    prevSolved.current = solved
    if (solved && actions.Open) {
      actions.Closed?.stop()
      actions.Close?.stop()
      actions.Open.reset().setLoop(THREE.LoopOnce, 1)
      actions.Open.clampWhenFinished = true
      actions.Open.play()
    } else if (!solved && actions.Closed) {
      actions.Open?.stop()
      actions.Closed.reset().play()
    }
    model.traverse((n) => {
      const m = n as THREE.Mesh
      if (m.isMesh && m.userData.isDoorLed) {
        const mat = m.material as THREE.MeshStandardMaterial
        if (solved) {
          mat.color.set('#89f0e2')
          mat.emissive.set('#47d9cc')
          mat.emissiveIntensity = 1.9
        } else {
          mat.color.set('#df8f44')
          mat.emissive.set('#d9792a')
          mat.emissiveIntensity = 1.3
        }
      }
    })
  }, [solved, actions, model])

  return (
    <group ref={group} position={[0, 0, -7.08]}>
      <primitive object={model} />
    </group>
  )
}

function AnimatedControlPanel({ solved }: { solved: boolean }) {
  const group = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(assetUrl('models/puzzle/door-control-panel.glb'))
  const lockedTex = useTexture(assetUrl('textures/screens/control_screen_locked.png'))
  const unlockedTex = useTexture(assetUrl('textures/screens/control_screen_unlocked.png'))

  useEffect(() => {
    lockedTex.flipY = false
    unlockedTex.flipY = false
    lockedTex.colorSpace = THREE.SRGBColorSpace
    unlockedTex.colorSpace = THREE.SRGBColorSpace
  }, [lockedTex, unlockedTex])

  const model = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((n) => {
      if (!(n as THREE.Mesh).isMesh) return
      const m = n as THREE.Mesh
      m.castShadow = true
      m.receiveShadow = true
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      const cloned = mats.map((orig) => {
        const mc = orig.clone() as THREE.MeshStandardMaterial
        if (mc.name === 'cp_led_indicator') mc.userData.role = 'led'
        if (mc.name === 'cp_screen_locked') mc.userData.role = 'screen'
        return mc
      })
      m.material = cloned.length === 1 ? cloned[0] : cloned
    })
    return clone
  }, [scene])

  const { actions } = useAnimations(animations, group)

  useEffect(() => {
    if (solved && actions.Unlock) {
      actions.Locked?.stop()
      actions.Unlock.reset().setLoop(THREE.LoopOnce, 1)
      actions.Unlock.clampWhenFinished = true
      actions.Unlock.play()
    } else if (!solved && actions.Locked) {
      actions.Unlock?.stop()
      actions.Locked.reset().play()
    }
    model.traverse((n) => {
      const m = n as THREE.Mesh
      if (!m.isMesh) return
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      for (const raw of mats) {
        const mat = raw as THREE.MeshStandardMaterial
        if (mat.userData.role === 'led') {
          if (solved) {
            mat.color.set('#86f0e3')
            mat.emissive.set('#46dacd')
            mat.emissiveIntensity = 1.9
          } else {
            mat.color.set('#e59546')
            mat.emissive.set('#d97626')
            mat.emissiveIntensity = 1.35
          }
        }
        if (mat.userData.role === 'screen') {
          const t = solved ? unlockedTex : lockedTex
          mat.map = t
          mat.emissiveMap = t
          mat.emissive.set('#ffffff')
          mat.emissiveIntensity = 0.72
          mat.needsUpdate = true
        }
      }
    })
  }, [solved, actions, model, lockedTex, unlockedTex])

  return (
    <group ref={group} position={[1.72, 1.44, -7.20]}>
      <primitive object={model} />
    </group>
  )
}

function FlickerLight({ position, baseIntensity }: { position: Vec3; baseIntensity: number }) {
  const lightRef = useRef<THREE.PointLight>(null)
  useFrame(({ clock }) => {
    if (!lightRef.current) return
    const t = clock.getElapsedTime()
    // Subtle realistic aging ballast dip every ~7 seconds, never strobe-heavy
    const dip = Math.sin(t * 0.9) > 0.92 && Math.sin(t * 47.0) > 0.25 ? 0.52 : 1.0
    const hum = 0.96 + 0.04 * Math.sin(t * 5.2)
    lightRef.current.intensity = baseIntensity * dip * hum
  })
  return <pointLight ref={lightRef} position={position} intensity={baseIntensity} distance={14} decay={2} color="#dcecf0" />
}

export function WardEnvironment({
  solved,
  platePressed,
  vibrantMode = false,
  showVisitorChair = false,
}: {
  solved: boolean
  platePressed: boolean
  vibrantMode?: boolean
  showVisitorChair?: boolean
}) {
  // 4x4 grid of 4x4m slabs covers x in [-8, +8], z in [-8, +8] — zero gaps along any wall!
  const floorCoords: Vec3[] = useMemo(() => {
    const out: Vec3[] = []
    for (const x of [-6.0, -2.0, 2.0, 6.0]) {
      for (const z of [-6.0, -2.0, 2.0, 6.0]) {
        out.push([x, 0, z])
      }
    }
    // Corridor floor extension beyond sealed door
    out.push([0, 0, -9.5])
    return out
  }, [])

  const ceilCoords: Vec3[] = useMemo(() => {
    const out: Vec3[] = []
    for (const x of [-6.0, -2.0, 2.0, 6.0]) {
      for (const z of [-6.0, -2.0, 2.0, 6.0]) {
        out.push([x, 6.5, z])
      }
    }
    return out
  }, [])

  return (
    <>
      <color attach="background" args={[vibrantMode ? '#dfe9ee' : '#0d1419']} />
      <fog attach="fog" args={[vibrantMode ? '#e6eef2' : '#141e25', vibrantMode ? 15 : 11, vibrantMode ? 42 : 32]} />

      {/* Restrained cinematic ward lighting — or bright sunlit vibrant hospital room in ending! */}
      <ambientLight intensity={vibrantMode ? 0.92 : 0.34} color={vibrantMode ? '#fff7e8' : '#bcc9ce'} />
      <hemisphereLight args={[vibrantMode ? '#fff8ec' : '#c8d8de', vibrantMode ? '#9eb8b6' : '#2b353b', vibrantMode ? 0.95 : 0.48]} />
      <directionalLight
        position={vibrantMode ? [-7, 9.5, 4] : [-5, 8.5, 3]}
        intensity={vibrantMode ? 2.1 : 0.95}
        color={vibrantMode ? '#fff0d4' : '#d4e2e8'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={28}
        shadow-bias={-0.0004}
      />

      {/* Overhead fluorescent / sunlit warm ceiling pools */}
      <pointLight position={[0, 5.9, 4.0]} intensity={vibrantMode ? 22 : 14} distance={26} decay={1.8} color={vibrantMode ? '#fff7e4' : '#dbe9ec'} />
      {vibrantMode ? (
        <pointLight position={[-3.2, 5.9, -1.5]} intensity={18} distance={24} decay={1.8} color="#fff3dc" />
      ) : (
        <FlickerLight position={[-3.2, 5.9, -1.5]} baseIntensity={12} />
      )}
      <pointLight position={[3.2, 5.9, -1.5]} intensity={vibrantMode ? 18 : 11} distance={24} decay={1.8} color={vibrantMode ? '#f2f7fa' : '#d6e6ea'} />

      {/* West window daylight seep (bright warm morning sunbeams when vibrant!) */}
      <pointLight position={[-5.2, 3.4, 2.2]} intensity={vibrantMode ? 20 : 4.8} distance={vibrantMode ? 18 : 9} decay={1.8} color={vibrantMode ? '#ffe7bd' : '#9fc4d4'} />

      {/* Warm amber emergency bulkhead accents */}
      <pointLight position={[-2.5, 4.0, -6.6]} intensity={vibrantMode ? 4.5 : 5.2} distance={9} decay={2} color={vibrantMode ? '#fff0cf' : '#e89a4a'} />
      <pointLight position={[5.6, 3.8, 5.8]} intensity={vibrantMode ? 5.5 : 3.8} distance={10} decay={2} color={vibrantMode ? '#ffe7ba' : '#e29448'} />
      {/* Corridor beacon beyond the sealed door */}
      <pointLight position={[0, 3.0, -9.8]} intensity={solved ? 9.5 : 3.2} distance={10} decay={2} color={solved ? '#7fd6e6' : '#d8924c'} />

      {/* Modular Floor Tiles (4x4m slabs) */}
      {floorCoords.map(([x, y, z], i) => (
        <EnvAsset key={`fl-${i}`} label="floor tile" file="environment/floor-tile-module.glb" position={[x, y, z]} castShadow={false} receiveShadow />
      ))}

      {/* Modular Ceiling Panels */}
      {ceilCoords.map(([x, y, z], i) => (
        <EnvAsset key={`ce-${i}`} label="ceiling panel" file="environment/ceiling-panel-module.glb" position={[x, y, z]} castShadow={false} receiveShadow={false} />
      ))}

      {/* Fluorescent Ceiling Troffer Fixtures */}
      {[[-3.4, 6.49, -1.5], [0, 6.49, 4.0], [3.4, 6.49, -1.5], [0, 6.49, -1.5]].map((pos, i) => (
        <EnvAsset key={`lt-${i}`} label="fluorescent light" file="environment/ceiling-light-fluorescent.glb" position={pos as Vec3} castShadow={false} />
      ))}

      {/* Clean vibrant sunlit wall/floor atmosphere without occluding windows/fixtures */}
      {vibrantMode && (
        <>
          <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[12.4, 14.4]} />
            <meshStandardMaterial color="#e8eef0" roughness={0.34} metalness={0.04} transparent opacity={0.54} depthWrite={false} />
          </mesh>
          {/* Bright morning sky visible outside the west windows (sits flush behind frosted glass) */}
          <mesh position={[-6.26, 3.2, 0.8]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[8.4, 2.2]} />
            <meshBasicMaterial color="#fff8e4" />
          </mesh>
        </>
      )}

      {/* North Wall (z=-7.35): staggered slightly so jambs & wall panels never z-fight */}
      <EnvAsset label="north door frame" file="environment/wall-door-frame.glb" position={[0, 0, -7.33]} />
      <EnvAsset label="north wall left" file={vibrantMode ? 'environment/wall-modular-4m.glb' : 'environment/wall-damaged-4m.glb'} position={[-3.5, 0, -7.36]} />
      <EnvAsset label="north wall left ext" file="environment/wall-modular-4m.glb" position={[-6.0, 0, -7.39]} />
      <EnvAsset label="north wall right" file="environment/wall-modular-4m.glb" position={[3.5, 0, -7.36]} />
      <EnvAsset label="north wall right ext" file="environment/wall-modular-4m.glb" position={[6.0, 0, -7.39]} />

      {/* Corridor enclosure beyond the sealed door (visible when puzzle solves & door opens!) */}
      <EnvAsset label="corridor left wall" file="environment/wall-modular-4m.glb" position={[-1.95, 0, -9.4]} rotation={[0, Math.PI / 2, 0]} />
      <EnvAsset label="corridor right wall" file="environment/wall-modular-4m.glb" position={[1.95, 0, -9.4]} rotation={[0, -Math.PI / 2, 0]} />
      <EnvAsset label="corridor end wall" file={vibrantMode ? 'environment/wall-modular-4m.glb' : 'environment/wall-damaged-4m.glb'} position={[0, 0, -11.35]} />
      <EnvAsset label="corridor ceiling" file="environment/ceiling-panel-module.glb" position={[0, 3.85, -9.4]} castShadow={false} />
      <EnvAsset label="corridor emergency lamp" file="environment/emergency-light.glb" position={[0, 3.15, -11.18]} />

      {/* South Wall (z=+7.35, facing -Z) — staggered slightly to eliminate coplanar z-fighting */}
      <EnvAsset label="south wall west" file="environment/wall-modular-4m.glb" position={[-4.0, 0, 7.37]} rotation={[0, Math.PI, 0]} />
      <EnvAsset label="south wall center" file="environment/wall-modular-4m.glb" position={[0, 0, 7.34]} rotation={[0, Math.PI, 0]} />
      <EnvAsset label="south wall east" file={vibrantMode ? 'environment/wall-modular-4m.glb' : 'environment/wall-damaged-4m.glb'} position={[4.0, 0, 7.37]} rotation={[0, Math.PI, 0]} />

      {/* West Wall (x=-6.35, facing +X) */}
      <EnvAsset label="west wall bay 1" file="environment/wall-modular-4m.glb" position={[-6.35, 0, -5.5]} rotation={[0, Math.PI / 2, 0]} />
      <EnvAsset label="west wall bay 2" file={vibrantMode ? 'environment/wall-modular-4m.glb' : 'environment/wall-damaged-4m.glb'} position={[-6.37, 0, -1.5]} rotation={[0, Math.PI / 2, 0]} />
      <EnvAsset label="west wall bay 3" file="environment/wall-modular-4m.glb" position={[-6.35, 0, 2.5]} rotation={[0, Math.PI / 2, 0]} />
      <EnvAsset label="west wall bay 4" file="environment/wall-modular-4m.glb" position={[-6.37, 0, 6.2]} rotation={[0, Math.PI / 2, 0]} />

      {/* East Wall (x=+6.35, facing -X) */}
      <EnvAsset label="east wall bay 1" file={vibrantMode ? 'environment/wall-modular-4m.glb' : 'environment/wall-damaged-4m.glb'} position={[6.35, 0, -5.5]} rotation={[0, -Math.PI / 2, 0]} />
      <EnvAsset label="east wall bay 2" file="environment/wall-modular-4m.glb" position={[6.37, 0, -1.5]} rotation={[0, -Math.PI / 2, 0]} />
      <EnvAsset label="east wall bay 3" file="environment/wall-modular-4m.glb" position={[6.35, 0, 2.5]} rotation={[0, -Math.PI / 2, 0]} />
      <EnvAsset label="east wall bay 4" file="environment/wall-modular-4m.glb" position={[6.37, 0, 6.2]} rotation={[0, -Math.PI / 2, 0]} />

      {/* Interior Corner Pilasters (scaled slightly wide to seal wall seams cleanly) */}
      {[[-6.22, 0, -7.22], [6.22, 0, -7.22], [-6.22, 0, 7.22], [6.22, 0, 7.22]].map((pos, i) => (
        <EnvAsset key={`cn-${i}`} label="corner pilaster" file="environment/wall-corner-inner.glb" position={pos as Vec3} scale={[1.18, 1, 1.18]} />
      ))}

      {/* Standard Side Institutional Ward Door (South-west wall, locked exit flavor) */}
      <EnvAsset label="side ward door" file="environment/door-standard.glb" position={[-3.3, 0, 7.18]} rotation={[0, Math.PI, 0]} />

      {/* Frosted Institutional Windows (West wall) */}
      <EnvAsset label="west frosted window 1" file="environment/window-frosted.glb" position={[-6.19, 2.85, -1.2]} rotation={[0, Math.PI / 2, 0]} />
      <EnvAsset label="west frosted window 2" file="environment/window-frosted.glb" position={[-6.19, 2.85, 2.8]} rotation={[0, Math.PI / 2, 0]} />

      {/* Architectural Utility & Safety Details */}
      <EnvAsset label="wall pipes east" file="environment/wall-pipes-module.glb" position={[6.19, 4.45, -2.5]} rotation={[0, -Math.PI / 2, 0]} />
      <EnvAsset label="wall pipes north" file="environment/wall-pipes-module.glb" position={[-4.2, 4.45, -7.19]} />
      <EnvAsset label="electrical panel" file="environment/electrical-panel.glb" position={[-6.19, 1.45, -5.65]} rotation={[0, Math.PI / 2, 0]} />
      <EnvAsset label="handrail east" file="environment/wall-handrail.glb" position={[6.19, 0.96, 3.25]} rotation={[0, -Math.PI / 2, 0]} />
      <EnvAsset label="handrail west" file="environment/wall-handrail.glb" position={[-6.19, 0.96, -0.85]} rotation={[0, Math.PI / 2, 0]} />
      <EnvAsset label="ventilation north" file="environment/ventilation-grille.glb" position={[3.8, 5.25, -7.19]} />
      <EnvAsset label="ventilation west" file="environment/ventilation-grille.glb" position={[-6.19, 5.25, 0.8]} rotation={[0, Math.PI / 2, 0]} />
      <EnvAsset label="emergency light north" file="environment/emergency-light.glb" position={[-2.5, 4.05, -7.19]} />
      <EnvAsset label="emergency light south" file="environment/emergency-light.glb" position={[5.2, 3.95, 7.19]} rotation={[0, Math.PI, 0]} />

      {/* Raised Observation / Maintenance Ledge + Steel Step Risers (matches exact LEDGE & WARD_STEPS!) */}
      <EnvAsset label="raised observation ledge" file="environment/raised-ledge.glb" position={[LEDGE.x, 0, LEDGE.z]} />
      <EnvAsset label="ledge step risers" file="environment/ledge-steps.glb" position={[2.58, 0, -4.45]} />

      {/* Bedside warm oak visitor chair (present in Chapter 06 & vibrant ending!) */}
      {showVisitorChair && (
        <EnvAsset label="visitor chair" file="furniture/visitor-chair.glb" position={[-0.20, 0, 4.38]} rotation={[0, -0.18, 0]} />
      )}

      {/* Environmental Grime, Scuff & Water-Leak Decals (hidden in vibrant clean ending; staggered Y to prevent z-fighting!) */}
      {!vibrantMode && (
        <>
          <EnvAsset label="grime puddle bed" file="environment/decal-grime-puddle.glb" position={[-1.4, 0.015, 4.8]} castShadow={false} polygonOffset />
          <EnvAsset label="grime puddle north" file="environment/decal-grime-puddle.glb" position={[3.8, 0.017, -4.1]} rotation={[0, 0.8, 0]} scale={1.15} castShadow={false} polygonOffset />
          <EnvAsset label="scuff marks center" file="environment/decal-scuff-marks.glb" position={[0.2, 0.019, 0.4]} rotation={[0, 0.25, 0]} castShadow={false} polygonOffset />
          <EnvAsset label="scuff marks plate" file="environment/decal-scuff-marks.glb" position={[-2.35, 0.021, -0.8]} rotation={[0, 1.35, 0]} scale={0.9} castShadow={false} polygonOffset />
          <EnvAsset label="water leak east" file="environment/decal-water-leak.glb" position={[6.14, 3.3, -4.6]} rotation={[0, -Math.PI / 2, 0]} castShadow={false} polygonOffset />
        </>
      )}

      {/* Animated Puzzle Systems */}
      <EnvErrorBoundary label="pressure plate">
        <Suspense fallback={null}>
          <AnimatedPressurePlate pressed={platePressed} />
        </Suspense>
      </EnvErrorBoundary>

      <EnvErrorBoundary label="sealed puzzle door">
        <Suspense fallback={null}>
          <AnimatedSealedDoor solved={solved} />
        </Suspense>
      </EnvErrorBoundary>

      <EnvErrorBoundary label="door control panel">
        <Suspense fallback={null}>
          <AnimatedControlPanel solved={solved} />
        </Suspense>
      </EnvErrorBoundary>

      <EnvAsset label="puzzle conduit run" file="puzzle/control-conduit.glb" position={[0, 0, 0]} />
    </>
  )
}

// Chapter-specific architecture loads on demand and is freed when switching chapters.
