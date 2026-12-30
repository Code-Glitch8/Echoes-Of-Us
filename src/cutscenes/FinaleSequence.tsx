import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { sampleRunAt } from '../echo/EchoPlayback'
import { EndingActorAvatar, EchoCharacter } from '../characters/CharacterRigs'
import { VISITOR_CHAIR_POS } from '../data/chapters'
import type { Pose, Run } from '../data/types'

export type FinaleHUDState = {
  blackout: number
  dizzy: number
  eyelidPct: number
  subtitle: string | null
  speaker: 'voice' | 'caption'
  showTitle: boolean
  vibrant: boolean
}

const DEFAULT_FALLBACK_RUN: Run = [
  { t: 0, x: -0.6, y: 1.65, feetY: 0, z: 1.8, yaw: 0.4, pitch: 0 },
  { t: 2.4, x: -1.85, y: 1.65, feetY: 0, z: -0.7, yaw: 0.4, pitch: 0 },
  { t: 4.4, x: -2.35, y: 1.65, feetY: 0, z: -2.15, yaw: 0.2, pitch: 0 },
]

// Exact timeline (seconds)
const T_FOLLOW_END = 2.6
const T_STOP_TURN_END = 3.9
const T_WALK_CHAIR_END = 7.4
const T_CRY_DARK_END = 15.2
const T_BLACKOUT_END = 17.6
const T_WAKE_LOOK_END = 31.0
const T_ZOOM_END = 37.8
const T_TITLE_END = 43.2

const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}

type LineCue = { from: number; to: number; text: string; speaker: 'voice' | 'caption' }

const FINALE_LINES: LineCue[] = [
  { from: 2.7, to: 5.5, text: 'Wait… he stopped.', speaker: 'caption' },
  { from: 7.8, to: 10.6, text: 'Please… wake up.', speaker: 'voice' },
  { from: 11.0, to: 13.6, text: 'I can\'t do this alone. Please come back to me…', speaker: 'voice' },
  { from: 18.6, to: 22.0, text: 'I was right here… holding your hand the entire time.', speaker: 'voice' },
  { from: 22.5, to: 26.2, text: 'Every night, hoping you\'d open your eyes… and you finally woke up.', speaker: 'voice' },
  { from: 26.8, to: 30.2, text: 'I thought I lost you. You\'re really back.', speaker: 'voice' },
]

const CHAIR_ROT_Y = -0.18
const SEAT_YAW = Math.PI + CHAIR_ROT_Y // EchoBody adds PI -> world rot -0.18 facing bed (+Z)
// Exact FK-verified world point of clasped hands right above open near-side mattress edge
const HELD_HANDS_W = { x: -0.222, y: 0.761, z: 4.833 }

export function FinaleDirector({
  recordedRun,
  onHUD,
  onVibrant,
  onHeartbeat,
  onVoice,
  onComplete,
}: {
  recordedRun: Run
  onHUD: (state: FinaleHUDState) => void
  onVibrant: (v: boolean) => void
  onHeartbeat: (strength: number) => void
  onVoice: (line: string) => void
  onComplete: () => void
}) {
  const { camera } = useThree()
  const elapsed = useRef(0)
  const done = useRef(false)
  const vibrantSent = useRef(false)
  const lastHudEmit = useRef(0)
  const lastLine = useRef('')
  const nextBeat = useRef(8.2)
  const echoPoseRef = useRef<Pose>({ t: 0, x: -0.6, y: 1.65, feetY: 0, z: 1.8, yaw: 0, pitch: 0 })
  const echoOpacityRef = useRef(0.86)
  const echoClipRef = useRef<string | undefined>(undefined)

  const run = recordedRun.length >= 2 ? recordedRun : DEFAULT_FALLBACK_RUN
  const dur = run[run.length - 1].t
  const halfPose = sampleRunAt(run, dur * 0.52) ?? { t: 0, x: -1.4, y: 1.65, feetY: 0, z: -0.2, yaw: 0.4, pitch: 0 }
  const chairX = VISITOR_CHAIR_POS.x
  const chairZ = VISITOR_CHAIR_POS.z

  const startCamPos = useRef(new THREE.Vector3(-0.35, 1.65, 2.35))
  useEffect(() => {
    startCamPos.current.copy(camera.position)
    elapsed.current = 0
    done.current = false
    vibrantSent.current = false
    lastLine.current = ''
    nextBeat.current = 8.4
    onVibrant(false)
  }, [])

  // Store mutable echo state directly inside refs + trigger lightweight rerender at ~20Hz via onHUD
  useFrame((_, delta) => {
    if (done.current) return
    elapsed.current += Math.min(delta, 0.05)
    const t = elapsed.current

    // 1. Update Echo/Younger Brother movement & animation state
    if (t < T_FOLLOW_END) {
      const u = smooth(t / T_FOLLOW_END)
      const p = sampleRunAt(run, u * dur * 0.52) ?? halfPose
      echoPoseRef.current = { ...p, t }
      echoOpacityRef.current = 0.86
      echoClipRef.current = undefined
    } else if (t < T_STOP_TURN_END) {
      const u = smooth((t - T_FOLLOW_END) / (T_STOP_TURN_END - T_FOLLOW_END))
      const toChairYaw = Math.atan2(chairX - halfPose.x, chairZ - halfPose.z)
      const dYaw = Math.atan2(Math.sin(toChairYaw - halfPose.yaw), Math.cos(toChairYaw - halfPose.yaw))
      echoPoseRef.current = { ...halfPose, t, yaw: halfPose.yaw + dYaw * u + Math.PI }
      echoOpacityRef.current = 0.86 + u * 0.06
      echoClipRef.current = 'Idle'
    } else if (t < T_WALK_CHAIR_END) {
      // Two-leg approach around the WEST side of the oak visitor chair to its front
      // (chair at (-0.20, 4.38) rotY=-0.18 facing +Z; backrest z ~ 4.06, front lip z ~ 4.705,
      // open bed mattress edge z ~ 4.96) so the brother never clips the backrest or armrests.
      const u = (t - T_STOP_TURN_END) / (T_WALK_CHAIR_END - T_STOP_TURN_END)
      const sx = halfPose.x
      const sz = halfPose.z
      const wp1x = chairX - 0.72 // -0.92 (well west of chair left edge ~-0.56)
      const wp1z = chairZ + 0.38 //  4.76 (clear of bed mattress edge at 4.96 & chair lip)
      const wp2x = chairX        // -0.20 (centered directly in front of chair seat)
      const wp2z = chairZ + 0.40 //  4.78
      const seatYaw = SEAT_YAW

      let px: number
      let pz: number
      let pyaw: number
      let clip = 'Walk'

      if (u < 0.56) {
        const k = smooth(u / 0.56)
        px = THREE.MathUtils.lerp(sx, wp1x, k)
        pz = THREE.MathUtils.lerp(sz, wp1z, k)
        pyaw = Math.atan2(wp1x - sx, wp1z - sz) + Math.PI
      } else if (u < 0.80) {
        const k = smooth((u - 0.56) / 0.24)
        px = THREE.MathUtils.lerp(wp1x, wp2x, k)
        pz = THREE.MathUtils.lerp(wp1z, wp2z, k)
        pyaw = Math.atan2(wp2x - wp1x, wp2z - wp1z) + Math.PI
      } else if (u < 0.90) {
        // Turn in front of the chair to face the bed (+Z)
        const k = smooth((u - 0.80) / 0.10)
        const fromYaw = Math.atan2(wp2x - wp1x, wp2z - wp1z) + Math.PI
        const dYaw = Math.atan2(Math.sin(seatYaw - fromYaw), Math.cos(seatYaw - fromYaw))
        px = wp2x
        pz = wp2z
        pyaw = fromYaw + dYaw * k
        clip = 'Idle'
      } else {
        // Step back cleanly onto the seat cushion without crossing the backrest
        const k = smooth((u - 0.90) / 0.10)
        px = THREE.MathUtils.lerp(wp2x, chairX, k)
        pz = THREE.MathUtils.lerp(wp2z, chairZ, k)
        pyaw = seatYaw
        clip = 'SitIdle'
      }

      echoPoseRef.current = {
        t,
        x: px,
        y: clip === 'SitIdle' ? 1.32 : 1.65,
        feetY: 0,
        z: pz,
        yaw: pyaw,
        pitch: 0,
      }
      echoOpacityRef.current = 0.92 + Math.min(1, u) * 0.08
      echoClipRef.current = clip
    } else if (t < T_BLACKOUT_END) {
      // Seated in chair beside the bed facing +Z toward bed, 100% solid opaque younger brother crying!
      echoPoseRef.current = {
        t,
        x: chairX,
        y: 1.32,
        feetY: 0,
        z: chairZ,
        yaw: SEAT_YAW, // EchoBody adds PI -> world rot = -0.18 facing bed (+Z)!
        pitch: 0,
      }
      echoOpacityRef.current = 1.0
      echoClipRef.current = t < T_WALK_CHAIR_END + 0.9 ? 'SitIdle' : 'SitCry'
    }

    // 2. Heartbeat audio during dizziness
    if (t >= 8.2 && t <= 16.0 && t >= nextBeat.current) {
      const intensity = Math.min(1.0, (t - 8.2) / 6.0)
      onHeartbeat(0.55 + intensity * 0.55)
      nextBeat.current = t + Math.max(0.58, 1.08 - intensity * 0.42)
    }

    // 3. Switch Ward 04 into clean sunlit vibrant hospital room during complete blackout!
    if (t >= 15.8 && !vibrantSent.current) {
      vibrantSent.current = true
      onVibrant(true)
    }

    // 4. Camera choreography
    if (t < T_WALK_CHAIR_END) {
      // Protagonist turns gently watching the Echo stop and walk back to the chair by the bed
      const lookX = echoPoseRef.current.x
      const lookZ = echoPoseRef.current.z
      camera.position.lerp(new THREE.Vector3(-0.35, 1.65, 2.35), 0.04)
      camera.lookAt(lookX, 1.22, lookZ)
    } else if (t < T_BLACKOUT_END) {
      // Walk closer in shock / dizziness as younger brother cries beside the bed
      const u = smooth((t - T_WALK_CHAIR_END) / (T_CRY_DARK_END - T_WALK_CHAIR_END))
      const sway = t > 9.5 ? Math.sin(t * 2.6) * 0.08 * u : 0
      const roll = t > 9.5 ? Math.sin(t * 1.9) * 0.14 * u : 0
      camera.position.set(
        THREE.MathUtils.lerp(-0.35, 0.25, u) + sway,
        THREE.MathUtils.lerp(1.65, 1.48, u) - u * 0.08,
        THREE.MathUtils.lerp(2.35, 3.35, u),
      )
      camera.lookAt(chairX, 0.88 + Math.sin(t * 2.1) * 0.05 * u, chairZ)
      camera.rotation.z += roll
    } else if (t < T_WAKE_LOOK_END) {
      // Opening eyes lying on the hospital bed pillow: glance warmly at younger brother's face,
      // tilt down to see their clasped hands over the open mattress edge, pan softly across sunlit ward!
      const u = (t - T_BLACKOUT_END) / (T_WAKE_LOOK_END - T_BLACKOUT_END)
      const eyePos = new THREE.Vector3(-0.62, 1.18, 5.38)
      const brotherFace = new THREE.Vector3(chairX - 0.04, 1.02, chairZ + 0.20)
      const claspedHands = new THREE.Vector3(HELD_HANDS_W.x, HELD_HANDS_W.y, HELD_HANDS_W.z)
      const wardSweep = new THREE.Vector3(1.85, 1.48, 3.25)

      let lookTarget: THREE.Vector3
      if (u < 0.22) {
        // Wake up focusing right on younger brother's relieved face
        lookTarget = brotherFace
      } else if (u < 0.36) {
        // Naturally glance down at their clasped hands
        const k = smooth((u - 0.22) / 0.14)
        lookTarget = brotherFace.clone().lerp(claspedHands, k)
      } else if (u < 0.62) {
        // Hold warmly on their clasped hands with subtle alive breathing motion
        const sway = Math.sin((u - 0.36) * Math.PI * 2) * 0.025
        lookTarget = claspedHands.clone().add(new THREE.Vector3(sway, 0.02, 0))
      } else if (u < 0.84) {
        // Softly take in the bright sunlit Ward 04, then return to brother & hands
        const k = Math.sin(((u - 0.62) / 0.22) * Math.PI)
        lookTarget = brotherFace.clone().lerp(claspedHands, 0.45).lerp(wardSweep, k * 0.72)
      } else {
        // Settle cleanly on brother + clasped hands before pulling back
        const k = smooth((u - 0.84) / 0.16)
        lookTarget = brotherFace.clone().lerp(claspedHands, 0.55 + k * 0.1)
      }

      // Gently lean POV camera slightly north-west during the hands hold for crystal-clear framing
      const leanK = u < 0.36 ? 0 : u < 0.62 ? smooth((u - 0.36) / 0.12) : u < 0.84 ? 1 - smooth((u - 0.62) / 0.22) : 0
      camera.position.set(
        THREE.MathUtils.lerp(eyePos.x, -0.78, leanK),
        THREE.MathUtils.lerp(eyePos.y, 1.24, leanK),
        THREE.MathUtils.lerp(eyePos.z, 5.02, leanK),
      )
      camera.lookAt(lookTarget)
    } else {
      // Smooth zoom-out south of the IV stand (-1.3, 3.6) and west of the privacy screen (3.7, 2.4),
      // clearing the headboard (+0.18 m) and framing BOTH brothers' faces AND their clasped hands
      // completely unobstructed in sunlit Ward 04 under the centered title!
      const u = smooth((t - T_WAKE_LOOK_END) / (T_ZOOM_END - T_WAKE_LOOK_END))
      camera.position.set(
        THREE.MathUtils.lerp(-0.62, -1.78, u),
        THREE.MathUtils.lerp(1.18, 1.80, u),
        THREE.MathUtils.lerp(5.38, 4.40, u),
      )
      camera.lookAt(
        THREE.MathUtils.lerp(HELD_HANDS_W.x, -0.28, u),
        THREE.MathUtils.lerp(HELD_HANDS_W.y + 0.12, 0.90, u),
        THREE.MathUtils.lerp(HELD_HANDS_W.z, 4.92, u),
      )
    }

    // 5. Subtitle cues + spatial voice
    const cue = FINALE_LINES.find((l) => t >= l.from && t <= l.to)
    const key = cue ? cue.text : ''
    if (key !== lastLine.current) {
      lastLine.current = key
      if (cue && cue.speaker === 'voice') onVoice(cue.text)
    }

    // 6. Compute screen effects & push throttled UI state (~18 Hz)
    const now = performance.now()
    if (now - lastHudEmit.current >= 55 || t >= T_TITLE_END) {
      lastHudEmit.current = now
      const dizzy = t >= 9.6 && t < T_BLACKOUT_END
        ? Math.min(1, (t - 9.6) / 4.8)
        : 0
      let blackout = 0
      if (t >= 13.8 && t < T_BLACKOUT_END) {
        blackout = smooth((t - 13.8) / 1.4)
      } else if (t >= T_BLACKOUT_END && t < T_BLACKOUT_END + 1.0) {
        blackout = 1 - smooth((t - T_BLACKOUT_END) / 1.0)
      } else if (t >= T_TITLE_END - 1.4) {
        blackout = smooth((t - (T_TITLE_END - 1.4)) / 1.4)
      }

      // Eyelid blink opening from black at wake-up (opens -> brief blink -> wide clear!)
      let eyelidPct = 0
      if (t >= T_BLACKOUT_END && t < T_BLACKOUT_END + 3.4) {
        const w = t - T_BLACKOUT_END
        if (w < 1.1) eyelidPct = 50 * (1 - smooth(w / 1.1)) + 16
        else if (w < 1.55) eyelidPct = 16 + 34 * smooth((w - 1.1) / 0.45)
        else eyelidPct = 50 * (1 - smooth((w - 1.55) / 1.85))
      }

      onHUD({
        blackout,
        dizzy,
        eyelidPct,
        subtitle: cue ? cue.text : null,
        speaker: cue?.speaker ?? 'caption',
        showTitle: t >= T_ZOOM_END - 0.8 && t < T_TITLE_END - 0.4,
        vibrant: t >= 15.8,
      })
    }

    if (t >= T_TITLE_END) {
      done.current = true
      onComplete()
    }
  })

  const showAwakeActors = elapsed.current >= 15.8
  return (
    <>
      {/* During Phases 1–4, the Echo plays out using the real progressive aging younger brother model */}
      {!showAwakeActors && (
        <EchoCharacter
          pose={echoPoseRef.current}
          chapter={8}
          opacityOverride={echoOpacityRef.current}
          clipOverride={echoClipRef.current}
        />
      )}
      {/* During Phases 5–7 (clean vibrant sunlit Ward 04), BOTH real solid humans appear together! */}
      {showAwakeActors && (
        <>
          <EndingActorAvatar
            file="models/characters/younger-brother.glb"
            position={[chairX, 0, chairZ]}
            rotationY={CHAIR_ROT_Y}
            scale={1.0}
            clip="SitHoldHand"
          />
          <EndingActorAvatar
            file="models/characters/player-character.glb"
            position={[-0.08, 0.0, 5.45]}
            rotationY={Math.PI * 0.5}
            scale={1.0}
            clip="LieBedHoldHand"
          />
        </>
      )}
    </>
  )
}

export function FinaleOverlay({
  hud,
  onSkip,
}: {
  hud: FinaleHUDState
  onSkip: () => void
}) {
  return (
    <>
      {hud.dizzy > 0.02 && (
        <div
          className="finale-dizzy"
          style={{
            opacity: hud.dizzy,
            backdropFilter: `blur(${(hud.dizzy * 6).toFixed(1)}px)`,
          }}
        />
      )}

      {hud.eyelidPct > 0.5 && (
        <div className="finale-eyelids">
          <div className="lid" style={{ height: `${hud.eyelidPct}%` }} />
          <div className="lid" style={{ height: `${hud.eyelidPct}%` }} />
        </div>
      )}

      {hud.blackout > 0.01 && (
        <div className="finale-blackout" style={{ opacity: hud.blackout }} />
      )}

      {hud.subtitle && !hud.showTitle && (
        <div className={hud.speaker === 'voice' ? 'cutscene-subtitle voice' : 'cutscene-subtitle'} style={{ zIndex: 18 }}>
          {hud.speaker === 'voice' ? `“${hud.subtitle}”` : hud.subtitle}
        </div>
      )}

      {hud.showTitle && (
        <div className="finale-title-overlay">
          <div className="title-kicker" style={{ color: '#fff2d8' }}>TOGETHER AT LAST</div>
          <h1>ECHOES <span>OF</span> US</h1>
          <div className="tagline">TOGETHER AGAIN</div>
          <p>Some moments refuse to disappear.</p>
        </div>
      )}

      <button className="cutscene-skip" style={{ zIndex: 19 }} onClick={onSkip}>
        SKIP &nbsp; ›
      </button>
    </>
  )
}
