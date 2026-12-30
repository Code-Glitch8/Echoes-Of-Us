import type { ChapterId, SurfaceType } from '../data/types'

type ProjectorNodes = {
  osc: OscillatorNode
  sub: OscillatorNode
  noise: AudioBufferSourceNode
  lfo: OscillatorNode
  gain: GainNode
  nodes: AudioNode[]
}

/**
 * Procedural Web Audio soundscape, spatialized voice bed, footsteps,
 * puzzle mechanics & sparse minimal piano/pad score.
 * Requires zero external audio downloads.
 */
export class AudioManager {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private ambientGain: GainNode | null = null
  private sfxGain: GainNode | null = null
  private musicGain: GainNode | null = null
  private ambientNodes: AudioNode[] = []
  private activeOneShots = new Set<AudioScheduledSourceNode>()
  private projectorNodes: ProjectorNodes | null = null
  private currentChapter: ChapterId | null = null
  private masterVol = 0.78
  private sfxVol = 0.85
  private musicVol = 0.65
  private voiceTimeouts: number[] = []
  private lastFootstep = 0
  private lastEchoStepAt = 0
  private lastCrateTick = 0
  private lastCooldowns = new Map<string, number>()

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {})
      }
      return
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      this.ctx = new AC()
      this.masterGain = this.ctx.createGain()
      this.ambientGain = this.ctx.createGain()
      this.sfxGain = this.ctx.createGain()
      this.musicGain = this.ctx.createGain()
      this.ambientGain.connect(this.masterGain)
      this.sfxGain.connect(this.masterGain)
      this.musicGain.connect(this.masterGain)
      this.masterGain.connect(this.ctx.destination)
      this.applyVolumes()
    } catch {
      this.ctx = null
    }
  }

  setVolumes(master: number, sfx: number, music: number) {
    this.masterVol = Math.max(0, Math.min(1, master))
    this.sfxVol = Math.max(0, Math.min(1, sfx))
    this.musicVol = Math.max(0, Math.min(1, music))
    this.applyVolumes()
  }

  private applyVolumes() {
    if (!this.ctx || !this.masterGain || !this.ambientGain || !this.sfxGain || !this.musicGain) return
    const now = this.ctx.currentTime
    this.masterGain.gain.setTargetAtTime(this.masterVol, now, 0.08)
    this.ambientGain.gain.setTargetAtTime(0.28, now, 0.25)
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.05)
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.45, now, 0.12)
  }

  private canPlaySfx(): boolean {
    return Boolean(this.ctx && this.sfxGain && this.masterVol > 0.001 && this.sfxVol > 0.001)
  }

  private canPlayMusic(): boolean {
    return Boolean(this.ctx && this.musicGain && this.masterVol > 0.001 && this.musicVol > 0.001)
  }

  private throttled(key: string, minGap: number): boolean {
    if (!this.ctx) return true
    const now = this.ctx.currentTime
    const prev = this.lastCooldowns.get(key) ?? -Infinity
    if (now - prev < minGap) return true
    this.lastCooldowns.set(key, now)
    return false
  }

  private trackSource(src: AudioScheduledSourceNode, extraCleanup: AudioNode[] = []) {
    this.activeOneShots.add(src)
    src.onended = () => {
      this.activeOneShots.delete(src)
      try { src.disconnect() } catch { /* ignore */ }
      for (const nd of extraCleanup) {
        try { nd.disconnect() } catch { /* ignore */ }
      }
    }
  }

  private createOutputNode(pan = 0): { node: AudioNode; tempPanner: StereoPannerNode | null } | null {
    if (!this.ctx || !this.sfxGain) return null
    const clampedPan = Math.max(-1, Math.min(1, pan))
    if (Math.abs(clampedPan) > 0.005 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner()
      panner.pan.value = clampedPan
      panner.connect(this.sfxGain)
      return { node: panner, tempPanner: panner }
    }
    return { node: this.sfxGain, tempPanner: null }
  }

  private createNoiseBuffer(seconds = 3): AudioBuffer | null {
    if (!this.ctx) return null
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds))
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const data = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1
      last = (last + 0.04 * white) / 1.04
      data[i] = last * 2.2
    }
    return buf
  }

  private createWhiteNoiseBuffer(seconds = 0.2, decayExp?: number): AudioBuffer | null {
    if (!this.ctx) return null
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds))
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) {
      const env = decayExp ? Math.exp(-i / (len * decayExp)) : 1
      data[i] = (Math.random() * 2 - 1) * env
    }
    return buf
  }

  setChapterAmbience(chapter: ChapterId) {
    if (!this.ctx || !this.ambientGain || this.currentChapter === chapter) return
    this.currentChapter = chapter
    const now = this.ctx.currentTime

    // Fade out and stop previous ambience
    for (const nd of this.ambientNodes) {
      if (nd instanceof OscillatorNode || nd instanceof AudioBufferSourceNode) {
        try { nd.stop(now + 0.4) } catch { /* ignore */ }
      }
      try { nd.disconnect() } catch { /* ignore */ }
    }
    this.ambientNodes = []

    const profiles: Record<ChapterId, { humHz: number; harmHz: number; filterHz: number; noiseAmt: number }> = {
      1: { humHz: 58, harmHz: 116, filterHz: 320, noiseAmt: 0.24 },     // Fluorescent hum + quiet ward air
      2: { humHz: 50, harmHz: 150, filterHz: 420, noiseAmt: 0.34 },     // Hollow corridor ventilation
      3: { humHz: 44, harmHz: 88, filterHz: 240, noiseAmt: 0.40 },      // Industrial shaft rumble + lift machinery
      4: { humHz: 62, harmHz: 124, filterHz: 780, noiseAmt: 0.38 },     // Archive tape hiss + CRT whine
      5: { humHz: 68, harmHz: 102, filterHz: 360, noiseAmt: 0.28 },     // Soft waiting room murmur/air
      6: { humHz: 82, harmHz: 123, filterHz: 260, noiseAmt: 0.16 },     // Warm low domestic room tone
      7: { humHz: 54.5, harmHz: 109, filterHz: 510, noiseAmt: 0.30 },   // Observation wing detuned drone
      8: { humHz: 73.4, harmHz: 110, filterHz: 460, noiseAmt: 0.22 },   // Converging resonant drone
    }
    const p = profiles[chapter]

    const hum = this.ctx.createOscillator()
    hum.type = 'sine'
    hum.frequency.value = p.humHz
    const humG = this.ctx.createGain()
    humG.gain.value = 0.08
    hum.connect(humG).connect(this.ambientGain)
    hum.start(now)

    const harm = this.ctx.createOscillator()
    harm.type = 'triangle'
    harm.frequency.value = p.harmHz
    const harmFilter = this.ctx.createBiquadFilter()
    harmFilter.type = 'lowpass'
    harmFilter.frequency.value = 240
    const harmG = this.ctx.createGain()
    harmG.gain.value = 0.028
    harm.connect(harmFilter).connect(harmG).connect(this.ambientGain)
    harm.start(now)

    this.ambientNodes.push(hum, humG, harm, harmFilter, harmG)

    const buf = this.createNoiseBuffer(4)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      const lp = this.ctx.createBiquadFilter()
      lp.type = 'bandpass'
      lp.frequency.value = p.filterHz
      lp.Q.value = 0.7
      const ng = this.ctx.createGain()
      ng.gain.value = p.noiseAmt
      src.connect(lp).connect(ng).connect(this.ambientGain)
      src.start(now)
      this.ambientNodes.push(src, lp, ng)
    }
  }

  /**
   * Realistic 5-surface footsteps with optional volume scale and stereo pan
   * for player cadence and spatialized Echo replay.
   * Default pan (0) uses walk/crouch/sprint cadence guard so per-frame calls stay safe.
   */
  playFootstep(surface: SurfaceType, volumeScale = 1, pan = 0) {
    if (!this.canPlaySfx() || !this.ctx) return
    const scale = Math.max(0, Math.min(1.8, volumeScale))
    if (scale <= 0.005) return

    const now = this.ctx.currentTime
    const isPanned = Math.abs(pan) > 0.005
    if (isPanned) {
      if (now - this.lastEchoStepAt < 0.08) return
      this.lastEchoStepAt = now
    } else {
      const minGap = scale > 1.15 ? 0.28 : scale < 0.75 ? 0.52 : 0.39
      if (now - this.lastFootstep < minGap) return
      this.lastFootstep = now
    }

    const out = this.createOutputNode(pan)
    if (!out) return
    const baseGain = 0.115 * scale
    const cleanup = out.tempPanner ? [out.tempPanner] : []

    if (surface === 'tile') {
      const buf = this.createWhiteNoiseBuffer(0.068, 0.24)
      if (buf) {
        const src = this.ctx.createBufferSource()
        src.buffer = buf
        const bp = this.ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.frequency.value = 1280 + Math.random() * 340
        bp.Q.value = 2.6
        const g = this.ctx.createGain()
        g.gain.value = baseGain * 1.05
        src.connect(bp).connect(g).connect(out.node)
        this.trackSource(src, [bp, g, ...cleanup])
        src.start(now)
      }
      const click = this.ctx.createOscillator()
      const cg = this.ctx.createGain()
      click.type = 'triangle'
      click.frequency.setValueAtTime(1650 + Math.random() * 240, now)
      click.frequency.exponentialRampToValueAtTime(620, now + 0.022)
      cg.gain.setValueAtTime(baseGain * 0.26, now)
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.028)
      click.connect(cg).connect(out.node)
      this.trackSource(click, buf ? [cg] : [cg, ...cleanup])
      click.start(now)
      click.stop(now + 0.032)
    } else if (surface === 'carpet') {
      const buf = this.createNoiseBuffer(0.11)
      if (buf) {
        const src = this.ctx.createBufferSource()
        src.buffer = buf
        const lp = this.ctx.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = 270 + Math.random() * 65
        const g = this.ctx.createGain()
        g.gain.setValueAtTime(baseGain * 0.72, now)
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1)
        src.connect(lp).connect(g).connect(out.node)
        this.trackSource(src, [lp, g, ...cleanup])
        src.start(now)
        src.stop(now + 0.11)
      }
      const thud = this.ctx.createOscillator()
      const tg = this.ctx.createGain()
      thud.type = 'sine'
      thud.frequency.setValueAtTime(92 + Math.random() * 14, now)
      thud.frequency.exponentialRampToValueAtTime(46, now + 0.065)
      tg.gain.setValueAtTime(baseGain * 0.32, now)
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.075)
      thud.connect(tg).connect(out.node)
      this.trackSource(thud, buf ? [tg] : [tg, ...cleanup])
      thud.start(now)
      thud.stop(now + 0.08)
    } else if (surface === 'wood') {
      const buf = this.createWhiteNoiseBuffer(0.08, 0.28)
      if (buf) {
        const src = this.ctx.createBufferSource()
        src.buffer = buf
        const bp = this.ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.frequency.value = 470 + Math.random() * 150
        bp.Q.value = 1.9
        const g = this.ctx.createGain()
        g.gain.value = baseGain * 0.9
        src.connect(bp).connect(g).connect(out.node)
        this.trackSource(src, [bp, g])
        src.start(now)
      }
      const hollow = this.ctx.createOscillator()
      const hg = this.ctx.createGain()
      hollow.type = 'triangle'
      hollow.frequency.setValueAtTime(165 + Math.random() * 28, now)
      hollow.frequency.exponentialRampToValueAtTime(76, now + 0.09)
      hg.gain.setValueAtTime(baseGain * 0.62, now)
      hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.11)
      hollow.connect(hg).connect(out.node)
      this.trackSource(hollow, [hg, ...cleanup])
      hollow.start(now)
      hollow.stop(now + 0.12)
    } else if (surface === 'metal') {
      const buf = this.createWhiteNoiseBuffer(0.075, 0.22)
      if (buf) {
        const src = this.ctx.createBufferSource()
        src.buffer = buf
        const bp = this.ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.frequency.value = 1950 + Math.random() * 450
        bp.Q.value = 3.2
        const g = this.ctx.createGain()
        g.gain.value = baseGain * 0.92
        src.connect(bp).connect(g).connect(out.node)
        this.trackSource(src, [bp, g])
        src.start(now)
      }
      // Subtle inharmonic grate ring
      const jitter = 0.96 + Math.random() * 0.08
      const partials: ReadonlyArray<readonly [number, number, number]> = [
        [412 * jitter, 0.23, 0.22],
        [678 * jitter, 0.16, 0.14],
      ]
      partials.forEach(([hz, dur, amp], idx) => {
        if (!this.ctx) return
        const osc = this.ctx.createOscillator()
        const g = this.ctx.createGain()
        osc.type = idx === 0 ? 'triangle' : 'sine'
        osc.frequency.setValueAtTime(hz, now)
        osc.frequency.exponentialRampToValueAtTime(hz * 0.95, now + dur)
        g.gain.setValueAtTime(baseGain * amp, now)
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
        osc.connect(g).connect(out.node)
        this.trackSource(osc, idx === 0 ? [g, ...cleanup] : [g])
        osc.start(now)
        osc.stop(now + dur + 0.02)
      })
    } else {
      // 'concrete': dense gritty tap with heavy heel impact
      const buf = this.createWhiteNoiseBuffer(0.09, 0.26)
      if (buf) {
        const src = this.ctx.createBufferSource()
        src.buffer = buf
        const bp = this.ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.frequency.value = 620 + Math.random() * 240
        bp.Q.value = 0.95
        const g = this.ctx.createGain()
        g.gain.value = baseGain * 0.98
        src.connect(bp).connect(g).connect(out.node)
        this.trackSource(src, [bp, g, ...cleanup])
        src.start(now)
      }
      const grit = this.createWhiteNoiseBuffer(0.055, 0.3)
      if (grit) {
        const gsrc = this.ctx.createBufferSource()
        gsrc.buffer = grit
        const hp = this.ctx.createBiquadFilter()
        hp.type = 'highpass'
        hp.frequency.value = 2500
        const gg = this.ctx.createGain()
        gg.gain.value = baseGain * 0.22
        gsrc.connect(hp).connect(gg).connect(out.node)
        this.trackSource(gsrc, [hp, gg])
        gsrc.start(now)
      }
      const heel = this.ctx.createOscillator()
      const hg = this.ctx.createGain()
      heel.type = 'sine'
      heel.frequency.setValueAtTime(118 + Math.random() * 16, now)
      heel.frequency.exponentialRampToValueAtTime(52, now + 0.055)
      hg.gain.setValueAtTime(baseGain * 0.56, now)
      hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.068)
      heel.connect(hg).connect(out.node)
      this.trackSource(heel, buf ? [hg] : [hg, ...cleanup])
      heel.start(now)
      heel.stop(now + 0.075)
    }
  }

  playMechanical(kind: 'plateDown' | 'plateUp' | 'switch' | 'doorOpen' | 'echoStart' | 'clue') {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return
    const now = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.connect(g).connect(this.sfxGain)

    if (kind === 'plateDown') {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(160, now)
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.16)
      g.gain.setValueAtTime(0.18, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
      this.trackSource(osc, [g])
      osc.start(now); osc.stop(now + 0.24)
    } else if (kind === 'plateUp') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(88, now)
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.12)
      g.gain.setValueAtTime(0.08, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15)
      this.trackSource(osc, [g])
      osc.start(now); osc.stop(now + 0.16)
    } else if (kind === 'switch') {
      osc.type = 'square'
      osc.frequency.setValueAtTime(420, now)
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.09)
      g.gain.setValueAtTime(0.09, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11)
      this.trackSource(osc, [g])
      osc.start(now); osc.stop(now + 0.12)
    } else if (kind === 'doorOpen') {
      osc.type = 'sawtooth'
      const lp = this.ctx.createBiquadFilter()
      lp.type = 'lowpass'; lp.frequency.value = 180
      osc.disconnect(); osc.connect(lp).connect(g).connect(this.sfxGain)
      osc.frequency.setValueAtTime(54, now)
      osc.frequency.linearRampToValueAtTime(82, now + 1.4)
      g.gain.setValueAtTime(0.18, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.9)
      this.trackSource(osc, [lp, g])
      osc.start(now); osc.stop(now + 2.0)
    } else if (kind === 'echoStart') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(220, now)
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.45)
      g.gain.setValueAtTime(0.09, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.65)
      this.trackSource(osc, [g])
      osc.start(now); osc.stop(now + 0.68)
    } else if (kind === 'clue') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(523.25, now)
      osc.frequency.setValueAtTime(659.25, now + 0.11)
      g.gain.setValueAtTime(0.08, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55)
      this.trackSource(osc, [g])
      osc.start(now); osc.stop(now + 0.58)
    }
  }

  playKeypadBeep(pitch = 1040) {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return
    const now = this.ctx.currentTime
    const freq = pitch < 100 ? 960 * Math.max(0.5, pitch) : pitch
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(0.085, now + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075)
    osc.connect(g).connect(this.sfxGain)
    this.trackSource(osc, [g])
    osc.start(now)
    osc.stop(now + 0.085)
  }

  playKeypadError() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return
    const now = this.ctx.currentTime
    for (const offset of [0, 0.14]) {
      const osc = this.ctx.createOscillator()
      const lp = this.ctx.createBiquadFilter()
      const g = this.ctx.createGain()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(168, now + offset)
      osc.frequency.linearRampToValueAtTime(132, now + offset + 0.1)
      lp.type = 'lowpass'
      lp.frequency.value = 540
      g.gain.setValueAtTime(0.0001, now + offset)
      g.gain.linearRampToValueAtTime(0.11, now + offset + 0.012)
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.11)
      osc.connect(lp).connect(g).connect(this.sfxGain)
      this.trackSource(osc, [lp, g])
      osc.start(now + offset)
      osc.stop(now + offset + 0.12)
    }
  }

  playKeypadUnlock() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return
    const now = this.ctx.currentTime
    for (const [offset, freq, dur] of [[0, 587.33, 0.18], [0.11, 880, 0.34]] as const) {
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, now + offset)
      g.gain.setValueAtTime(0.0001, now + offset)
      g.gain.linearRampToValueAtTime(0.1, now + offset + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur)
      osc.connect(g).connect(this.sfxGain)
      this.trackSource(osc, [g])
      osc.start(now + offset)
      osc.stop(now + offset + dur + 0.02)
    }
    const latch = this.ctx.createOscillator()
    const lg = this.ctx.createGain()
    latch.type = 'triangle'
    latch.frequency.setValueAtTime(145, now + 0.18)
    latch.frequency.exponentialRampToValueAtTime(48, now + 0.28)
    lg.gain.setValueAtTime(0.16, now + 0.18)
    lg.gain.exponentialRampToValueAtTime(0.0001, now + 0.31)
    latch.connect(lg).connect(this.sfxGain)
    this.trackSource(latch, [lg])
    latch.start(now + 0.18)
    latch.stop(now + 0.33)
  }

  playCrateGrab(grab: boolean) {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return
    const now = this.ctx.currentTime
    const osc = this.ctx.createOscillator()
    const lp = this.ctx.createBiquadFilter()
    const g = this.ctx.createGain()
    osc.type = 'triangle'
    if (grab) {
      osc.frequency.setValueAtTime(92, now)
      osc.frequency.exponentialRampToValueAtTime(128, now + 0.09)
      g.gain.setValueAtTime(0.13, now)
    } else {
      osc.frequency.setValueAtTime(118, now)
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.14)
      g.gain.setValueAtTime(0.18, now)
    }
    lp.type = 'lowpass'
    lp.frequency.value = 360
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
    osc.connect(lp).connect(g).connect(this.sfxGain)
    this.trackSource(osc, [lp, g])
    osc.start(now)
    osc.stop(now + 0.18)
  }

  playCrateSlide(moving: boolean) {
    if (!moving || !this.canPlaySfx() || !this.ctx || !this.sfxGain) return
    const now = this.ctx.currentTime
    if (now - this.lastCrateTick < 0.22) return
    this.lastCrateTick = now

    const dur = 0.085
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate)
    const ch = buf.getChannelData(0)
    for (let i = 0; i < ch.length; i++) {
      const env = Math.sin((i / ch.length) * Math.PI)
      ch[i] = (Math.random() * 2 - 1) * env
    }
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 185 + Math.random() * 45
    bp.Q.value = 1.6
    const g = this.ctx.createGain()
    g.gain.value = 0.055
    src.connect(bp).connect(g).connect(this.sfxGain)
    this.trackSource(src, [bp, g])
    src.start(now)
  }

  playValveTurn() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain) return
    const now = this.ctx.currentTime
    const dur = 0.09
    const buf = this.createWhiteNoiseBuffer(dur, 0.35)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(1450, now)
      bp.frequency.exponentialRampToValueAtTime(780, now + dur)
      bp.Q.value = 4.2
      const ng = this.ctx.createGain()
      ng.gain.value = 0.11
      src.connect(bp).connect(ng).connect(this.sfxGain)
      this.trackSource(src, [bp, ng])
      src.start(now)
    }

    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(280, now + 0.045)
    osc.frequency.exponentialRampToValueAtTime(76, now + 0.14)
    g.gain.setValueAtTime(0.0001, now + 0.045)
    g.gain.linearRampToValueAtTime(0.15, now + 0.052)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
    osc.connect(g).connect(this.sfxGain)
    this.trackSource(osc, [g])
    osc.start(now + 0.045)
    osc.stop(now + 0.18)
  }

  // --- New mechanism SFX ---

  playProjectorHum(on: boolean) {
    if (!this.ctx || !this.sfxGain) return
    const now = this.ctx.currentTime
    if (!on) {
      this.stopProjectorHum(false)
      return
    }
    if (this.projectorNodes) {
      this.projectorNodes.gain.gain.setTargetAtTime(0.042, now, 0.14)
      return
    }
    const masterG = this.ctx.createGain()
    masterG.gain.setValueAtTime(0.0001, now)
    masterG.gain.linearRampToValueAtTime(0.042, now + 0.28)
    masterG.connect(this.sfxGain)

    const osc = this.ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = 60
    const og = this.ctx.createGain()
    og.gain.value = 0.45
    osc.connect(og).connect(masterG)
    osc.start(now)

    const sub = this.ctx.createOscillator()
    sub.type = 'triangle'
    sub.frequency.value = 120
    const subLp = this.ctx.createBiquadFilter()
    subLp.type = 'lowpass'
    subLp.frequency.value = 260
    const sg = this.ctx.createGain()
    sg.gain.value = 0.22
    sub.connect(subLp).connect(sg).connect(masterG)
    sub.start(now)

    const buf = this.createNoiseBuffer(2)
    const noise = this.ctx.createBufferSource()
    if (buf) noise.buffer = buf
    noise.loop = true
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 820
    bp.Q.value = 2.0
    const ng = this.ctx.createGain()
    ng.gain.value = 0.22

    // Subtle 16Hz film-gate flutter
    const lfo = this.ctx.createOscillator()
    lfo.type = 'sine'
    lfo.frequency.value = 16
    const lfoG = this.ctx.createGain()
    lfoG.gain.value = 0.11
    lfo.connect(lfoG).connect(ng.gain)
    noise.connect(bp).connect(ng).connect(masterG)
    noise.start(now)
    lfo.start(now)

    this.projectorNodes = {
      osc,
      sub,
      noise,
      lfo,
      gain: masterG,
      nodes: [masterG, og, subLp, sg, bp, ng, lfoG],
    }
  }

  private stopProjectorHum(immediate: boolean) {
    const p = this.projectorNodes
    if (!p || !this.ctx) {
      this.projectorNodes = null
      return
    }
    this.projectorNodes = null
    const now = this.ctx.currentTime
    const fade = immediate ? 0.02 : 0.24
    p.gain.gain.cancelScheduledValues(now)
    p.gain.gain.setTargetAtTime(0.0001, now, fade * 0.35)
    const stopAt = now + fade + 0.04
    for (const src of [p.osc, p.sub, p.noise, p.lfo]) {
      try { src.stop(stopAt) } catch { /* ignore */ }
    }
    p.osc.onended = () => {
      for (const nd of [p.osc, p.sub, p.noise, p.lfo, ...p.nodes]) {
        try { nd.disconnect() } catch { /* ignore */ }
      }
    }
  }

  playMirrorClick() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('mirrorClick', 0.08)) return
    const now = this.ctx.currentTime
    const buf = this.createWhiteNoiseBuffer(0.036, 0.22)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 2600 + Math.random() * 250
      bp.Q.value = 4.5
      const g = this.ctx.createGain()
      g.gain.value = 0.095
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now)
    }
    const tick = this.ctx.createOscillator()
    const tg = this.ctx.createGain()
    tick.type = 'sine'
    tick.frequency.setValueAtTime(1320, now)
    tick.frequency.exponentialRampToValueAtTime(940, now + 0.045)
    tg.gain.setValueAtTime(0.065, now)
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.05)
    tick.connect(tg).connect(this.sfxGain)
    this.trackSource(tick, [tg])
    tick.start(now)
    tick.stop(now + 0.055)
  }

  playShutterClunk() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('shutter', 0.12)) return
    const now = this.ctx.currentTime
    const buf = this.createWhiteNoiseBuffer(0.055, 0.25)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(1450, now)
      bp.frequency.exponentialRampToValueAtTime(760, now + 0.05)
      bp.Q.value = 2.6
      const g = this.ctx.createGain()
      g.gain.value = 0.11
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now)
    }
    const thud = this.ctx.createOscillator()
    const tg = this.ctx.createGain()
    thud.type = 'triangle'
    thud.frequency.setValueAtTime(195, now + 0.015)
    thud.frequency.exponentialRampToValueAtTime(68, now + 0.095)
    tg.gain.setValueAtTime(0.0001, now + 0.015)
    tg.gain.linearRampToValueAtTime(0.14, now + 0.022)
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.11)
    thud.connect(tg).connect(this.sfxGain)
    this.trackSource(thud, [tg])
    thud.start(now + 0.015)
    thud.stop(now + 0.12)
  }

  playDoorRelease() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('doorRelease', 0.15)) return
    const now = this.ctx.currentTime
    const buf = this.createWhiteNoiseBuffer(0.09, 0.3)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(1180, now)
      bp.frequency.exponentialRampToValueAtTime(620, now + 0.085)
      bp.Q.value = 3.2
      const g = this.ctx.createGain()
      g.gain.value = 0.11
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now)
    }
    const bolt = this.ctx.createOscillator()
    const bg = this.ctx.createGain()
    bolt.type = 'triangle'
    bolt.frequency.setValueAtTime(152, now)
    bolt.frequency.exponentialRampToValueAtTime(58, now + 0.12)
    bg.gain.setValueAtTime(0.16, now)
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)
    bolt.connect(bg).connect(this.sfxGain)
    this.trackSource(bolt, [bg])
    bolt.start(now)
    bolt.stop(now + 0.15)
  }

  playDoorCloser() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('doorCloser', 0.2)) return
    const now = this.ctx.currentTime
    const buf = this.createNoiseBuffer(0.24)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(680, now)
      bp.frequency.exponentialRampToValueAtTime(280, now + 0.22)
      bp.Q.value = 1.4
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.06, now + 0.03)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now)
      src.stop(now + 0.24)
    }
    const seat = this.ctx.createOscillator()
    const sg = this.ctx.createGain()
    seat.type = 'sine'
    seat.frequency.setValueAtTime(112, now + 0.15)
    seat.frequency.exponentialRampToValueAtTime(54, now + 0.24)
    sg.gain.setValueAtTime(0.0001, now + 0.15)
    sg.gain.linearRampToValueAtTime(0.11, now + 0.16)
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.25)
    seat.connect(sg).connect(this.sfxGain)
    this.trackSource(seat, [sg])
    seat.start(now + 0.15)
    seat.stop(now + 0.26)
  }

  playFuseInsert() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('fuse', 0.1)) return
    const now = this.ctx.currentTime
    const buf = this.createWhiteNoiseBuffer(0.032, 0.22)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 2150
      bp.Q.value = 3.8
      const g = this.ctx.createGain()
      g.gain.value = 0.095
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now)
    }
    const clip = this.ctx.createOscillator()
    const cg = this.ctx.createGain()
    clip.type = 'triangle'
    clip.frequency.setValueAtTime(245, now)
    clip.frequency.exponentialRampToValueAtTime(92, now + 0.065)
    cg.gain.setValueAtTime(0.12, now)
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.075)
    clip.connect(cg).connect(this.sfxGain)
    this.trackSource(clip, [cg])
    clip.start(now)
    clip.stop(now + 0.08)

    const hum = this.ctx.createOscillator()
    const hg = this.ctx.createGain()
    hum.type = 'sawtooth'
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 340
    hum.frequency.value = 120
    hg.gain.setValueAtTime(0.0001, now + 0.025)
    hg.gain.linearRampToValueAtTime(0.04, now + 0.035)
    hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.09)
    hum.connect(lp).connect(hg).connect(this.sfxGain)
    this.trackSource(hum, [lp, hg])
    hum.start(now + 0.025)
    hum.stop(now + 0.095)
  }

  playTrolleyRoll() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('trolley', 0.18)) return
    const now = this.ctx.currentTime
    const buf = this.createNoiseBuffer(0.18)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 210 + Math.random() * 55
      bp.Q.value = 1.4
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.068, now + 0.04)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17)
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now)
      src.stop(now + 0.18)
    }
    const tick = this.ctx.createOscillator()
    const tg = this.ctx.createGain()
    tick.type = 'sine'
    tick.frequency.value = 840 + Math.random() * 140
    tg.gain.setValueAtTime(0.015, now + 0.05)
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.095)
    tick.connect(tg).connect(this.sfxGain)
    this.trackSource(tick, [tg])
    tick.start(now + 0.05)
    tick.stop(now + 0.1)
  }

  playWinchCrank() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('winch', 0.22)) return
    const now = this.ctx.currentTime
    for (const [offset, hz] of [[0, 920], [0.055, 1260]] as const) {
      const buf = this.createWhiteNoiseBuffer(0.036, 0.22)
      if (!buf) continue
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = hz + Math.random() * 120
      bp.Q.value = 4.6
      const g = this.ctx.createGain()
      g.gain.value = 0.095
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now + offset)
    }
    const gear = this.ctx.createOscillator()
    const lp = this.ctx.createBiquadFilter()
    const gg = this.ctx.createGain()
    gear.type = 'sawtooth'
    gear.frequency.setValueAtTime(84, now)
    gear.frequency.linearRampToValueAtTime(64, now + 0.15)
    lp.type = 'lowpass'
    lp.frequency.value = 260
    gg.gain.setValueAtTime(0.06, now)
    gg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
    gear.connect(lp).connect(gg).connect(this.sfxGain)
    this.trackSource(gear, [lp, gg])
    gear.start(now)
    gear.stop(now + 0.17)
  }

  playChainTighten() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('chain', 0.2)) return
    const now = this.ctx.currentTime
    const pings: ReadonlyArray<readonly [number, number]> = [
      [0, 1480],
      [0.045, 2120],
      [0.095, 1740],
    ]
    for (const [offset, hz] of pings) {
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(hz + (Math.random() - 0.5) * 90, now + offset)
      osc.frequency.exponentialRampToValueAtTime(hz * 0.9, now + offset + 0.08)
      g.gain.setValueAtTime(0.045, now + offset)
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.085)
      osc.connect(g).connect(this.sfxGain)
      this.trackSource(osc, [g])
      osc.start(now + offset)
      osc.stop(now + offset + 0.09)
    }
  }

  playBrakeClunk() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('brake', 0.22)) return
    const now = this.ctx.currentTime
    const slam = this.ctx.createOscillator()
    const sg = this.ctx.createGain()
    slam.type = 'triangle'
    slam.frequency.setValueAtTime(112, now)
    slam.frequency.exponentialRampToValueAtTime(38, now + 0.22)
    sg.gain.setValueAtTime(0.21, now)
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.25)
    slam.connect(sg).connect(this.sfxGain)
    this.trackSource(slam, [sg])
    slam.start(now)
    slam.stop(now + 0.27)

    const ring = this.ctx.createOscillator()
    const rg = this.ctx.createGain()
    ring.type = 'sine'
    ring.frequency.setValueAtTime(308, now)
    ring.frequency.exponentialRampToValueAtTime(286, now + 0.17)
    rg.gain.setValueAtTime(0.07, now)
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
    ring.connect(rg).connect(this.sfxGain)
    this.trackSource(ring, [rg])
    ring.start(now)
    ring.stop(now + 0.2)

    const grit = this.createWhiteNoiseBuffer(0.075, 0.24)
    if (grit) {
      const src = this.ctx.createBufferSource()
      src.buffer = grit
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 980
      bp.Q.value = 2.0
      const ng = this.ctx.createGain()
      ng.gain.value = 0.09
      src.connect(bp).connect(ng).connect(this.sfxGain)
      this.trackSource(src, [bp, ng])
      src.start(now)
    }
  }

  playLiftMove() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('lift', 0.26)) return
    const now = this.ctx.currentTime
    const motor = this.ctx.createOscillator()
    const lp = this.ctx.createBiquadFilter()
    const mg = this.ctx.createGain()
    motor.type = 'sawtooth'
    motor.frequency.setValueAtTime(56, now)
    motor.frequency.linearRampToValueAtTime(61, now + 0.26)
    lp.type = 'lowpass'
    lp.frequency.value = 165
    mg.gain.setValueAtTime(0.0001, now)
    mg.gain.linearRampToValueAtTime(0.068, now + 0.05)
    mg.gain.exponentialRampToValueAtTime(0.0001, now + 0.29)
    motor.connect(lp).connect(mg).connect(this.sfxGain)
    this.trackSource(motor, [lp, mg])
    motor.start(now)
    motor.stop(now + 0.31)

    const rail = this.createNoiseBuffer(0.28)
    if (rail) {
      const src = this.ctx.createBufferSource()
      src.buffer = rail
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 175
      bp.Q.value = 1.6
      const rg = this.ctx.createGain()
      rg.gain.setValueAtTime(0.0001, now)
      rg.gain.linearRampToValueAtTime(0.055, now + 0.06)
      rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.27)
      src.connect(bp).connect(rg).connect(this.sfxGain)
      this.trackSource(src, [bp, rg])
      src.start(now)
      src.stop(now + 0.29)
    }
  }

  playTapeStart() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('tapeStart', 0.16)) return
    const now = this.ctx.currentTime
    const clunk = this.ctx.createOscillator()
    const cg = this.ctx.createGain()
    clunk.type = 'triangle'
    clunk.frequency.setValueAtTime(175, now)
    clunk.frequency.exponentialRampToValueAtTime(64, now + 0.08)
    cg.gain.setValueAtTime(0.14, now)
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.095)
    clunk.connect(cg).connect(this.sfxGain)
    this.trackSource(clunk, [cg])
    clunk.start(now)
    clunk.stop(now + 0.1)

    const spin = this.ctx.createOscillator()
    const sg = this.ctx.createGain()
    spin.type = 'sine'
    spin.frequency.setValueAtTime(140, now + 0.03)
    spin.frequency.exponentialRampToValueAtTime(380, now + 0.26)
    sg.gain.setValueAtTime(0.0001, now + 0.03)
    sg.gain.linearRampToValueAtTime(0.04, now + 0.12)
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.28)
    spin.connect(sg).connect(this.sfxGain)
    this.trackSource(spin, [sg])
    spin.start(now + 0.03)
    spin.stop(now + 0.3)
  }

  playTapeComplete() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('tapeComplete', 0.18)) return
    const now = this.ctx.currentTime
    const stopThud = this.ctx.createOscillator()
    const stg = this.ctx.createGain()
    stopThud.type = 'triangle'
    stopThud.frequency.setValueAtTime(132, now)
    stopThud.frequency.exponentialRampToValueAtTime(55, now + 0.07)
    stg.gain.setValueAtTime(0.11, now)
    stg.gain.exponentialRampToValueAtTime(0.0001, now + 0.085)
    stopThud.connect(stg).connect(this.sfxGain)
    this.trackSource(stopThud, [stg])
    stopThud.start(now)
    stopThud.stop(now + 0.095)

    for (const [offset, hz] of [[0.03, 440], [0.14, 554.37]] as const) {
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(hz, now + offset)
      g.gain.setValueAtTime(0.0001, now + offset)
      g.gain.linearRampToValueAtTime(0.068, now + offset + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.36)
      osc.connect(g).connect(this.sfxGain)
      this.trackSource(osc, [g])
      osc.start(now + offset)
      osc.stop(now + offset + 0.38)
    }
  }

  playPatchPlug() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('patchPlug', 0.08)) return
    const now = this.ctx.currentTime
    const buf = this.createWhiteNoiseBuffer(0.045, 0.25)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 1620
      bp.Q.value = 2.8
      const g = this.ctx.createGain()
      g.gain.value = 0.085
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now)
    }
    const pop = this.ctx.createOscillator()
    const pg = this.ctx.createGain()
    pop.type = 'triangle'
    pop.frequency.setValueAtTime(520, now + 0.015)
    pop.frequency.exponentialRampToValueAtTime(140, now + 0.06)
    pg.gain.setValueAtTime(0.11, now + 0.015)
    pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.07)
    pop.connect(pg).connect(this.sfxGain)
    this.trackSource(pop, [pg])
    pop.start(now + 0.015)
    pop.stop(now + 0.075)
  }

  playWaveformLock() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('waveformLock', 0.2)) return
    const now = this.ctx.currentTime
    const click = this.createWhiteNoiseBuffer(0.025, 0.2)
    if (click) {
      const src = this.ctx.createBufferSource()
      src.buffer = click
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 1900
      bp.Q.value = 3.5
      const cg = this.ctx.createGain()
      cg.gain.value = 0.065
      src.connect(bp).connect(cg).connect(this.sfxGain)
      this.trackSource(src, [bp, cg])
      src.start(now)
    }
    for (const hz of [392.0, 587.33]) {
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = hz
      g.gain.setValueAtTime(0.0001, now + 0.01)
      g.gain.linearRampToValueAtTime(0.068, now + 0.04)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.56)
      osc.connect(g).connect(this.sfxGain)
      this.trackSource(osc, [g])
      osc.start(now + 0.01)
      osc.stop(now + 0.58)
    }
  }

  playPhaseShift(toPhased: boolean) {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('phaseShift', 0.28)) return
    const now = this.ctx.currentTime
    const buf = this.createNoiseBuffer(0.22)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(toPhased ? 620 : 1380, now)
      bp.frequency.exponentialRampToValueAtTime(toPhased ? 1460 : 520, now + 0.19)
      bp.Q.value = 2.8
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.042, now + 0.06)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.21)
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now)
      src.stop(now + 0.22)
    }
    const tone = this.ctx.createOscillator()
    const tg = this.ctx.createGain()
    tone.type = 'sine'
    tone.frequency.setValueAtTime(toPhased ? 330 : 440, now)
    tone.frequency.exponentialRampToValueAtTime(toPhased ? 440 : 330, now + 0.18)
    tg.gain.setValueAtTime(0.0001, now)
    tg.gain.linearRampToValueAtTime(0.024, now + 0.05)
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.19)
    tone.connect(tg).connect(this.sfxGain)
    this.trackSource(tone, [tg])
    tone.start(now)
    tone.stop(now + 0.2)
  }

  playCurtainSlide() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('curtain', 0.35)) return
    const now = this.ctx.currentTime
    const buf = this.createNoiseBuffer(0.36)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(520, now)
      bp.frequency.linearRampToValueAtTime(780, now + 0.14)
      bp.frequency.linearRampToValueAtTime(420, now + 0.32)
      bp.Q.value = 1.2
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.linearRampToValueAtTime(0.075, now + 0.07)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34)
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now)
      src.stop(now + 0.36)
    }
    for (const offset of [0.03, 0.11, 0.21]) {
      const ring = this.createWhiteNoiseBuffer(0.018, 0.25)
      if (!ring) continue
      const src = this.ctx.createBufferSource()
      src.buffer = ring
      const hp = this.ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 2800 + Math.random() * 800
      const rg = this.ctx.createGain()
      rg.gain.value = 0.025
      src.connect(hp).connect(rg).connect(this.sfxGain)
      this.trackSource(src, [hp, rg])
      src.start(now + offset)
    }
  }

  playLampClick() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('lamp', 0.08)) return
    const now = this.ctx.currentTime
    for (const [offset, hz] of [[0, 2400], [0.032, 1800]] as const) {
      const buf = this.createWhiteNoiseBuffer(0.022, 0.2)
      if (!buf) continue
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = hz
      bp.Q.value = 4.2
      const g = this.ctx.createGain()
      g.gain.value = offset === 0 ? 0.085 : 0.055
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now + offset)
    }
  }

  playTimerTick() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('timerTick', 0.45)) return
    const now = this.ctx.currentTime
    const buf = this.createWhiteNoiseBuffer(0.022, 0.18)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 3100
      bp.Q.value = 5.0
      const g = this.ctx.createGain()
      g.gain.value = 0.068
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now)
    }
    const tap = this.ctx.createOscillator()
    const tg = this.ctx.createGain()
    tap.type = 'sine'
    tap.frequency.setValueAtTime(760, now)
    tap.frequency.exponentialRampToValueAtTime(420, now + 0.02)
    tg.gain.setValueAtTime(0.025, now)
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.024)
    tap.connect(tg).connect(this.sfxGain)
    this.trackSource(tap, [tg])
    tap.start(now)
    tap.stop(now + 0.028)
  }

  playTimerRing() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('timerRing', 0.6)) return
    const now = this.ctx.currentTime
    const bellFreqs = [1180, 2410, 3580]
    for (const strike of [0, 0.075, 0.15, 0.34, 0.415]) {
      bellFreqs.forEach((hz, idx) => {
        if (!this.ctx || !this.sfxGain) return
        const osc = this.ctx.createOscillator()
        const g = this.ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = hz
        const amp = idx === 0 ? 0.055 : idx === 1 ? 0.032 : 0.018
        g.gain.setValueAtTime(0.0001, now + strike)
        g.gain.linearRampToValueAtTime(amp, now + strike + 0.005)
        g.gain.exponentialRampToValueAtTime(0.0001, now + strike + 0.24)
        osc.connect(g).connect(this.sfxGain)
        this.trackSource(osc, [g])
        osc.start(now + strike)
        osc.stop(now + strike + 0.25)
      })
    }
  }

  playPartitionSlide() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('partition', 0.65)) return
    const now = this.ctx.currentTime
    const rumble = this.ctx.createOscillator()
    const rlp = this.ctx.createBiquadFilter()
    const rg = this.ctx.createGain()
    rumble.type = 'sawtooth'
    rumble.frequency.setValueAtTime(46, now)
    rumble.frequency.linearRampToValueAtTime(52, now + 0.68)
    rlp.type = 'lowpass'
    rlp.frequency.value = 115
    rg.gain.setValueAtTime(0.0001, now)
    rg.gain.linearRampToValueAtTime(0.11, now + 0.12)
    rg.gain.linearRampToValueAtTime(0.085, now + 0.65)
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.85)
    rumble.connect(rlp).connect(rg).connect(this.sfxGain)
    this.trackSource(rumble, [rlp, rg])
    rumble.start(now)
    rumble.stop(now + 0.88)

    const railNoise = this.createNoiseBuffer(0.82)
    if (railNoise) {
      const src = this.ctx.createBufferSource()
      src.buffer = railNoise
      const lp = this.ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 165
      const ng = this.ctx.createGain()
      ng.gain.setValueAtTime(0.0001, now)
      ng.gain.linearRampToValueAtTime(0.095, now + 0.1)
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.8)
      src.connect(lp).connect(ng).connect(this.sfxGain)
      this.trackSource(src, [lp, ng])
      src.start(now)
      src.stop(now + 0.82)
    }

    // Weighted lock thunk at rail end
    const lock = this.ctx.createOscillator()
    const lg = this.ctx.createGain()
    lock.type = 'triangle'
    lock.frequency.setValueAtTime(108, now + 0.75)
    lock.frequency.exponentialRampToValueAtTime(36, now + 0.92)
    lg.gain.setValueAtTime(0.0001, now + 0.75)
    lg.gain.linearRampToValueAtTime(0.17, now + 0.76)
    lg.gain.exponentialRampToValueAtTime(0.0001, now + 0.95)
    lock.connect(lg).connect(this.sfxGain)
    this.trackSource(lock, [lg])
    lock.start(now + 0.75)
    lock.stop(now + 0.97)
  }

  playTrackSave() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('trackSave', 0.12)) return
    const now = this.ctx.currentTime
    const buf = this.createWhiteNoiseBuffer(0.025, 0.2)
    if (buf) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 1650
      bp.Q.value = 3.4
      const g = this.ctx.createGain()
      g.gain.value = 0.068
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now)
    }
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(329.63, now + 0.015)
    osc.frequency.setValueAtTime(392.0, now + 0.065)
    g.gain.setValueAtTime(0.0001, now + 0.015)
    g.gain.linearRampToValueAtTime(0.06, now + 0.025)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15)
    osc.connect(g).connect(this.sfxGain)
    this.trackSource(osc, [g])
    osc.start(now + 0.015)
    osc.stop(now + 0.16)
  }

  playTrackSync() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('trackSync', 0.14)) return
    const now = this.ctx.currentTime
    for (const [offset, hz] of [[0, 1420], [0.04, 1880]] as const) {
      const buf = this.createWhiteNoiseBuffer(0.024, 0.22)
      if (!buf) continue
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = hz
      bp.Q.value = 3.8
      const g = this.ctx.createGain()
      g.gain.value = 0.062
      src.connect(bp).connect(g).connect(this.sfxGain)
      this.trackSource(src, [bp, g])
      src.start(now + offset)
    }
    for (const hz of [261.63, 392.0]) {
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.value = hz
      g.gain.setValueAtTime(0.0001, now + 0.03)
      g.gain.linearRampToValueAtTime(0.045, now + 0.045)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)
      osc.connect(g).connect(this.sfxGain)
      this.trackSource(osc, [g])
      osc.start(now + 0.03)
      osc.stop(now + 0.24)
    }
  }

  playHintChime() {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('hint', 0.25)) return
    const now = this.ctx.currentTime
    for (const [offset, hz] of [[0, 523.25], [0.1, 783.99]] as const) {
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = hz
      g.gain.setValueAtTime(0.0001, now + offset)
      g.gain.linearRampToValueAtTime(0.052, now + offset + 0.03)
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.72)
      osc.connect(g).connect(this.sfxGain)
      this.trackSource(osc, [g])
      osc.start(now + offset)
      osc.stop(now + offset + 0.75)
    }
  }

  playGlitchBurst(intensity = 0.4) {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('glitch', 0.14)) return
    const now = this.ctx.currentTime
    const buf = this.createNoiseBuffer(0.25)
    if (!buf) return
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1600 + Math.random() * 1400
    bp.Q.value = 3.5
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.05 * intensity, now)
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2)
    src.connect(bp).connect(g).connect(this.sfxGain)
    this.trackSource(src, [bp, g])
    src.start(now); src.stop(now + 0.22)
  }

  playHeartbeat(strength = 1.0) {
    if (!this.canPlaySfx() || !this.ctx || !this.sfxGain || this.throttled('heartbeat', 0.35)) return
    const now = this.ctx.currentTime
    for (const [offset, freq, gain] of [[0, 62, 0.22], [0.22, 54, 0.14]] as const) {
      const osc = this.ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + offset)
      osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.16)
      const g = this.ctx.createGain()
      g.gain.setValueAtTime(gain * strength, now + offset)
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22)
      osc.connect(g).connect(this.sfxGain)
      this.trackSource(osc, [g])
      osc.start(now + offset)
      osc.stop(now + offset + 0.24)
    }
  }

  playMusicCue(mood: 'discovery' | 'warm' | 'ending') {
    if (!this.canPlayMusic() || !this.ctx || !this.musicGain) return
    const now = this.ctx.currentTime
    const chords: Record<typeof mood, number[]> = {
      discovery: [220.0, 261.63, 329.63, 392.0],         // Am7 quiet mystery
      warm: [196.0, 246.94, 293.66, 369.99],             // Gmaj7 warm nostalgia
      ending: [261.63, 329.63, 392.0, 493.88, 587.33],   // Cmaj9 peaceful resolution
    }
    const notes = chords[mood]
    notes.forEach((hz, i) => {
      if (!this.ctx || !this.musicGain) return
      const osc = this.ctx.createOscillator()
      osc.type = i % 2 === 0 ? 'sine' : 'triangle'
      osc.frequency.value = hz
      const lp = this.ctx.createBiquadFilter()
      lp.type = 'lowpass'; lp.frequency.value = mood === 'ending' ? 1400 : 880
      const g = this.ctx.createGain()
      const start = now + i * (mood === 'ending' ? 0.42 : 0.26)
      const tail = mood === 'ending' ? 7.5 : 4.2
      g.gain.setValueAtTime(0.0001, start)
      g.gain.linearRampToValueAtTime(0.11, start + 0.65)
      g.gain.exponentialRampToValueAtTime(0.0001, start + tail)
      osc.connect(lp).connect(g).connect(this.musicGain)
      osc.start(start)
      osc.stop(start + tail + 0.1)
    })
  }

  updateListener(pos: [number, number, number], yaw: number) {
    if (!this.ctx) return
    const l = this.ctx.listener
    if (l.positionX) {
      l.positionX.value = pos[0]
      l.positionY.value = pos[1]
      l.positionZ.value = pos[2]
      l.forwardX.value = -Math.sin(yaw)
      l.forwardY.value = 0
      l.forwardZ.value = -Math.cos(yaw)
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0
    }
  }

  playSpatialVoice(lines: string[], pos: [number, number, number], occluded = false, onSubtitle?: (text: string) => void) {
    this.stopVoice()
    if (this.canPlaySfx() && this.ctx && this.sfxGain) {
      const now = this.ctx.currentTime
      const buf = this.createNoiseBuffer(0.6)
      if (buf) {
        const src = this.ctx.createBufferSource()
        src.buffer = buf
        const panner = this.ctx.createPanner()
        panner.panningModel = 'HRTF'
        panner.distanceModel = 'inverse'
        panner.refDistance = 1.6
        panner.maxDistance = 16
        panner.positionX.value = pos[0]
        panner.positionY.value = pos[1]
        panner.positionZ.value = pos[2]
        const filter = this.ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = occluded ? 680 : 1850
        const g = this.ctx.createGain()
        g.gain.setValueAtTime(0.06, now)
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.55)
        src.connect(filter).connect(panner).connect(g).connect(this.sfxGain)
        this.trackSource(src, [filter, panner, g])
        src.start(now)
      }
    }

    let delay = 0
    lines.forEach((line) => {
      const tid = window.setTimeout(() => {
        onSubtitle?.(line)
        if ('speechSynthesis' in window && this.masterVol > 0.001) {
          try {
            const u = new SpeechSynthesisUtterance(line)
            u.rate = occluded ? 0.78 : 0.84
            u.pitch = occluded ? 0.82 : 0.90
            u.volume = Math.max(0.05, Math.min(1.0, (occluded ? 0.36 : 0.52) * this.masterVol))
            window.speechSynthesis.speak(u)
          } catch {
            // Browser speech API unavailable — subtitle remains visible
          }
        }
      }, delay)
      this.voiceTimeouts.push(tid)
      delay += Math.max(1750, line.length * 46)
    })
  }

  stopVoice() {
    for (const id of this.voiceTimeouts) window.clearTimeout(id)
    this.voiceTimeouts = []
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel() } catch { /* ignore */ }
    }
  }

  /**
   * Immediately halts all spatial voice, ambient beds, continuous hums, and active
   * SFX emitters for the Level 8 sunlit Ward 04 finale transition without closing
   * the AudioContext or silencing music cues.
   */
  stopAllEmitters() {
    this.stopVoice()
    this.stopProjectorHum(true)

    const now = this.ctx?.currentTime ?? 0
    for (const nd of this.ambientNodes) {
      if (nd instanceof OscillatorNode || nd instanceof AudioBufferSourceNode) {
        try { nd.stop(now + 0.02) } catch { /* ignore */ }
      }
      try { nd.disconnect() } catch { /* ignore */ }
    }
    this.ambientNodes = []
    this.currentChapter = null

    for (const src of this.activeOneShots) {
      try { src.stop(now) } catch { /* ignore */ }
      try { src.disconnect() } catch { /* ignore */ }
    }
    this.activeOneShots.clear()
    this.lastCooldowns.clear()
  }

  dispose() {
    this.stopAllEmitters()
    if (this.ctx) {
      this.ctx.close().catch(() => {})
      this.ctx = null
    }
  }
}
