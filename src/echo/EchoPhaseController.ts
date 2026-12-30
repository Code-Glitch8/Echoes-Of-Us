export const PHASE_STABLE_DURATION = 0.90
export const PHASE_TRANSITION_DURATION = 0.35
export const PHASE_PHASED_DURATION = 0.75
export const PHASE_CYCLE_DURATION =
  PHASE_STABLE_DURATION +
  PHASE_TRANSITION_DURATION +
  PHASE_PHASED_DURATION +
  PHASE_TRANSITION_DURATION // 2.35s total

export const PHASE_STABLE_OPACITY = 0.94
export const PHASE_PHASED_OPACITY = 0.42
export const PHASE_REDUCED_PHASED_OPACITY = 0.64
export const PHASE_MAX_JITTER_X = 0.026 // strictly <= 0.03m

export type EchoPhaseSample = {
  state: 'stable' | 'phased'
  blend: number // 0 = stable, 1 = phased
  opacity: number
  jitterX: number
}

function smoothstep01(u: number): number {
  const c = Math.max(0, Math.min(1, u))
  return c * c * (3 - 2 * c)
}

/**
 * Pure deterministic phase cycle for Level 5:
 *   Stable 0.90s -> Transition 0.35s -> Phased 0.75s -> Transition 0.35s (2.35s total).
 * Mechanical `state` is always identical regardless of `reducedEffects`;
 * `reducedEffects` softens visual opacity swing and disables horizontal jitter.
 */
export function sampleEchoPhase(
  playbackTime: number,
  offsetSeconds = 0,
  reducedEffects = false,
): EchoPhaseSample {
  const raw = playbackTime + offsetSeconds
  const cycleT = ((raw % PHASE_CYCLE_DURATION) + PHASE_CYCLE_DURATION) % PHASE_CYCLE_DURATION

  let blend = 0
  if (cycleT < PHASE_STABLE_DURATION) {
    blend = 0
  } else if (cycleT < PHASE_STABLE_DURATION + PHASE_TRANSITION_DURATION) {
    blend = smoothstep01((cycleT - PHASE_STABLE_DURATION) / PHASE_TRANSITION_DURATION)
  } else if (cycleT < PHASE_STABLE_DURATION + PHASE_TRANSITION_DURATION + PHASE_PHASED_DURATION) {
    blend = 1
  } else {
    const start = PHASE_STABLE_DURATION + PHASE_TRANSITION_DURATION + PHASE_PHASED_DURATION
    blend = 1 - smoothstep01((cycleT - start) / PHASE_TRANSITION_DURATION)
  }

  const state: 'stable' | 'phased' = blend >= 0.5 ? 'phased' : 'stable'
  const minOpacity = reducedEffects ? PHASE_REDUCED_PHASED_OPACITY : PHASE_PHASED_OPACITY
  const opacity = PHASE_STABLE_OPACITY + (minOpacity - PHASE_STABLE_OPACITY) * blend

  let jitterX = 0
  if (!reducedEffects && state === 'phased') {
    const wave = Math.sin(raw * 47.0) * 0.65 + Math.sin(raw * 83.0) * 0.35
    jitterX = wave * PHASE_MAX_JITTER_X * blend
  }

  return { state, blend, opacity, jitterX }
}

export class EchoPhaseController {
  private defaultOffsetSeconds: number

  constructor(defaultOffsetSeconds = 0) {
    this.defaultOffsetSeconds = defaultOffsetSeconds
  }

  setOffset(offsetSeconds: number): void {
    this.defaultOffsetSeconds = Number.isFinite(offsetSeconds) ? offsetSeconds : 0
  }

  getOffset(): number {
    return this.defaultOffsetSeconds
  }

  sample(
    playbackTime: number,
    offsetSeconds = this.defaultOffsetSeconds,
    reducedEffects = false,
  ): EchoPhaseSample {
    return sampleEchoPhase(playbackTime, offsetSeconds, reducedEffects)
  }

  static sample(
    playbackTime: number,
    offsetSeconds = 0,
    reducedEffects = false,
  ): EchoPhaseSample {
    return sampleEchoPhase(playbackTime, offsetSeconds, reducedEffects)
  }
}
