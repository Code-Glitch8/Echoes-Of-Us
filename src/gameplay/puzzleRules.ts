import type { ChapterId, EchoFootstep, SurfaceType } from '../data/types'
import type { CounterweightRailConfig, TrolleyConfig } from '../data/chapters'

/* -------------------------------------------------------------------------- */
/* Canonical multi-stage puzzle constants for all 8 levels                    */
/* -------------------------------------------------------------------------- */

/** Level 1 — THE WARD: Optical beam & shadow sequence */
export const L1_MIRROR_TARGETS = {
  mirrorA: 2 as const,
  mirrorB: 1 as const,
}
export const L1_SHUTTER_TARGET = 3 as const

/** Level 2 — THE SERVICE CORRIDOR: Fuses, spring doors & trolley dock */
// Single source of truth for DOOR-A, DOOR-B, LIGHT fuse ratings (matches #25 spec).
export const L2_TARGET_FUSES: readonly [string, string, string] = ['15A', '20A', '10A'] as const
export const L2_HOLD_DURATION = 1.5
export const L2_LATCH_WINDOW = 6.0

/** Level 3 — THE SERVICE SPINE: Dual winches + counterweight balance */
export const L3_TARGET_SLED_INDEX = 1 as const // Middle (0.0m)

/** Level 4 — THE ARCHIVE: Footstep rhythm tracks + patch bay + waveforms */
export const L4_MIN_FOOTSTEPS = 3
export const L4_STATION_SURFACES: Record<'A' | 'B' | 'C', SurfaceType> = {
  A: 'metal',
  B: 'wood',
  C: 'tile',
}
export const L4_TARGET_PATCH: Record<'A' | 'B' | 'C', string> = {
  A: '2',
  B: '3',
  C: '1',
}
export const L4_TARGET_OFFSETS: readonly [number, number, number] = [0.4, -0.6, 0.8] as const
export const L4_WAVEFORM_TOLERANCE = 0.25

/** Level 5 — THE WAITING ROOM: Phase receivers + surveillance frames */
export const L5_RECEIVER_PHASES: Record<'l5-recv-a' | 'l5-recv-b' | 'l5-recv-c', 'stable' | 'phased'> = {
  'l5-recv-a': 'stable',
  'l5-recv-b': 'phased',
  'l5-recv-c': 'stable',
}
export const L5_TARGET_ORDER: readonly [number, number, number] = [2, 0, 1] as const

/** Level 6 — THE FAMILIAR PLACE: 3-Echo home memories + photo board */
export const L6_TARGET_SLIDES: readonly [number, number, number] = [0, 1, 2] as const
export const L6_TARGET_ROTATIONS: readonly [number, number, number] = [0, 0, 0] as const

export const PHOTO_SLIDE_INDEX = {
  left: 0,
  center: 1,
  right: 2,
} as const

/** Level 7 — THE OBSERVATION WING: Rotating architectural partitions */
export const L7_TARGET_PANELS: readonly [0 | 1, 0 | 1, 0 | 1] = [1, 1, 1] as const

/** Preserved legacy constants (still referenced by older tests/UI helpers) */
export const CH3_RELAY_SEQUENCE = [2, 4, 1, 3] as const

export const CHAPTER_KEYPAD_CODES: Record<ChapterId, string> = {
  1: '1842',
  2: '0429',
  3: '1831',
  4: '2413',
  5: '0642',
  6: '1998',
  7: '0312',
  8: '1842',
}

export const CHAPTER_TIMERS: Partial<Record<ChapterId, number>> = {
  2: L2_LATCH_WINDOW,
  5: 14,
  6: 15,
}

/* -------------------------------------------------------------------------- */
/* Pure helper evaluators per level                                           */
/* -------------------------------------------------------------------------- */

export function wrapAngleDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2)
  if (d > Math.PI) d -= Math.PI * 2
  if (d < -Math.PI) d += Math.PI * 2
  return Math.abs(d)
}

/** Level 1 helpers */
export function isL1BeamAligned(
  powerOn: boolean,
  mirrorAStep: number,
  mirrorBStep: number,
): boolean {
  return (
    powerOn &&
    mirrorAStep === L1_MIRROR_TARGETS.mirrorA &&
    mirrorBStep === L1_MIRROR_TARGETS.mirrorB
  )
}

/** Enforces strict A(0) -> B(1) -> C(2) gate capture while projector beam is aligned. */
export function advanceShadowSequence(
  currentProgress: 0 | 1 | 2 | 3,
  gateOrder: 0 | 1 | 2,
  beamAligned: boolean,
): 0 | 1 | 2 | 3 {
  if (!beamAligned || currentProgress >= 3) return currentProgress
  if (gateOrder === currentProgress) {
    return (currentProgress + 1) as 0 | 1 | 2 | 3
  }
  return currentProgress
}

export function isL1Complete(params: {
  powerOn: boolean
  mirrorAStep: number
  mirrorBStep: number
  shadowStage: number
  shutterStep: number
}): boolean {
  return (
    isL1BeamAligned(params.powerOn, params.mirrorAStep, params.mirrorBStep) &&
    params.shadowStage >= 3 &&
    params.shutterStep === L1_SHUTTER_TARGET
  )
}

/** Level 2 helpers */
export function isL2FusesSolved(slots: readonly (string | null)[]): boolean {
  return (
    slots.length >= 3 &&
    slots[0] === L2_TARGET_FUSES[0] &&
    slots[1] === L2_TARGET_FUSES[1] &&
    slots[2] === L2_TARGET_FUSES[2]
  )
}

export function isL2TrolleyDocked(
  trolley: { x: number; z: number; yaw: number },
  config: Pick<TrolleyConfig, 'dockX' | 'dockZ' | 'dockRadius' | 'dockTargetYaw' | 'dockYawTolerance'>,
): boolean {
  const dist = Math.hypot(trolley.x - config.dockX, trolley.z - config.dockZ)
  if (dist > config.dockRadius) return false
  return wrapAngleDiff(trolley.yaw, config.dockTargetYaw) <= config.dockYawTolerance
}

export function isL2Complete(params: {
  fusesSolved: boolean
  trolleyDocked: boolean
  exitPanelActivated: boolean
}): boolean {
  return params.fusesSolved && params.trolleyDocked && params.exitPanelActivated
}

/** Level 3 helpers */
export function isL3WinchesActive(params: {
  westBrakeReleased: boolean
  westWinchActive: boolean
  eastLockReleased: boolean
  eastWinchActive: boolean
}): boolean {
  return (
    params.westBrakeReleased &&
    params.westWinchActive &&
    params.eastLockReleased &&
    params.eastWinchActive
  )
}

export function isL3CounterweightBalanced(
  sledIndex: number,
  sledX?: number,
  config?: Pick<CounterweightRailConfig, 'lockPositions' | 'targetIndex' | 'snapRadius'>,
): boolean {
  if (sledIndex === L3_TARGET_SLED_INDEX) return true
  if (sledX !== undefined && config) {
    const targetX = config.lockPositions[config.targetIndex]
    return Math.abs(sledX - targetX) <= config.snapRadius
  }
  return false
}

export function isL3Complete(params: {
  winchesSynced: boolean
  counterweightBalanced: boolean
  liftRaised: boolean
  exitLeverPulled: boolean
}): boolean {
  return (
    params.winchesSynced &&
    params.counterweightBalanced &&
    params.liftRaised &&
    params.exitLeverPulled
  )
}

/** Level 4 helpers */
export function countTrackFootstepsOnSurface(
  footsteps: readonly EchoFootstep[],
  surface: SurfaceType,
): number {
  let count = 0
  for (const step of footsteps) {
    if (step.surface === surface) count++
  }
  return count
}

export function isL4TracksComplete(counts: { A: number; B: number; C: number }): boolean {
  return (
    counts.A >= L4_MIN_FOOTSTEPS &&
    counts.B >= L4_MIN_FOOTSTEPS &&
    counts.C >= L4_MIN_FOOTSTEPS
  )
}

export function isL4PatchSolved(connections: Record<string, string | null>): boolean {
  return (
    connections.A === L4_TARGET_PATCH.A &&
    connections.B === L4_TARGET_PATCH.B &&
    connections.C === L4_TARGET_PATCH.C
  )
}

export function isL4WaveformsAligned(offsets: readonly [number, number, number]): boolean {
  return (
    Math.abs(offsets[0] - L4_TARGET_OFFSETS[0]) <= L4_WAVEFORM_TOLERANCE &&
    Math.abs(offsets[1] - L4_TARGET_OFFSETS[1]) <= L4_WAVEFORM_TOLERANCE &&
    Math.abs(offsets[2] - L4_TARGET_OFFSETS[2]) <= L4_WAVEFORM_TOLERANCE
  )
}

export function isL4Complete(params: {
  tracksComplete: boolean
  patchSolved: boolean
  waveformsAligned: boolean
  tapePlayed: boolean
}): boolean {
  return (
    params.tracksComplete &&
    params.patchSolved &&
    params.waveformsAligned &&
    params.tapePlayed
  )
}

/** Level 5 helpers */
export function isL5ReceiversSolved(receivers: { a: boolean; b: boolean; c: boolean }): boolean {
  return receivers.a && receivers.b && receivers.c
}

export function isL5OrderSolved(order: readonly number[]): boolean {
  return (
    order.length >= 3 &&
    order[0] === L5_TARGET_ORDER[0] &&
    order[1] === L5_TARGET_ORDER[1] &&
    order[2] === L5_TARGET_ORDER[2]
  )
}

export function isL5Complete(params: {
  receiversSolved: boolean
  orderSolved: boolean
}): boolean {
  return params.receiversSolved && params.orderSolved
}

/** Level 6 helpers */
export function isL6MemoriesSolved(params: {
  curtainOpen: boolean
  lampOn: boolean
  timerRung: boolean
}): boolean {
  return params.curtainOpen && params.lampOn && params.timerRung
}

export function isL6PhotoSolved(
  slides: readonly [number, number, number],
  rotations: readonly [number, number, number],
): boolean {
  return (
    slides[0] === L6_TARGET_SLIDES[0] &&
    slides[1] === L6_TARGET_SLIDES[1] &&
    slides[2] === L6_TARGET_SLIDES[2] &&
    ((rotations[0] % 360) + 360) % 360 === L6_TARGET_ROTATIONS[0] &&
    ((rotations[1] % 360) + 360) % 360 === L6_TARGET_ROTATIONS[1] &&
    ((rotations[2] % 360) + 360) % 360 === L6_TARGET_ROTATIONS[2]
  )
}

export function isL6Complete(params: {
  memoriesSynced: boolean
  photoSolved: boolean
}): boolean {
  return params.memoriesSynced && params.photoSolved
}

/** Level 7 helpers */
export function isL7PathAligned(panelStates: readonly [0 | 1, 0 | 1, 0 | 1]): boolean {
  return (
    panelStates[0] === L7_TARGET_PANELS[0] &&
    panelStates[1] === L7_TARGET_PANELS[1] &&
    panelStates[2] === L7_TARGET_PANELS[2]
  )
}

export function isL7Complete(params: {
  westReleased: boolean
  eastReleased: boolean
  panelStates: readonly [0 | 1, 0 | 1, 0 | 1]
  mapConfirmed: boolean
  finalLockOpened: boolean
}): boolean {
  return (
    params.westReleased &&
    params.eastReleased &&
    isL7PathAligned(params.panelStates) &&
    params.mapConfirmed &&
    params.finalLockOpened
  )
}

/** Level 8 helpers */
export function isL8SyncSolved(params: {
  monitorDone: boolean
  curtainOpen: boolean
  chairHeld: boolean
}): boolean {
  return params.monitorDone && params.curtainOpen && params.chairHeld
}

export function isL8Complete(params: {
  syncSolved: boolean
  bedsideActivated: boolean
}): boolean {
  return params.syncSolved && params.bedsideActivated
}

/* -------------------------------------------------------------------------- */
/* Legacy compatibility evaluator (keeps Wave 1 App.tsx compiling until swap) */
/* -------------------------------------------------------------------------- */

export type PuzzleStateInput = {
  chapter: ChapterId
  activeIds: string[]
  switches: Record<string, boolean>
  sequenceStep: number
  hasEcho: boolean
  timerActive: boolean
  crateStates: Record<string, boolean>
  keypadStates: Record<string, boolean>
  rotatorStates: Record<string, number>
}

export function isCh6ReadyForFinale(
  input: Pick<PuzzleStateInput, 'crateStates' | 'keypadStates' | 'rotatorStates'>,
): boolean {
  return (
    Boolean(input.crateStates['c6-crate-1'] ?? input.crateStates['l8-monitor']) &&
    Boolean(input.keypadStates['c6-keypad'] ?? input.keypadStates['l8-curtain']) &&
    (input.rotatorStates['c6-valve-top'] === 2 || input.rotatorStates['l8-chair'] === 1)
  )
}

export function evaluateChapterPuzzle(s: PuzzleStateInput): boolean {
  const { chapter, activeIds, switches, hasEcho, rotatorStates } = s
  switch (chapter) {
    case 1:
      return isL1Complete({
        powerOn: Boolean(switches['l1-power']),
        mirrorAStep: rotatorStates['l1-mirror-a'] ?? 0,
        mirrorBStep: rotatorStates['l1-mirror-b'] ?? 0,
        shadowStage: s.sequenceStep,
        shutterStep: rotatorStates['l1-shutter'] ?? 0,
      })
    case 2:
      return isL2Complete({
        fusesSolved: Boolean(switches['l2-fuses-solved']),
        trolleyDocked: Boolean(s.crateStates['l2-trolley']),
        exitPanelActivated: Boolean(switches['l2-exit-panel']),
      })
    case 3:
      return isL3Complete({
        winchesSynced: Boolean(switches['l3-west-winch'] && switches['l3-east-winch']),
        counterweightBalanced: Boolean(switches['l3-counterweight-balanced']),
        liftRaised: Boolean(switches['l3-main-brake']),
        exitLeverPulled: Boolean(switches['l3-exit-lever']),
      })
    case 4:
      return isL4Complete({
        tracksComplete: Boolean(switches['l4-tracks-complete']),
        patchSolved: Boolean(switches['l4-patch-solved']),
        waveformsAligned: Boolean(switches['l4-waveforms-aligned']),
        tapePlayed: Boolean(switches['l4-tape-deck']),
      })
    case 5:
      return isL5Complete({
        receiversSolved: isL5ReceiversSolved({
          a: activeIds.includes('l5-recv-a') || Boolean(switches['l5-recv-a']),
          b: activeIds.includes('l5-recv-b') || Boolean(switches['l5-recv-b']),
          c: activeIds.includes('l5-recv-c') || Boolean(switches['l5-recv-c']),
        }),
        orderSolved: Boolean(switches['l5-order-solved']),
      })
    case 6:
      return isL6Complete({
        memoriesSynced: isL6MemoriesSolved({
          curtainOpen: Boolean(switches['l6-curtain']),
          lampOn: Boolean(switches['l6-lamp']),
          timerRung: Boolean(switches['l6-timer']),
        }),
        photoSolved: Boolean(switches['l6-photo-solved']),
      })
    case 7:
      return isL7Complete({
        westReleased: Boolean(switches['l7-west-release']),
        eastReleased: Boolean(switches['l7-east-release']),
        panelStates: [
          (rotatorStates['l7-panel-a'] ?? 0) === 1 ? 1 : 0,
          (rotatorStates['l7-panel-b'] ?? 0) === 1 ? 1 : 0,
          (rotatorStates['l7-panel-c'] ?? 0) === 1 ? 1 : 0,
        ],
        mapConfirmed: Boolean(switches['l7-map-console']),
        finalLockOpened: Boolean(switches['l7-final-lock']),
      })
    case 8:
      return (
        isL8Complete({
          syncSolved: isL8SyncSolved({
            monitorDone: Boolean(switches['l8-monitor']) || hasEcho,
            curtainOpen: Boolean(switches['l8-curtain']),
            chairHeld: Boolean(switches['l8-chair']) || activeIds.includes('l8-chair'),
          }),
          bedsideActivated: Boolean(switches['l8-bedside-final']),
        })
      )
    default:
      return false
  }
}
