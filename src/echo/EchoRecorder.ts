import type { Pose, Run } from '../data/types'

export class EchoRecorder {
  private samples: Run = []
  private accumulator = 0
  private startElapsed = 0
  private readonly sampleInterval = 0.05 // 20 Hz

  reset(currentElapsed: number) {
    this.samples = []
    this.accumulator = 0
    this.startElapsed = currentElapsed
  }

  tick(dt: number, currentElapsed: number, buildPose: (t: number) => Pose): Run | null {
    this.accumulator += dt
    if (this.accumulator < this.sampleInterval) return null
    this.accumulator = 0
    const pose = buildPose(currentElapsed - this.startElapsed)
    this.samples.push(pose)
    return this.samples.slice()
  }

  getRun(): Run {
    return this.samples.slice()
  }

  getLength(): number {
    return this.samples.length
  }
}
