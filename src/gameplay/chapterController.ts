import {
  CHAPTER_CONFIGS,
  getLevel7PartitionColliders,
} from '../data/chapters'
import type {
  ChapterId,
  Collider,
  EchoEvent,
  EchoFootstep,
  EchoTrackId,
  InteractableDef,
  Pose,
} from '../data/types'
import type { SurveillanceFrame, ObservationConfigId } from '../ui/PanelModals'
import type {
  ChapterRuntimeState,
  Level1State,
  Level2State,
  Level3State,
  Level4State,
  Level5State,
  Level6State,
  Level7State,
  Level8State,
} from './levelState'
import {
  L1_SHUTTER_TARGET,
  L2_LATCH_WINDOW,
  L4_MIN_FOOTSTEPS,
  L4_STATION_SURFACES,
  L4_TARGET_OFFSETS,
  L4_TARGET_PATCH,
  L4_WAVEFORM_TOLERANCE,
  L5_TARGET_ORDER,
  advanceShadowSequence,
  isL1BeamAligned,
  isL2FusesSolved,
  isL2TrolleyDocked,
  isL3CounterweightBalanced,
  isL3WinchesActive,
  isL4PatchSolved,
  isL4TracksComplete,
  isL4WaveformsAligned,
  isL5OrderSolved,
  isL6MemoriesSolved,
  isL6PhotoSolved,
  isL7PathAligned,
  isL8SyncSolved,
} from './puzzleRules'

export type ModalKind =
  | null
  | 'fuse'
  | 'patch'
  | 'surveillance'
  | 'photo'
  | 'obs-map'

export type ControllerSoundCue =
  | { kind: 'projector'; on: boolean }
  | { kind: 'mirror' }
  | { kind: 'shutter' }
  | { kind: 'doorRelease' }
  | { kind: 'doorCloser' }
  | { kind: 'fuseInsert' }
  | { kind: 'winchCrank' }
  | { kind: 'chainTighten' }
  | { kind: 'brakeClunk' }
  | { kind: 'liftMove' }
  | { kind: 'tapeStart' }
  | { kind: 'tapeComplete' }
  | { kind: 'patchPlug' }
  | { kind: 'waveformLock' }
  | { kind: 'phaseShift'; toPhased: boolean }
  | { kind: 'curtainSlide' }
  | { kind: 'lampClick' }
  | { kind: 'timerTick' }
  | { kind: 'timerRing' }
  | { kind: 'partitionSlide' }
  | { kind: 'mechanical'; name: 'switch' | 'plateDown' | 'doorOpen' | 'clue' }
  | { kind: 'error' }

export type InteractionResult = {
  state: ChapterRuntimeState
  openModal?: ModalKind
  objective?: string
  startTimer?: boolean
  triggerFinale?: boolean
  partitionChanged?: boolean
  sounds: ControllerSoundCue[]
}

export const L5_SURVEILLANCE_FRAMES: SurveillanceFrame[] = [
  { id: '0', timestamp: '18:38', symbol: 'clock', caption: 'Visitor clock skips a beat' },
  { id: '1', timestamp: '18:42', symbol: 'door', caption: 'Ward 04 bulkhead unlatches' },
  { id: '2', timestamp: '18:35', symbol: 'light', caption: 'Fluorescent bank surges' },
]

export const L5_INITIAL_ORDER: [number, number, number] = [0, 1, 2]

export const L2_FUSE_SCHEMATIC =
  'SCHEMATIC: DOOR-A [15A] · DOOR-B [20A] · LIGHT [10A]. Match load before closing the relay.'

export const L4_PATCH_HINT =
  'LOG: West Metal → CH 02 · East Wood → CH 03 · South Tile → CH 01. Align every wave peak to gold.'

export function formatRequiredTracksCount(ch: ChapterId): number {
  return CHAPTER_CONFIGS[ch].echoSlots.length
}

/**
 * Computes dynamic extra colliders for Level 2 (closed spring doors + stationary trolley)
 * and Level 7 (rotating architectural partition walls).
 */
export function buildDynamicColliders(
  chapter: ChapterId,
  state: ChapterRuntimeState,
  doorAOpen: number,
  doorBOpen: number,
  trolleyPos: { x: number; z: number },
  trolleyPushing: boolean,
): Collider[] {
  if (chapter === 2 && state.chapter === 2) {
    const out: Collider[] = []
    const cfg = CHAPTER_CONFIGS[2]
    const doors = cfg.springDoors ?? []
    if (doors[0] && doorAOpen < 0.72) {
      out.push({ id: doors[0].id, x: doors[0].x, z: doors[0].z, w: doors[0].w, d: doors[0].d, h: doors[0].h })
    }
    if (doors[1] && doorBOpen < 0.72) {
      out.push({ id: doors[1].id, x: doors[1].x, z: doors[1].z, w: doors[1].w, d: doors[1].d, h: doors[1].h })
    }
    if (!trolleyPushing && cfg.trolley) {
      out.push({
        id: 'l2-trolley-solid',
        x: trolleyPos.x,
        z: trolleyPos.z,
        w: cfg.trolley.sizeW,
        d: cfg.trolley.sizeD,
        h: cfg.trolley.height,
      })
    }
    return out
  }
  if (chapter === 7 && state.chapter === 7) {
    return getLevel7PartitionColliders(state.panelStates)
  }
  return []
}

/**
 * Keeps moving interactables (Level 2 trolley, Level 3 sled) anchored to their live world coords.
 */
export function buildDynamicInteractables(
  chapter: ChapterId,
  state: ChapterRuntimeState,
  trolleyPos: { x: number; z: number },
): InteractableDef[] {
  const base = CHAPTER_CONFIGS[chapter].interactables
  if (chapter === 2 && state.chapter === 2) {
    return base.map((it) =>
      it.id === 'l2-trolley' ? { ...it, x: trolleyPos.x, z: trolleyPos.z } : it,
    )
  }
  if (chapter === 3 && state.chapter === 3) {
    return base.map((it) =>
      it.id === 'l3-counterweight' ? { ...it, x: state.sledX } : it,
    )
  }
  return base
}

/**
 * Moves Level 2 trolley safely along player delta while blocking against room bounds,
 * wall props, closed spring doors, and the locked north exit bulkhead.
 */
export function resolveTrolleyMove(
  cur: { x: number; z: number; yaw: number },
  dx: number,
  dz: number,
  playerYaw: number,
  doorAOpen: number,
  doorBOpen: number,
  exitOpen: boolean,
): { x: number; z: number; yaw: number; docked: boolean } {
  const cfg = CHAPTER_CONFIGS[2]
  const tCfg = cfg.trolley
  if (!tCfg) return { ...cur, docked: false }

  const halfW = tCfg.sizeW * 0.52
  const halfD = tCfg.sizeD * 0.52
  const minX = cfg.bounds.minX + halfW + 0.08
  const maxX = cfg.bounds.maxX - halfW - 0.08
  const minZ = cfg.bounds.minZ + halfD + 0.08
  const maxZ = cfg.bounds.maxZ - halfD - 0.08

  const obstacles: Collider[] = [...cfg.colliders]
  const doors = cfg.springDoors ?? []
  if (doors[0] && doorAOpen < 0.72) {
    obstacles.push({ id: doors[0].id, x: doors[0].x, z: doors[0].z, w: doors[0].w, d: doors[0].d, h: doors[0].h })
  }
  if (doors[1] && doorBOpen < 0.72) {
    obstacles.push({ id: doors[1].id, x: doors[1].x, z: doors[1].z, w: doors[1].w, d: doors[1].d, h: doors[1].h })
  }
  if (!exitOpen && cfg.sealedDoor) obstacles.push(cfg.sealedDoor)

  const hits = (tx: number, tz: number) =>
    obstacles.some(
      (c) =>
        tx + halfW > c.x - c.w * 0.5 &&
        tx - halfW < c.x + c.w * 0.5 &&
        tz + halfD > c.z - c.d * 0.5 &&
        tz - halfD < c.z + c.d * 0.5,
    )

  let nx = cur.x
  let nz = cur.z
  const candX = Math.max(minX, Math.min(maxX, cur.x + dx))
  if (!hits(candX, nz)) nx = candX
  const candZ = Math.max(minZ, Math.min(maxZ, cur.z + dz))
  if (!hits(nx, candZ)) nz = candZ

  // Align trolley gently with player push direction (0 rad faces North / -Z)
  let dYaw = Math.atan2(Math.sin(playerYaw - cur.yaw), Math.cos(playerYaw - cur.yaw))
  const nyaw = cur.yaw + dYaw * 0.14
  const next = { x: nx, z: nz, yaw: nyaw }
  const docked = isL2TrolleyDocked(next, tCfg)
  return { ...next, docked }
}

/**
 * Handles direct player E-interaction across all 8 levels.
 */
export function handlePlayerInteract(
  state: ChapterRuntimeState,
  def: InteractableDef,
  _duration: number,
  trolleyDocked: boolean,
): InteractionResult {
  const sounds: ControllerSoundCue[] = []

  switch (state.chapter) {
    case 1: {
      const s = state as Level1State
      if (def.id === 'l1-power') {
        const nextPower = !s.powerOn
        sounds.push({ kind: 'mechanical', name: 'switch' }, { kind: 'projector', on: nextPower })
        const next: Level1State = { ...s, powerOn: nextPower }
        const aligned = isL1BeamAligned(next.powerOn, next.mirrorAStep, next.mirrorBStep)
        return {
          state: next,
          sounds,
          objective: nextPower
            ? aligned
              ? 'Beam aligned! Record Echo A passing Shadow Gates A → B → C.'
              : 'Projector powered on. Rotate West & East Mirrors to hit the north receiver.'
            : 'Projector powered off.',
        }
      }
      if (def.id === 'l1-mirror-a') {
        const step = ((s.mirrorAStep + 1) % 4) as 0 | 1 | 2 | 3
        sounds.push({ kind: 'mirror' })
        const next: Level1State = { ...s, mirrorAStep: step }
        const aligned = isL1BeamAligned(next.powerOn, next.mirrorAStep, next.mirrorBStep)
        return {
          state: next,
          sounds,
          objective: aligned
            ? 'Beam aligned! Save a walk with T through Shadow Gates A → B → C and press R.'
            : `West Mirror rotated (${step}/3).`,
        }
      }
      if (def.id === 'l1-mirror-b') {
        const step = ((s.mirrorBStep + 1) % 4) as 0 | 1 | 2 | 3
        sounds.push({ kind: 'mirror' })
        const next: Level1State = { ...s, mirrorBStep: step }
        const aligned = isL1BeamAligned(next.powerOn, next.mirrorAStep, next.mirrorBStep)
        return {
          state: next,
          sounds,
          objective: aligned
            ? 'Beam aligned! Save a walk with T through Shadow Gates A → B → C and press R.'
            : `East Mirror rotated (${step}/3).`,
        }
      }
      if (def.id === 'l1-shutter') {
        const step = ((s.shutterStep + 1) % 4) as 0 | 1 | 2 | 3
        sounds.push({ kind: 'shutter' })
        const next: Level1State = { ...s, shutterStep: step }
        return {
          state: next,
          sounds,
          objective:
            step === L1_SHUTTER_TARGET
              ? s.shadowStage >= 3
                ? 'Shutter sharp! The north memory aligns.'
                : `Optical shutter aligned (${step}/3). Capture Shadow Gates A → B → C with your Echo.`
              : `Optical shutter rotated (${step}/3).`,
        }
      }
      return { state, sounds }
    }

    case 2: {
      const s = state as Level2State
      if (def.id === 'l2-fuse-panel') {
        sounds.push({ kind: 'mechanical', name: 'switch' })
        return { state, openModal: 'fuse', sounds }
      }
      if (def.id === 'l2-release-a') {
        sounds.push({ kind: 'doorRelease' })
        return {
          state: { ...s, doorALatchRemaining: L2_LATCH_WINDOW },
          sounds,
          objective: 'Door A latched open (6.0s). Save this hold to Echo A (T) to pass with the trolley!',
        }
      }
      if (def.id === 'l2-release-b') {
        sounds.push({ kind: 'doorRelease' })
        return {
          state: { ...s, doorBLatchRemaining: L2_LATCH_WINDOW },
          sounds,
          objective: 'Door B latched open (6.0s). Save this hold to Echo A (T) to dock the trolley north!',
        }
      }
      if (def.id === 'l2-trolley') {
        sounds.push({ kind: 'mechanical', name: 'switch' })
        return {
          state,
          sounds,
          objective: 'Pushing supply trolley — guide it north into the Transfer Dock (press E to release).',
        }
      }
      if (def.id === 'l2-exit-panel') {
        if (!isL2FusesSolved(s.fuseSlots)) {
          sounds.push({ kind: 'error' })
          return { state, sounds, objective: 'Exit panel dead — solve the Delivery Bay Fuse Panel first.' }
        }
        if (!s.trolleyDocked && !trolleyDocked) {
          sounds.push({ kind: 'error' })
          return { state, sounds, objective: 'Dock the Rolling Supply Trolley facing north in the Transfer Dock first.' }
        }
        sounds.push({ kind: 'mechanical', name: 'doorOpen' })
        return {
          state: { ...s, trolleyDocked: true, exitPanelActivated: true },
          sounds,
          objective: 'Transfer interlock cleared. Step into the service spine.',
        }
      }
      return { state, sounds }
    }

    case 3: {
      const s = state as Level3State
      if (def.id === 'l3-west-brake') {
        sounds.push({ kind: 'brakeClunk' })
        const next: Level3State = { ...s, westBrakeReleased: true }
        next.winchesSynced = next.winchesSynced || isL3WinchesActive(next)
        return { state: next, sounds, objective: 'West brake released. Save with Echo A (1 + T) before leaving.' }
      }
      if (def.id === 'l3-west-winch') {
        sounds.push({ kind: 'winchCrank' })
        const next: Level3State = { ...s, westWinchActive: true }
        next.winchesSynced = next.winchesSynced || isL3WinchesActive(next)
        return {
          state: next,
          sounds,
          objective: next.winchesSynced
            ? 'Both winches synchronized! Balance the counterweight sled and pull Main Lift Brake.'
            : 'West winch engaged! Hold East Lock & Winch with Echo B (2 + T) and press G.',
        }
      }
      if (def.id === 'l3-east-lock') {
        sounds.push({ kind: 'brakeClunk' })
        const next: Level3State = { ...s, eastLockReleased: true }
        next.winchesSynced = next.winchesSynced || isL3WinchesActive(next)
        return { state: next, sounds, objective: 'East lock released. Save with Echo B (2 + T) before leaving.' }
      }
      if (def.id === 'l3-east-winch') {
        sounds.push({ kind: 'winchCrank' })
        const next: Level3State = { ...s, eastWinchActive: true }
        next.winchesSynced = next.winchesSynced || isL3WinchesActive(next)
        return {
          state: next,
          sounds,
          objective: next.winchesSynced
            ? 'Both winches synchronized! Balance the counterweight sled and pull Main Lift Brake.'
            : 'East winch engaged! Pair with Echo A on the West winch and sync (G).',
        }
      }
      if (def.id === 'l3-counterweight') {
        const rail = CHAPTER_CONFIGS[3].counterweightRail
        const nextIdx = ((s.sledIndex + 1) % 3) as 0 | 1 | 2
        const nextX = rail?.lockPositions[nextIdx] ?? [-3.5, 0, 3.5][nextIdx]
        sounds.push({ kind: 'chainTighten' })
        const balanced = isL3CounterweightBalanced(nextIdx, nextX, rail)
        return {
          state: { ...s, sledIndex: nextIdx, sledX: nextX },
          sounds,
          objective: balanced
            ? 'Counterweight balanced at center mark (BAL)!'
            : `Counterweight sled moved to lock ${nextIdx + 1}/3.`,
        }
      }
      if (def.id === 'l3-main-brake') {
        const rail = CHAPTER_CONFIGS[3].counterweightRail
        if (!s.winchesSynced && !isL3WinchesActive(s)) {
          sounds.push({ kind: 'error' })
          return { state, sounds, objective: 'Winches inactive — engage West (Echo A) and East (Echo B) winches together!' }
        }
        if (!isL3CounterweightBalanced(s.sledIndex, s.sledX, rail)) {
          sounds.push({ kind: 'error' })
          return { state, sounds, objective: 'Load unbalanced — move the Counterweight Sled to the middle lock (BAL).' }
        }
        sounds.push({ kind: 'liftMove' })
        return {
          state: { ...s, winchesSynced: true, liftRaised: true },
          sounds,
          objective: 'Lift rising to the north catwalk! Pull the Catwalk Exit Lever.',
        }
      }
      if (def.id === 'l3-exit-lever') {
        if (!s.liftRaised) {
          sounds.push({ kind: 'error' })
          return { state, sounds, objective: 'Raise the lift cab first via the Main Lift Brake.' }
        }
        sounds.push({ kind: 'mechanical', name: 'doorOpen' })
        return {
          state: { ...s, exitLeverPulled: true },
          sounds,
          objective: 'Catwalk exit unlatched. Continue to the archive.',
        }
      }
      return { state, sounds }
    }

    case 4: {
      const s = state as Level4State
      if (def.id === 'l4-patch-bay') {
        sounds.push({ kind: 'mechanical', name: 'switch' })
        return { state, openModal: 'patch', sounds }
      }
      if (def.id === 'l4-tape-deck') {
        const tracksOk = isL4TracksComplete(s.footstepCounts)
        const patchOk = isL4PatchSolved(s.patchConnections) && isL4WaveformsAligned(s.waveformOffsets)
        if (!tracksOk) {
          sounds.push({ kind: 'error' })
          return {
            state,
            sounds,
            objective: `Need 3 replayed Echo footsteps per surface (Metal ${s.footstepCounts.A}/${L4_MIN_FOOTSTEPS} · Wood ${s.footstepCounts.B}/${L4_MIN_FOOTSTEPS} · Tile ${s.footstepCounts.C}/${L4_MIN_FOOTSTEPS}).`,
          }
        }
        if (!patchOk) {
          sounds.push({ kind: 'error' })
          return { state, sounds, objective: 'Route patch cables and align all three waveforms at the east Patch Bay first.' }
        }
        sounds.push({ kind: 'tapeStart' }, { kind: 'tapeComplete' })
        return {
          state: { ...s, tapePlayed: true },
          sounds,
          objective: 'The missing minute plays cleanly through. Step north to the waiting room.',
        }
      }
      // Stepping/pressing E on an audio station guides the player to record footsteps
      const labelSurface =
        def.id === 'l4-station-a'
          ? 'metal (Track A)'
          : def.id === 'l4-station-b'
            ? 'wood (Track B)'
            : 'tile (Track C)'
      sounds.push({ kind: 'mechanical', name: 'switch' })
      return {
        state,
        sounds,
        objective: `Walk back and forth across ${labelSurface}, save with T, then press R so the mic hears 3+ steps.`,
      }
    }

    case 5: {
      if (def.id === 'l5-light-bank' || def.id === 'l5-surveillance') {
        sounds.push({ kind: 'mechanical', name: 'switch' })
        return { state, openModal: 'surveillance', sounds }
      }
      return { state, sounds }
    }

    case 6: {
      const s = state as Level6State
      if (def.id === 'l6-curtain') {
        sounds.push({ kind: 'curtainSlide' })
        const next: Level6State = { ...s, curtainOpen: true }
        next.memoriesSynced = isL6MemoriesSolved(next)
        return {
          state: next,
          sounds,
          objective: next.memoriesSynced
            ? 'All three apartment memories awake! Assemble the photograph on the dining table.'
            : 'Bedroom curtain drawn — sunlight reveals Fragment 01. Save onto Echo A (1 + T).',
        }
      }
      if (def.id === 'l6-lamp') {
        sounds.push({ kind: 'lampClick' })
        const next: Level6State = { ...s, lampOn: true }
        next.memoriesSynced = isL6MemoriesSolved(next)
        return {
          state: next,
          sounds,
          objective: next.memoriesSynced
            ? 'All three apartment memories awake! Assemble the photograph on the dining table.'
            : 'Floor lamp lit — hallway mirror reveals a mark (Fragment 02). Save onto Echo B (2 + T).',
        }
      }
      if (def.id === 'l6-timer') {
        if (s.timerRung) {
          sounds.push({ kind: 'timerRing' })
          return { state, sounds, objective: 'Kitchen timer already rang — Fragment 03 revealed.' }
        }
        sounds.push({ kind: 'timerTick' })
        return {
          state,
          startTimer: true,
          sounds,
          objective: 'Kitchen timer ticking… Save onto Echo C (3 + T). Wait for the ring!',
        }
      }
      if (def.id === 'l6-photo-board') {
        sounds.push({ kind: 'mechanical', name: 'switch' })
        return { state, openModal: 'photo', sounds }
      }
      return { state, sounds }
    }

    case 7: {
      const s = state as Level7State
      if (def.id === 'l7-west-release') {
        sounds.push({ kind: 'mechanical', name: 'switch' })
        const next: Level7State = { ...s, westReleased: true }
        next.releasesSynced = next.westReleased && next.eastReleased
        return {
          state: next,
          sounds,
          objective: next.releasesSynced
            ? 'Both wing releases cleared! Rotate partitions A, B, C from the central console.'
            : 'West release held — save to Echo A (1 + T), then hold the East release with Echo B.',
        }
      }
      if (def.id === 'l7-east-release') {
        sounds.push({ kind: 'mechanical', name: 'switch' })
        const next: Level7State = { ...s, eastReleased: true }
        next.releasesSynced = next.westReleased && next.eastReleased
        return {
          state: next,
          sounds,
          objective: next.releasesSynced
            ? 'Both wing releases cleared! Rotate partitions A, B, C from the central console.'
            : 'East release held — save to Echo B (2 + T), sync with G.',
        }
      }
      if (def.id === 'l7-console') {
        if (!s.releasesSynced) {
          sounds.push({ kind: 'error' })
          return {
            state,
            sounds,
            objective: 'Hold both West (Echo A) and East (Echo B) wing releases to unlock partition motors.',
          }
        }
        const [a, b, c] = s.panelStates
        const nextPanels: [0 | 1, 0 | 1, 0 | 1] =
          a === 0 ? [1, 0, 0] : b === 0 ? [1, 1, 0] : c === 0 ? [1, 1, 1] : [0, 0, 0]
        sounds.push({ kind: 'partitionSlide' })
        return {
          state: { ...s, panelStates: nextPanels },
          partitionChanged: true,
          sounds,
          objective: isL7PathAligned(nextPanels)
            ? 'Route aligned (Gallery → West → East → North Control)! Confirm at the North Map Console.'
            : `Partition rotated (${nextPanels[0] + nextPanels[1] + nextPanels[2]}/3 open).`,
        }
      }
      if (def.id === 'l7-map-console') {
        sounds.push({ kind: 'mechanical', name: 'switch' })
        return {
          state: { ...s, mapConfirmed: true },
          openModal: 'obs-map',
          sounds,
        }
      }
      if (def.id === 'l7-final-lock') {
        if (!s.releasesSynced || !isL7PathAligned(s.panelStates) || !s.mapConfirmed) {
          sounds.push({ kind: 'error' })
          return {
            state,
            sounds,
            objective: 'Align all 3 wing partitions and confirm the route at the North Control Map Console first.',
          }
        }
        sounds.push({ kind: 'mechanical', name: 'doorOpen' })
        return {
          state: { ...s, finalLockOpened: true },
          sounds,
          objective: 'Observation wing unsealed. Walk north back to Ward 04.',
        }
      }
      return { state, sounds }
    }

    case 8: {
      const s = state as Level8State
      if (def.id === 'l8-monitor') {
        sounds.push({ kind: 'mechanical', name: 'switch' })
        const next: Level8State = { ...s, monitorDone: true }
        next.syncSolved = isL8SyncSolved(next)
        return {
          state: next,
          sounds,
          objective: next.syncSolved
            ? 'All three memories together! Activate the Bedside Hand Control beside the warm chair.'
            : 'Patient monitor synced (Echo A). Open the west curtain & sit in the visitor chair.',
        }
      }
      if (def.id === 'l8-curtain') {
        sounds.push({ kind: 'curtainSlide' })
        const next: Level8State = { ...s, curtainOpen: true }
        next.syncSolved = isL8SyncSolved(next)
        return {
          state: next,
          sounds,
          objective: next.syncSolved
            ? 'All three memories together! Activate the Bedside Hand Control beside the warm chair.'
            : 'Morning curtain drawn (Echo B). Keep monitor & visitor chair in sync.',
        }
      }
      if (def.id === 'l8-chair') {
        sounds.push({ kind: 'mechanical', name: 'plateDown' })
        const next: Level8State = { ...s, chairHeld: true }
        next.syncSolved = isL8SyncSolved(next)
        return {
          state: next,
          sounds,
          objective: next.syncSolved
            ? 'All three memories together! Activate the Bedside Hand Control beside the warm chair.'
            : 'Visitor chair held (Echo C). Sync A, B, and C with G!',
        }
      }
      if (def.id === 'l8-bedside-final') {
        if (!s.syncSolved && !isL8SyncSolved(s)) {
          sounds.push({ kind: 'error' })
          return {
            state,
            sounds,
            objective: 'Echo all three moments first: Monitor (A), Window Curtain (B), and Visitor Chair (C).',
          }
        }
        sounds.push({ kind: 'mechanical', name: 'doorOpen' })
        return {
          state: { ...s, syncSolved: true, bedsideActivated: true },
          triggerFinale: true,
          sounds,
          objective: 'Hold his hand and wake up.',
        }
      }
      return { state, sounds }
    }
  }
}

/**
 * Evaluates replayed Echo events, held events, footsteps, and poses cleanly against
 * the active level's puzzle rules. Returns `changed: false` when no React update is needed.
 */
export function evaluateEchoFrame(params: {
  state: ChapterRuntimeState
  poses: Record<EchoTrackId, Pose | null>
  newlyFiredEvents: Array<{ trackId: EchoTrackId; event: EchoEvent }>
  activeEvents: Array<{ trackId: EchoTrackId; event: EchoEvent }>
  newlyFiredFootsteps: Array<{ trackId: EchoTrackId; footstep: EchoFootstep }>
  phaseStates: Partial<Record<EchoTrackId, 'stable' | 'phased'>>
}): {
  changed: boolean
  state: ChapterRuntimeState
  startTimer?: boolean
  refreshDoorA?: boolean
  refreshDoorB?: boolean
  objective?: string
  sounds: ControllerSoundCue[]
} {
  const { state, poses, newlyFiredEvents, activeEvents, newlyFiredFootsteps, phaseStates } = params
  const sounds: ControllerSoundCue[] = []
  const allEvents = [...newlyFiredEvents, ...activeEvents]
  const activePoseList = (['A', 'B', 'C'] as const)
    .map((id) => ({ id, pose: poses[id] }))
    .filter((x): x is { id: EchoTrackId; pose: Pose } => x.pose !== null)

  switch (state.chapter) {
    case 1: {
      const s = state as Level1State
      const beam = isL1BeamAligned(s.powerOn, s.mirrorAStep, s.mirrorBStep)
      if (!beam || s.shadowStage >= 3 || activePoseList.length === 0) {
        return { changed: false, state, sounds }
      }
      const gates = CHAPTER_CONFIGS[1].shadowGates ?? []
      let progress = s.shadowStage
      for (const gate of gates) {
        if (activePoseList.some((p) => Math.hypot(p.pose.x - gate.x, p.pose.z - gate.z) <= gate.radius + 0.15)) {
          const nextProg = advanceShadowSequence(progress, gate.order, beam)
          if (nextProg > progress) {
            progress = nextProg
            sounds.push({ kind: 'mechanical', name: 'plateDown' })
          }
        }
      }
      if (progress !== s.shadowStage) {
        return {
          changed: true,
          state: { ...s, shadowStage: progress },
          sounds,
          objective:
            progress >= 3
              ? 'All 3 shadow gates captured! Turn the Optical Shutter dial near the north wall.'
              : `Shadow Gate sequence ${progress}/3 captured.`,
        }
      }
      return { changed: false, state, sounds }
    }

    case 2: {
      let refreshDoorA = false
      let refreshDoorB = false
      for (const { event } of newlyFiredEvents) {
        if (event.targetId === 'l2-release-a') refreshDoorA = true
        if (event.targetId === 'l2-release-b') refreshDoorB = true
      }
      for (const { event } of activeEvents) {
        if (event.targetId === 'l2-release-a') refreshDoorA = true
        if (event.targetId === 'l2-release-b') refreshDoorB = true
      }
      return { changed: false, state, refreshDoorA, refreshDoorB, sounds }
    }

    case 3: {
      const s = state as Level3State
      let { westBrakeReleased, westWinchActive, eastLockReleased, eastWinchActive, winchesSynced } = s
      let changed = false
      for (const { event } of allEvents) {
        if (event.targetId === 'l3-west-brake' && !westBrakeReleased) {
          westBrakeReleased = true
          changed = true
          sounds.push({ kind: 'brakeClunk' })
        }
        if (event.targetId === 'l3-west-winch' && !westWinchActive) {
          westWinchActive = true
          changed = true
          sounds.push({ kind: 'winchCrank' })
        }
        if (event.targetId === 'l3-east-lock' && !eastLockReleased) {
          eastLockReleased = true
          changed = true
          sounds.push({ kind: 'brakeClunk' })
        }
        if (event.targetId === 'l3-east-winch' && !eastWinchActive) {
          eastWinchActive = true
          changed = true
          sounds.push({ kind: 'winchCrank' })
        }
      }
      if (!changed) return { changed: false, state, sounds }
      const nextSynced =
        winchesSynced ||
        isL3WinchesActive({ westBrakeReleased, westWinchActive, eastLockReleased, eastWinchActive })
      return {
        changed: true,
        state: { ...s, westBrakeReleased, westWinchActive, eastLockReleased, eastWinchActive, winchesSynced: nextSynced },
        sounds,
        objective:
          nextSynced && !winchesSynced
            ? 'Both winches synchronized! Balance the sled & pull Main Lift Brake.'
            : undefined,
      }
    }

    case 4: {
      if (newlyFiredFootsteps.length === 0) return { changed: false, state, sounds }
      const s = state as Level4State
      let { A, B, C } = s.footstepCounts
      for (const { footstep } of newlyFiredFootsteps) {
        if (footstep.surface === L4_STATION_SURFACES.A) A++
        else if (footstep.surface === L4_STATION_SURFACES.B) B++
        else if (
          footstep.surface === L4_STATION_SURFACES.C &&
          Math.abs(footstep.x) <= 3.0 &&
          footstep.z >= 4.6 &&
          footstep.z <= 7.4
        ) {
          C++
        }
      }
      if (A === s.footstepCounts.A && B === s.footstepCounts.B && C === s.footstepCounts.C) {
        return { changed: false, state, sounds }
      }
      const nextCounts = { A, B, C }
      const wasDone = isL4TracksComplete(s.footstepCounts)
      const nowDone = isL4TracksComplete(nextCounts)
      if (!wasDone && nowDone) sounds.push({ kind: 'waveformLock' })
      return {
        changed: true,
        state: { ...s, footstepCounts: nextCounts },
        sounds,
        objective:
          !wasDone && nowDone
            ? 'All 3 footstep stations recorded! Open the east Archive Patch Bay.'
            : `Audio stations: Metal ${Math.min(A, L4_MIN_FOOTSTEPS)}/3 · Wood ${Math.min(B, L4_MIN_FOOTSTEPS)}/3 · Tile ${Math.min(C, L4_MIN_FOOTSTEPS)}/3.`,
      }
    }

    case 5: {
      const s = state as Level5State
      if (s.receiversLocked || activePoseList.length === 0) return { changed: false, state, sounds }
      const receivers = CHAPTER_CONFIGS[5].phaseReceivers ?? []
      let { a, b, c } = s.receivers
      for (const r of receivers) {
        const hit = activePoseList.some(
          (p) =>
            Math.hypot(p.pose.x - r.x, p.pose.z - r.z) <= r.radius + 0.1 &&
            phaseStates[p.id] === r.requiredPhase,
        )
        if (!hit) continue
        if (r.id === 'l5-recv-a' && !a) {
          a = true
          sounds.push({ kind: 'phaseShift', toPhased: false })
        }
        if (r.id === 'l5-recv-b' && !b) {
          b = true
          sounds.push({ kind: 'phaseShift', toPhased: true })
        }
        if (r.id === 'l5-recv-c' && !c) {
          c = true
          sounds.push({ kind: 'phaseShift', toPhased: false })
        }
      }
      if (a === s.receivers.a && b === s.receivers.b && c === s.receivers.c) {
        return { changed: false, state, sounds }
      }
      const locked = a && b && c
      return {
        changed: true,
        state: { ...s, receivers: { a, b, c }, receiversLocked: locked },
        sounds,
        objective: locked
          ? 'All 3 phase receivers locked! Reorder the frames at the Surveillance Monitor.'
          : `Phase receivers locked: ${Number(a) + Number(b) + Number(c)}/3.`,
      }
    }

    case 6: {
      const s = state as Level6State
      let { curtainOpen, lampOn, timerRung, memoriesSynced } = s
      let startTimer = false
      let changed = false
      for (const { event } of newlyFiredEvents) {
        if (event.targetId === 'l6-curtain' && !curtainOpen) {
          curtainOpen = true
          changed = true
          sounds.push({ kind: 'curtainSlide' })
        }
        if (event.targetId === 'l6-lamp' && !lampOn) {
          lampOn = true
          changed = true
          sounds.push({ kind: 'lampClick' })
        }
        if (event.targetId === 'l6-timer' && !timerRung) {
          startTimer = true
          sounds.push({ kind: 'timerTick' })
        }
      }
      if (!changed && !startTimer) return { changed: false, state, sounds }
      const nextSynced = memoriesSynced || isL6MemoriesSolved({ curtainOpen, lampOn, timerRung })
      return {
        changed,
        startTimer,
        state: { ...s, curtainOpen, lampOn, timerRung, memoriesSynced: nextSynced },
        sounds,
        objective:
          nextSynced && !memoriesSynced
            ? 'Three apartment memories synchronized! Reassemble the photo on the dining table.'
            : undefined,
      }
    }

    case 7: {
      const s = state as Level7State
      let { westReleased, eastReleased, releasesSynced } = s
      let changed = false
      for (const { event } of allEvents) {
        if (event.targetId === 'l7-west-release' && !westReleased) {
          westReleased = true
          changed = true
          sounds.push({ kind: 'mechanical', name: 'switch' })
        }
        if (event.targetId === 'l7-east-release' && !eastReleased) {
          eastReleased = true
          changed = true
          sounds.push({ kind: 'mechanical', name: 'switch' })
        }
      }
      if (!changed) return { changed: false, state, sounds }
      const nextSynced = releasesSynced || (westReleased && eastReleased)
      return {
        changed: true,
        state: { ...s, westReleased, eastReleased, releasesSynced: nextSynced },
        sounds,
        objective:
          nextSynced && !releasesSynced
            ? 'Wing releases unlocked! Rotate partitions A, B, C from the central console.'
            : undefined,
      }
    }

    case 8: {
      const s = state as Level8State
      let { monitorDone, curtainOpen, chairHeld, syncSolved } = s
      let changed = false
      for (const { event } of allEvents) {
        if (event.targetId === 'l8-monitor' && !monitorDone) {
          monitorDone = true
          changed = true
          sounds.push({ kind: 'mechanical', name: 'switch' })
        }
        if (event.targetId === 'l8-curtain' && !curtainOpen) {
          curtainOpen = true
          changed = true
          sounds.push({ kind: 'curtainSlide' })
        }
        if (event.targetId === 'l8-chair' && !chairHeld) {
          chairHeld = true
          changed = true
          sounds.push({ kind: 'mechanical', name: 'plateDown' })
        }
      }
      if (!changed) return { changed: false, state, sounds }
      const nextSynced = syncSolved || isL8SyncSolved({ monitorDone, curtainOpen, chairHeld })
      return {
        changed: true,
        state: { ...s, monitorDone, curtainOpen, chairHeld, syncSolved: nextSynced },
        sounds,
        objective:
          nextSynced && !syncSolved
            ? 'All three Echoes are home. Activate the Bedside Hand Control.'
            : undefined,
      }
    }
  }
}

export function applyObservationConfig(
  state: Level7State,
  cfgId: ObservationConfigId,
): Level7State {
  const nextPanels: [0 | 1, 0 | 1, 0 | 1] =
    cfgId === 1 ? [1, 0, 0] : cfgId === 2 ? [1, 1, 0] : [1, 1, 1]
  return {
    ...state,
    panelStates: state.releasesSynced ? nextPanels : state.panelStates,
    mapConfirmed: true,
  }
}

export function getL4WaveAlignedFlags(offsets: [number, number, number]): [boolean, boolean, boolean] {
  return [
    Math.abs(offsets[0] - L4_TARGET_OFFSETS[0]) <= L4_WAVEFORM_TOLERANCE,
    Math.abs(offsets[1] - L4_TARGET_OFFSETS[1]) <= L4_WAVEFORM_TOLERANCE,
    Math.abs(offsets[2] - L4_TARGET_OFFSETS[2]) <= L4_WAVEFORM_TOLERANCE,
  ]
}

export function isL4ModalSolved(state: Level4State): boolean {
  return isL4PatchSolved(state.patchConnections) && isL4WaveformsAligned(state.waveformOffsets)
}

export function isL5ModalAligned(state: Level5State): boolean {
  return isL5OrderSolved(state.surveillanceOrder)
}

export function isL6ModalSolved(state: Level6State): boolean {
  return isL6PhotoSolved(state.photoSlides, state.photoRotations)
}

export function isL7ModalSolved(state: Level7State): boolean {
  return isL7PathAligned(state.panelStates)
}

export function mapL5OrderIds(order: [number, number, number]): string[] {
  return order.map((n) => String(n))
}

export function swapL5Order(
  order: [number, number, number],
  indexA: number,
  indexB: number,
): [number, number, number] {
  const next: [number, number, number] = [...order]
  const tmp = next[indexA]
  next[indexA] = next[indexB]
  next[indexB] = tmp
  return next
}

export const L5_TARGET_ORDER_READONLY = L5_TARGET_ORDER
export const L4_TARGET_PATCH_READONLY = L4_TARGET_PATCH
