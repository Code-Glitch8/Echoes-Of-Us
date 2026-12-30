import { Component, Suspense, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { useAnimations, useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import {
  applyEchoMaterialState,
  createEchoMaterial,
  ECHO_AGE_PROFILES,
  TRACK_TINTS,
} from '../echo/EchoShader'
import { assetUrl } from '../wardData'
import type { ChapterId, EchoTrackId, Pose } from '../data/types'

class CharBoundary extends Component<{ label: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err: Error) { console.error(`[Echoes of Us] Character error (${this.props.label}):`, err) }
  render() { return this.state.failed ? null : this.props.children }
}

const _tmpBlendColor = new THREE.Color()
const _tmpTrackColor = new THREE.Color()
const ACTIVE_TRACK_ORDER: readonly EchoTrackId[] = ['A', 'B', 'C'] as const

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

function isHeadOrSkinMaterial(mat: THREE.Material): boolean {
  const n = (mat.name || '').toLowerCase()
  return n.includes('head') || n.includes('skin') || n.includes('face') || n.includes('eye') || n.includes('hair')
}

export type EchoBodyProps = {
  pose: Pose
  chapter?: ChapterId
  trackId?: EchoTrackId
  opacityOverride?: number
  clipOverride?: string
  sitting?: boolean
  phaseState?: 'stable' | 'phased'
  phaseBlend?: number
  jitterXOverride?: number
  reducedEffects?: boolean
  showTrackMarker?: boolean
}

type MaterialEntry = {
  mat: THREE.MeshStandardMaterial
  isSkinOrHead: boolean
}

function EchoBody({
  pose,
  chapter = 1,
  trackId,
  opacityOverride,
  clipOverride,
  sitting = false,
  phaseState,
  phaseBlend,
  jitterXOverride,
  reducedEffects = false,
  showTrackMarker = true,
}: EchoBodyProps) {
  const root = useRef<THREE.Group>(null)
  const prevPose = useRef<Pose | null>(null)
  const activeClip = useRef('')
  const poseRef = useRef<Pose>(pose)
  poseRef.current = pose

  const profile = ECHO_AGE_PROFILES[chapter] ?? ECHO_AGE_PROFILES[1]
  const trackTint = trackId ? TRACK_TINTS[trackId] : null

  const resolvedPhaseBlend = clamp01(
    phaseBlend !== undefined ? phaseBlend : phaseState === 'phased' ? 1 : 0,
  )
  const isPhased = phaseState === 'phased' || resolvedPhaseBlend >= 0.5
  const phasedTargetOpacity = reducedEffects ? 0.64 : 0.42

  const effectiveOpacity =
    opacityOverride !== undefined
      ? Math.max(0.12, Math.min(1.0, opacityOverride))
      : resolvedPhaseBlend > 0
        ? THREE.MathUtils.lerp(profile.opacity, phasedTargetOpacity, resolvedPhaseBlend)
        : profile.opacity

  const resolvedTint = useMemo(() => {
    if (!trackTint) {
      return { hex: profile.tintHex, strength: profile.tintStrength }
    }
    _tmpBlendColor.set(profile.tintHex)
    _tmpTrackColor.set(trackTint.hex)
    _tmpBlendColor.lerp(_tmpTrackColor, 0.58)
    return {
      hex: `#${_tmpBlendColor.getHexString()}`,
      strength: Math.min(0.28, profile.tintStrength + trackTint.strength),
    }
  }, [profile.tintHex, profile.tintStrength, trackTint])

  const { scene, animations } = useGLTF(assetUrl(profile.modelFile))

  const { character, materials } = useMemo(() => {
    const model = cloneSkinned(scene)
    const clonedMats: MaterialEntry[] = []

    model.traverse((node) => {
      if (node.name === 'Head') {
        node.scale.setScalar(profile.headScale)
      }
      if (!(node as THREE.Mesh).isMesh) return
      const mesh = node as THREE.Mesh
      // Independent SkeletonUtils clone + disabled frustum culling prevents animated limb pop-out.
      mesh.frustumCulled = false
      // Real grounded shadows without transparent sorting pops (alphaHash when opacity < 0.99).
      mesh.castShadow = true
      mesh.receiveShadow = true

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => {
          const isSkinOrHead = isHeadOrSkinMaterial(m)
          const tintStr = isSkinOrHead ? resolvedTint.strength * 0.22 : resolvedTint.strength
          const cloned = createEchoMaterial(
            m,
            undefined,
            effectiveOpacity,
            resolvedTint.hex,
            tintStr,
            profile.roughnessBoost,
          )
          clonedMats.push({ mat: cloned, isSkinOrHead })
          return cloned
        })
      } else {
        const isSkinOrHead = isHeadOrSkinMaterial(mesh.material)
        const tintStr = isSkinOrHead ? resolvedTint.strength * 0.22 : resolvedTint.strength
        const cloned = createEchoMaterial(
          mesh.material,
          undefined,
          effectiveOpacity,
          resolvedTint.hex,
          tintStr,
          profile.roughnessBoost,
        )
        clonedMats.push({ mat: cloned, isSkinOrHead })
        mesh.material = cloned
      }
    })
    return { character: model, materials: clonedMats }
  }, [scene, profile.headScale])

  // Dispose cloned materials on unmount or model swap (never touching shared GLTF textures/geometries).
  useEffect(() => {
    return () => {
      for (const entry of materials) {
        entry.mat.dispose()
      }
    }
  }, [materials])

  // Smoothly update alphaHash / opacity / subtle tint / phase shift in place with zero memory churn.
  useEffect(() => {
    for (const entry of materials) {
      const tintStr = entry.isSkinOrHead ? resolvedTint.strength * 0.22 : resolvedTint.strength
      applyEchoMaterialState(
        entry.mat,
        effectiveOpacity,
        resolvedTint.hex,
        tintStr,
        resolvedPhaseBlend,
        profile.roughnessBoost,
      )
    }
  }, [materials, effectiveOpacity, resolvedTint.hex, resolvedTint.strength, resolvedPhaseBlend, profile.roughnessBoost])

  const { actions } = useAnimations(animations, root)

  // Reset clip tracking when swapping GLTF rigs (e.g. adult Ch 4 -> child Ch 5).
  useEffect(() => {
    activeClip.current = ''
    prevPose.current = null
  }, [animations, actions])

  useEffect(() => {
    const pickClip = (): string | null => {
      if (clipOverride && actions[clipOverride]) return clipOverride
      if (sitting) {
        if (actions.SitIdle) return 'SitIdle'
        if (actions.SitHoldHand) return 'SitHoldHand'
        if (actions.SitCry) return 'SitCry'
        if (actions.Idle) return 'Idle'
      }
      const prev = prevPose.current
      if (prev && pose.t < prev.t) {
        prevPose.current = pose
        return actions.Idle ? 'Idle' : null
      }
      const dt = prev ? Math.max(0.001, pose.t - prev.t) : 0
      const dist = prev ? Math.hypot(pose.x - prev.x, pose.z - prev.z) : 0
      const speed = dt > 0 ? dist / dt : 0
      const dYaw = prev ? Math.atan2(Math.sin(pose.yaw - prev.yaw), Math.cos(pose.yaw - prev.yaw)) : 0
      const yawRate = dt > 0 ? dYaw / dt : 0

      if (pose.interacting && actions.Interact) return 'Interact'
      if (pose.crouching && actions.Crouch) return 'Crouch'
      if (speed > 3.6 && actions.Run) return 'Run'
      if (speed > 0.22 && actions.Walk) return 'Walk'
      if (yawRate > 1.0 && actions.TurnLeft) return 'TurnLeft'
      if (yawRate < -1.0 && actions.TurnRight) return 'TurnRight'
      if (actions.LookAround && pose.t > 2.2 && Math.sin(pose.t * 0.42) > 0.65) return 'LookAround'
      return actions.Idle ? 'Idle' : null
    }

    const next = pickClip()
    if (next && next !== activeClip.current && actions[next]) {
      if (activeClip.current) actions[activeClip.current]?.fadeOut(sitting || clipOverride ? 0.22 : 0.18)
      actions[next]?.reset().fadeIn(sitting || clipOverride ? 0.22 : 0.18).play()
      activeClip.current = next
    }
    prevPose.current = pose
  }, [pose.t, pose.x, pose.z, pose.yaw, pose.crouching, pose.interacting, clipOverride, sitting, actions])

  // Apply deterministic horizontal micro-jitter (<= 0.03m) only when phased & !reducedEffects.
  useFrame(() => {
    if (!root.current) return
    const p = poseRef.current
    const baseY = p.feetY ?? p.y - (p.crouching ? 1.08 : 1.65)
    let jx = 0
    if (!reducedEffects && isPhased) {
      if (jitterXOverride !== undefined) {
        jx = Math.max(-0.03, Math.min(0.03, jitterXOverride))
      } else {
        const wave = Math.sin(p.t * 47.0) * 0.65 + Math.sin(p.t * 83.0) * 0.35
        jx = wave * 0.026 * resolvedPhaseBlend
      }
    }
    root.current.position.set(p.x + jx, baseY, p.z)
    root.current.rotation.set(0, p.yaw + Math.PI, 0)
  })

  const feetY = pose.feetY ?? pose.y - (pose.crouching ? 1.08 : 1.65)

  return (
    <group
      ref={root}
      position={[pose.x, feetY, pose.z]}
      rotation={[0, pose.yaw + Math.PI, 0]}
      scale={profile.bodyScale}
    >
      <primitive object={character} />
      {trackTint && showTrackMarker && (
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
          <ringGeometry args={[0.255, 0.285, 32]} />
          <meshBasicMaterial
            color={trackTint.collarHex}
            transparent
            opacity={0.34 * effectiveOpacity}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  )
}

export type EchoCharacterProps = {
  pose: Pose | null
  /** @deprecated Ignored intentionally — never render a duplicate delayed body behind an Echo. */
  trailPose?: Pose | null
  chapter?: ChapterId
  trackId?: EchoTrackId
  opacityOverride?: number
  clipOverride?: string
  sitting?: boolean
  phaseState?: 'stable' | 'phased'
  phaseBlend?: number
  jitterXOverride?: number
  reducedEffects?: boolean
  showTrackMarker?: boolean
}

export function EchoCharacter({
  pose,
  chapter = 1,
  trackId,
  opacityOverride,
  clipOverride,
  sitting = false,
  phaseState,
  phaseBlend,
  jitterXOverride,
  reducedEffects = false,
  showTrackMarker = true,
}: EchoCharacterProps) {
  if (!pose) return null
  return (
    <CharBoundary label={`Echo character${trackId ? ` ${trackId}` : ''}`}>
      <Suspense fallback={null}>
        <EchoBody
          key={trackId ?? 'single'}
          pose={pose}
          chapter={chapter}
          trackId={trackId}
          opacityOverride={opacityOverride}
          clipOverride={clipOverride}
          sitting={sitting}
          phaseState={phaseState}
          phaseBlend={phaseBlend}
          jitterXOverride={jitterXOverride}
          reducedEffects={reducedEffects}
          showTrackMarker={showTrackMarker}
        />
      </Suspense>
    </CharBoundary>
  )
}

export type EchoEnsembleTrackPhase = {
  state?: 'stable' | 'phased'
  blend?: number
  opacity?: number
  jitterX?: number
}

export type EchoEnsembleProps = {
  poses: Partial<Record<EchoTrackId, Pose | null>>
  chapter?: ChapterId
  phaseState?: 'stable' | 'phased'
  phaseBlend?: number
  trackPhaseStates?: Partial<Record<EchoTrackId, EchoEnsembleTrackPhase>>
  clipOverrides?: Partial<Record<EchoTrackId, string | undefined>>
  sittingTracks?: Partial<Record<EchoTrackId, boolean>>
  opacityOverrides?: Partial<Record<EchoTrackId, number | undefined>>
  reducedEffects?: boolean
  showTrackMarkers?: boolean
}

/**
 * Renders EXACTLY ONE EchoBody per active track in A/B/C (never more than 3).
 * Each track owns an independent SkeletonUtils rig and animation mixer.
 */
export function EchoEnsemble({
  poses,
  chapter = 1,
  phaseState,
  phaseBlend,
  trackPhaseStates,
  clipOverrides,
  sittingTracks,
  opacityOverrides,
  reducedEffects = false,
  showTrackMarkers = true,
}: EchoEnsembleProps) {
  const activeIds = ACTIVE_TRACK_ORDER.filter((id) => Boolean(poses[id]))
  if (activeIds.length === 0) return null

  return (
    <CharBoundary label="Echo ensemble">
      <Suspense fallback={null}>
        {activeIds.map((id) => {
          const pose = poses[id]!
          const tp = trackPhaseStates?.[id]
          return (
            <EchoBody
              key={id}
              pose={pose}
              chapter={chapter}
              trackId={id}
              opacityOverride={opacityOverrides?.[id] ?? tp?.opacity}
              clipOverride={clipOverrides?.[id]}
              sitting={Boolean(sittingTracks?.[id])}
              phaseState={tp?.state ?? phaseState}
              phaseBlend={tp?.blend ?? phaseBlend}
              jitterXOverride={tp?.jitterX}
              reducedEffects={reducedEffects}
              showTrackMarker={showTrackMarkers}
            />
          )
        })}
      </Suspense>
    </CharBoundary>
  )
}

function SolidCharacterAvatar({
  file,
  position,
  rotationY,
  scale = 1,
  clip = 'Idle',
}: {
  file: string
  position: [number, number, number]
  rotationY: number
  scale?: number
  clip?: string
}) {
  const group = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(assetUrl(file))
  const model = useMemo(() => {
    const c = cloneSkinned(scene)
    c.traverse((n) => {
      if ((n as THREE.Mesh).isMesh) {
        n.castShadow = true
        n.receiveShadow = true
        n.frustumCulled = false
      }
    })
    return c
  }, [scene])
  const { actions } = useAnimations(animations, group)
  useEffect(() => {
    const act = actions[clip] || actions.LookAround || actions.Idle
    if (act) act.reset().fadeIn(0.2).play()
  }, [actions, clip])
  return (
    <group ref={group} position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <primitive object={model} />
    </group>
  )
}

export function MenuPlayerCharacter({
  visible,
  position = [-0.82, 0, 1.55],
  rotationY = Math.PI - 0.16,
}: {
  visible: boolean
  position?: [number, number, number]
  rotationY?: number
}) {
  if (!visible) return null
  return (
    <CharBoundary label="player character">
      <Suspense fallback={null}>
        <SolidCharacterAvatar
          file="models/characters/player-character.glb"
          position={position}
          rotationY={rotationY}
          clip="LookAround"
        />
      </Suspense>
    </CharBoundary>
  )
}

export function EndingActorAvatar(props: {
  file: string
  position: [number, number, number]
  rotationY: number
  scale?: number
  clip: string
}) {
  return (
    <CharBoundary label="ending actor">
      <Suspense fallback={null}>
        <SolidCharacterAvatar {...props} />
      </Suspense>
    </CharBoundary>
  )
}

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

export function FirstPersonArms({
  active,
  moving,
  interacting,
}: {
  active: boolean
  moving: boolean
  interacting: boolean
}) {
  if (!active) return null
  return (
    <CharBoundary label="first-person arms">
      <Suspense fallback={null}>
        <FPArmsInner moving={moving} interacting={interacting} />
      </Suspense>
    </CharBoundary>
  )
}

useGLTF.preload(assetUrl('models/characters/player-character.glb'))
useGLTF.preload(assetUrl('models/characters/echo-character.glb'))
useGLTF.preload(assetUrl('models/characters/younger-brother.glb'))
useGLTF.preload(assetUrl('models/characters/player-fp-arms.glb'))
