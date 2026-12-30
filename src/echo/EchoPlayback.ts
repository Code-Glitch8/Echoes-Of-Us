import * as THREE from 'three'
import type { EchoEvent, EchoFootstep, EchoTake, Pose, Run } from '../data/types'

export type TakeSample = {
  pose: Pose | null
  activeEvents: EchoEvent[]
  newlyCrossedEventIndices: number[]
  newlyCrossedEvents: EchoEvent[]
  newlyCrossedFootstepIndices: number[]
  newlyCrossedFootsteps: EchoFootstep[]
  clampedTime: number
  finished: boolean
}

export function sampleRunAt(run: Run, t: number): Pose | null {
  if (run.length < 2) return null
  const dur = run[run.length - 1].t
  const ct = Math.max(0, Math.min(t, dur))
  let i = 0
  while (i < run.length - 2 && run[i + 1].t < ct) i++
  const a = run[i]
  const b = run[Math.min(i + 1, run.length - 1)]
  const m = b.t === a.t ? 0 : (ct - a.t) / (b.t - a.t)
  // Shortest-angle yaw wrap across +/- PI
  const dYaw = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw))
  return {
    t: ct,
    x: THREE.MathUtils.lerp(a.x, b.x, m),
    y: THREE.MathUtils.lerp(a.y, b.y, m),
    feetY: THREE.MathUtils.lerp(a.feetY, b.feetY, m),
    z: THREE.MathUtils.lerp(a.z, b.z, m),
    yaw: a.yaw + dYaw * m,
    pitch: 0,
    crouching: m < 0.5 ? a.crouching : b.crouching,
    jumping: m < 0.5 ? a.jumping : b.jumping,
    interacting: a.interacting || b.interacting,
  }
}

export function isRunFinished(run: Run, elapsed: number): boolean {
  if (run.length < 2) return false
  return elapsed >= run[run.length - 1].t
}

export function getTakeDuration(take: EchoTake): number {
  const poseDur = take.poses.length > 0 ? take.poses[take.poses.length - 1].t : 0
  return Math.max(0, take.duration, poseDur)
}

export function isTakeFinished(take: EchoTake, elapsed: number): boolean {
  const dur = getTakeDuration(take)
  if (dur <= 0) return take.poses.length < 2
  return elapsed >= dur
}

/**
 * Pure deterministic sampler for an EchoTake.
 * - `pose`: interpolated pose at `t` (clamped to `[0, duration]`).
 * - `activeEvents`: held events satisfying `e.t <= t && t <= e.t + e.duration`.
 * - `newlyCrossedEventIndices` / `newlyCrossedEvents`: one-shot triggers crossing
 *   the half-open interval `(prevT, curT]` (or `[0, curT]` when `prevT < 0`) so
 *   events never fire twice on consecutive frames.
 * - `newlyCrossedFootstepIndices` / `newlyCrossedFootsteps`: same non-repeating
 *   crossing guarantee for recorded footsteps.
 */
export function sampleTakeAt(
  take: EchoTake,
  t: number,
  prevT = -1,
  triggeredEvents?: ReadonlySet<number>,
  triggeredFootsteps?: ReadonlySet<number>,
): TakeSample {
  const dur = getTakeDuration(take)
  const ct = dur > 0 ? Math.max(0, Math.min(t, dur)) : Math.max(0, t)

  let pose: Pose | null = null
  if (take.poses.length >= 2) {
    pose = sampleRunAt(take.poses, ct)
  } else if (take.poses.length === 1) {
    pose = { ...take.poses[0], t: ct }
  }

  const activeEvents: EchoEvent[] = []
  const newlyCrossedEventIndices: number[] = []
  const newlyCrossedEvents: EchoEvent[] = []

  for (let i = 0; i < take.events.length; i++) {
    const e = take.events[i]
    if (e.t <= ct && ct <= e.t + e.duration) {
      activeEvents.push(e)
    }
    const crossed = prevT < 0 ? e.t <= ct : e.t > prevT && e.t <= ct
    if (crossed && (!triggeredEvents || !triggeredEvents.has(i))) {
      newlyCrossedEventIndices.push(i)
      newlyCrossedEvents.push(e)
    }
  }

  const newlyCrossedFootstepIndices: number[] = []
  const newlyCrossedFootsteps: EchoFootstep[] = []

  for (let i = 0; i < take.footsteps.length; i++) {
    const f = take.footsteps[i]
    const crossed = prevT < 0 ? f.t <= ct : f.t > prevT && f.t <= ct
    if (crossed && (!triggeredFootsteps || !triggeredFootsteps.has(i))) {
      newlyCrossedFootstepIndices.push(i)
      newlyCrossedFootsteps.push(f)
    }
  }

  return {
    pose,
    activeEvents,
    newlyCrossedEventIndices,
    newlyCrossedEvents,
    newlyCrossedFootstepIndices,
    newlyCrossedFootsteps,
    clampedTime: ct,
    finished: dur > 0 ? t >= dur : take.poses.length < 2,
  }
}
