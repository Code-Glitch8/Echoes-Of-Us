import type { ChapterId, CheckpointDef } from '../data/types'
import type { ChapterConfig } from '../data/chapters'
import {
  isL1BeamAligned,
  isL1Complete,
  isL2Complete,
  isL2FusesSolved,
  isL2TrolleyDocked,
  isL3Complete,
  isL3CounterweightBalanced,
  isL3WinchesActive,
  isL4Complete,
  isL4PatchSolved,
  isL4TracksComplete,
  isL4WaveformsAligned,
  isL5Complete,
  isL5OrderSolved,
  isL5ReceiversSolved,
  isL6Complete,
  isL6MemoriesSolved,
  isL6PhotoSolved,
  isL7Complete,
  isL7PathAligned,
  isL8Complete,
  isL8SyncSolved,
} from './puzzleRules'

/* -------------------------------------------------------------------------- */
/* Strongly typed per-chapter runtime puzzle states                           */
/* -------------------------------------------------------------------------- */

export type Level1State = {
  chapter: 1
  reachedCheckpoints: string[]
  powerOn: boolean
  mirrorAStep: 0 | 1 | 2 | 3
  mirrorBStep: 0 | 1 | 2 | 3
  shadowStage: 0 | 1 | 2 | 3
  shutterStep: 0 | 1 | 2 | 3
}

export type Level2State = {
  chapter: 2
  reachedCheckpoints: string[]
  fuseSlots: [string | null, string | null, string | null]
  doorALatchRemaining: number
  doorBLatchRemaining: number
  trolley: { x: number; z: number; yaw: number }
  trolleyDocked: boolean
  exitPanelActivated: boolean
}

export type Level3State = {
  chapter: 3
  reachedCheckpoints: string[]
  westBrakeReleased: boolean
  westWinchActive: boolean
  eastLockReleased: boolean
  eastWinchActive: boolean
  winchesSynced: boolean
  sledIndex: 0 | 1 | 2
  sledX: number
  liftProgress: number // 0 = pit floor, 1 = upper catwalk
  liftRaised: boolean
  exitLeverPulled: boolean
}

export type Level4State = {
  chapter: 4
  reachedCheckpoints: string[]
  footstepCounts: { A: number; B: number; C: number }
  patchConnections: Record<'A' | 'B' | 'C', string | null>
  waveformOffsets: [number, number, number]
  tapePlayed: boolean
}

export type Level5State = {
  chapter: 5
  reachedCheckpoints: string[]
  phaseOffsets: [number, number, number]
  receivers: { a: boolean; b: boolean; c: boolean }
  receiversLocked: boolean
  surveillanceOrder: [number, number, number]
}

export type Level6State = {
  chapter: 6
  reachedCheckpoints: string[]
  curtainOpen: boolean
  lampOn: boolean
  timerRung: boolean
  memoriesSynced: boolean
  photoSlides: [number, number, number]
  photoRotations: [0 | 90 | 180 | 270, 0 | 90 | 180 | 270, 0 | 90 | 180 | 270]
}

export type Level7State = {
  chapter: 7
  reachedCheckpoints: string[]
  westReleased: boolean
  eastReleased: boolean
  releasesSynced: boolean
  panelStates: [0 | 1, 0 | 1, 0 | 1]
  mapConfirmed: boolean
  finalLockOpened: boolean
}

export type Level8State = {
  chapter: 8
  reachedCheckpoints: string[]
  monitorDone: boolean
  curtainOpen: boolean
  chairHeld: boolean
  syncSolved: boolean
  bedsideActivated: boolean
}

export type ChapterRuntimeState =
  | Level1State
  | Level2State
  | Level3State
  | Level4State
  | Level5State
  | Level6State
  | Level7State
  | Level8State

export type StageProgress = {
  stageId: string
  stageIndex: number
  stageCount: number
  satisfiedStages: string[]
  completedCheckpoints: string[]
  newlyReachedCheckpoint: CheckpointDef | null
  complete: boolean
  objectiveHint: string
}

/* -------------------------------------------------------------------------- */
/* Factory                                                                    */
/* -------------------------------------------------------------------------- */

export function createInitialChapterState(chapter: ChapterId): ChapterRuntimeState {
  switch (chapter) {
    case 1:
      return {
        chapter: 1,
        reachedCheckpoints: [],
        powerOn: false,
        mirrorAStep: 0,
        mirrorBStep: 0,
        shadowStage: 0,
        shutterStep: 0,
      }
    case 2:
      return {
        chapter: 2,
        reachedCheckpoints: [],
        fuseSlots: [null, null, null],
        doorALatchRemaining: 0,
        doorBLatchRemaining: 0,
        trolley: { x: -2.8, z: 8.8, yaw: 0 },
        trolleyDocked: false,
        exitPanelActivated: false,
      }
    case 3:
      return {
        chapter: 3,
        reachedCheckpoints: [],
        westBrakeReleased: false,
        westWinchActive: false,
        eastLockReleased: false,
        eastWinchActive: false,
        winchesSynced: false,
        sledIndex: 0,
        sledX: -5.4,
        liftProgress: 0,
        liftRaised: false,
        exitLeverPulled: false,
      }
    case 4:
      return {
        chapter: 4,
        reachedCheckpoints: [],
        footstepCounts: { A: 0, B: 0, C: 0 },
        patchConnections: { A: null, B: null, C: null },
        waveformOffsets: [0, 0, 0],
        tapePlayed: false,
      }
    case 5:
      return {
        chapter: 5,
        reachedCheckpoints: [],
        phaseOffsets: [0, 0, 0],
        receivers: { a: false, b: false, c: false },
        receiversLocked: false,
        surveillanceOrder: [0, 1, 2],
      }
    case 6:
      return {
        chapter: 6,
        reachedCheckpoints: [],
        curtainOpen: false,
        lampOn: false,
        timerRung: false,
        memoriesSynced: false,
        // Initial scrambled arrangement requiring both sliding & rotating
        photoSlides: [2, 0, 1],
        photoRotations: [90, 180, 270],
      }
    case 7:
      return {
        chapter: 7,
        reachedCheckpoints: [],
        westReleased: false,
        eastReleased: false,
        releasesSynced: false,
        panelStates: [0, 0, 0],
        mapConfirmed: false,
        finalLockOpened: false,
      }
    case 8:
      return {
        chapter: 8,
        reachedCheckpoints: [],
        monitorDone: false,
        curtainOpen: false,
        chairHeld: false,
        syncSolved: false,
        bedsideActivated: false,
      }
  }
}

/* -------------------------------------------------------------------------- */
/* Stage progress & checkpoint machine                                        */
/* -------------------------------------------------------------------------- */

function buildProgress(
  chapter: ChapterConfig,
  state: ChapterRuntimeState,
  stageId: string,
  stageIndex: number,
  stageCount: number,
  satisfiedStages: string[],
  complete: boolean,
  objectiveHint: string,
): StageProgress {
  const completedCheckpoints: string[] = [...state.reachedCheckpoints]
  let newlyReachedCheckpoint: CheckpointDef | null = null

  for (const cp of chapter.checkpoints) {
    if (satisfiedStages.includes(cp.requiredStage) && !completedCheckpoints.includes(cp.id)) {
      completedCheckpoints.push(cp.id)
      if (!newlyReachedCheckpoint) {
        newlyReachedCheckpoint = cp
      }
    }
  }

  return {
    stageId,
    stageIndex,
    stageCount,
    satisfiedStages,
    completedCheckpoints,
    newlyReachedCheckpoint,
    complete,
    objectiveHint,
  }
}

export function computeStageProgress(
  chapter: ChapterConfig,
  state: ChapterRuntimeState,
): StageProgress {
  switch (state.chapter) {
    case 1: {
      const beam = isL1BeamAligned(state.powerOn, state.mirrorAStep, state.mirrorBStep)
      const shadow = beam && state.shadowStage >= 3
      const complete = isL1Complete(state)
      const satisfied: string[] = []
      if (beam) satisfied.push('beam')
      if (shadow) satisfied.push('shadow')
      if (complete) satisfied.push('complete')
      const stageId = complete ? 'complete' : shadow ? 'shutter' : beam ? 'shadow' : 'beam'
      const stageIndex = complete ? 3 : shadow ? 2 : beam ? 1 : 0
      const objectiveHint = complete
        ? 'The north wall image aligns. Step through the door.'
        : shadow
          ? 'Turn the optical shutter near the north wall to align the image.'
          : beam
            ? `Record Echo A walking through Shadow Gates A → B → C (${state.shadowStage}/3).`
            : state.powerOn
              ? 'Rotate mirrors A and B to direct the beam onto the north receiver.'
              : 'Restore projector power behind the privacy screen.'
      return buildProgress(chapter, state, stageId, stageIndex, 3, satisfied, complete, objectiveHint)
    }

    case 2: {
      const power = isL2FusesSolved(state.fuseSlots)
      const docked =
        state.trolleyDocked ||
        (chapter.trolley ? isL2TrolleyDocked(state.trolley, chapter.trolley) : false)
      const complete = isL2Complete({
        fusesSolved: power,
        trolleyDocked: docked,
        exitPanelActivated: state.exitPanelActivated,
      })
      const satisfied: string[] = []
      if (power) satisfied.push('power')
      if (docked) satisfied.push('dock')
      if (complete) satisfied.push('complete')
      const stageId = complete ? 'complete' : docked ? 'exit' : power ? 'dock' : 'power'
      const stageIndex = complete ? 3 : docked ? 2 : power ? 1 : 0
      const objectiveHint = complete
        ? 'Transfer interlock cleared. Step into the service spine.'
        : docked
          ? 'Activate the exit panel in the north-east transfer bay.'
          : power
            ? 'Hold the spring-loaded doors with Echo A and dock the trolley facing north.'
            : 'Match the three fuses in the delivery-bay panel.'
      return buildProgress(chapter, state, stageId, stageIndex, 3, satisfied, complete, objectiveHint)
    }

    case 3: {
      const winches =
        state.winchesSynced ||
        isL3WinchesActive({
          westBrakeReleased: state.westBrakeReleased,
          westWinchActive: state.westWinchActive,
          eastLockReleased: state.eastLockReleased,
          eastWinchActive: state.eastWinchActive,
        })
      const balanced = isL3CounterweightBalanced(
        state.sledIndex,
        state.sledX,
        chapter.counterweightRail,
      )
      const lift = state.liftRaised || state.liftProgress >= 0.99
      const complete = isL3Complete({
        winchesSynced: winches,
        counterweightBalanced: balanced,
        liftRaised: lift,
        exitLeverPulled: state.exitLeverPulled,
      })
      const satisfied: string[] = []
      if (winches) satisfied.push('winches')
      if (lift && balanced) satisfied.push('lift')
      if (complete) satisfied.push('complete')
      const stageId = complete ? 'complete' : lift ? 'exit' : winches && balanced ? 'brake' : 'winches'
      const stageIndex = complete ? 3 : lift ? 2 : winches && balanced ? 1 : 0
      const objectiveHint = complete
        ? 'Catwalk exit unlatched. Continue to the archive.'
        : lift
          ? 'Pull the elevated catwalk exit lever.'
          : winches && balanced
            ? 'Release the main lift brake to bring the cab up.'
            : !balanced
              ? 'Move the counterweight sled to the middle lock mark.'
              : 'Sync Echo A (west) and Echo B (east) across both winches.'
      return buildProgress(chapter, state, stageId, stageIndex, 3, satisfied, complete, objectiveHint)
    }

    case 4: {
      const tracks = isL4TracksComplete(state.footstepCounts)
      const patched =
        isL4PatchSolved(state.patchConnections) && isL4WaveformsAligned(state.waveformOffsets)
      const complete = isL4Complete({
        tracksComplete: tracks,
        patchSolved: isL4PatchSolved(state.patchConnections),
        waveformsAligned: isL4WaveformsAligned(state.waveformOffsets),
        tapePlayed: state.tapePlayed,
      })
      const satisfied: string[] = []
      if (tracks) satisfied.push('tracks')
      if (patched) satisfied.push('patched')
      if (complete) satisfied.push('complete')
      const stageId = complete ? 'complete' : patched ? 'tape' : tracks ? 'patched' : 'tracks'
      const stageIndex = complete ? 3 : patched ? 2 : tracks ? 1 : 0
      const objectiveHint = complete
        ? 'The missing minute plays cleanly. Proceed to the waiting room.'
        : patched
          ? 'Play the reel-to-reel tape deck inside the glass booth.'
          : tracks
            ? 'Route cables A/B/C and align all three footstep waveforms at the patch bay.'
            : 'Record Echoes A (metal), B (wood), and C (tile) with at least 3 footsteps each.'
      return buildProgress(chapter, state, stageId, stageIndex, 3, satisfied, complete, objectiveHint)
    }

    case 5: {
      const receivers = state.receiversLocked || isL5ReceiversSolved(state.receivers)
      const footage = isL5OrderSolved(state.surveillanceOrder)
      const complete = isL5Complete({ receiversSolved: receivers, orderSolved: footage })
      const satisfied: string[] = []
      if (receivers) satisfied.push('receivers')
      if (footage) satisfied.push('footage')
      if (complete) satisfied.push('complete')
      const stageId = complete ? 'complete' : receivers ? 'footage' : 'receivers'
      const stageIndex = complete ? 2 : receivers ? 1 : 0
      const objectiveHint = complete
        ? 'Frames stabilized. Step through the far door.'
        : receivers
          ? 'Reorder the three surveillance frames by clock timestamp.'
          : 'Tune the lighting bank so Echoes match STABLE / PHASED / STABLE receivers.'
      return buildProgress(chapter, state, stageId, stageIndex, 2, satisfied, complete, objectiveHint)
    }

    case 6: {
      const memories =
        state.memoriesSynced ||
        isL6MemoriesSolved({
          curtainOpen: state.curtainOpen,
          lampOn: state.lampOn,
          timerRung: state.timerRung,
        })
      const photo = isL6PhotoSolved(state.photoSlides, state.photoRotations)
      const complete = isL6Complete({ memoriesSynced: memories, photoSolved: photo })
      const satisfied: string[] = []
      if (memories) satisfied.push('memories')
      if (photo) satisfied.push('photo')
      if (complete) satisfied.push('complete')
      const stageId = complete ? 'complete' : memories ? 'photo' : 'memories'
      const stageIndex = complete ? 2 : memories ? 1 : 0
      const objectiveHint = complete
        ? 'The table remembers all three places. Step north into the observation wing.'
        : memories
          ? 'Reassemble the three torn photograph fragments on the dining table.'
          : 'Sync Echoes A (curtain), B (lamp), and C (kitchen timer).'
      return buildProgress(chapter, state, stageId, stageIndex, 2, satisfied, complete, objectiveHint)
    }

    case 7: {
      const releases = state.releasesSynced || (state.westReleased && state.eastReleased)
      const aligned = isL7PathAligned(state.panelStates)
      const complete = isL7Complete({
        westReleased: state.westReleased || releases,
        eastReleased: state.eastReleased || releases,
        panelStates: state.panelStates,
        mapConfirmed: state.mapConfirmed,
        finalLockOpened: state.finalLockOpened,
      })
      const satisfied: string[] = []
      if (releases) satisfied.push('releases')
      if (aligned) satisfied.push('aligned')
      if (complete) satisfied.push('complete')
      const stageId = complete ? 'complete' : aligned ? 'lock' : releases ? 'aligned' : 'releases'
      const stageIndex = complete ? 3 : aligned ? 2 : releases ? 1 : 0
      const objectiveHint = complete
        ? 'The observation wing opens toward Ward 04.'
        : aligned
          ? state.mapConfirmed
            ? 'Release the final lock at the north end of control.'
            : 'Confirm the aligned route at the north control map console.'
          : releases
            ? 'Rotate partitions A, B, and C from the central console to open the full path.'
            : 'Hold the West (Echo A) and East (Echo B) wing releases together.'
      return buildProgress(chapter, state, stageId, stageIndex, 3, satisfied, complete, objectiveHint)
    }

    case 8: {
      const monitorStage = state.monitorDone && state.curtainOpen
      const sync =
        state.syncSolved ||
        isL8SyncSolved({
          monitorDone: state.monitorDone,
          curtainOpen: state.curtainOpen,
          chairHeld: state.chairHeld,
        })
      const complete = isL8Complete({
        syncSolved: sync,
        bedsideActivated: state.bedsideActivated,
      })
      const satisfied: string[] = []
      if (monitorStage) satisfied.push('monitor')
      if (sync) satisfied.push('sync')
      if (complete) satisfied.push('complete')
      const stageId = complete ? 'complete' : sync ? 'finale' : 'sync'
      const stageIndex = complete ? 2 : sync ? 1 : 0
      const objectiveHint = complete
        ? 'Hold his hand and wake up.'
        : sync
          ? 'Activate the bedside hand control beside the warm chair.'
          : 'Synchronize Echoes A (monitor), B (curtain), and C (visitor chair).'
      return buildProgress(chapter, state, stageId, stageIndex, 2, satisfied, complete, objectiveHint)
    }
  }
}

export function evaluateChapterComplete(
  chapter: ChapterConfig,
  state: ChapterRuntimeState,
): boolean {
  return computeStageProgress(chapter, state).complete
}
