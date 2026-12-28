import * as THREE from 'three'
import type { Pose, Run } from '../data/types'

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
