import { Component, Suspense, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { useAnimations, useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { createEchoMaterial, ECHO_AGE_PROFILES } from '../echo/EchoShader'
import { assetUrl } from '../wardData'
import type { ChapterId, Pose } from '../data/types'

class CharBoundary extends Component<{ label: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err: Error) { console.error(`[Echoes of Us] Character error (${this.props.label}):`, err) }
  render() { return this.state.failed ? null : this.props.children }
}

function EchoBody({
  pose,
  chapter = 1,
  opacityOverride,
  clipOverride,
}: {
  pose: Pose
  chapter?: ChapterId
  opacityOverride?: number
  clipOverride?: string
}) {
  const root = useRef<THREE.Group>(null)
  const prevPose = useRef<Pose | null>(null)
  const activeClip = useRef('')
  const profile = ECHO_AGE_PROFILES[chapter]
  const effectiveOpacity = opacityOverride ?? profile.opacity

  const { scene, animations } = useGLTF(assetUrl(profile.modelFile))

  const character = useMemo(() => {
    const model = cloneSkinned(scene)
    model.traverse((node) => {
      if (node.name === 'Head') {
        node.scale.setScalar(profile.headScale)
      }
      if (!(node as THREE.Mesh).isMesh) return
      const mesh = node as THREE.Mesh
      // Echo casts and receives real grounded shadows like an actual human!
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((m) => createEchoMaterial(m, undefined, effectiveOpacity, profile.tintHex, profile.tintStrength))
        : createEchoMaterial(mesh.material, undefined, effectiveOpacity, profile.tintHex, profile.tintStrength)
    })
    return model
  }, [scene, profile.headScale, profile.tintHex, profile.tintStrength])

  // Smoothly update opacity in place (e.g. Ch 06 becoming 100% solid opaque as he sits!)
  useEffect(() => {
    character.traverse((node) => {
      if (!(node as THREE.Mesh).isMesh) return
      const mesh = node as THREE.Mesh
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const m of mats) {
        const sm = m as THREE.MeshStandardMaterial
        const c = Math.max(0.12, Math.min(1.0, effectiveOpacity))
        sm.opacity = c
        sm.transparent = c < 0.995
        sm.depthWrite = true
        sm.needsUpdate = true
      }
    })
  }, [character, effectiveOpacity])

  const { actions } = useAnimations(animations, root)

  useEffect(() => {
    if (clipOverride && actions[clipOverride]) {
      if (activeClip.current && activeClip.current !== clipOverride) {
        actions[activeClip.current]?.fadeOut(0.22)
      }
      if (activeClip.current !== clipOverride) {
        actions[clipOverride]?.reset().fadeIn(0.22).play()
        activeClip.current = clipOverride
      }
      return
    }

    const prev = prevPose.current
    const dt = prev ? Math.max(0.001, pose.t - prev.t) : 0
    const dist = prev ? Math.hypot(pose.x - prev.x, pose.z - prev.z) : 0
    const speed = dt > 0 ? dist / dt : 0
    const dYaw = prev ? Math.atan2(Math.sin(pose.yaw - prev.yaw), Math.cos(pose.yaw - prev.yaw)) : 0
    const yawRate = dt > 0 ? dYaw / dt : 0

    let next = 'Idle'
    if (pose.interacting && actions.Interact) next = 'Interact'
    else if (pose.crouching && actions.Crouch) next = 'Crouch'
    else if (speed > 3.6 && actions.Run) next = 'Run'
    else if (speed > 0.22 && actions.Walk) next = 'Walk'
    else if (yawRate > 1.0 && actions.TurnLeft) next = 'TurnLeft'
    else if (yawRate < -1.0 && actions.TurnRight) next = 'TurnRight'
    else if (actions.LookAround && pose.t > 2.2 && Math.sin(pose.t * 0.42) > 0.65) next = 'LookAround'

    if (next !== activeClip.current && actions[next]) {
      if (activeClip.current) actions[activeClip.current]?.fadeOut(0.18)
      actions[next]?.reset().fadeIn(0.18).play()
      activeClip.current = next
    }
    prevPose.current = pose
  }, [pose.t, pose.x, pose.z, pose.yaw, pose.crouching, pose.interacting, clipOverride, actions])

  return (
    <group
      ref={root}
      position={[pose.x, pose.feetY ?? pose.y - (pose.crouching ? 1.08 : 1.65), pose.z]}
      rotation={[0, pose.yaw + Math.PI, 0]}
      scale={profile.bodyScale}
    >
      <primitive object={character} />
    </group>
  )
}

export function EchoCharacter({
  pose,
  trailPose,
  chapter = 1,
  opacityOverride,
  clipOverride,
}: {
  pose: Pose | null
  trailPose?: Pose | null
  chapter?: ChapterId
  opacityOverride?: number
  clipOverride?: string
}) {
  if (!pose) return null
  return (
    <CharBoundary label="Echo character">
      <Suspense fallback={null}>
        <EchoBody
          pose={pose}
          chapter={chapter}
          opacityOverride={opacityOverride}
          clipOverride={clipOverride}
        />
        {trailPose && chapter >= 2 && chapter <= 5 && (
          <EchoBody
            pose={trailPose}
            chapter={chapter}
            opacityOverride={0.22}
          />
        )}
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
