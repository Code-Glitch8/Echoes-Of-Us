import type { ChapterId, GlitchSnapshot, GlitchType } from '../data/types'

type ChapterGlitchProfile = {
  factor: number
  ambientBase: number
  ambientJitter: number
  ambientStrength: number
  ambientDuration: number
  ambientTypes: GlitchType[]
  tearScale: number
  staticScale: number
  ghostBase: number
  ghostBoost: number
  waveHz: number
}

const CHAPTER_PROFILES: Record<ChapterId, ChapterGlitchProfile> = {
  // 1: Subtle fluorescent ward unease
  1: {
    factor: 0.2,
    ambientBase: 25,
    ambientJitter: 9,
    ambientStrength: 0.24,
    ambientDuration: 0.48,
    ambientTypes: ['visual', 'temporal'],
    tearScale: 0.16,
    staticScale: 0.08,
    ghostBase: 0.015,
    ghostBoost: 0.08,
    waveHz: 2.2,
  },
  // 2: Repeating corridor skips
  2: {
    factor: 0.34,
    ambientBase: 18,
    ambientJitter: 7,
    ambientStrength: 0.3,
    ambientDuration: 0.58,
    ambientTypes: ['visual', 'temporal', 'echo'],
    tearScale: 0.2,
    staticScale: 0.1,
    ghostBase: 0.045,
    ghostBoost: 0.11,
    waveHz: 2.8,
  },
  // 3: Industrial tremor in the service spine
  3: {
    factor: 0.48,
    ambientBase: 14,
    ambientJitter: 7,
    ambientStrength: 0.34,
    ambientDuration: 0.68,
    ambientTypes: ['visual', 'spatial', 'temporal', 'echo'],
    tearScale: 0.22,
    staticScale: 0.11,
    ghostBase: 0.06,
    ghostBoost: 0.13,
    waveHz: 3.4,
  },
  // 4: Archive tape flutter & static
  4: {
    factor: 0.6,
    ambientBase: 12,
    ambientJitter: 6,
    ambientStrength: 0.36,
    ambientDuration: 0.78,
    ambientTypes: ['visual', 'temporal', 'audio', 'echo'],
    tearScale: 0.24,
    staticScale: 0.16,
    ghostBase: 0.075,
    ghostBoost: 0.15,
    waveHz: 3.8,
  },
  // 5: Controlled predictable phase-flicker in waiting room
  5: {
    factor: 0.7,
    ambientBase: 11,
    ambientJitter: 5,
    ambientStrength: 0.34,
    ambientDuration: 0.85,
    ambientTypes: ['visual', 'temporal', 'echo', 'env'],
    tearScale: 0.18,
    staticScale: 0.13,
    ghostBase: 0.095,
    ghostBoost: 0.17,
    waveHz: 2.68,
  },
  // 6: Warm overlapping domestic memories (softer tear/static, deeper echo)
  6: {
    factor: 0.76,
    ambientBase: 12,
    ambientJitter: 6,
    ambientStrength: 0.3,
    ambientDuration: 1.05,
    ambientTypes: ['echo', 'temporal', 'env'],
    tearScale: 0.1,
    staticScale: 0.07,
    ghostBase: 0.115,
    ghostBoost: 0.19,
    waveHz: 1.9,
  },
  // 7: Observation wing spatial misalignment
  7: {
    factor: 0.86,
    ambientBase: 9.5,
    ambientJitter: 4.5,
    ambientStrength: 0.38,
    ambientDuration: 0.94,
    ambientTypes: ['spatial', 'env', 'echo', 'temporal'],
    tearScale: 0.26,
    staticScale: 0.14,
    ghostBase: 0.13,
    ghostBoost: 0.21,
    waveHz: 4.1,
  },
  // 8: Intense convergence resolving gently (and clearing cleanly for finale)
  8: {
    factor: 0.96,
    ambientBase: 7.5,
    ambientJitter: 4,
    ambientStrength: 0.42,
    ambientDuration: 0.98,
    ambientTypes: ['visual', 'spatial', 'temporal', 'echo', 'env'],
    tearScale: 0.28,
    staticScale: 0.15,
    ghostBase: 0.15,
    ghostBoost: 0.23,
    waveHz: 4.5,
  },
}

/**
 * Progressive, event-driven glitch engine across Chapters 01–08.
 * Scales smoothly with user vfxIntensity & reducedEffects settings
 * using low-frequency modulation to avoid aggressive flashing.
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
  private nextAmbientAt = -1
  private elapsed = 0
  private resolved = false

  setChapter(chapter: ChapterId) {
    this.chapter = chapter
    this.pulseIntensity = 0
    this.pulseDecay = 1.6
    this.pulseType = 'visual'
    this.pulseLabel = null
    this.envFlipTimer = 0
    this.clockDrift = 0
    this.resolved = false
    this.nextAmbientAt = -1
  }

  setAccessibility(vfxIntensity: number, reducedEffects: boolean) {
    this.vfxScale = Math.max(0, Math.min(1, vfxIntensity))
    this.reduced = reducedEffects
  }

  /** Stops future glitches and gently fades active distortions out. */
  resolveGently() {
    this.resolved = true
    this.envFlipTimer = 0
    this.pulseLabel = null
    this.nextAmbientAt = Number.POSITIVE_INFINITY
    if (this.pulseIntensity > 0) {
      this.pulseDecay = Math.max(this.pulseDecay, this.pulseIntensity / 0.65)
    }
  }

  /** Instantly clears every temporary distortion for the sunlit Ward 04 finale. */
  resetForFinale() {
    this.resolved = true
    this.pulseIntensity = 0
    this.pulseDecay = 0
    this.pulseType = 'visual'
    this.pulseLabel = null
    this.envFlipTimer = 0
    this.clockDrift = 0
    this.nextAmbientAt = Number.POSITIVE_INFINITY
  }

  trigger(type: GlitchType, strength = 0.55, duration = 0.85, label?: string) {
    if (this.resolved || this.vfxScale <= 0.02) return
    const profile = this.profile()
    const cap = this.reduced ? 0.22 : 0.88
    const scaled = Math.min(cap, strength * profile.factor * Math.max(0.15, this.vfxScale))
    if (scaled >= this.pulseIntensity * 0.8) {
      this.pulseIntensity = scaled
      this.pulseDecay = scaled / Math.max(0.35, duration)
      this.pulseType = type
      this.pulseLabel = label ?? null
    }
    if (type === 'env' || type === 'spatial') {
      const flipDur = this.reduced ? 0.6 : duration * (this.chapter === 7 ? 2.4 : 2.0)
      this.envFlipTimer = Math.max(this.envFlipTimer, flipDur)
    }
    if (type === 'temporal') {
      this.clockDrift = -(this.chapter === 7 ? 2.1 : 1.6) * scaled
    }
  }

  private profile(): ChapterGlitchProfile {
    return CHAPTER_PROFILES[this.chapter] ?? CHAPTER_PROFILES[1]
  }

  private ambientInterval(): number {
    const p = this.profile()
    return p.ambientBase + Math.random() * p.ambientJitter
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

    if (this.resolved && this.pulseIntensity <= 0.0005 && this.envFlipTimer <= 0 && this.clockDrift === 0) {
      return {
        intensity: 0,
        chromatic: 0,
        tearY: 0,
        tearOpacity: 0,
        staticAlpha: 0,
        echoGhostOffset: 0,
        envFlip: false,
        clockDrift: 0,
        activeLabel: null,
      }
    }

    const p = this.profile()
    if (!this.resolved && this.vfxScale > 0.05) {
      if (this.nextAmbientAt < 0) {
        this.nextAmbientAt = elapsed + this.ambientInterval()
      } else if (elapsed > this.nextAmbientAt) {
        const pick = p.ambientTypes[Math.floor(Math.random() * p.ambientTypes.length)]
        this.trigger(pick, p.ambientStrength, p.ambientDuration)
        this.nextAmbientAt = elapsed + this.ambientInterval()
      }
    }

    const active = this.reduced ? this.pulseIntensity * 0.38 : this.pulseIntensity
    const wave = 0.5 + 0.5 * Math.sin(this.elapsed * p.waveHz)
    const secondaryWave = 0.5 + 0.5 * Math.sin(this.elapsed * (p.waveHz * 0.53) + 1.1)
    const tearBase = this.pulseType === 'visual' || this.pulseType === 'spatial' ? p.tearScale : p.tearScale * 0.45
    const tearOpacity = this.reduced ? 0 : active * tearBase * (0.55 + 0.45 * wave)
    const tearY = this.chapter === 3
      ? 48 + Math.sin(this.elapsed * 2.1) * 32
      : ((this.elapsed * (18 + this.chapter * 2.4)) % 86) + 7
    const staticFactor = this.pulseType === 'audio' ? p.staticScale * 1.25 : p.staticScale
    const ghostScale = this.resolved ? 0 : (this.reduced ? Math.min(0.06, p.ghostBase * 0.5 + active * 0.04) : p.ghostBase + active * p.ghostBoost)

    return {
      intensity: active * (0.85 + 0.15 * secondaryWave),
      chromatic: this.reduced ? 0 : active * (this.chapter === 7 ? 3.8 : 3.2),
      tearY,
      tearOpacity,
      staticAlpha: this.reduced ? active * 0.04 : active * staticFactor,
      echoGhostOffset: ghostScale,
      envFlip: !this.resolved && this.envFlipTimer > 0,
      clockDrift: this.clockDrift,
      activeLabel: this.pulseLabel,
    }
  }
}
