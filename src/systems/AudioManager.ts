import type { ChapterId, SurfaceType } from '../data/types'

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
  private currentChapter: ChapterId | null = null
  private masterVol = 0.78
  private sfxVol = 0.85
  private musicVol = 0.65
  private voiceTimeouts: number[] = []
  private lastFootstep = 0
  private lastCrateTick = 0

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
    this.masterVol = master
    this.sfxVol = sfx
    this.musicVol = music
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

  private createNoiseBuffer(seconds = 3): AudioBuffer | null {
    if (!this.ctx) return null
    const len = this.ctx.sampleRate * seconds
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
      1: { humHz: 58, harmHz: 116, filterHz: 320, noiseAmt: 0.24 },   // Fluorescent hum + quiet ward air
      2: { humHz: 50, harmHz: 150, filterHz: 420, noiseAmt: 0.34 },   // Hollow corridor ventilation
      3: { humHz: 62, harmHz: 124, filterHz: 780, noiseAmt: 0.38 },   // Archive tape hiss + CRT whine
      4: { humHz: 68, harmHz: 102, filterHz: 360, noiseAmt: 0.28 },   // Soft waiting room murmur/air
      5: { humHz: 82, harmHz: 123, filterHz: 260, noiseAmt: 0.16 },   // Warm low domestic room tone
      6: { humHz: 73.4, harmHz: 110, filterHz: 460, noiseAmt: 0.22 }, // Converging resonant drone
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

  playFootstep(surface: SurfaceType, sprint: boolean, crouch: boolean) {
    if (!this.ctx || !this.sfxGain) return
    const now = this.ctx.currentTime
    const minGap = sprint ? 0.28 : crouch ? 0.56 : 0.41
    if (now - this.lastFootstep < minGap) return
    this.lastFootstep = now

    const dur = surface === 'carpet' ? 0.09 : 0.075
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate)
    const ch = buf.getChannelData(0)
    for (let i = 0; i < ch.length; i++) {
      const env = Math.exp(-i / (ch.length * 0.28))
      ch[i] = (Math.random() * 2 - 1) * env
    }
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    const filt = this.ctx.createBiquadFilter()
    filt.type = 'bandpass'
    filt.frequency.value = surface === 'tile' ? 1150 + Math.random() * 280 : surface === 'wood' ? 520 + Math.random() * 140 : 280 + Math.random() * 70
    filt.Q.value = surface === 'tile' ? 2.4 : 1.1
    const g = this.ctx.createGain()
    g.gain.value = (crouch ? 0.06 : sprint ? 0.16 : 0.11) * (surface === 'carpet' ? 0.72 : 1.0)
    src.connect(filt).connect(g).connect(this.sfxGain)
    src.start(now)
  }

  playMechanical(kind: 'plateDown' | 'plateUp' | 'switch' | 'doorOpen' | 'echoStart' | 'clue') {
    if (!this.ctx || !this.sfxGain) return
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
      osc.start(now); osc.stop(now + 0.24)
    } else if (kind === 'plateUp') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(88, now)
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.12)
      g.gain.setValueAtTime(0.08, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15)
      osc.start(now); osc.stop(now + 0.16)
    } else if (kind === 'switch') {
      osc.type = 'square'
      osc.frequency.setValueAtTime(420, now)
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.09)
      g.gain.setValueAtTime(0.09, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11)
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
      osc.start(now); osc.stop(now + 2.0)
    } else if (kind === 'echoStart') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(220, now)
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.45)
      g.gain.setValueAtTime(0.09, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.65)
      osc.start(now); osc.stop(now + 0.68)
    } else if (kind === 'clue') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(523.25, now)
      osc.frequency.setValueAtTime(659.25, now + 0.11)
      g.gain.setValueAtTime(0.08, now)
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55)
      osc.start(now); osc.stop(now + 0.58)
    }
  }

  playKeypadBeep(pitch = 1040) {
    if (!this.ctx || !this.sfxGain || this.masterVol <= 0.001 || this.sfxVol <= 0.001) return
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
    osc.start(now)
    osc.stop(now + 0.085)
  }

  playKeypadError() {
    if (!this.ctx || !this.sfxGain || this.masterVol <= 0.001 || this.sfxVol <= 0.001) return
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
      osc.start(now + offset)
      osc.stop(now + offset + 0.12)
    }
  }

  playKeypadUnlock() {
    if (!this.ctx || !this.sfxGain || this.masterVol <= 0.001 || this.sfxVol <= 0.001) return
    const now = this.ctx.currentTime
    // Two-note institutional confirmation chime
    for (const [offset, freq, dur] of [[0, 587.33, 0.18], [0.11, 880, 0.34]] as const) {
      const osc = this.ctx.createOscillator()
      const g = this.ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, now + offset)
      g.gain.setValueAtTime(0.0001, now + offset)
      g.gain.linearRampToValueAtTime(0.1, now + offset + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur)
      osc.connect(g).connect(this.sfxGain)
      osc.start(now + offset)
      osc.stop(now + offset + dur + 0.02)
    }
    // Mechanical solenoid latch clunk
    const latch = this.ctx.createOscillator()
    const lg = this.ctx.createGain()
    latch.type = 'triangle'
    latch.frequency.setValueAtTime(145, now + 0.18)
    latch.frequency.exponentialRampToValueAtTime(48, now + 0.28)
    lg.gain.setValueAtTime(0.16, now + 0.18)
    lg.gain.exponentialRampToValueAtTime(0.0001, now + 0.31)
    latch.connect(lg).connect(this.sfxGain)
    latch.start(now + 0.18)
    latch.stop(now + 0.33)
  }

  playCrateGrab(grab: boolean) {
    if (!this.ctx || !this.sfxGain || this.masterVol <= 0.001 || this.sfxVol <= 0.001) return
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
    osc.start(now)
    osc.stop(now + 0.18)
  }

  playCrateSlide(moving: boolean) {
    if (!moving || !this.ctx || !this.sfxGain || this.masterVol <= 0.001 || this.sfxVol <= 0.001) return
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
    src.start(now)
  }

  playValveTurn() {
    if (!this.ctx || !this.sfxGain || this.masterVol <= 0.001 || this.sfxVol <= 0.001) return
    const now = this.ctx.currentTime
    // Metallic ratchet scrape
    const dur = 0.09
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate)
    const ch = buf.getChannelData(0)
    for (let i = 0; i < ch.length; i++) {
      const env = Math.exp(-i / (ch.length * 0.35))
      ch[i] = (Math.random() * 2 - 1) * env
    }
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
    src.start(now)

    // Solid detent lock clunk
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(280, now + 0.045)
    osc.frequency.exponentialRampToValueAtTime(76, now + 0.14)
    g.gain.setValueAtTime(0.0001, now + 0.045)
    g.gain.linearRampToValueAtTime(0.15, now + 0.052)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
    osc.connect(g).connect(this.sfxGain)
    osc.start(now + 0.045)
    osc.stop(now + 0.18)
  }

  playGlitchBurst(intensity = 0.4) {
    if (!this.ctx || !this.sfxGain) return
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
    src.start(now); src.stop(now + 0.22)
  }

  playHeartbeat(strength = 1.0) {
    if (!this.ctx || !this.sfxGain) return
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
      osc.start(now + offset)
      osc.stop(now + offset + 0.24)
    }
  }

  playMusicCue(mood: 'discovery' | 'warm' | 'ending') {
    if (!this.ctx || !this.musicGain) return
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
    // Spatial subtle intercom/room crackle at exact 3D source
    if (this.ctx && this.sfxGain) {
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

  dispose() {
    this.stopVoice()
    if (this.ctx) {
      this.ctx.close().catch(() => {})
      this.ctx = null
    }
  }
}
