import type {
  EchoEvent,
  EchoFootstep,
  EchoPlaybackMode,
  EchoTake,
  EchoTrackId,
  Pose,
  Run,
  SurfaceType,
} from '../data/types'

export class EchoRecorder {
  private samples: Run = []
  private events: EchoEvent[] = []
  private footsteps: EchoFootstep[] = []
  private accumulator = 0
  private startElapsed = 0
  private readonly sampleInterval = 0.05 // 20 Hz

  reset(currentElapsed: number): void {
    this.samples = []
    this.events = []
    this.footsteps = []
    this.accumulator = 0
    this.startElapsed = currentElapsed
  }

  getRelativeTime(currentElapsed: number): number {
    return Math.max(0, currentElapsed - this.startElapsed)
  }

  tick(dt: number, currentElapsed: number, buildPose: (t: number) => Pose): Run | null {
    this.accumulator += dt
    if (this.accumulator < this.sampleInterval) return null
    this.accumulator = 0
    const pose = buildPose(this.getRelativeTime(currentElapsed))
    this.samples.push(pose)
    return this.samples.slice()
  }

  /** Records a mechanism interaction event using time relative to `reset()`. */
  recordEvent(event: EchoEvent): void {
    this.events.push({
      targetId: event.targetId,
      t: Math.max(0, event.t),
      action: event.action,
      duration: Math.max(0, event.duration),
      ...(event.data ? { data: { ...event.data } } : {}),
    })
  }

  /** Records a world-space footstep using time relative to `reset()`. */
  recordFootstep(x: number, y: number, z: number, surface: SurfaceType, t: number): void {
    this.footsteps.push({
      t: Math.max(0, t),
      x,
      y,
      z,
      surface,
    })
  }

  getRun(): Run {
    return this.samples.slice()
  }

  getEvents(): EchoEvent[] {
    return this.events.map((e) => ({ ...e, ...(e.data ? { data: { ...e.data } } : {}) }))
  }

  getFootsteps(): EchoFootstep[] {
    return this.footsteps.map((f) => ({ ...f }))
  }

  getDuration(): number {
    let maxT = this.samples.length > 0 ? this.samples[this.samples.length - 1].t : 0
    for (let i = 0; i < this.events.length; i++) {
      const endT = this.events[i].t + this.events[i].duration
      if (endT > maxT) maxT = endT
    }
    for (let i = 0; i < this.footsteps.length; i++) {
      if (this.footsteps[i].t > maxT) maxT = this.footsteps[i].t
    }
    return Math.max(0, maxT)
  }

  /** Finalizes the current recording buffer into an immutable deterministic EchoTake. */
  finalizeTake(id: EchoTrackId, mode: EchoPlaybackMode = 'hold'): EchoTake {
    const poses = this.samples.map((p) => ({ ...p }))
    const events = this.events
      .map((e) => ({ ...e, ...(e.data ? { data: { ...e.data } } : {}) }))
      .sort((a, b) => a.t - b.t)
    const footsteps = this.footsteps
      .map((f) => ({ ...f }))
      .sort((a, b) => a.t - b.t)

    let duration = poses.length > 0 ? poses[poses.length - 1].t : 0
    for (let i = 0; i < events.length; i++) {
      const endT = events[i].t + events[i].duration
      if (endT > duration) duration = endT
    }
    for (let i = 0; i < footsteps.length; i++) {
      if (footsteps[i].t > duration) duration = footsteps[i].t
    }

    return {
      id,
      poses,
      events,
      footsteps,
      duration: Math.max(0, duration),
      mode,
    }
  }

  getLength(): number {
    return this.samples.length
  }
}
