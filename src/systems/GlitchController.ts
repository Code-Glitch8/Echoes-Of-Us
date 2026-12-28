import type { ChapterId, GlitchSnapshot, GlitchType } from '../data/types'

/**
 * Progressive, event-driven glitch engine across Chapters 01–06.
 * Scales smoothly with user vfxIntensity & reducedEffects settings.
 * Never corrupts controls, collisions, or puzzle logic.
 */
export class GlitchController {
  private chapter: ChapterId = 1
  private vfxScale = 0.75
  private reduced = false
  private pulseIntensity = 0
  private pulseDecay = 1.6
  private pulseType: GlitchType = 'visual'
  private pulseLabel: string | null = null
  private envFlipTimer = 0
  private clockDrift = 0
  private nextAmbientAt = 16
  private elapsed = 0
  private resolved = false

  setChapter(chapter: ChapterId) {
    this.chapter = chapter
    this.pulseIntensity = 0
    this.envFlipTimer = 0
    this.clockDrift = 0
    this.resolved = false
    this.nextAmbientAt = this.ambientInterval()
  }

  setAccessibility(vfxIntensity: number, reducedEffects: boolean) {
    this.vfxScale = vfxIntensity
    this.reduced = reducedEffects
  }

  resolveGently() {
    this.resolved = true
    this.pulseIntensity = 0
    this.envFlipTimer = 0
  }

  trigger(type: GlitchType, strength = 0.55, duration = 0.85, label?: string) {
    if (this.resolved) return
    const cap = this.reduced ? 0.25 : 0.92
    const scaled = Math.min(cap, strength * this.chapterFactor() * Math.max(0.15, this.vfxScale))
    if (scaled >= this.pulseIntensity * 0.8) {
      this.pulseIntensity = scaled
      this.pulseDecay = scaled / Math.max(0.25, duration)
      this.pulseType = type
      this.pulseLabel = label ?? null
    }
    if (type === 'env' || type === 'spatial') {
      this.envFlipTimer = Math.max(this.envFlipTimer, this.reduced ? 1.0 : duration * 2.2)
    }
    if (type === 'temporal') {
      this.clockDrift = -1.6 * scaled
    }
  }

  private chapterFactor(): number {
    return [0.22, 0.42, 0.62, 0.72, 0.88, 1.0][this.chapter - 1] ?? 0.5
  }

  private ambientInterval(): number {
    const base = [24, 17, 13, 12, 10, 8][this.chapter - 1] ?? 14
    return base + Math.random() * 8
  }

  step(dt: number, elapsed: number): GlitchSnapshot {
    this.elapsed = elapsed
    if (this.pulseIntensity > 0) {
      this.pulseIntensity = Math.max(0, this.pulseIntensity - this.pulseDecay * dt)
      if (this.pulseIntensity === 0) this.pulseLabel = null
    }
    if (this.envFlipTimer > 0) {
      this.envFlipTimer = Math.max(0, this.envFlipTimer - dt)
    }
    if (Math.abs(this.clockDrift) > 0.005) {
      this.clockDrift *= Math.exp(-1.5 * dt)
    } else {
      this.clockDrift = 0
    }

    if (!this.resolved && this.vfxScale > 0.05 && elapsed > this.nextAmbientAt) {
      const types: GlitchType[] = this.chapter >= 5
        ? ['visual', 'temporal', 'echo', 'env']
        : this.chapter >= 3
          ? ['visual', 'temporal', 'echo']
          : ['visual', 'temporal']
      const pick = types[Math.floor(Math.random() * types.length)]
      this.trigger(pick, 0.34, this.chapter >= 4 ? 0.9 : 0.45)
      this.nextAmbientAt = elapsed + this.ambientInterval()
    }

    const active = this.reduced ? this.pulseIntensity * 0.38 : this.pulseIntensity
    const wave = 0.5 + 0.5 * Math.sin(this.elapsed * 19.0)
    const tearOpacity = this.reduced ? 0 : active * (this.pulseType === 'visual' ? 0.32 : 0.14)
    const tearY = ((this.elapsed * 37) % 86) + 7

    return {
      intensity: active,
      chromatic: this.reduced ? 0 : active * 3.5,
      tearY,
      tearOpacity: tearOpacity * (0.45 + 0.55 * wave),
      staticAlpha: this.reduced ? active * 0.05 : active * 0.14,
      echoGhostOffset: this.chapter >= 2 ? (0.04 + this.chapter * 0.018 + active * 0.18) : active * 0.08,
      envFlip: this.envFlipTimer > 0,
      clockDrift: this.clockDrift,
      activeLabel: this.pulseLabel,
    }
  }
}
