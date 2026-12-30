import type {
  EchoEvent,
  EchoFootstep,
  EchoPlaybackMode,
  EchoTake,
  EchoTrackId,
  EchoTrackSnapshot,
  EchoTrackStatus,
  Pose,
} from '../data/types'
import { getTakeDuration, sampleTakeAt } from './EchoPlayback'

export const ECHO_TRACK_IDS: readonly EchoTrackId[] = ['A', 'B', 'C'] as const

type TrackSlot = {
  id: EchoTrackId
  take: EchoTake | null
  armed: boolean
  mode: EchoPlaybackMode
  playbackTime: number
  prevPlaybackTime: number
  playing: boolean
  finished: boolean
  triggeredEvents: Set<number>
  triggeredFootsteps: Set<number>
}

export type TrackPhaseMap = Partial<Record<EchoTrackId, 'stable' | 'phased'>>

export type FiredEchoEvent = {
  trackId: EchoTrackId
  event: EchoEvent
  index: number
}

export type ActiveEchoEvent = {
  trackId: EchoTrackId
  event: EchoEvent
}

export type FiredEchoFootstep = {
  trackId: EchoTrackId
  footstep: EchoFootstep
  index: number
}

export type EchoStepResult = {
  poses: Record<EchoTrackId, Pose | null>
  newlyFiredEvents: FiredEchoEvent[]
  activeEvents: ActiveEchoEvent[]
  newlyFiredFootsteps: FiredEchoFootstep[]
  snapshots: EchoTrackSnapshot[]
}

function createSlot(id: EchoTrackId): TrackSlot {
  return {
    id,
    take: null,
    armed: false,
    mode: 'hold',
    playbackTime: 0,
    prevPlaybackTime: -1,
    playing: false,
    finished: false,
    triggeredEvents: new Set<number>(),
    triggeredFootsteps: new Set<number>(),
  }
}

function cloneTake(id: EchoTrackId, take: EchoTake): EchoTake {
  return {
    id,
    poses: take.poses.map((p) => ({ ...p })),
    events: take.events.map((e) => ({ ...e, ...(e.data ? { data: { ...e.data } } : {}) })),
    footsteps: take.footsteps.map((f) => ({ ...f })),
    duration: Math.max(0, take.duration),
    mode: take.mode,
  }
}

/**
 * Pure non-React controller managing up to 3 independent Echo tracks (A, B, C).
 * Intended to live inside a ref in gameplay so stepping incurs zero React state churn.
 */
export class EchoTrackManager {
  private selectedId: EchoTrackId = 'A'
  private readonly tracks: Record<EchoTrackId, TrackSlot> = {
    A: createSlot('A'),
    B: createSlot('B'),
    C: createSlot('C'),
  }

  select(id: EchoTrackId): void {
    this.selectedId = id
  }

  getSelected(): EchoTrackId {
    return this.selectedId
  }

  saveTake(id: EchoTrackId, take: EchoTake, autoArm = true): void {
    const slot = this.tracks[id]
    slot.take = cloneTake(id, take)
    slot.mode = take.mode
    slot.armed = autoArm
    slot.playbackTime = 0
    slot.prevPlaybackTime = -1
    slot.playing = false
    slot.finished = false
    slot.triggeredEvents.clear()
    slot.triggeredFootsteps.clear()
  }

  getTake(id: EchoTrackId): EchoTake | null {
    return this.tracks[id].take
  }

  clearTrack(id: EchoTrackId): void {
    this.tracks[id] = createSlot(id)
  }

  clearAll(): void {
    for (const id of ECHO_TRACK_IDS) {
      this.tracks[id] = createSlot(id)
    }
  }

  toggleArm(id: EchoTrackId): boolean {
    const slot = this.tracks[id]
    if (!slot.take) {
      slot.armed = false
      return false
    }
    slot.armed = !slot.armed
    return slot.armed
  }

  setArmed(id: EchoTrackId, armed: boolean): void {
    const slot = this.tracks[id]
    slot.armed = Boolean(slot.take) && armed
  }

  setMode(id: EchoTrackId, mode: EchoPlaybackMode): void {
    const slot = this.tracks[id]
    slot.mode = mode
    if (slot.take) {
      slot.take.mode = mode
    }
  }

  /** Plays or resumes all armed tracks that have a saved take; finished tracks restart cleanly. */
  playArmed(): void {
    for (const id of ECHO_TRACK_IDS) {
      const slot = this.tracks[id]
      if (!slot.armed || !slot.take) continue
      if (slot.finished) {
        slot.playbackTime = 0
        slot.prevPlaybackTime = -1
        slot.finished = false
        slot.triggeredEvents.clear()
        slot.triggeredFootsteps.clear()
      }
      slot.playing = true
    }
  }

  playTrack(id: EchoTrackId, restart = false): void {
    const slot = this.tracks[id]
    if (!slot.take) return
    if (restart || slot.finished) {
      slot.playbackTime = 0
      slot.prevPlaybackTime = -1
      slot.finished = false
      slot.triggeredEvents.clear()
      slot.triggeredFootsteps.clear()
    }
    slot.playing = true
  }

  /** Resets all armed tracks to t = 0 and starts them simultaneously in lockstep. */
  syncRestartArmed(): void {
    for (const id of ECHO_TRACK_IDS) {
      const slot = this.tracks[id]
      if (!slot.armed || !slot.take) continue
      slot.playbackTime = 0
      slot.prevPlaybackTime = -1
      slot.finished = false
      slot.triggeredEvents.clear()
      slot.triggeredFootsteps.clear()
      slot.playing = true
    }
  }

  stopTrack(id: EchoTrackId): void {
    this.tracks[id].playing = false
  }

  stopAll(): void {
    for (const id of ECHO_TRACK_IDS) {
      this.tracks[id].playing = false
    }
  }

  hasAnySaved(): boolean {
    return ECHO_TRACK_IDS.some((id) => this.tracks[id].take !== null)
  }

  hasAnyArmed(): boolean {
    return ECHO_TRACK_IDS.some((id) => this.tracks[id].armed && this.tracks[id].take !== null)
  }

  step(dt: number, phaseInfo?: TrackPhaseMap): EchoStepResult {
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.25) : 0
    const poses: Record<EchoTrackId, Pose | null> = { A: null, B: null, C: null }
    const newlyFiredEvents: FiredEchoEvent[] = []
    const activeEvents: ActiveEchoEvent[] = []
    const newlyFiredFootsteps: FiredEchoFootstep[] = []

    for (const id of ECHO_TRACK_IDS) {
      const slot = this.tracks[id]
      const take = slot.take
      if (!take) continue

      const dur = getTakeDuration(take)

      if (slot.playing) {
        const isFirstTick = slot.prevPlaybackTime < 0
        const prevT = slot.prevPlaybackTime
        let nextT = isFirstTick ? slot.playbackTime : slot.playbackTime + safeDt

        if (slot.mode === 'loop' && dur > 0 && nextT >= dur) {
          // First drain any events/footsteps sitting in (prevT, dur] at the end of this cycle.
          const tailSample = sampleTakeAt(take, dur, prevT, slot.triggeredEvents, slot.triggeredFootsteps)
          for (const idx of tailSample.newlyCrossedEventIndices) {
            slot.triggeredEvents.add(idx)
            newlyFiredEvents.push({ trackId: id, event: take.events[idx], index: idx })
          }
          for (const idx of tailSample.newlyCrossedFootstepIndices) {
            slot.triggeredFootsteps.add(idx)
            newlyFiredFootsteps.push({ trackId: id, footstep: take.footsteps[idx], index: idx })
          }

          const wrappedT = nextT % dur
          // Reset crossing guards for the fresh loop iteration.
          slot.triggeredEvents.clear()
          slot.triggeredFootsteps.clear()
          slot.prevPlaybackTime = -1
          slot.playbackTime = wrappedT
          slot.finished = false

          const sample = sampleTakeAt(take, wrappedT, -1, slot.triggeredEvents, slot.triggeredFootsteps)
          poses[id] = sample.pose
          for (const idx of sample.newlyCrossedEventIndices) {
            slot.triggeredEvents.add(idx)
            newlyFiredEvents.push({ trackId: id, event: take.events[idx], index: idx })
          }
          for (const ev of sample.activeEvents) {
            activeEvents.push({ trackId: id, event: ev })
          }
          for (const idx of sample.newlyCrossedFootstepIndices) {
            slot.triggeredFootsteps.add(idx)
            newlyFiredFootsteps.push({ trackId: id, footstep: take.footsteps[idx], index: idx })
          }
          slot.prevPlaybackTime = wrappedT
          continue
        }

        if (dur > 0 && nextT > dur) {
          nextT = dur
        }

        const sample = sampleTakeAt(take, nextT, prevT, slot.triggeredEvents, slot.triggeredFootsteps)
        for (const idx of sample.newlyCrossedEventIndices) {
          slot.triggeredEvents.add(idx)
          newlyFiredEvents.push({ trackId: id, event: take.events[idx], index: idx })
        }
        for (const ev of sample.activeEvents) {
          activeEvents.push({ trackId: id, event: ev })
        }
        for (const idx of sample.newlyCrossedFootstepIndices) {
          slot.triggeredFootsteps.add(idx)
          newlyFiredFootsteps.push({ trackId: id, footstep: take.footsteps[idx], index: idx })
        }

        slot.prevPlaybackTime = sample.clampedTime
        slot.playbackTime = sample.clampedTime

        if (sample.finished && slot.mode !== 'loop') {
          slot.playing = false
          slot.finished = true
          poses[id] = slot.mode === 'hold' ? sample.pose : null
        } else {
          poses[id] = sample.pose
        }
      } else if (slot.finished && slot.mode === 'hold') {
        // Hold the final pose and keep any end-of-take held events active.
        const sample = sampleTakeAt(take, dur, dur, slot.triggeredEvents, slot.triggeredFootsteps)
        poses[id] = sample.pose
        for (const ev of sample.activeEvents) {
          activeEvents.push({ trackId: id, event: ev })
        }
      }
    }

    return {
      poses,
      newlyFiredEvents,
      activeEvents,
      newlyFiredFootsteps,
      snapshots: this.getSnapshots(phaseInfo),
    }
  }

  getSnapshots(phaseInfo?: TrackPhaseMap): EchoTrackSnapshot[] {
    return ECHO_TRACK_IDS.map((id) => {
      const slot = this.tracks[id]
      const phase = phaseInfo?.[id]
      let status: EchoTrackStatus
      if (!slot.take) {
        status = 'empty'
      } else if (slot.playing && (phase === 'stable' || phase === 'phased')) {
        status = phase
      } else if (slot.playing) {
        status = 'playing'
      } else if (slot.finished) {
        status = 'finished'
      } else if (slot.armed) {
        status = 'armed'
      } else {
        status = 'saved'
      }
      return {
        id,
        status,
        duration: slot.take ? getTakeDuration(slot.take) : 0,
        eventCount: slot.take ? slot.take.events.length : 0,
        footstepCount: slot.take ? slot.take.footsteps.length : 0,
        armed: slot.armed,
        selected: this.selectedId === id,
        playbackTime: slot.playbackTime,
        mode: slot.mode,
        ...(phase ? { phase } : {}),
      }
    })
  }
}
