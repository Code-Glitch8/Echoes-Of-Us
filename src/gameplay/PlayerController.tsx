import { useEffect, useRef } from 'react'
import type { MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EchoRecorder } from '../echo/EchoRecorder'
import { isRunFinished, sampleRunAt } from '../echo/EchoPlayback'
import { resolveFloorHeight, resolveHorizontalMove, overlapsAABB, clamp, PLAYER_RADIUS } from '../systems/CollisionManager'
import { resolvePartitionSafetyPush } from '../data/chapters'
import type { AudioManager } from '../systems/AudioManager'
import type { GlitchController } from '../systems/GlitchController'
import type {
  ChapterId,
  Collider,
  DraggableDef,
  EchoEvent,
  EchoStatus,
  GameSettings,
  InteractableDef,
  KeypadDef,
  MechanismDef,
  Platform,
  Pose,
  RoomBounds,
  RotatorDef,
  Run,
  SurfaceType,
  VoiceTriggerDef,
  ClueDef,
} from '../data/types'

const STAND_EYE = 1.65
const CROUCH_EYE = 1.08
const CRATE_GRAB_RADIUS = 1.65
const CRATE_HOLD_DIST = 1.08
const CRATE_SYNC_INTERVAL = 0.033 // ~30 Hz smooth UI/state sync

function resolveCratePosition(
  curX: number,
  curZ: number,
  targetX: number,
  targetZ: number,
  half: number,
  bounds: RoomBounds,
  obstacles: Collider[],
  platforms: Platform[],
): { x: number; z: number } {
  const pad = half + 0.04
  const minX = bounds.minX + pad
  const maxX = bounds.maxX - pad
  const minZ = bounds.minZ + pad
  const maxZ = bounds.maxZ - pad

  const blockedAt = (x: number, z: number) =>
    obstacles.some((o) => o.h > 0.08 && overlapsAABB(x, z, o.x, o.z, o.w, o.d, half)) ||
    platforms.some((p) => p.top > 0.15 && overlapsAABB(x, z, p.x, p.z, p.w, p.d, half))

  // Sub-step so fast turns slide cleanly along walls/furniture without tunneling
  const dxTotal = targetX - curX
  const dzTotal = targetZ - curZ
  const dist = Math.hypot(dxTotal, dzTotal)
  const steps = Math.max(1, Math.min(8, Math.ceil(dist / 0.12)))
  let x = curX
  let z = curZ
  const sx = dxTotal / steps
  const sz = dzTotal / steps

  for (let i = 0; i < steps; i++) {
    const nx = clamp(x + sx, minX, maxX)
    if (!blockedAt(nx, z)) x = nx
    const nz = clamp(z + sz, minZ, maxZ)
    if (!blockedAt(x, nz)) z = nz
  }
  return { x, z }
}

export function safeRequestPointerLock() {
  try {
    const canvas = document.querySelector('canvas')
    if (!canvas || typeof canvas.requestPointerLock !== 'function') return
    const res = canvas.requestPointerLock() as unknown as Promise<void> | undefined
    if (res && typeof res.catch === 'function') res.catch(() => {})
  } catch {
    // Embedded webviews/iframes may disallow pointer lock; arrow & drag look remain active
  }
}

export function PlayerController({
  active,
  chapter,
  spawn,
  bounds,
  colliders,
  platforms,
  sealedDoorCollider,
  doorOpen,
  surface,
  mechanisms,
  clues,
  voiceTriggers,
  exitZ,
  settings,
  echoRun,
  switchStates = {},
  draggables = [],
  cratePositions = {},
  carriedCrateId = null,
  onToggleCarry,
  onCrateMove,
  keypads = [],
  keypadStates = {},
  onOpenKeypad,
  rotators = [],
  rotatorStates = {},
  onRotateDial,
  interactables = [],
  onInteractObject,
  extraColliders = [],
  dynamicSurfaceFn,
  echoRecorderRef,
  onRecordFootstep,
  onRecordEvent,
  onPushTrolley,
  onTrolleyActive,
  trolleyPushing,
  safetyPushColliders,
  partitionPushToken = 0,
  restartToken,
  resetToken,
  audio,
  glitches,
  onRunSample,
  onEchoPose,
  onEchoTrailPose,
  onEchoStatus,
  onActiveMechanisms,
  onClueInteract,
  onNearbyPrompt,
  onMapPosition,
  onVoiceLine,
  onExitChapter,
  onMoving,
  onInteracting,
  onGlitchTick,
  onSwitchToggle,
}: {
  active: boolean
  chapter: ChapterId
  spawn: { x: number; z: number; yaw: number }
  bounds: RoomBounds
  colliders: Collider[]
  platforms: Platform[]
  sealedDoorCollider: Collider | null
  doorOpen: boolean
  surface: SurfaceType
  mechanisms: MechanismDef[]
  clues: ClueDef[]
  voiceTriggers: VoiceTriggerDef[]
  exitZ: number
  settings: GameSettings
  echoRun: Run
  switchStates?: Record<string, boolean>
  draggables?: DraggableDef[]
  cratePositions?: Record<string, { x: number; z: number }>
  carriedCrateId?: string | null
  onToggleCarry?: (id: string | null) => void
  onCrateMove?: (id: string, x: number, z: number) => void
  keypads?: KeypadDef[]
  keypadStates?: Record<string, boolean>
  onOpenKeypad?: (kp: KeypadDef) => void
  rotators?: RotatorDef[]
  rotatorStates?: Record<string, number>
  onRotateDial?: (rot: RotatorDef) => void
  interactables?: InteractableDef[]
  onInteractObject?: (def: InteractableDef, duration: number) => void
  extraColliders?: Collider[]
  dynamicSurfaceFn?: (x: number, z: number) => SurfaceType
  echoRecorderRef?: MutableRefObject<EchoRecorder>
  onRecordFootstep?: (x: number, y: number, z: number, surface: SurfaceType, t: number) => void
  onRecordEvent?: (ev: EchoEvent) => void
  onPushTrolley?: (dx: number, dz: number, playerYaw: number) => void
  onTrolleyActive?: (pushing: boolean) => void
  trolleyPushing?: boolean
  safetyPushColliders?: { prev: Collider[]; next: Collider[] }
  partitionPushToken?: number
  restartToken: number
  resetToken: number
  audio: AudioManager
  glitches: GlitchController
  onRunSample: (run: Run) => void
  onEchoPose: (p: Pose | null) => void
  onEchoTrailPose: (p: Pose | null) => void
  onEchoStatus: (s: EchoStatus) => void
  onActiveMechanisms: (activeIds: string[], playerHeldSwitchIds: string[]) => void
  onClueInteract: (clue: ClueDef) => void
  onNearbyPrompt: (text: string | null) => void
  onMapPosition: (p: { x: number; z: number }) => void
  onVoiceLine: (line: string, playMusic?: boolean) => void
  onExitChapter: () => void
  onMoving: (v: boolean) => void
  onInteracting: (v: boolean) => void
  onGlitchTick: (snap: ReturnType<GlitchController['step']>) => void
  onSwitchToggle: (id: string) => void
}) {
  const { camera } = useThree()
  const keys = useRef<Record<string, boolean>>({})
  const yaw = useRef(spawn.yaw)
  const pitch = useRef(0)
  const vy = useRef(0)
  const eyeHeight = useRef(STAND_EYE)
  const feetY = useRef(0)
  const grounded = useRef(true)
  const elapsed = useRef(0)
  const echoTime = useRef(0)
  const echoRef = useRef<Run>(echoRun)
  const echoFinishedSent = useRef(false)
  const velocity = useRef(new THREE.Vector3())
  const recorder = useRef(new EchoRecorder())
  const mapTick = useRef(0)
  const promptTick = useRef(0)
  const glitchTick = useRef(0)
  const voiceFired = useRef<Set<string>>(new Set())
  const exitFired = useRef(false)
  const interactTimer = useRef(0)
  const movingState = useRef(false)
  const prevActiveMechKey = useRef('')
  const prevEchoWasNull = useRef(true)
  const prevTrailWasNull = useRef(true)
  const prevGlitchKey = useRef('')
  const playerSwitchSet = useRef<Set<string>>(new Set())
  const pendingInteract = useRef(false)
  const pendingJump = useRef(false)
  const footstepTimer = useRef(0)
  const pushingTrolleyRef = useRef(false)
  const holdRef = useRef<{
    def: InteractableDef
    startedAt: number
    relStart: number
    notified: boolean
  } | null>(null)
  const cratePosRef = useRef<Record<string, { x: number; z: number }>>({})
  const crateSyncTimer = useRef(0)
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const activeRef = useRef(active)
  activeRef.current = active
  const getRecorder = () => echoRecorderRef?.current ?? recorder.current

  useEffect(() => {
    if (typeof trolleyPushing === 'boolean') {
      pushingTrolleyRef.current = trolleyPushing
    }
  }, [trolleyPushing])

  // Gently push player clear whenever Level 7 rotating partitions change orientation
  useEffect(() => {
    if (!safetyPushColliders || !safetyPushColliders.next.length) return
    const res = resolvePartitionSafetyPush(
      { x: camera.position.x, z: camera.position.z },
      safetyPushColliders.prev,
      safetyPushColliders.next,
      PLAYER_RADIUS,
    )
    if (res.pushed) {
      camera.position.x = res.x
      camera.position.z = res.z
    }
  }, [camera, partitionPushToken, safetyPushColliders])

  // Flush latched action presses whenever play resumes (e.g. closing clue/keypad/pause)
  useEffect(() => {
    pendingInteract.current = false
    pendingJump.current = false
    holdRef.current = null
    keys.current[settingsRef.current.bindings.interact] = false
    keys.current[settingsRef.current.bindings.jump] = false
  }, [active])

  // Keep local ref synchronized with external cratePositions whenever not actively dragging that crate
  useEffect(() => {
    const next: Record<string, { x: number; z: number }> = {}
    for (const d of draggables) {
      if (d.id === carriedCrateId && cratePosRef.current[d.id]) {
        next[d.id] = cratePosRef.current[d.id]
      } else {
        const ext = cratePositions[d.id]
        next[d.id] = ext ? { x: ext.x, z: ext.z } : { x: d.x, z: d.z }
      }
    }
    cratePosRef.current = next
  }, [cratePositions, draggables, carriedCrateId])

  useEffect(() => {
    crateSyncTimer.current = 0
  }, [carriedCrateId])

  useEffect(() => {
    camera.position.set(spawn.x, STAND_EYE, spawn.z)
    yaw.current = spawn.yaw
    pitch.current = 0
    feetY.current = 0
    eyeHeight.current = STAND_EYE
    vy.current = 0
    grounded.current = true
    velocity.current.set(0, 0, 0)
    getRecorder().reset(elapsed.current)
    echoTime.current = 0
    echoFinishedSent.current = false
    voiceFired.current.clear()
    exitFired.current = false
    playerSwitchSet.current.clear()
    prevActiveMechKey.current = ''
    pendingInteract.current = false
    pendingJump.current = false
    holdRef.current = null
    footstepTimer.current = 0
    if (pushingTrolleyRef.current) {
      pushingTrolleyRef.current = false
      onTrolleyActive?.(false)
    }
    crateSyncTimer.current = 0
    const resetCrates: Record<string, { x: number; z: number }> = {}
    for (const d of draggables) {
      const ext = cratePositions[d.id]
      resetCrates[d.id] = ext ? { x: ext.x, z: ext.z } : { x: d.x, z: d.z }
    }
    cratePosRef.current = resetCrates
    onActiveMechanisms([], [])
    onNearbyPrompt(null)
  }, [camera, chapter, spawn.x, spawn.z, spawn.yaw, resetToken])

  useEffect(() => {
    echoRef.current = echoRun
    echoTime.current = 0
    echoFinishedSent.current = false
    getRecorder().reset(elapsed.current)
    footstepTimer.current = 0
  }, [echoRun, restartToken])

  useEffect(() => {
    let dragging = false
    const down = (e: KeyboardEvent) => {
      if (!activeRef.current) return
      const b = settingsRef.current.bindings
      const pcOwned =
        e.code === b.forward ||
        e.code === b.back ||
        e.code === b.left ||
        e.code === b.right ||
        e.code === b.jump ||
        e.code === b.crouch ||
        e.code === b.sprint ||
        e.code === b.interact ||
        e.code.startsWith('Arrow')
      if (pcOwned) {
        e.preventDefault()
      }
      keys.current[e.code] = true
      if (!e.repeat && e.code === b.interact) pendingInteract.current = true
      if (!e.repeat && e.code === b.jump) pendingJump.current = true
    }
    const up = (e: KeyboardEvent) => { keys.current[e.code] = false }
    const mouseDown = () => { dragging = true }
    const mouseUp = () => { dragging = false }
    const look = (e: MouseEvent) => {
      const locked = document.pointerLockElement === document.querySelector('canvas')
      const sens = settingsRef.current.mouseSensitivity
      if (locked || (dragging && e.buttons === 1)) {
        yaw.current -= e.movementX * (locked ? 0.0022 : 0.0042) * sens
        pitch.current = clamp(pitch.current - e.movementY * (locked ? 0.002 : 0.0038) * sens, -1.25, 1.25)
      }
    }
    const blur = () => {
      keys.current = {}
      pendingInteract.current = false
      pendingJump.current = false
      holdRef.current = null
      dragging = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('mousedown', mouseDown)
    window.addEventListener('mouseup', mouseUp)
    window.addEventListener('mousemove', look)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('mousedown', mouseDown)
      window.removeEventListener('mouseup', mouseUp)
      window.removeEventListener('mousemove', look)
      window.removeEventListener('blur', blur)
    }
  }, [])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.035)
    elapsed.current += dt

    // Always update glitches subtly even when paused? Only during active play!
    if (!active) {
      pendingInteract.current = false
      pendingJump.current = false
      return
    }

    glitchTick.current += dt
    if (glitchTick.current >= 0.08) {
      glitchTick.current = 0
      const snap = glitches.step(0.08, elapsed.current)
      const gKey = `${snap.intensity.toFixed(2)}|${snap.envFlip}|${Math.round(snap.tearY)}`
      if (gKey !== prevGlitchKey.current) {
        prevGlitchKey.current = gKey
        onGlitchTick(snap)
      }
    }

    const k = keys.current
    const b = settingsRef.current.bindings
    const sens = settingsRef.current.mouseSensitivity

    const f = Number(!!k[b.forward]) - Number(!!k[b.back])
    const s = Number(!!k[b.right]) - Number(!!k[b.left])
    const arrowYaw = Number(!!k['ArrowLeft']) - Number(!!k['ArrowRight'])
    const arrowPitch = Number(!!k['ArrowUp']) - Number(!!k['ArrowDown'])
    if (arrowYaw) yaw.current += arrowYaw * 1.9 * sens * dt
    if (arrowPitch) pitch.current = clamp(pitch.current + arrowPitch * 1.4 * sens * dt, -1.25, 1.25)

    const crouching = !!k[b.crouch] || !!k['ControlLeft']
    const sprinting = !!k[b.sprint] && !crouching
    const input = new THREE.Vector3(s, 0, -f)
    if (input.lengthSq() > 1) input.normalize()
    input.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw.current)

    const speed = crouching ? 1.85 : sprinting ? 5.25 : 3.45
    const desired = input.multiplyScalar(speed)
    const blend = 1 - Math.exp(-(desired.lengthSq() ? 16 : 20) * dt)
    velocity.current.x = THREE.MathUtils.lerp(velocity.current.x, desired.x, blend)
    velocity.current.z = THREE.MathUtils.lerp(velocity.current.z, desired.z, blend)

    const hSpeed = Math.hypot(velocity.current.x, velocity.current.z)
    const isMoving = hSpeed > 0.25
    if (isMoving !== movingState.current) {
      movingState.current = isMoving
      onMoving(isMoving)
    }
    const activeRec = getRecorder()
    const curSurface = dynamicSurfaceFn ? dynamicSurfaceFn(camera.position.x, camera.position.z) : surface
    if (isMoving && grounded.current) {
      const volScale = crouching ? 0.62 : sprinting ? 1.32 : 1.0
      const stepGap = crouching ? 0.52 : sprinting ? 0.28 : 0.39
      audio.playFootstep(curSurface, volScale, 0)
      footstepTimer.current += dt
      if (footstepTimer.current >= stepGap) {
        footstepTimer.current = 0
        const relT = activeRec.getRelativeTime(elapsed.current)
        activeRec.recordFootstep(camera.position.x, feetY.current, camera.position.z, curSurface, relT)
        onRecordFootstep?.(camera.position.x, feetY.current, camera.position.z, curSurface, relT)
      }
    } else {
      footstepTimer.current = 0.22
    }

    const targetEye = crouching ? CROUCH_EYE : STAND_EYE
    eyeHeight.current = THREE.MathUtils.lerp(eyeHeight.current, targetEye, 1 - Math.exp(-12 * dt))

    // Build active colliders including solid uncarried crates and dynamic world colliders
    const crateColliders: Collider[] = []
    for (const d of draggables) {
      if (d.id === carriedCrateId) continue
      const p = cratePosRef.current[d.id] ?? cratePositions[d.id] ?? { x: d.x, z: d.z }
      crateColliders.push({
        id: `crate-${d.id}`,
        x: p.x,
        z: p.z,
        w: d.size,
        d: d.size,
        h: d.height,
      })
    }

    const baseObstacles = extraColliders.length ? [...colliders, ...extraColliders] : colliders
    const staticObstacles = doorOpen || !sealedDoorCollider ? baseObstacles : [...baseObstacles, sealedDoorCollider]
    const activeColliders = crateColliders.length ? [...staticObstacles, ...crateColliders] : staticObstacles
    const prevPlayerX = camera.position.x
    const prevPlayerZ = camera.position.z
    const nextXZ = resolveHorizontalMove(
      prevPlayerX,
      prevPlayerZ,
      velocity.current.x * dt,
      velocity.current.z * dt,
      feetY.current,
      bounds,
      activeColliders,
      platforms,
      doorOpen,
    )
    camera.position.x = nextXZ.x
    camera.position.z = nextXZ.z

    if (pushingTrolleyRef.current) {
      const moveDx = nextXZ.x - prevPlayerX
      const moveDz = nextXZ.z - prevPlayerZ
      if (Math.hypot(moveDx, moveDz) > 0.0005) {
        onPushTrolley?.(moveDx, moveDz, yaw.current)
        audio.playTrolleyRoll()
      }
    }

    if ((k[b.jump] || pendingJump.current) && grounded.current && !crouching) {
      vy.current = 6.35
      grounded.current = false
      keys.current[b.jump] = false
      pendingJump.current = false
    } else {
      pendingJump.current = false
    }

    const prevFeet = feetY.current
    vy.current -= 17 * dt
    feetY.current += vy.current * dt
    const floor = resolveFloorHeight(camera.position.x, camera.position.z, prevFeet, vy.current, activeColliders, platforms)
    if (feetY.current <= floor) {
      feetY.current = floor
      vy.current = 0
      grounded.current = true
    } else {
      grounded.current = false
    }
    camera.position.y = feetY.current + eyeHeight.current
    camera.rotation.order = 'YXZ'
    camera.rotation.set(pitch.current, yaw.current, 0)
    audio.updateListener([camera.position.x, camera.position.y, camera.position.z], yaw.current)

    // Smoothly carry & collide active crate in front of the player
    const carriedDef = carriedCrateId ? draggables.find((d) => d.id === carriedCrateId) ?? null : null
    if (carriedDef) {
      const fwdX = -Math.sin(yaw.current)
      const fwdZ = -Math.cos(yaw.current)
      const curPos = cratePosRef.current[carriedDef.id] ?? cratePositions[carriedDef.id] ?? { x: carriedDef.x, z: carriedDef.z }
      const desiredX = camera.position.x + fwdX * CRATE_HOLD_DIST
      const desiredZ = camera.position.z + fwdZ * CRATE_HOLD_DIST
      const blendCrate = 1 - Math.exp(-16 * dt)
      const stepTargetX = THREE.MathUtils.lerp(curPos.x, desiredX, blendCrate)
      const stepTargetZ = THREE.MathUtils.lerp(curPos.z, desiredZ, blendCrate)
      const otherCrates: Collider[] = []
      for (const d of draggables) {
        if (d.id === carriedDef.id) continue
        const op = cratePosRef.current[d.id] ?? cratePositions[d.id] ?? { x: d.x, z: d.z }
        otherCrates.push({ id: `crate-${d.id}`, x: op.x, z: op.z, w: d.size, d: d.size, h: d.height })
      }
      const resolved = resolveCratePosition(
        curPos.x,
        curPos.z,
        stepTargetX,
        stepTargetZ,
        carriedDef.size * 0.5,
        bounds,
        otherCrates.length ? [...staticObstacles, ...otherCrates] : staticObstacles,
        platforms,
      )
      const moved = Math.hypot(resolved.x - curPos.x, resolved.z - curPos.z)
      cratePosRef.current[carriedDef.id] = resolved
      if (moved > 0.008) {
        audio.playCrateSlide(true)
      }
      crateSyncTimer.current += dt
      if (crateSyncTimer.current >= CRATE_SYNC_INTERVAL && moved > 0.002) {
        crateSyncTimer.current = 0
        onCrateMove?.(carriedDef.id, resolved.x, resolved.z)
      }
    }

    if (interactTimer.current > 0) {
      interactTimer.current -= dt
      if (interactTimer.current <= 0) onInteracting(false)
    }

    // Nearby prompt + E-interact handling (separate from R replay, latched so fast taps never drop!)
    let nearbyPrompt: string | null = null
    let pressedInteract = false
    const nearKeypad = !carriedDef
      ? keypads.find(
          (kp) =>
            !keypadStates[kp.id] &&
            Math.hypot(camera.position.x - kp.x, camera.position.z - kp.z) <= kp.radius &&
            Math.abs(feetY.current - (kp.y && kp.y > 2.2 ? kp.y - 1.25 : 0)) < 1.35,
        )
      : undefined
    const nearRotator = !carriedDef
      ? rotators.find(
          (rot) =>
            Math.hypot(camera.position.x - rot.x, camera.position.z - rot.z) <= rot.radius &&
            Math.abs(feetY.current - (rot.feetY ?? 0)) < 1.2,
        )
      : undefined
    const nearSwitch = !carriedDef && !pushingTrolleyRef.current
      ? mechanisms.find(
          (m) =>
            m.kind === 'switch' &&
            !switchStates[m.id] &&
            Math.hypot(camera.position.x - m.x, camera.position.z - m.z) < Math.max(m.radius, 1.05) &&
            Math.abs(feetY.current - (m.feetY ?? 0)) < 1.2,
        )
      : undefined
    const nearInteractable = !carriedDef && !pushingTrolleyRef.current
      ? interactables.find(
          (it) =>
            Math.hypot(camera.position.x - it.x, camera.position.z - it.z) <= it.radius &&
            Math.abs(feetY.current - (it.feetY ?? 0)) < 1.35,
        )
      : undefined
    const nearCrate = !carriedDef && !pushingTrolleyRef.current && Math.abs(feetY.current) < 0.75
      ? draggables.find((d) => {
          const cp = cratePosRef.current[d.id] ?? cratePositions[d.id] ?? { x: d.x, z: d.z }
          return Math.hypot(camera.position.x - cp.x, camera.position.z - cp.z) <= CRATE_GRAB_RADIUS
        })
      : undefined
    const nearClue = !carriedDef && !pushingTrolleyRef.current
      ? clues.find((c) => Math.hypot(camera.position.x - c.x, camera.position.z - c.z) < c.radius)
      : undefined

    // Process active hold-release interactable before new tap prompts
    const curHold = holdRef.current
    if (curHold) {
      const dist = Math.hypot(camera.position.x - curHold.def.x, camera.position.z - curHold.def.z)
      const heldFor = elapsed.current - curHold.startedAt
      const reqHold = curHold.def.holdDuration ?? 0
      const stillHolding = !!k[b.interact] && dist <= curHold.def.radius + 0.45

      if (stillHolding) {
        if (!curHold.notified && reqHold > 0 && heldFor >= reqHold) {
          curHold.notified = true
          const duration = heldFor
          if (curHold.def.recordable) {
            const ev: EchoEvent = { targetId: curHold.def.id, t: curHold.relStart, action: 'hold', duration }
            activeRec.recordEvent(ev)
            onRecordEvent?.(ev)
          }
          onInteractObject?.(curHold.def, duration)
        }
        const pct = reqHold > 0 ? Math.min(100, Math.round((heldFor / reqHold) * 100)) : 100
        nearbyPrompt = curHold.notified
          ? `[Holding] ${curHold.def.label} — Complete`
          : `[Hold E] ${curHold.def.label} (${pct}%)`
      } else {
        if (!curHold.notified && heldFor >= 0.08) {
          if (curHold.def.recordable) {
            const ev: EchoEvent = { targetId: curHold.def.id, t: curHold.relStart, action: 'hold', duration: heldFor }
            activeRec.recordEvent(ev)
            onRecordEvent?.(ev)
          }
          onInteractObject?.(curHold.def, heldFor)
        }
        holdRef.current = null
      }
    } else if (pushingTrolleyRef.current) {
      nearbyPrompt = '[E] Release Trolley'
    } else if (carriedDef) {
      nearbyPrompt = `[E] Drop ${carriedDef.label}`
    } else if (nearKeypad) {
      nearbyPrompt = `[E] Enter Code — ${nearKeypad.label}`
    } else if (nearRotator) {
      const curStep = (((rotatorStates[nearRotator.id] ?? nearRotator.initialStep) % 4) + 4) % 4
      nearbyPrompt = `[E] Rotate ${nearRotator.label} (${curStep}/4)`
    } else if (nearSwitch) {
      nearbyPrompt = `[E] ${nearSwitch.label}`
    } else if (nearInteractable) {
      if (nearInteractable.holdDuration && nearInteractable.holdDuration > 0) {
        nearbyPrompt = `[Hold E] ${nearInteractable.label}`
      } else if (nearInteractable.kind === 'trolley') {
        nearbyPrompt = `[E] Push ${nearInteractable.label}`
      } else {
        nearbyPrompt = `[E] ${nearInteractable.label}`
      }
    } else if (nearCrate) {
      nearbyPrompt = `[E] Pick up ${nearCrate.label}`
    } else if (nearClue) {
      nearbyPrompt = `[E] Inspect: ${nearClue.title}`
    }

    if (pendingInteract.current) {
      pendingInteract.current = false
      pressedInteract = true
      interactTimer.current = 0.85
      onInteracting(true)
      if (pushingTrolleyRef.current) {
        pushingTrolleyRef.current = false
        onTrolleyActive?.(false)
        keys.current[b.interact] = false
      } else if (carriedDef) {
        const finalPos = cratePosRef.current[carriedDef.id] ?? cratePositions[carriedDef.id] ?? { x: carriedDef.x, z: carriedDef.z }
        const distPlayer = Math.hypot(finalPos.x - camera.position.x, finalPos.z - camera.position.z)
        let dropX = finalPos.x
        let dropZ = finalPos.z
        if (distPlayer < PLAYER_RADIUS + carriedDef.size * 0.5 && distPlayer > 0.001) {
          const push = PLAYER_RADIUS + carriedDef.size * 0.5 - distPlayer + 0.02
          const nx = clamp(dropX + ((dropX - camera.position.x) / distPlayer) * push, bounds.minX + carriedDef.size * 0.5 + 0.04, bounds.maxX - carriedDef.size * 0.5 - 0.04)
          const nz = clamp(dropZ + ((dropZ - camera.position.z) / distPlayer) * push, bounds.minZ + carriedDef.size * 0.5 + 0.04, bounds.maxZ - carriedDef.size * 0.5 - 0.04)
          if (!staticObstacles.some((o) => o.h > 0.08 && overlapsAABB(nx, nz, o.x, o.z, o.w, o.d, carriedDef.size * 0.5))) {
            dropX = nx
            dropZ = nz
          }
        }
        cratePosRef.current[carriedDef.id] = { x: dropX, z: dropZ }
        onCrateMove?.(carriedDef.id, dropX, dropZ)
        audio.playCrateGrab(false)
        onToggleCarry?.(null)
        keys.current[b.interact] = false
      } else if (nearKeypad) {
        audio.playKeypadBeep(880)
        onOpenKeypad?.(nearKeypad)
        keys.current[b.interact] = false
      } else if (nearRotator) {
        audio.playValveTurn()
        onRotateDial?.(nearRotator)
        keys.current[b.interact] = false
      } else if (nearSwitch) {
        onSwitchToggle(nearSwitch.id)
        keys.current[b.interact] = false
      } else if (nearInteractable) {
        if (nearInteractable.holdDuration && nearInteractable.holdDuration > 0) {
          holdRef.current = {
            def: nearInteractable,
            startedAt: elapsed.current,
            relStart: activeRec.getRelativeTime(elapsed.current),
            notified: false,
          }
        } else if (nearInteractable.kind === 'trolley') {
          pushingTrolleyRef.current = true
          onTrolleyActive?.(true)
          onInteractObject?.(nearInteractable, 0)
          keys.current[b.interact] = false
        } else {
          if (nearInteractable.recordable) {
            const ev: EchoEvent = {
              targetId: nearInteractable.id,
              t: activeRec.getRelativeTime(elapsed.current),
              action: 'interact',
              duration: 0,
            }
            activeRec.recordEvent(ev)
            onRecordEvent?.(ev)
          }
          onInteractObject?.(nearInteractable, 0)
          keys.current[b.interact] = false
        }
      } else if (nearCrate) {
        audio.playCrateGrab(true)
        onToggleCarry?.(nearCrate.id)
        keys.current[b.interact] = false
      } else if (nearClue) {
        audio.playMechanical('clue')
        onClueInteract(nearClue)
        keys.current[b.interact] = false
      } else {
        keys.current[b.interact] = false
      }
    }

    promptTick.current += dt
    if (promptTick.current > 0.14) {
      promptTick.current = 0
      onNearbyPrompt(nearbyPrompt)
    }

    // Record player movement sample (20 Hz)
    const run = activeRec.tick(dt, elapsed.current, (t) => ({
      t,
      x: camera.position.x,
      y: camera.position.y,
      feetY: feetY.current,
      z: camera.position.z,
      yaw: yaw.current,
      pitch: pitch.current,
      crouching,
      jumping: !grounded.current,
      interacting: pressedInteract || interactTimer.current > 0 || holdRef.current !== null,
    }))
    if (run) onRunSample(run)

    // Update minimap smoothly
    mapTick.current += dt
    if (mapTick.current > 0.12) {
      mapTick.current = 0
      onMapPosition({ x: camera.position.x, z: camera.position.z })
    }

    // Replay Echo trace + subtle delayed afterimage ghost (avoid 60fps null setState spam!)
    let echoPose: Pose | null = null
    if (echoRef.current.length > 1) {
      echoTime.current += dt
      echoPose = sampleRunAt(echoRef.current, echoTime.current)
      prevEchoWasNull.current = false
      onEchoPose(echoPose)
      const trailDelay = chapter >= 5 ? 0.34 : 0.22
      const trail = echoTime.current > trailDelay && chapter >= 2
        ? sampleRunAt(echoRef.current, echoTime.current - trailDelay)
        : null
      if (trail) {
        prevTrailWasNull.current = false
        onEchoTrailPose(trail)
      } else if (!prevTrailWasNull.current) {
        prevTrailWasNull.current = true
        onEchoTrailPose(null)
      }
      if (isRunFinished(echoRef.current, echoTime.current) && !echoFinishedSent.current) {
        echoFinishedSent.current = true
        onEchoStatus('finished')
      }
    } else {
      if (!prevEchoWasNull.current) {
        prevEchoWasNull.current = true
        onEchoPose(null)
      }
      if (!prevTrailWasNull.current) {
        prevTrailWasNull.current = true
        onEchoTrailPose(null)
      }
    }

    // Evaluate active plates/anchors/tape stations from player & Echo positions
    const activeIds: string[] = []
    for (const m of mechanisms) {
      if (m.kind === 'switch') continue
      const pDist = Math.hypot(camera.position.x - m.x, camera.position.z - m.z)
      const eDist = echoPose ? Math.hypot(echoPose.x - m.x, echoPose.z - m.z) : 99
      const playerOn = !m.requiresEcho && pDist < m.radius
      const echoOn = eDist < m.radius
      if (echoOn || playerOn) activeIds.push(m.id)
    }
    const key = activeIds.slice().sort().join(',')
    if (key !== prevActiveMechKey.current) {
      prevActiveMechKey.current = key
      onActiveMechanisms(activeIds, Array.from(playerSwitchSet.current))
    }

    // Strict far-wall spatial voice triggers (each plays once per chapter entry)
    for (const vt of voiceTriggers) {
      if (voiceFired.current.has(vt.id)) continue
      if (Math.hypot(camera.position.x - vt.zone.x, camera.position.z - vt.zone.z) <= vt.zone.radius) {
        voiceFired.current.add(vt.id)
        if (vt.playMusicCue) audio.playMusicCue(chapter >= 5 ? 'warm' : 'discovery')
        audio.playSpatialVoice(vt.lines, vt.pos, Boolean(vt.occluded), (line) => onVoiceLine(line, vt.playMusicCue))
      }
    }

    // Chapter exit trigger once sealed door opens
    if (doorOpen && !exitFired.current && camera.position.z < exitZ) {
      exitFired.current = true
      onExitChapter()
    }
  })

  return null
}
