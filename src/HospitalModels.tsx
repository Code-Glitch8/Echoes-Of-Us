import { Component, Suspense, useContext, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { useAnimations, useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { ChapterIdContext, preloadCoreCharacters, registerChapterAsset } from './systems/assetCache'
import { createEchoMaterial } from './EchoShader'
import { assetUrl } from './wardData'
import type { Pose } from './wardData'

export type EchoPose = Pose

type Position = [number, number, number]
type Rotation = [number, number, number]

function StaticGLB({
  file, position, rotation = [0, 0, 0], scale = 1, ground = true,
}: {
  file: string; position: Position; rotation?: Rotation; scale?: number; ground?: boolean
}) {
  const chapter = useContext(ChapterIdContext)
  const url = assetUrl(`models/${file}`)
  const { scene } = useGLTF(url)
  useEffect(() => { registerChapterAsset(chapter, url, scene) }, [chapter, url, scene])
  const instance = useMemo(() => {
    const root = scene.clone(true)
    root.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
    const bounds = new THREE.Box3().setFromObject(root)
    return { root, floorOffset: ground ? -bounds.min.y : 0 }
  }, [scene, ground])

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <primitive object={instance.root} position={[0, instance.floorOffset, 0]} />
    </group>
  )
}

function AnimatedPropGLB({
  file, position, rotation = [0, 0, 0], scale = 1, clip = 'Tick', ground = false,
}: {
  file: string; position: Position; rotation?: Rotation; scale?: number; clip?: string; ground?: boolean
}) {
  const group = useRef<THREE.Group>(null)
  const chapter = useContext(ChapterIdContext)
  const url = assetUrl(`models/${file}`)
  const { scene, animations } = useGLTF(url)
  useEffect(() => { registerChapterAsset(chapter, url, scene) }, [chapter, url, scene])
  const root = useMemo(() => {
    const c = scene.clone(true)
    c.traverse((n) => {
      if ((n as THREE.Mesh).isMesh) {
        n.castShadow = true
        n.receiveShadow = true
      }
    })
    return c
  }, [scene])
  const { actions } = useAnimations(animations, group)

  useEffect(() => {
    const act = actions[clip] || Object.values(actions)[0]
    if (act) act.reset().play()
  }, [actions, clip])

  return (
    <group ref={group} position={position} rotation={rotation} scale={scale}>
      <primitive object={root} position={[0, ground ? 0 : 0, 0]} />
    </group>
  )
}

class AssetErrorBoundary extends Component<
  { label: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: Error) {
    console.error(`[Echoes of Us] Could not load ${this.props.label}:`, error)
  }
  render() { return this.state.failed ? null : this.props.children }
}

function Asset({ label, file, ...props }: {
  label: string; file: string; position: Position; rotation?: Rotation; scale?: number; ground?: boolean
}) {
  return (
    <AssetErrorBoundary label={label}>
      <Suspense fallback={null}>
        <StaticGLB file={file} {...props} />
      </Suspense>
    </AssetErrorBoundary>
  )
}

export function HospitalModels({ vibrantMode = false }: { vibrantMode?: boolean }) {
  return (
    <>
      {/* === Major Furniture (verified footprints matched to wardData.ts BLOCKS) === */}
      <Asset label="adjustable hospital bed" file="furniture/adjustable-hospital-bed.glb" position={[0, 0, 5.45]} rotation={[0, Math.PI / 2, 0]} scale={1.0} />
      <Asset label="patient monitor" file="furniture/hospital-patient-monitor.glb" position={[2.05, 0, 5.65]} rotation={[0, -Math.PI / 2, 0]} scale={0.58} />
      <Asset label="folding privacy screen" file="furniture/hospital-privacy-screen.glb" position={[3.75, 0, 2.75]} rotation={[0, Math.PI / 2, 0]} />
      <Asset label="bedside cabinet" file="furniture/hospital-bedside-cabinet.glb" position={[-5.55, 0, -3.55]} rotation={[0, Math.PI / 2, 0]} scale={0.72} />
      <Asset label="waiting-room chairs" file="furniture/hospital-waiting-room-chairs.glb" position={[5.55, 0, 0.35]} rotation={[0, -Math.PI / 2, 0]} scale={1.1} />
      <Asset label="wheelchair" file="furniture/hospital-wheelchair.glb" position={[4.75, 0, -5.65]} rotation={[0, -Math.PI / 3, 0]} />
      <Asset label="medical crash cart" file="furniture/medical-crash-cart.glb" position={[-5.45, 0, 4.55]} rotation={[0, Math.PI / 2, 0]} scale={0.68} />
      <Asset label="mobility walker" file="furniture/mobility-walker-frame.glb" position={[-4.85, 0, 1.35]} rotation={[0, 0.38, 0]} scale={0.55} />
      <Asset label="IV stand" file="furniture/abandoned-iv-stand.glb" position={[-1.55, 0, 5.25]} rotation={[0, 0.5, 0]} scale={0.95} />

      {/* New furniture */}
      <Asset label="rolling side table" file="furniture/side-table.glb" position={[1.95, 0, 3.85]} rotation={[0, -Math.PI / 6, 0]} />
      <Asset label="storage cabinet" file="furniture/storage-cabinet.glb" position={[-5.82, 0, 2.75]} rotation={[0, Math.PI / 2, 0]} />
      <Asset label="utility shelf unit" file="furniture/shelf-unit.glb" position={[5.25, 0, -6.82]} />
      <Asset label="clinical waste bin south" file="furniture/waste-bin.glb" position={[-4.45, 0, 5.85]} rotation={[0, 0.9, 0]} />
      <Asset label="clinical waste bin north" file="furniture/waste-bin.glb" position={[-4.55, 0, -3.85]} rotation={[0, 2.1, 0]} />

      {/* === Storytelling Medical & Environmental Props === */}
      {/* Curtain rail & draped privacy curtain framing recovery bed bay */}
      <Asset label="privacy curtain rail" file="medical/curtain-rail-set.glb" position={[-2.1, 0.12, 4.85]} rotation={[0, Math.PI / 2, 0]} ground={false} />

      {/* Side table surface props (top ~y=0.88) + sunlit get-well flowers in vibrant ending */}
      <Asset label="blood pressure monitor" file="medical/blood-pressure-monitor.glb" position={[1.82, 0.87, 3.82]} rotation={[0, -0.45, 0]} ground={false} />
      <Asset label="stethoscope" file="medical/stethoscope.glb" position={[2.12, 0.87, 3.74]} rotation={[0, 0.65, 0]} ground={false} />
      <Asset label="medical tray" file="medical/medical-tray.glb" position={[1.98, 0.87, 4.00]} rotation={[0, -0.25, 0]} scale={0.78} ground={false} />
      {vibrantMode && (
        <Asset label="get-well flowers" file="medical/getwell-flowers.glb" position={[1.95, 0.88, 3.85]} ground={false} />
      )}

      {/* Shelf unit stocked tiers (y=0.15, 0.55, 0.97, 1.39) */}
      <Asset label="shelf supply box 1" file="medical/medical-supply-box.glb" position={[5.05, 0.15, -6.82]} scale={0.85} ground={false} />
      <Asset label="shelf bandages" file="medical/bandage-rolls.glb" position={[5.52, 0.55, -6.82]} ground={false} />
      <Asset label="shelf glove box" file="medical/disposable-gloves.glb" position={[4.95, 0.55, -6.82]} ground={false} />
      <Asset label="shelf bottles" file="medical/medical-bottles.glb" position={[5.48, 0.97, -6.82]} ground={false} />
      <Asset label="shelf medicine packs" file="medical/medicine-packaging.glb" position={[4.95, 0.97, -6.82]} ground={false} />
      <Asset label="shelf paper files" file="medical/paper-files-folder.glb" position={[5.25, 1.39, -6.82]} ground={false} />
      <Asset label="floor supply box" file="medical/medical-supply-box.glb" position={[4.18, 0, -6.82]} rotation={[0, 0.12, 0]} />

      {/* Bedside cabinet props (west wall north) */}
      <Asset label="patient chart" file="medical/patient-chart.glb" position={[-5.52, 1.13, -3.72]} rotation={[0, 1.25, 0]} ground={false} />
      <Asset label="clipboard" file="medical/clipboard.glb" position={[-5.48, 1.13, -3.32]} rotation={[0, 1.85, 0]} ground={false} />

      {/* Waiting-room chair props & personal belongings by bed */}
      <Asset label="pillow and folded blanket" file="medical/pillow-and-blanket.glb" position={[5.48, 0.42, 0.65]} rotation={[0, -Math.PI / 2, 0]} scale={0.68} ground={false} />
      <Asset label="personal belongings" file="medical/personal-belongings.glb" position={[-1.45, 0, 6.25]} rotation={[0, 0.35, 0]} />

      {/* Wall-mounted institutional hardware */}
      <AssetErrorBoundary label="wall clock">
        <Suspense fallback={null}>
          <AnimatedPropGLB file="medical/wall-clock.glb" position={[3.85, 3.65, -7.19]} clip="Tick" />
        </Suspense>
      </AssetErrorBoundary>
      <Asset label="intercom north" file="medical/intercom-speaker.glb" position={[-2.65, 1.72, -7.19]} ground={false} />
      <Asset label="medical headwall panel" file="medical/wall-control-panel.glb" position={[0, 1.72, 7.19]} rotation={[0, Math.PI, 0]} ground={false} />
      <Asset label="sanitizer dispenser south" file="medical/wall-dispenser.glb" position={[-2.35, 1.66, 7.19]} rotation={[0, Math.PI, 0]} ground={false} />
      <Asset label="sanitizer dispenser north" file="medical/wall-dispenser.glb" position={[2.65, 1.66, -7.19]} ground={false} />
      <Asset label="exit safety sign" file="medical/fire-safety-sign.glb" position={[0, 3.88, -7.18]} ground={false} />
      <Asset label="fire extinguisher" file="medical/fire-extinguisher.glb" position={[-5.52, 0, -6.62]} rotation={[0, 0.55, 0]} />
      <Asset label="noticeboard" file="medical/noticeboard.glb" position={[6.18, 1.88, -2.35]} rotation={[0, -Math.PI / 2, 0]} ground={false} />

      {/* Electrical outlets & exposed drooping cables */}
      <Asset label="socket south" file="medical/electrical-socket.glb" position={[1.35, 0.48, 7.19]} rotation={[0, Math.PI, 0]} ground={false} />
      <Asset label="socket east" file="medical/electrical-socket.glb" position={[6.19, 0.48, 2.2]} rotation={[0, -Math.PI / 2, 0]} ground={false} />
      <Asset label="socket west" file="medical/electrical-socket.glb" position={[-6.19, 0.48, -2.2]} rotation={[0, Math.PI / 2, 0]} ground={false} />
      <Asset label="exposed cables west" file="medical/exposed-cable-bundle.glb" position={[-6.19, 5.15, -3.5]} rotation={[0, Math.PI / 2, 0]} ground={false} />
      <Asset label="exposed cables south" file="medical/exposed-cable-bundle.glb" position={[3.2, 5.05, 7.19]} rotation={[0, Math.PI, 0]} ground={false} />
    </>
  )
}

function AnimatedEcho({ pose }: { pose: EchoPose | null }) {
  const root = useRef<THREE.Group>(null)
  const previousPose = useRef<EchoPose | null>(null)
  const activeClip = useRef<string>('')
  const sharedTime = useMemo(() => ({ value: 0 }), [])

  const { scene, animations } = useGLTF(assetUrl('models/characters/echo-character.glb'))
  const character = useMemo(() => {
    const model = cloneSkinned(scene)
    model.traverse((node) => {
      if (!(node as THREE.Mesh).isMesh) return
      const mesh = node as THREE.Mesh
      mesh.castShadow = false
      mesh.receiveShadow = false
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((m) => createEchoMaterial(m, sharedTime))
        : createEchoMaterial(mesh.material, sharedTime)
    })
    return model
  }, [scene, sharedTime])

  const { actions } = useAnimations(animations, root)

  useFrame(({ clock }) => {
    sharedTime.value = clock.getElapsedTime()
  })

  useEffect(() => {
    if (!pose) {
      previousPose.current = null
      activeClip.current = ''
      return
    }
    const previous = previousPose.current
    const dt = previous ? Math.max(0.001, pose.t - previous.t) : 0
    const distance = previous ? Math.hypot(pose.x - previous.x, pose.z - previous.z) : 0
    const speed = dt > 0 ? distance / dt : 0

    let yawDelta = 0
    if (previous) {
      yawDelta = Math.atan2(Math.sin(pose.yaw - previous.yaw), Math.cos(pose.yaw - previous.yaw))
    }
    const yawRate = dt > 0 ? yawDelta / dt : 0

    let nextClip = 'Idle'
    if (pose.interacting && actions.Interact) nextClip = 'Interact'
    else if (pose.crouching && actions.Crouch) nextClip = 'Crouch'
    else if (speed > 3.6 && actions.Run) nextClip = 'Run'
    else if (speed > 0.22 && actions.Walk) nextClip = 'Walk'
    else if (yawRate > 1.0 && actions.TurnLeft) nextClip = 'TurnLeft'
    else if (yawRate < -1.0 && actions.TurnRight) nextClip = 'TurnRight'
    else if (actions.LookAround && pose.t > 2.5 && Math.sin(pose.t * 0.4) > 0.65) nextClip = 'LookAround'

    if (nextClip !== activeClip.current && actions[nextClip]) {
      if (activeClip.current) actions[activeClip.current]?.fadeOut(0.18)
      actions[nextClip]?.reset().fadeIn(0.18).play()
      activeClip.current = nextClip
    }
    previousPose.current = pose
  }, [pose?.t, pose?.x, pose?.z, pose?.yaw, pose?.crouching, pose?.interacting, actions])

  if (!pose) return null

  return (
    <group
      ref={root}
      position={[pose.x, pose.feetY ?? pose.y - (pose.crouching ? 1.08 : 1.65), pose.z]}
      rotation={[0, pose.yaw + Math.PI, 0]}
    >
      <primitive object={character} />
    </group>
  )
}

export function EchoCharacter({ pose }: { pose: EchoPose | null }) {
  return (
    <AssetErrorBoundary label="animated Echo character">
      <Suspense fallback={null}>
        <AnimatedEcho pose={pose} />
      </Suspense>
    </AssetErrorBoundary>
  )
}

/**
 * Full-body main player character rendered silently during the main menu
 * diorama shot (hidden during active first-person play where FirstPersonArms takes over).
 */
function PlayerDioramaAvatar() {
  const group = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(assetUrl('models/characters/player-character.glb'))
  const model = useMemo(() => {
    const c = cloneSkinned(scene)
    c.traverse((n) => {
      if ((n as THREE.Mesh).isMesh) {
        n.castShadow = true
        n.receiveShadow = true
      }
    })
    return c
  }, [scene])
  const { actions } = useAnimations(animations, group)
  useEffect(() => {
    const act = actions.LookAround || actions.Idle
    if (act) act.reset().play()
  }, [actions])
  return (
    <group ref={group} position={[-0.82, 0, 1.55]} rotation={[0, Math.PI - 0.16, 0]}>
      <primitive object={model} />
    </group>
  )
}

export function MenuPlayerCharacter({ visible }: { visible: boolean }) {
  if (!visible) return null
  return (
    <AssetErrorBoundary label="player character">
      <Suspense fallback={null}>
        <PlayerDioramaAvatar />
      </Suspense>
    </AssetErrorBoundary>
  )
}

/**
 * Matching first-person hoodie sleeves & hands attached smoothly to the active camera.
 */
function FPArmsInner({ moving, interacting }: { moving: boolean; interacting: boolean }) {
  const { camera } = useThree()
  const rig = useRef<THREE.Group>(null)
  const activeClip = useRef('')
  const { scene, animations } = useGLTF(assetUrl('models/characters/player-fp-arms.glb'))
  const model = useMemo(() => {
    const c = scene.clone(true)
    c.traverse((n) => {
      if ((n as THREE.Mesh).isMesh) {
        n.castShadow = false
        n.receiveShadow = true
        n.frustumCulled = false
      }
    })
    return c
  }, [scene])
  const { actions } = useAnimations(animations, rig)

  useEffect(() => {
    const next = interacting && actions.Interact ? 'Interact' : moving && actions.Walk ? 'Walk' : 'Idle'
    if (next !== activeClip.current && actions[next]) {
      if (activeClip.current) actions[activeClip.current]?.fadeOut(0.14)
      const act = actions[next]!
      if (next === 'Interact') {
        act.reset().setLoop(THREE.LoopOnce, 1)
        act.clampWhenFinished = false
        act.fadeIn(0.08).play()
      } else {
        act.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.14).play()
      }
      activeClip.current = next
    }
  }, [moving, interacting, actions])

  useFrame(() => {
    if (!rig.current) return
    rig.current.position.copy(camera.position)
    rig.current.quaternion.copy(camera.quaternion)
  })

  return (
    <group ref={rig}>
      <primitive object={model} position={[0, -0.02, 0.04]} />
    </group>
  )
}

export function FirstPersonArms({ active, moving, interacting }: { active: boolean; moving: boolean; interacting: boolean }) {
  if (!active) return null
  return (
    <AssetErrorBoundary label="first-person arms">
      <Suspense fallback={null}>
        <FPArmsInner moving={moving} interacting={interacting} />
      </Suspense>
    </AssetErrorBoundary>
  )
}

// Only preload the shared character rigs & persistent puzzle hardware globally.
// Chapter-specific props load on demand and are released on chapter change.
preloadCoreCharacters()
