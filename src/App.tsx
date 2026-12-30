import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MutableRefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import {
  CHAPTER_CONFIGS,
  VISITOR_CHAIR_POS,
  WARD04_POS,
  getLevel7PartitionColliders,
  getSurfaceAt,
} from './data/chapters'
import { CUTSCENES } from './data/cutscenes'
import type { CutsceneDef, CutsceneId } from './data/cutscenes'
import { CHAPTER_CLUES, CHAPTER_HINTS, CHAPTER_TITLES, CHAPTER_VOICE_TRIGGERS } from './data/narrative'
import { DEFAULT_SETTINGS } from './data/types'
import type {
  Action,
  ChapterId,
  ClueDef,
  Collider,
  DraggableDef,
  EchoEvent,
  EchoFootstep,
  EchoTrackId,
  EchoTrackSnapshot,
  GameSettings,
  GlitchSnapshot,
  GlitchType,
  InteractableDef,
  KeypadDef,
  MechanismDef,
  Pose,
  RotatorDef,
  Run,
  SaveData,
  ScreenMode,
} from './data/types'
import { AudioManager } from './systems/AudioManager'
import { ChapterIdContext, releaseChapterAssets } from './systems/assetCache'
import { GlitchController } from './systems/GlitchController'
import {
  createInitialSave,
  loadSave,
  loadSettings,
  persistSave,
  persistSettings,
} from './systems/SaveManager'
import { EchoEnsemble, FirstPersonArms } from './characters/CharacterRigs'
import type { EchoEnsembleTrackPhase } from './characters/CharacterRigs'
import { EchoPhaseController } from './echo/EchoPhaseController'
import { EchoRecorder } from './echo/EchoRecorder'
import { ECHO_TRACK_IDS, EchoTrackManager } from './echo/EchoTrackManager'
import { CutsceneDirector, CutsceneHUD } from './cutscenes/CutsceneEngine'
import { FinaleDirector, FinaleOverlay } from './cutscenes/FinaleSequence'
import type { FinaleHUDState } from './cutscenes/FinaleSequence'
import { PlayerController, safeRequestPointerLock } from './gameplay/PlayerController'
import { computeStageProgress, createInitialChapterState } from './gameplay/levelState'
import type {
  ChapterRuntimeState,
  Level1State,
  Level2State,
  Level3State,
  Level4State,
  Level5State,
  Level6State,
  Level7State,
  Level8State,
} from './gameplay/levelState'
import {
  L2_FUSE_SCHEMATIC,
  L4_PATCH_HINT,
  L5_INITIAL_ORDER,
  L5_SURVEILLANCE_FRAMES,
  applyObservationConfig,
  buildDynamicColliders,
  buildDynamicInteractables,
  evaluateEchoFrame,
  formatRequiredTracksCount,
  getL4WaveAlignedFlags,
  handlePlayerInteract,
  isL4ModalSolved,
  isL5ModalAligned,
  isL6ModalSolved,
  isL7ModalSolved,
  mapL5OrderIds,
  resolveTrolleyMove,
  swapL5Order,
} from './gameplay/chapterController'
import type { ControllerSoundCue, ModalKind } from './gameplay/chapterController'
import {
  L4_TARGET_OFFSETS,
  L4_WAVEFORM_TOLERANCE,
  L2_LATCH_WINDOW,
  isL1BeamAligned,
  isL2FusesSolved,
  isL6MemoriesSolved,
} from './gameplay/puzzleRules'
import { GlitchOverlay } from './effects/GlitchOverlay'
import { HUD } from './ui/HUD'
import { HintPanel } from './ui/HintPanel'
import { JournalModal } from './ui/JournalModal'
import { ChaptersMenu, EndingScreen, MainMenu, PauseMenu, SettingsMenu } from './ui/Menus'
import {
  AudioPatchModal,
  FuseRoutingModal,
  ObservationMapModal,
  PhotoBoardModal,
  SurveillanceModal,
} from './ui/PanelModals'
import type { ObservationConfigId, PhotoRotation, PhotoSlide } from './ui/PanelModals'
import { Level01Ward } from './levels/Level01Ward'
import { Level02Corridor } from './levels/Level02Corridor'
import { Level03ServiceSpine } from './levels/Level03ServiceSpine'
import { Level04Archive } from './levels/Level04Archive'
import { Level05Waiting } from './levels/Level05Waiting'
import { Level06Familiar } from './levels/Level06Familiar'
import { Level07Observation } from './levels/Level07Observation'
import { Level08WardReturn } from './levels/Level08WardReturn'

const INITIAL_GLITCH: GlitchSnapshot = {
  intensity: 0,
  chromatic: 0,
  tearY: 50,
  tearOpacity: 0,
  staticAlpha: 0,
  echoGhostOffset: 0,
  envFlip: false,
  clockDrift: 0,
  activeLabel: null,
}

const INITIAL_FINALE_HUD: FinaleHUDState = {
  blackout: 0,
  dizzy: 0,
  eyelidPct: 0,
  subtitle: null,
  speaker: 'caption',
  showTitle: false,
  vibrant: false,
}

const INTRO_CUTSCENES: Record<ChapterId, CutsceneId> = {
  1: 'intro',
  2: 'ch2_intro',
  3: 'ch3_intro',
  4: 'ch4_intro',
  5: 'ch5_intro',
  6: 'ch6_intro',
  7: 'ch7_intro',
  8: 'ch8_intro',
}

const ALL_CHAPTERS: readonly ChapterId[] = [1, 2, 3, 4, 5, 6, 7, 8]
const EMPTY_ECHO_RUN: Run = []
const EMPTY_MECHANISMS: MechanismDef[] = []
const EMPTY_DRAGGABLES: DraggableDef[] = []
const EMPTY_KEYPADS: KeypadDef[] = []
const EMPTY_ROTATORS: RotatorDef[] = []
const TOTAL_CLUES = Object.values(CHAPTER_CLUES).reduce((s, arr) => s + arr.length, 0)
const L6_TIMER_DURATION = 3.0
const SLIDE_NAMES: readonly PhotoSlide[] = ['left', 'center', 'right']
const SLIDE_TO_INDEX: Record<PhotoSlide, number> = { left: 0, center: 1, right: 2 }

function parseCutsceneParam(): CutsceneId | null {
  const raw = new URLSearchParams(window.location.search).get('cutscene')
  if (raw && raw in CUTSCENES) return raw as CutsceneId
  return null
}

function parseFinaleParam(): boolean {
  const q = new URLSearchParams(window.location.search)
  return q.get('finale') === '1' || q.get('cutscene') === 'ending'
}

function computeStereoPan(camera: THREE.Camera, fx: number, fz: number): number {
  const dx = fx - camera.position.x
  const dz = fz - camera.position.z
  const dist = Math.hypot(dx, dz)
  if (dist < 0.05) return 0
  const rightX = Math.cos(camera.rotation.y)
  const rightZ = -Math.sin(camera.rotation.y)
  const pan = (dx * rightX + dz * rightZ) / dist
  return Math.max(-0.85, Math.min(0.85, pan))
}

function MenuCamera({ active, chapter }: { active: boolean; chapter: ChapterId }) {
  const { camera } = useThree()
  useFrame(({ clock }) => {
    if (!active) return
    const t = clock.getElapsedTime()
    if (chapter === 1 || chapter === 8) {
      camera.position.set(
        Math.sin(t * 0.14) * 1.45 - 1.1,
        2.15 + Math.sin(t * 0.22) * 0.08,
        WARD04_POS.bed.z - 0.55,
      )
      camera.lookAt(WARD04_POS.bed.x, 1.32, -3.4)
    } else {
      const cfg = CHAPTER_CONFIGS[chapter]
      camera.position.set(Math.sin(t * 0.12) * 1.15, 2.2, cfg.spawn.z + 1.0)
      camera.lookAt(0, 1.35, cfg.exitZ * 0.45)
    }
  })
  return null
}

function CutsceneGlitchTicker({
  active,
  glitches,
  onTick,
}: {
  active: boolean
  glitches: GlitchController
  onTick: (snap: GlitchSnapshot) => void
}) {
  const lastEmit = useRef(0)
  useFrame(({ clock }, delta) => {
    if (!active) return
    const snap = glitches.step(Math.min(delta, 0.05), clock.getElapsedTime())
    const now = performance.now()
    if (now - lastEmit.current >= 60) {
      lastEmit.current = now
      onTick(snap)
    }
  })
  return null
}

type EchoDirectorProps = {
  active: boolean
  visible: boolean
  chapter: ChapterId
  reducedEffects: boolean
  echoResetToken: number
  trackManagerRef: MutableRefObject<EchoTrackManager>
  phaseControllerRef: MutableRefObject<EchoPhaseController>
  chapterStateRef: MutableRefObject<ChapterRuntimeState>
  doorALatchRef: MutableRefObject<number>
  doorBLatchRef: MutableRefObject<number>
  doorAOpenRef: MutableRefObject<number>
  doorBOpenRef: MutableRefObject<number>
  liftHeightRef: MutableRefObject<number>
  l6TimerRef: MutableRefObject<{ running: boolean; elapsed: number; lastSec: number }>
  audio: AudioManager
  onSnapshots: (snaps: EchoTrackSnapshot[]) => void
  onEchoOutcome: (
    poses: Record<EchoTrackId, Pose | null>,
    newlyFiredEvents: Array<{ trackId: EchoTrackId; event: EchoEvent }>,
    activeEvents: Array<{ trackId: EchoTrackId; event: EchoEvent }>,
    newlyFiredFootsteps: Array<{ trackId: EchoTrackId; footstep: EchoFootstep }>,
    phaseStates: Partial<Record<EchoTrackId, 'stable' | 'phased'>>,
  ) => void
  onDoorVisuals: (openA: number, openB: number) => void
  onLiftHeight: (h: number) => void
  onTimerTick: (running: boolean, progress: number, finished: boolean) => void
}

function EchoDirector({
  active,
  visible,
  chapter,
  reducedEffects,
  echoResetToken,
  trackManagerRef,
  phaseControllerRef,
  chapterStateRef,
  doorALatchRef,
  doorBLatchRef,
  doorAOpenRef,
  doorBOpenRef,
  liftHeightRef,
  l6TimerRef,
  audio,
  onSnapshots,
  onEchoOutcome,
  onDoorVisuals,
  onLiftHeight,
  onTimerTick,
}: EchoDirectorProps) {
  const { camera } = useThree()
  const [renderPoses, setRenderPoses] = useState<Partial<Record<EchoTrackId, Pose | null>>>({})
  const [trackPhases, setTrackPhases] = useState<Partial<Record<EchoTrackId, EchoEnsembleTrackPhase>>>({})
  const [sittingTracks, setSittingTracks] = useState<Partial<Record<EchoTrackId, boolean>>>({})

  const lastSnapEmit = useRef(0)
  const lastSnapKey = useRef('')
  const lastPoseEmit = useRef(0)
  const hadPosesRef = useRef(false)
  const lastDoorEmit = useRef(0)
  const lastDoorPair = useRef<[number, number]>([0, 0])
  const lastLiftEmit = useRef(0)
  const lastLiftVal = useRef(0)
  const lastTimerEmit = useRef(0)

  useEffect(() => {
    setRenderPoses({})
    setTrackPhases({})
    setSittingTracks({})
    hadPosesRef.current = false
    lastSnapKey.current = ''
    lastDoorPair.current = [0, 0]
    lastLiftVal.current = 0
  }, [echoResetToken, chapter])

  useFrame((_, delta) => {
    if (!active) return
    const dt = Math.min(delta, 0.05)
    const now = performance.now()
    const tm = trackManagerRef.current
    const st = chapterStateRef.current

    // Level 5 deterministic Echo phase sampling before stepping tracks
    let phaseInfo: Partial<Record<EchoTrackId, 'stable' | 'phased'>> | undefined
    const nextTrackPhases: Partial<Record<EchoTrackId, EchoEnsembleTrackPhase>> = {}
    if (chapter === 5 && st.chapter === 5) {
      const preSnaps = tm.getSnapshots()
      phaseInfo = {}
      ECHO_TRACK_IDS.forEach((id, idx) => {
        const snap = preSnaps[idx]
        if (!snap || snap.status === 'empty') return
        const offset = st.phaseOffsets[idx] ?? st.phaseOffsets[0] ?? 0
        const sample = phaseControllerRef.current.sample(snap.playbackTime, offset, reducedEffects)
        phaseInfo![id] = sample.state
        nextTrackPhases[id] = {
          state: sample.state,
          blend: sample.blend,
          opacity: sample.opacity,
          jitterX: sample.jitterX,
        }
      })
    }

    const res = tm.step(dt, phaseInfo)

    // Spatial Echo footstep playback (panned gently relative to listener)
    for (const fs of res.newlyFiredFootsteps) {
      const pan = computeStereoPan(camera, fs.footstep.x, fs.footstep.z)
      audio.playFootstep(fs.footstep.surface, 0.55, pan)
    }

    // Forward events/footsteps/poses to puzzle controller
    onEchoOutcome(
      res.poses,
      res.newlyFiredEvents,
      res.activeEvents,
      res.newlyFiredFootsteps,
      phaseInfo ?? {},
    )

    // Level 2 spring door latch decay & smooth visual spring
    if (chapter === 2) {
      const prevA = doorALatchRef.current
      const prevB = doorBLatchRef.current
      if (prevA > 0) {
        doorALatchRef.current = Math.max(0, prevA - dt)
        if (doorALatchRef.current === 0) audio.playDoorCloser()
      }
      if (prevB > 0) {
        doorBLatchRef.current = Math.max(0, prevB - dt)
        if (doorBLatchRef.current === 0) audio.playDoorCloser()
      }
      const targetA = doorALatchRef.current > 0 ? 1 : 0
      const targetB = doorBLatchRef.current > 0 ? 1 : 0
      const k = 1 - Math.exp(-5.8 * dt)
      doorAOpenRef.current += (targetA - doorAOpenRef.current) * k
      doorBOpenRef.current += (targetB - doorBOpenRef.current) * k
      if (Math.abs(doorAOpenRef.current - targetA) < 0.004) doorAOpenRef.current = targetA
      if (Math.abs(doorBOpenRef.current - targetB) < 0.004) doorBOpenRef.current = targetB

      const changedA = Math.abs(doorAOpenRef.current - lastDoorPair.current[0]) >= 0.015 || (targetA !== lastDoorPair.current[0] && doorAOpenRef.current === targetA)
      const changedB = Math.abs(doorBOpenRef.current - lastDoorPair.current[1]) >= 0.015 || (targetB !== lastDoorPair.current[1] && doorBOpenRef.current === targetB)
      if ((changedA || changedB) && now - lastDoorEmit.current >= 42) {
        lastDoorEmit.current = now
        lastDoorPair.current = [doorAOpenRef.current, doorBOpenRef.current]
        onDoorVisuals(doorAOpenRef.current, doorBOpenRef.current)
      }
    }

    // Level 3 lift height interpolation
    if (chapter === 3 && st.chapter === 3) {
      const targetH = st.liftRaised ? 1 : 0
      if (Math.abs(liftHeightRef.current - targetH) > 0.003) {
        const step = Math.sign(targetH - liftHeightRef.current) * Math.min(Math.abs(targetH - liftHeightRef.current), dt * 0.3)
        liftHeightRef.current += step
        if (now - lastLiftEmit.current >= 48 || Math.abs(liftHeightRef.current - lastLiftVal.current) >= 0.04 || liftHeightRef.current === targetH) {
          lastLiftEmit.current = now
          lastLiftVal.current = liftHeightRef.current
          onLiftHeight(liftHeightRef.current)
        }
      }
    }

    // Level 6 kitchen timer countdown
    if (chapter === 6 && l6TimerRef.current.running) {
      const tm6 = l6TimerRef.current
      tm6.elapsed += dt
      const sec = Math.floor(tm6.elapsed)
      if (sec > tm6.lastSec && tm6.elapsed < L6_TIMER_DURATION) {
        tm6.lastSec = sec
        audio.playTimerTick()
      }
      if (tm6.elapsed >= L6_TIMER_DURATION) {
        tm6.running = false
        tm6.elapsed = L6_TIMER_DURATION
        audio.playTimerRing()
        onTimerTick(false, 1, true)
      } else if (now - lastTimerEmit.current >= 100) {
        lastTimerEmit.current = now
        onTimerTick(true, tm6.elapsed / L6_TIMER_DURATION, false)
      }
    }

    // Update <EchoEnsemble> poses ONLY when active (avoid null-state churn!)
    const hasAnyPose = Boolean(res.poses.A || res.poses.B || res.poses.C)
    if (hasAnyPose) {
      if (now - lastPoseEmit.current >= 30 || !hadPosesRef.current) {
        lastPoseEmit.current = now
        hadPosesRef.current = true
        setRenderPoses({ A: res.poses.A, B: res.poses.B, C: res.poses.C })
        if (chapter === 5) setTrackPhases(nextTrackPhases)
        if (chapter === 8) {
          const cPose = res.poses.C
          const cSit = Boolean(
            cPose && Math.hypot(cPose.x - VISITOR_CHAIR_POS.x, cPose.z - VISITOR_CHAIR_POS.z) <= 1.75,
          )
          setSittingTracks((prev) => (Boolean(prev.C) === cSit ? prev : { C: cSit }))
        }
      }
    } else if (hadPosesRef.current) {
      hadPosesRef.current = false
      setRenderPoses({})
      setTrackPhases({})
      setSittingTracks({})
    }

    // Throttled ~12 Hz HUD snapshot updates (skip identical payloads to avoid idle re-renders)
    if (now - lastSnapEmit.current >= 83) {
      const snapKey = res.snapshots
        .map((s) => `${s.id}:${s.status}:${s.armed ? 1 : 0}:${s.selected ? 1 : 0}:${s.duration.toFixed(1)}:${s.playbackTime.toFixed(1)}:${s.eventCount}:${s.footstepCount}`)
        .join('|')
      if (snapKey !== lastSnapKey.current) {
        lastSnapKey.current = snapKey
        lastSnapEmit.current = now
        onSnapshots(res.snapshots)
      }
    }
  })

  if (!visible) return null

  return (
    <EchoEnsemble
      poses={renderPoses}
      chapter={chapter}
      trackPhaseStates={chapter === 5 ? trackPhases : undefined}
      clipOverrides={chapter === 8 && sittingTracks.C ? { C: 'SitIdle' } : undefined}
      sittingTracks={chapter === 8 && sittingTracks.C ? sittingTracks : undefined}
      reducedEffects={reducedEffects}
      showTrackMarkers
    />
  )
}

export default function App() {
  const initialFinale = useMemo(() => parseFinaleParam(), [])
  const initialCutsceneId = useMemo(
    () => (initialFinale ? null : parseCutsceneParam()),
    [initialFinale],
  )
  const initialChapter = useMemo<ChapterId>(() => {
    if (initialFinale) return 8
    if (initialCutsceneId) return CUTSCENES[initialCutsceneId].chapter
    const qp = Number(new URLSearchParams(window.location.search).get('chapter'))
    if (qp >= 1 && qp <= 8) return qp as ChapterId
    return loadSave().currentChapter
  }, [initialFinale, initialCutsceneId])

  const [save, setSave] = useState<SaveData>(() => loadSave())
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings())
  const [screen, setScreen] = useState<ScreenMode>('menu')
  const [settingsFrom, setSettingsFrom] = useState<'menu' | 'paused'>('menu')
  const [chapter, setChapter] = useState<ChapterId>(initialChapter)
  const [chapterState, setChapterState] = useState<ChapterRuntimeState>(() =>
    createInitialChapterState(initialChapter),
  )
  const [puzzleSolved, setPuzzleSolved] = useState(false)
  const [spawnOverride, setSpawnOverride] = useState<{ x: number; z: number; yaw: number } | null>(null)
  const [waitingFor, setWaitingFor] = useState<Action | null>(null)
  const [muted, setMuted] = useState(false)
  const [contextLost, setContextLost] = useState(false)
  const [journalReturnTo, setJournalReturnTo] = useState<'playing' | 'paused'>('playing')

  const [activeCutscene, setActiveCutscene] = useState<CutsceneDef | null>(null)
  const [cutsceneSub, setCutsceneSub] = useState<{ text: string | null; speaker?: 'voice' | 'caption' }>({ text: null })
  const [cutsceneTitle, setCutsceneTitle] = useState(false)
  const [cutsceneEnvFlip, setCutsceneEnvFlip] = useState(false)

  const [finaleHud, setFinaleHud] = useState<FinaleHUDState>(INITIAL_FINALE_HUD)
  const [finaleVibrant, setFinaleVibrant] = useState(false)
  const [finaleRun, setFinaleRun] = useState<Run>([])

  const [echoSnapshots, setEchoSnapshots] = useState<EchoTrackSnapshot[]>([])
  const [activeModal, setActiveModal] = useState<ModalKind>(null)
  const [fuseError, setFuseError] = useState(false)
  const [hintOpen, setHintOpen] = useState(false)
  const [hintTier, setHintTier] = useState<1 | 2 | 3>(1)

  const [doorVisuals, setDoorVisuals] = useState<{ a: number; b: number }>({ a: 0, b: 0 })
  const [trolleyPos, setTrolleyPos] = useState<{ x: number; z: number; yaw: number }>({ x: -2.8, z: 8.8, yaw: 0 })
  const [trolleyPushing, setTrolleyPushing] = useState(false)
  const [liftHeight, setLiftHeight] = useState(0)
  const [l6TimerUi, setL6TimerUi] = useState<{ running: boolean; progress: number }>({ running: false, progress: 0 })
  const [partitionPushToken, setPartitionPushToken] = useState(0)
  const [safetyPushColliders, setSafetyPushColliders] = useState<{ prev: Collider[]; next: Collider[] } | undefined>(undefined)

  const [moving, setMoving] = useState(false)
  const [interacting, setInteracting] = useState(false)
  const [mapPosition, setMapPosition] = useState({ x: 0, z: 1.9 })
  const [objective, setObjective] = useState(CHAPTER_TITLES[initialChapter].introObjective)
  const [nearbyPrompt, setNearbyPrompt] = useState<string | null>(null)
  const [subtitle, setSubtitle] = useState<string | null>(null)
  const [checkpointNotice, setCheckpointNotice] = useState<string | null>(null)
  const [activeClue, setActiveClue] = useState<ClueDef | null>(null)
  const [glitch, setGlitch] = useState<GlitchSnapshot>(INITIAL_GLITCH)
  const [transitionText, setTransitionText] = useState<string | null>(null)
  const [transitionVisible, setTransitionVisible] = useState(false)

  const [restartToken, setRestartToken] = useState(0)
  const [resetToken, setResetToken] = useState(0)
  const [echoResetToken, setEchoResetToken] = useState(0)

  const audio = useMemo(() => new AudioManager(), [])
  const glitches = useMemo(() => new GlitchController(), [])
  const echoRecorderRef = useRef(new EchoRecorder())
  const trackManagerRef = useRef(new EchoTrackManager())
  const phaseControllerRef = useRef(new EchoPhaseController())

  const chapterRef = useRef(chapter)
  chapterRef.current = chapter
  const chapterStateRef = useRef(chapterState)
  chapterStateRef.current = chapterState
  const solvedRef = useRef(puzzleSolved)
  solvedRef.current = puzzleSolved
  const liveRunRef = useRef<Run>([])
  const trolleyPosRef = useRef(trolleyPos)
  trolleyPosRef.current = trolleyPos
  const doorALatchRef = useRef(0)
  const doorBLatchRef = useRef(0)
  const doorAOpenRef = useRef(0)
  const doorBOpenRef = useRef(0)
  const liftHeightRef = useRef(0)
  const l6TimerRef = useRef({ running: false, elapsed: 0, lastSec: -1 })
  const mutedRef = useRef(muted)
  mutedRef.current = muted
  const subtitleTimer = useRef<number | null>(null)
  const checkpointTimer = useRef<number | null>(null)
  const transitionTimers = useRef<number[]>([])
  const afterCutsceneRef = useRef<(() => void) | null>(null)
  const lastCutsceneVoiceRef = useRef<string | null>(null)
  const queryStarted = useRef(false)
  const prevChapterRef = useRef<ChapterId>(chapter)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)

  const clearTransitionTimers = useCallback(() => {
    for (const tid of transitionTimers.current) window.clearTimeout(tid)
    transitionTimers.current = []
  }, [])

  // Free unused chapter GPU assets cleanly after unmount settles
  useEffect(() => {
    const prev = prevChapterRef.current
    if (prev === chapter) return
    prevChapterRef.current = chapter
    const tid = window.setTimeout(() => {
      releaseChapterAssets(prev, chapter)
      rendererRef.current?.renderLists.dispose()
    }, 1500)
    return () => window.clearTimeout(tid)
  }, [chapter])

  // Sync initial HUD track snapshots
  useEffect(() => {
    setEchoSnapshots(trackManagerRef.current.getSnapshots())
  }, [])

  // Sync audio, mute & accessibility settings cleanly
  useEffect(() => {
    audio.setVolumes(muted ? 0 : settings.masterVolume, settings.sfxVolume, settings.musicVolume)
    glitches.setAccessibility(settings.vfxIntensity, settings.reducedEffects)
  }, [settings, muted, audio, glitches])

  useEffect(() => {
    return () => {
      audio.dispose()
      clearTransitionTimers()
      if (subtitleTimer.current) window.clearTimeout(subtitleTimer.current)
      if (checkpointTimer.current) window.clearTimeout(checkpointTimer.current)
    }
  }, [audio, clearTransitionTimers])

  const playSoundCue = useCallback(
    (cue: ControllerSoundCue) => {
      switch (cue.kind) {
        case 'projector':
          audio.playProjectorHum(cue.on)
          break
        case 'mirror':
          audio.playMirrorClick()
          break
        case 'shutter':
          audio.playShutterClunk()
          break
        case 'doorRelease':
          audio.playDoorRelease()
          break
        case 'doorCloser':
          audio.playDoorCloser()
          break
        case 'fuseInsert':
          audio.playFuseInsert()
          break
        case 'winchCrank':
          audio.playWinchCrank()
          break
        case 'chainTighten':
          audio.playChainTighten()
          break
        case 'brakeClunk':
          audio.playBrakeClunk()
          break
        case 'liftMove':
          audio.playLiftMove()
          break
        case 'tapeStart':
          audio.playTapeStart()
          break
        case 'tapeComplete':
          audio.playTapeComplete()
          break
        case 'patchPlug':
          audio.playPatchPlug()
          break
        case 'waveformLock':
          audio.playWaveformLock()
          break
        case 'phaseShift':
          audio.playPhaseShift(cue.toPhased)
          break
        case 'curtainSlide':
          audio.playCurtainSlide()
          break
        case 'lampClick':
          audio.playLampClick()
          break
        case 'timerTick':
          audio.playTimerTick()
          break
        case 'timerRing':
          audio.playTimerRing()
          break
        case 'partitionSlide':
          audio.playPartitionSlide()
          break
        case 'mechanical':
          audio.playMechanical(cue.name)
          break
        case 'error':
          audio.playKeypadError()
          break
      }
    },
    [audio],
  )

  const showSubtitle = useCallback((line: string) => {
    setSubtitle(line)
    if (subtitleTimer.current) window.clearTimeout(subtitleTimer.current)
    subtitleTimer.current = window.setTimeout(() => setSubtitle(null), 5200)
  }, [])

  const showCheckpointNotice = useCallback((label: string) => {
    setCheckpointNotice(`CHECKPOINT · ${label.toUpperCase()}`)
    if (checkpointTimer.current) window.clearTimeout(checkpointTimer.current)
    checkpointTimer.current = window.setTimeout(() => setCheckpointNotice(null), 3200)
  }, [])

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev)
      persistSave(next)
      return next
    })
  }, [])

  const syncTrackSnapshots = useCallback(() => {
    setEchoSnapshots(trackManagerRef.current.getSnapshots())
  }, [])

  const markSolved = useCallback(
    (ch: ChapterId) => {
      if (solvedRef.current) return
      solvedRef.current = true
      setPuzzleSolved(true)
      audio.playMechanical('doorOpen')
      audio.playMusicCue(ch >= 6 ? 'warm' : 'discovery')
      setObjective(CHAPTER_TITLES[ch].solvedObjective)
      glitches.trigger('env', 0.45, 0.7)
    },
    [audio, glitches],
  )

  const applyChapterState = useCallback(
    (nextState: ChapterRuntimeState, nextObjective?: string) => {
      const ch = nextState.chapter
      const cfg = CHAPTER_CONFIGS[ch]
      const progress = computeStageProgress(cfg, nextState)
      let finalState = nextState
      if (progress.newlyReachedCheckpoint) {
        const cp = progress.newlyReachedCheckpoint
        finalState = {
          ...nextState,
          reachedCheckpoints: progress.completedCheckpoints,
        } as ChapterRuntimeState
        updateSave((prev) => ({
          ...prev,
          checkpoint: {
            chapter: ch,
            x: cp.x,
            z: cp.z,
            yaw: cp.yaw,
            stageId: cp.requiredStage,
          },
        }))
        showCheckpointNotice(cp.label)
      }
      chapterStateRef.current = finalState
      setChapterState(finalState)
      if (nextObjective) setObjective(nextObjective)
      if (progress.complete && !solvedRef.current && ch !== 8) {
        markSolved(ch)
      }
    },
    [markSolved, showCheckpointNotice, updateSave],
  )

  const triggerPartitionSafety = useCallback((prevCols: Collider[], nextCols: Collider[]) => {
    setSafetyPushColliders({ prev: prevCols, next: nextCols })
    setPartitionPushToken((t) => t + 1)
  }, [])

  const resetChapterState = useCallback(
    (target: ChapterId) => {
      const initial = createInitialChapterState(target)
      const cfg = CHAPTER_CONFIGS[target]
      setChapter(target)
      chapterRef.current = target
      setChapterState(initial)
      chapterStateRef.current = initial
      setPuzzleSolved(false)
      solvedRef.current = false
      setSpawnOverride(null)
      setActiveModal(null)
      setFuseError(false)
      setHintOpen(false)
      setHintTier(1)
      setFinaleVibrant(false)
      setFinaleHud(INITIAL_FINALE_HUD)
      liveRunRef.current = []
      trackManagerRef.current.clearAll()
      setEchoSnapshots(trackManagerRef.current.getSnapshots())
      setEchoResetToken((v) => v + 1)
      doorALatchRef.current = 0
      doorBLatchRef.current = 0
      doorAOpenRef.current = 0
      doorBOpenRef.current = 0
      setDoorVisuals({ a: 0, b: 0 })
      const startTrolley = cfg.trolley
        ? { x: cfg.trolley.startX, z: cfg.trolley.startZ, yaw: cfg.trolley.startYaw }
        : { x: -2.8, z: 8.8, yaw: 0 }
      trolleyPosRef.current = startTrolley
      setTrolleyPos(startTrolley)
      setTrolleyPushing(false)
      liftHeightRef.current = 0
      setLiftHeight(0)
      l6TimerRef.current = { running: false, elapsed: 0, lastSec: -1 }
      setL6TimerUi({ running: false, progress: 0 })
      setSafetyPushColliders(undefined)
      setActiveClue(null)
      setNearbyPrompt(null)
      setSubtitle(null)
      setCheckpointNotice(null)
      setGlitch(INITIAL_GLITCH)
      setObjective(computeStageProgress(cfg, initial).objectiveHint)
      setResetToken((v) => v + 1)
      glitches.setChapter(target)
      audio.stopAllEmitters()
      audio.setChapterAmbience(target)
    },
    [audio, glitches],
  )

  const restartFromCheckpoint = useCallback(() => {
    const cp = save.checkpoint
    if (!cp || cp.chapter !== chapter) {
      resetChapterState(chapter)
      return
    }
    trackManagerRef.current.clearAll()
    setEchoSnapshots(trackManagerRef.current.getSnapshots())
    setEchoResetToken((v) => v + 1)
    setActiveModal(null)
    setHintOpen(false)
    setActiveClue(null)
    setTrolleyPushing(false)
    doorALatchRef.current = 0
    doorBLatchRef.current = 0
    doorAOpenRef.current = 0
    doorBOpenRef.current = 0
    setDoorVisuals({ a: 0, b: 0 })
    l6TimerRef.current = { running: false, elapsed: 0, lastSec: -1 }
    setL6TimerUi({ running: false, progress: 0 })
    setSpawnOverride({ x: cp.x, z: cp.z, yaw: cp.yaw })
    setResetToken((v) => v + 1)
    setScreen('playing')
    showCheckpointNotice('RESUMED FROM CHECKPOINT')
    window.setTimeout(safeRequestPointerLock, 120)
  }, [chapter, resetChapterState, save.checkpoint, showCheckpointNotice])

  const handleCutsceneSubtitle = useCallback(
    (text: string | null, speaker?: 'voice' | 'caption') => {
      setCutsceneSub({ text, speaker })
      if (text && speaker === 'voice' && text !== lastCutsceneVoiceRef.current) {
        lastCutsceneVoiceRef.current = text
        if (!mutedRef.current) audio.playSpatialVoice([text], [0, 1.8, -3.2], false)
      }
      if (!text) lastCutsceneVoiceRef.current = null
    },
    [audio],
  )

  const handleCutsceneGlitch = useCallback(
    (type: GlitchType, strength: number, dur: number) => {
      glitches.trigger(type, strength, dur)
      if (strength >= 0.32 && !mutedRef.current) audio.playGlitchBurst(strength)
    },
    [audio, glitches],
  )

  const finishCutscene = useCallback(() => {
    const next = afterCutsceneRef.current
    afterCutsceneRef.current = null
    lastCutsceneVoiceRef.current = null
    audio.stopVoice()
    setActiveCutscene(null)
    setCutsceneSub({ text: null })
    setCutsceneTitle(false)
    setCutsceneEnvFlip(false)
    setGlitch(INITIAL_GLITCH)
    next?.()
  }, [audio])

  const playCutscene = useCallback(
    (id: CutsceneId, onDone: () => void) => {
      clearTransitionTimers()
      const def = CUTSCENES[id]
      afterCutsceneRef.current = onDone
      lastCutsceneVoiceRef.current = null
      audio.unlock()
      audio.stopVoice()
      audio.setChapterAmbience(def.chapter)
      if (def.musicCue) audio.playMusicCue(def.musicCue)
      setChapter(def.chapter)
      chapterRef.current = def.chapter
      glitches.setChapter(def.chapter)
      setActiveClue(null)
      setActiveModal(null)
      setHintOpen(false)
      setNearbyPrompt(null)
      setSubtitle(null)
      setCutsceneSub({ text: null })
      setCutsceneTitle(false)
      setCutsceneEnvFlip(false)
      setGlitch(INITIAL_GLITCH)
      setActiveCutscene(def)
      setScreen('cutscene')
      document.exitPointerLock?.()
    },
    [audio, clearTransitionTimers, glitches],
  )

  const startFinale = useCallback(
    (recorded?: Run) => {
      clearTransitionTimers()
      audio.unlock()
      audio.stopAllEmitters()
      glitches.resetForFinale()
      setGlitch(INITIAL_GLITCH)
      trackManagerRef.current.clearAll()
      setEchoSnapshots(trackManagerRef.current.getSnapshots())
      setEchoResetToken((v) => v + 1)
      setChapter(8)
      chapterRef.current = 8
      setActiveModal(null)
      setHintOpen(false)
      setActiveClue(null)
      setNearbyPrompt(null)
      setSubtitle(null)
      setCheckpointNotice(null)
      setFinaleVibrant(false)
      setFinaleHud(INITIAL_FINALE_HUD)
      setFinaleRun(recorded && recorded.length >= 2 ? recorded : liveRunRef.current)
      setScreen('finale')
      document.exitPointerLock?.()
      audio.playMusicCue('warm')
    },
    [audio, clearTransitionTimers, glitches],
  )

  const finishFinale = useCallback(() => {
    audio.stopAllEmitters()
    setFinaleVibrant(false)
    setFinaleHud(INITIAL_FINALE_HUD)
    updateSave((prev) => ({
      ...prev,
      endingReached: true,
      completedChapters: prev.completedChapters.includes(8)
        ? prev.completedChapters
        : ([...prev.completedChapters, 8].sort((a, b) => a - b) as ChapterId[]),
    }))
    resetChapterState(1)
    setScreen('menu')
  }, [audio, resetChapterState, updateSave])

  const enterChapter = useCallback(
    (target: ChapterId, withCurtain = true, skipCutscene = false) => {
      clearTransitionTimers()
      audio.unlock()
      const spawn = CHAPTER_CONFIGS[target].spawn
      updateSave((prev) => ({
        ...prev,
        currentChapter: target,
        checkpoint: { chapter: target, x: spawn.x, z: spawn.z, yaw: spawn.yaw },
        unlockedChapters: prev.unlockedChapters.includes(target)
          ? prev.unlockedChapters
          : ([...prev.unlockedChapters, target].sort((a, b) => a - b) as ChapterId[]),
      }))

      const shouldPlayIntro = settings.autoPlayCutscenes && !skipCutscene
      const startTarget = () => {
        resetChapterState(target)
        if (shouldPlayIntro) {
          playCutscene(INTRO_CUTSCENES[target], () => {
            setScreen('playing')
            window.setTimeout(safeRequestPointerLock, 120)
          })
        } else {
          setScreen('playing')
          window.setTimeout(safeRequestPointerLock, 120)
        }
      }

      if (!withCurtain) {
        startTarget()
        return
      }

      setScreen('transition')
      setTransitionText(`${CHAPTER_TITLES[target].code}  ·  ${CHAPTER_TITLES[target].name}`)
      setTransitionVisible(true)
      const t1 = window.setTimeout(() => {
        startTarget()
        const t2 = window.setTimeout(() => {
          setTransitionVisible(false)
        }, 480)
        transitionTimers.current.push(t2)
      }, 820)
      transitionTimers.current.push(t1)
    },
    [audio, clearTransitionTimers, playCutscene, resetChapterState, settings.autoPlayCutscenes, updateSave],
  )

  // Direct query previews: ?finale=1 / ?cutscene=ending or ?cutscene=<id>
  useEffect(() => {
    if (queryStarted.current) return
    if (initialFinale) {
      queryStarted.current = true
      resetChapterState(8)
      startFinale()
      return
    }
    if (initialCutsceneId) {
      queryStarted.current = true
      const def = CUTSCENES[initialCutsceneId]
      resetChapterState(def.chapter)
      playCutscene(initialCutsceneId, () => {
        if (initialCutsceneId === 'ch1_outro') {
          enterChapter(2, true, true)
        } else {
          setScreen('playing')
          window.setTimeout(safeRequestPointerLock, 120)
        }
      })
    }
  }, [initialFinale, initialCutsceneId, enterChapter, playCutscene, resetChapterState, startFinale])

  /* ---------------------------- Echo Track Actions ---------------------------- */

  const handleSelectTrack = useCallback(
    (id: EchoTrackId) => {
      trackManagerRef.current.select(id)
      syncTrackSnapshots()
    },
    [syncTrackSnapshots],
  )

  const handleToggleArmTrack = useCallback(
    (id: EchoTrackId) => {
      trackManagerRef.current.toggleArm(id)
      syncTrackSnapshots()
    },
    [syncTrackSnapshots],
  )

  const handleClearTrack = useCallback(
    (id: EchoTrackId) => {
      trackManagerRef.current.clearTrack(id)
      if (!trackManagerRef.current.hasAnyArmed()) {
        setEchoResetToken((v) => v + 1)
      }
      syncTrackSnapshots()
    },
    [syncTrackSnapshots],
  )

  const handleSaveEcho = useCallback(() => {
    const rec = echoRecorderRef.current
    if (rec.getLength() < 4 && rec.getEvents().length === 0) {
      setObjective('Move or hold an interactable first, then press T to save your take.')
      return
    }
    audio.unlock()
    const id = trackManagerRef.current.getSelected()
    const take = rec.finalizeTake(id, 'hold')
    trackManagerRef.current.saveTake(id, take, true)
    audio.playTrackSave()
    setRestartToken((v) => v + 1)
    syncTrackSnapshots()
    setObjective(`Saved take to Echo ${id} (${take.duration.toFixed(1)}s). Press R to play or G to sync armed tracks.`)
  }, [audio, syncTrackSnapshots])

  const handleReplay = useCallback(() => {
    audio.unlock()
    const tm = trackManagerRef.current
    if (tm.hasAnyArmed()) {
      tm.playArmed()
      audio.playMechanical('echoStart')
      syncTrackSnapshots()
      if (chapterRef.current >= 2 && chapterRef.current <= 7) glitches.trigger('echo', 0.25, 0.45)
      return
    }
    // Intuitive fallback matching original Echoes of Us: pressing R auto-saves >= 8 live poses and plays!
    if (echoRecorderRef.current.getLength() >= 8) {
      const id = tm.getSelected()
      const take = echoRecorderRef.current.finalizeTake(id, 'hold')
      tm.saveTake(id, take, true)
      audio.playTrackSave()
      tm.playArmed()
      audio.playMechanical('echoStart')
      setRestartToken((v) => v + 1)
      syncTrackSnapshots()
      if (chapterRef.current >= 2 && chapterRef.current <= 7) glitches.trigger('echo', 0.25, 0.45)
    } else {
      setObjective('Record a short walk first, then press T (save) or R (save & play).')
    }
  }, [audio, glitches, syncTrackSnapshots])

  const handleSyncEchoes = useCallback(() => {
    audio.unlock()
    const tm = trackManagerRef.current
    if (!tm.hasAnyArmed()) {
      setObjective('No Echo tracks armed yet. Record & press T to save onto Track A/B/C first.')
      return
    }
    tm.syncRestartArmed()
    audio.playTrackSync()
    syncTrackSnapshots()
    if (chapterRef.current >= 2 && chapterRef.current <= 7) glitches.trigger('echo', 0.3, 0.5)
  }, [audio, glitches, syncTrackSnapshots])

  const handleCycleHint = useCallback(() => {
    audio.unlock()
    if (!hintOpen) {
      document.exitPointerLock?.()
      setHintTier(1)
      setHintOpen(true)
      audio.playHintChime()
    } else if (hintTier < 3) {
      setHintTier((t) => Math.min(3, t + 1) as 1 | 2 | 3)
      audio.playHintChime()
    } else {
      setHintOpen(false)
      window.setTimeout(safeRequestPointerLock, 80)
    }
  }, [audio, hintOpen, hintTier])

  const closeActiveModal = useCallback(() => {
    setActiveModal(null)
    setFuseError(false)
    window.setTimeout(safeRequestPointerLock, 80)
  }, [])

  /* ---------------------------- Level Interactions ---------------------------- */

  const handleInteractObject = useCallback(
    (def: InteractableDef, duration: number) => {
      audio.unlock()
      const cur = chapterStateRef.current
      const tCfg = CHAPTER_CONFIGS[2].trolley
      const dockedNow =
        cur.chapter === 2 && tCfg
          ? Math.hypot(trolleyPosRef.current.x - tCfg.dockX, trolleyPosRef.current.z - tCfg.dockZ) <= tCfg.dockRadius
          : false
      const prevL7Cols =
        cur.chapter === 7 ? getLevel7PartitionColliders(cur.panelStates) : []

      const res = handlePlayerInteract(cur, def, duration, dockedNow)
      for (const cue of res.sounds) playSoundCue(cue)

      if (res.state.chapter === 2 && def.id === 'l2-release-a') {
        doorALatchRef.current = res.state.doorALatchRemaining
      }
      if (res.state.chapter === 2 && def.id === 'l2-release-b') {
        doorBLatchRef.current = res.state.doorBLatchRemaining
      }
      if (res.startTimer && !l6TimerRef.current.running) {
        l6TimerRef.current = { running: true, elapsed: 0, lastSec: -1 }
        setL6TimerUi({ running: true, progress: 0 })
      }
      if (res.partitionChanged && res.state.chapter === 7) {
        const nextCols = getLevel7PartitionColliders(res.state.panelStates)
        triggerPartitionSafety(prevL7Cols, nextCols)
      }
      applyChapterState(res.state, res.objective)
      if (res.openModal) {
        document.exitPointerLock?.()
        setActiveModal(res.openModal)
      }
      if (res.triggerFinale) {
        startFinale()
      }
    },
    [applyChapterState, audio, playSoundCue, startFinale, triggerPartitionSafety],
  )

  const handleEchoOutcome = useCallback(
    (
      poses: Record<EchoTrackId, Pose | null>,
      newlyFiredEvents: Array<{ trackId: EchoTrackId; event: EchoEvent }>,
      activeEvents: Array<{ trackId: EchoTrackId; event: EchoEvent }>,
      newlyFiredFootsteps: Array<{ trackId: EchoTrackId; footstep: EchoFootstep }>,
      phaseStates: Partial<Record<EchoTrackId, 'stable' | 'phased'>>,
    ) => {
      const cur = chapterStateRef.current
      const res = evaluateEchoFrame({
        state: cur,
        poses,
        newlyFiredEvents,
        activeEvents,
        newlyFiredFootsteps,
        phaseStates,
      })
      for (const cue of res.sounds) playSoundCue(cue)
      if (res.startTimer && !l6TimerRef.current.running) {
        l6TimerRef.current = { running: true, elapsed: 0, lastSec: -1 }
        setL6TimerUi({ running: true, progress: 0 })
      }
      if (res.refreshDoorA) {
        if (doorALatchRef.current <= 0.05) audio.playDoorRelease()
        doorALatchRef.current = L2_LATCH_WINDOW
      }
      if (res.refreshDoorB) {
        if (doorBLatchRef.current <= 0.05) audio.playDoorRelease()
        doorBLatchRef.current = L2_LATCH_WINDOW
      }
      if (!res.changed) return
      applyChapterState(res.state, res.objective)
    },
    [applyChapterState, playSoundCue],
  )

  const handlePushTrolley = useCallback(
    (dx: number, dz: number, playerYaw: number) => {
      const cur = chapterStateRef.current
      if (cur.chapter !== 2) return
      const res = resolveTrolleyMove(
        trolleyPosRef.current,
        dx,
        dz,
        playerYaw,
        doorAOpenRef.current,
        doorBOpenRef.current,
        solvedRef.current,
      )
      trolleyPosRef.current = { x: res.x, z: res.z, yaw: res.yaw }
      setTrolleyPos({ x: res.x, z: res.z, yaw: res.yaw })
      if (res.docked && !cur.trolleyDocked) {
        audio.playMechanical('plateDown')
        applyChapterState(
          { ...cur, trolley: { x: res.x, z: res.z, yaw: res.yaw }, trolleyDocked: true },
          'Rolling Supply Trolley docked! Activate the north-east Transfer Exit Panel.',
        )
      }
    },
    [applyChapterState, audio],
  )

  const handleTimerTick = useCallback(
    (running: boolean, progress: number, finished: boolean) => {
      setL6TimerUi({ running, progress })
      if (finished) {
        const cur = chapterStateRef.current
        if (cur.chapter === 6 && !cur.timerRung) {
          const next: Level6State = { ...cur, timerRung: true }
          next.memoriesSynced = isL6MemoriesSolved(next)
          applyChapterState(
            next,
            next.memoriesSynced
              ? 'All three apartment memories awake! Assemble the photo on the dining table.'
              : 'Kitchen timer rang — drawer reveals Fragment 03!',
          )
        }
      }
    },
    [applyChapterState],
  )

  const handleDoorVisuals = useCallback((openA: number, openB: number) => {
    setDoorVisuals({ a: openA, b: openB })
    const cur = chapterStateRef.current
    if (cur.chapter === 2) {
      const clearA = openA === 0 && doorALatchRef.current === 0 && cur.doorALatchRemaining > 0
      const clearB = openB === 0 && doorBLatchRef.current === 0 && cur.doorBLatchRemaining > 0
      if (clearA || clearB) {
        const next: Level2State = {
          ...cur,
          doorALatchRemaining: clearA ? 0 : cur.doorALatchRemaining,
          doorBLatchRemaining: clearB ? 0 : cur.doorBLatchRemaining,
        }
        chapterStateRef.current = next
        setChapterState(next)
      }
    }
  }, [])

  /* ---------------------------- Modal Handlers ---------------------------- */

  const handleFuseSlotsChange = useCallback(
    (nextSlots: (string | null)[]) => {
      const cur = chapterStateRef.current
      if (cur.chapter !== 2) return
      setFuseError(false)
      audio.playFuseInsert()
      const typed: [string | null, string | null, string | null] = [
        nextSlots[0] ?? null,
        nextSlots[1] ?? null,
        nextSlots[2] ?? null,
      ]
      const solvedNow = isL2FusesSolved(typed)
      if (solvedNow) audio.playMechanical('doorOpen')
      applyChapterState(
        { ...cur, fuseSlots: typed },
        solvedNow ? 'Fuses balanced! Hold Spring Doors A & B with Echo A and dock the trolley north.' : undefined,
      )
    },
    [applyChapterState, audio],
  )

  const handleFuseVerify = useCallback(() => {
    const cur = chapterStateRef.current
    if (cur.chapter !== 2) return
    if (isL2FusesSolved(cur.fuseSlots)) {
      audio.playMechanical('doorOpen')
      closeActiveModal()
    } else {
      audio.playKeypadError()
      setFuseError(true)
    }
  }, [audio, closeActiveModal])

  const handlePatchConnect = useCallback(
    (inputId: string, outputId: string | null) => {
      const cur = chapterStateRef.current
      if (cur.chapter !== 4) return
      if (inputId !== 'A' && inputId !== 'B' && inputId !== 'C') return
      audio.playPatchPlug()
      const nextConn = { ...cur.patchConnections, [inputId]: outputId }
      const next: Level4State = { ...cur, patchConnections: nextConn }
      applyChapterState(
        next,
        isL4ModalSolved(next) ? 'Patch bay locked! Play the reel-to-reel Tape Deck inside the glass booth.' : undefined,
      )
    },
    [applyChapterState, audio],
  )

  const handlePatchOffset = useCallback(
    (index: 0 | 1 | 2, value: number) => {
      const cur = chapterStateRef.current
      if (cur.chapter !== 4) return
      const prevFlags = getL4WaveAlignedFlags(cur.waveformOffsets)
      const nextOffsets: [number, number, number] = [...cur.waveformOffsets]
      nextOffsets[index] = value
      const nextFlags = getL4WaveAlignedFlags(nextOffsets)
      if (!prevFlags[index] && nextFlags[index]) audio.playWaveformLock()
      const next: Level4State = { ...cur, waveformOffsets: nextOffsets }
      applyChapterState(
        next,
        isL4ModalSolved(next) ? 'Patch bay locked! Play the reel-to-reel Tape Deck inside the glass booth.' : undefined,
      )
    },
    [applyChapterState, audio],
  )

  const handleSurveillanceSwap = useCallback(
    (idxA: number, idxB: number) => {
      const cur = chapterStateRef.current
      if (cur.chapter !== 5) return
      audio.playMechanical('switch')
      const nextOrder = swapL5Order(cur.surveillanceOrder, idxA, idxB)
      const next: Level5State = { ...cur, surveillanceOrder: nextOrder }
      applyChapterState(
        next,
        isL5ModalAligned(next) && next.receiversLocked
          ? 'Frames aligned and receivers locked! Proceed north.'
          : isL5ModalAligned(next)
            ? 'Surveillance timestamps aligned! Lock all 3 Phase Receivers using your Echoes.'
            : undefined,
      )
    },
    [applyChapterState, audio],
  )

  const handleSurveillancePhase = useCallback(
    (bankIndex: 0 | 1 | 2, value: number) => {
      const cur = chapterStateRef.current
      if (cur.chapter !== 5) return
      const nextOffsets: [number, number, number] = [...cur.phaseOffsets]
      nextOffsets[bankIndex] = value
      phaseControllerRef.current.setOffset(nextOffsets[0])
      applyChapterState({ ...cur, phaseOffsets: nextOffsets })
    },
    [applyChapterState],
  )

  const handlePhotoSlide = useCallback(
    (index: 0 | 1 | 2, slide: PhotoSlide) => {
      const cur = chapterStateRef.current
      if (cur.chapter !== 6) return
      audio.playMechanical('switch')
      const nextSlides: [number, number, number] = [...cur.photoSlides]
      nextSlides[index] = SLIDE_TO_INDEX[slide]
      const next: Level6State = { ...cur, photoSlides: nextSlides }
      if (isL6ModalSolved(next)) audio.playMechanical('plateDown')
      applyChapterState(next)
    },
    [applyChapterState, audio],
  )

  const handlePhotoRotate = useCallback(
    (index: 0 | 1 | 2, rotate: PhotoRotation) => {
      const cur = chapterStateRef.current
      if (cur.chapter !== 6) return
      audio.playMechanical('switch')
      const nextRots: [0 | 90 | 180 | 270, 0 | 90 | 180 | 270, 0 | 90 | 180 | 270] = [...cur.photoRotations]
      nextRots[index] = rotate
      const next: Level6State = { ...cur, photoRotations: nextRots }
      if (isL6ModalSolved(next)) audio.playMechanical('plateDown')
      applyChapterState(next)
    },
    [applyChapterState, audio],
  )

  const handleSelectObsConfig = useCallback(
    (cfgId: ObservationConfigId) => {
      const cur = chapterStateRef.current
      if (cur.chapter !== 7) return
      const prevCols = getLevel7PartitionColliders(cur.panelStates)
      const next = applyObservationConfig(cur, cfgId)
      if (cur.releasesSynced) {
        audio.playPartitionSlide()
        const nextCols = getLevel7PartitionColliders(next.panelStates)
        triggerPartitionSafety(prevCols, nextCols)
      }
      applyChapterState(
        next,
        isL7ModalSolved(next) && next.releasesSynced
          ? 'Full route confirmed! Pull the Final Lock at the north end of control.'
          : 'Blueprint confirmed. Hold West & East releases to rotate the real partitions.',
      )
    },
    [applyChapterState, audio, triggerPartitionSafety],
  )

  /* ---------------------------- Chapter Exit & Menus ---------------------------- */

  const handleExitChapter = useCallback(() => {
    updateSave((prev) => ({
      ...prev,
      completedChapters: prev.completedChapters.includes(chapter)
        ? prev.completedChapters
        : ([...prev.completedChapters, chapter].sort((a, b) => a - b) as ChapterId[]),
    }))
    if (chapter === 8) {
      startFinale()
      return
    }
    if (chapter === 1 && settings.autoPlayCutscenes) {
      playCutscene('ch1_outro', () => enterChapter(2, true))
      return
    }
    const next = (chapter + 1) as ChapterId
    showSubtitle(CHAPTER_TITLES[chapter].exitLine)
    enterChapter(next, true)
  }, [chapter, enterChapter, playCutscene, settings.autoPlayCutscenes, showSubtitle, startFinale, updateSave])

  const handleClueInteract = useCallback(
    (clue: ClueDef) => {
      setActiveClue((cur) => (cur?.id === clue.id ? null : clue))
      updateSave((prev) => ({
        ...prev,
        collectedClues: prev.collectedClues.includes(clue.id)
          ? prev.collectedClues
          : [...prev.collectedClues, clue.id],
      }))
      if (chapter >= 3) glitches.trigger('env', 0.35, 0.7)
    },
    [chapter, glitches, updateSave],
  )

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch }
      persistSettings(next)
      return next
    })
  }, [])

  const handleUpdateBinding = useCallback((action: Action, code: string) => {
    setSettings((prev) => {
      const nextB = { ...prev.bindings }
      const other = Object.entries(nextB).find(([a, v]) => v === code && a !== action)?.[0] as Action | undefined
      if (other) nextB[other] = prev.bindings[action]
      nextB[action] = code
      const next = { ...prev, bindings: nextB }
      persistSettings(next)
      return next
    })
  }, [])

  const pause = useCallback(() => {
    setScreen('paused')
    document.exitPointerLock?.()
  }, [])

  const resume = useCallback(() => {
    setScreen('playing')
    window.setTimeout(safeRequestPointerLock, 100)
  }, [])

  const openJournal = useCallback((from: 'playing' | 'paused') => {
    setJournalReturnTo(from)
    if (from === 'playing') document.exitPointerLock?.()
    setScreen('journal')
  }, [])

  const closeJournal = useCallback(() => {
    setScreen(journalReturnTo)
    if (journalReturnTo === 'playing') window.setTimeout(safeRequestPointerLock, 100)
  }, [journalReturnTo])

  // Global keyboard handler (remappable Echo bindings, hint, mute, pause, journal)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (waitingFor) {
        e.preventDefault()
        if (e.code === 'Escape') {
          setWaitingFor(null)
          return
        }
        handleUpdateBinding(waitingFor, e.code)
        setWaitingFor(null)
        return
      }
      if (e.code === 'KeyM' && !activeModal) {
        e.preventDefault()
        setMuted((v) => !v)
        return
      }
      if (activeModal && screen === 'playing') {
        // PanelModals handles capture-phase E / Escape close itself.
        return
      }
      if (screen === 'cutscene' && (e.code === 'Space' || e.code === 'Escape')) {
        e.preventDefault()
        finishCutscene()
        return
      }
      if (screen === 'finale' && e.code === 'Escape') {
        e.preventDefault()
        finishFinale()
        return
      }
      if (e.code === 'KeyJ') {
        if (screen === 'playing') {
          e.preventDefault()
          openJournal('playing')
          return
        }
        if (screen === 'paused') {
          e.preventDefault()
          openJournal('paused')
          return
        }
        if (screen === 'journal') {
          e.preventDefault()
          closeJournal()
          return
        }
      }
      if (screen === 'playing' && !e.repeat && e.code === settings.bindings.hint) {
        e.preventDefault()
        handleCycleHint()
        return
      }
      if (hintOpen && e.code === settings.bindings.pause) {
        e.preventDefault()
        setHintOpen(false)
        window.setTimeout(safeRequestPointerLock, 60)
        return
      }
      if (activeClue && (e.code === settings.bindings.interact || e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault()
        setActiveClue(null)
        window.setTimeout(safeRequestPointerLock, 60)
        return
      }
      if (e.code === settings.bindings.pause) {
        if (screen === 'journal') {
          e.preventDefault()
          closeJournal()
          return
        }
        if (activeClue) {
          e.preventDefault()
          setActiveClue(null)
          window.setTimeout(safeRequestPointerLock, 60)
          return
        }
        if (screen === 'playing') {
          e.preventDefault()
          pause()
        } else if (screen === 'paused') {
          e.preventDefault()
          resume()
        }
        return
      }
      if (screen === 'playing' && !e.repeat && !activeClue && !hintOpen) {
        if (e.code === settings.bindings.selectEchoA) {
          e.preventDefault()
          handleSelectTrack('A')
          return
        }
        if (e.code === settings.bindings.selectEchoB) {
          e.preventDefault()
          handleSelectTrack('B')
          return
        }
        if (e.code === settings.bindings.selectEchoC) {
          e.preventDefault()
          handleSelectTrack('C')
          return
        }
        if (e.code === settings.bindings.saveEcho) {
          e.preventDefault()
          handleSaveEcho()
          return
        }
        if (e.code === settings.bindings.replay) {
          e.preventDefault()
          handleReplay()
          return
        }
        if (e.code === settings.bindings.syncEchoes) {
          e.preventDefault()
          handleSyncEchoes()
        }
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [
    settings.bindings,
    screen,
    waitingFor,
    activeClue,
    activeModal,
    hintOpen,
    pause,
    resume,
    openJournal,
    closeJournal,
    finishCutscene,
    finishFinale,
    handleUpdateBinding,
    handleSelectTrack,
    handleSaveEcho,
    handleReplay,
    handleSyncEchoes,
    handleCycleHint,
  ])

  /* ---------------------------- Derived Render State ---------------------------- */

  const cfg = CHAPTER_CONFIGS[chapter]
  const stageInfo = useMemo(() => computeStageProgress(cfg, chapterState), [cfg, chapterState])
  const dynamicColliders = useMemo(
    () =>
      buildDynamicColliders(
        chapter,
        chapterState,
        doorVisuals.a,
        doorVisuals.b,
        trolleyPos,
        trolleyPushing,
      ),
    [chapter, chapterState, doorVisuals.a, doorVisuals.b, trolleyPos, trolleyPushing],
  )
  const dynamicInteractables = useMemo(
    () => buildDynamicInteractables(chapter, chapterState, trolleyPos),
    [chapter, chapterState, trolleyPos],
  )
  const dynamicSurfaceFn = useCallback(
    (x: number, z: number) => getSurfaceAt(chapterRef.current, x, z),
    [],
  )
  const dpr: [number, number] =
    settings.graphicsQuality === 'low' ? [1, 1] : settings.graphicsQuality === 'medium' ? [1, 1.3] : [1, 1.6]
  const shadows = settings.graphicsQuality === 'low' ? false : 'percentage'
  const effectiveSolved = Boolean(activeCutscene?.forceSolved) || puzzleSolved
  const effectiveEnvFlip = cutsceneEnvFlip || glitch.envFlip
  const anyModalOpen = activeModal !== null
  const hasCheckpoint = Boolean(save.checkpoint && save.checkpoint.chapter === chapter && save.checkpoint.stageId)
  const activeHintList = CHAPTER_HINTS[chapter]?.[0] ?? []
  const echoHudStatus = echoSnapshots.some(
    (s) => s.status === 'playing' || s.status === 'stable' || s.status === 'phased',
  )
    ? 'active'
    : echoSnapshots.some((s) => s.status === 'armed' || s.status === 'saved')
      ? 'ready'
      : 'recording'
  const stageBadge = `${stageInfo.stageIndex}/${stageInfo.stageCount}`
  const l1BeamAligned =
    chapterState.chapter === 1
      ? isL1BeamAligned(chapterState.powerOn, chapterState.mirrorAStep, chapterState.mirrorBStep)
      : false

  return (
    <main className="game-shell">
      <Canvas
        shadows={shadows}
        camera={{ fov: 72, near: 0.08, far: 80 }}
        dpr={dpr}
        gl={{
          antialias: settings.graphicsQuality !== 'low',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: finaleVibrant ? 1.12 : 1.04,
          powerPreference: 'default',
        }}
        onCreated={({ gl }) => {
          rendererRef.current = gl
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault()
            setContextLost(true)
          })
          gl.domElement.addEventListener('webglcontextrestored', () => {
            setContextLost(false)
          })
        }}
        onPointerDown={() => {
          audio.unlock()
          if (
            screen === 'playing' &&
            !activeClue &&
            !anyModalOpen &&
            !hintOpen &&
            document.pointerLockElement !== document.querySelector('canvas')
          ) {
            safeRequestPointerLock()
          }
        }}
      >
        <MenuCamera active={screen === 'menu'} chapter={chapter} />

        <ChapterIdContext.Provider value={chapter}>
          {chapter === 1 && chapterState.chapter === 1 && (
            <Level01Ward
              state={chapterState as Level1State}
              solved={effectiveSolved}
              beamAligned={l1BeamAligned}
              glitchEnvFlip={effectiveEnvFlip}
            />
          )}
          {chapter === 2 && chapterState.chapter === 2 && (
            <Level02Corridor
              state={chapterState as Level2State}
              solved={effectiveSolved}
              doorAOpen={doorVisuals.a}
              doorBOpen={doorVisuals.b}
              trolleyPos={trolleyPos}
              trolleyCarried={trolleyPushing}
              glitchEnvFlip={effectiveEnvFlip}
            />
          )}
          {chapter === 3 && chapterState.chapter === 3 && (
            <Level03ServiceSpine
              state={chapterState as Level3State}
              solved={effectiveSolved}
              liftHeight={liftHeight}
            />
          )}
          {chapter === 4 && chapterState.chapter === 4 && (
            <Level04Archive
              state={chapterState as Level4State}
              solved={effectiveSolved}
              glitchEnvFlip={effectiveEnvFlip}
            />
          )}
          {chapter === 5 && chapterState.chapter === 5 && (
            <Level05Waiting
              state={chapterState as Level5State}
              solved={effectiveSolved}
              glitchEnvFlip={effectiveEnvFlip}
            />
          )}
          {chapter === 6 && chapterState.chapter === 6 && (
            <Level06Familiar
              state={chapterState as Level6State}
              solved={effectiveSolved}
              glitchEnvFlip={effectiveEnvFlip}
              timerRunning={l6TimerUi.running}
              timerProgress={l6TimerUi.progress}
            />
          )}
          {chapter === 7 && chapterState.chapter === 7 && (
            <Level07Observation
              state={chapterState as Level7State}
              solved={effectiveSolved}
            />
          )}
          {chapter === 8 && chapterState.chapter === 8 && (
            <Level08WardReturn
              state={chapterState as Level8State}
              solved={effectiveSolved}
              vibrantMode={finaleVibrant}
            />
          )}
        </ChapterIdContext.Provider>

        <EchoDirector
          active={screen === 'playing'}
          visible={screen !== 'cutscene' && screen !== 'finale'}
          chapter={chapter}
          reducedEffects={settings.reducedEffects}
          echoResetToken={echoResetToken}
          trackManagerRef={trackManagerRef}
          phaseControllerRef={phaseControllerRef}
          chapterStateRef={chapterStateRef}
          doorALatchRef={doorALatchRef}
          doorBLatchRef={doorBLatchRef}
          doorAOpenRef={doorAOpenRef}
          doorBOpenRef={doorBOpenRef}
          liftHeightRef={liftHeightRef}
          l6TimerRef={l6TimerRef}
          audio={audio}
          onSnapshots={setEchoSnapshots}
          onEchoOutcome={handleEchoOutcome}
          onDoorVisuals={handleDoorVisuals}
          onLiftHeight={setLiftHeight}
          onTimerTick={handleTimerTick}
        />

        <FirstPersonArms active={screen === 'playing'} moving={moving} interacting={interacting} />

        {screen === 'cutscene' && activeCutscene && (
          <>
            <CutsceneDirector
              def={activeCutscene}
              onComplete={finishCutscene}
              onSubtitle={handleCutsceneSubtitle}
              onTitleCard={setCutsceneTitle}
              onGlitchCue={handleCutsceneGlitch}
              onEnvFlip={setCutsceneEnvFlip}
            />
            <CutsceneGlitchTicker active={screen === 'cutscene'} glitches={glitches} onTick={setGlitch} />
          </>
        )}

        {screen === 'finale' && (
          <FinaleDirector
            recordedRun={finaleRun}
            onHUD={setFinaleHud}
            onVibrant={setFinaleVibrant}
            onHeartbeat={(s) => {
              if (!mutedRef.current) audio.playHeartbeat(s)
            }}
            onVoice={(line) => {
              if (!mutedRef.current) {
                audio.playSpatialVoice([line], [VISITOR_CHAIR_POS.x, 1.15, VISITOR_CHAIR_POS.z], false)
              }
            }}
            onComplete={finishFinale}
          />
        )}

        <PlayerController
          active={screen === 'playing' && !activeClue && !anyModalOpen && !hintOpen}
          chapter={chapter}
          spawn={spawnOverride ?? cfg.spawn}
          bounds={cfg.bounds}
          colliders={cfg.colliders}
          extraColliders={dynamicColliders}
          platforms={cfg.platforms}
          sealedDoorCollider={cfg.sealedDoor}
          doorOpen={puzzleSolved}
          surface={cfg.surface}
          dynamicSurfaceFn={dynamicSurfaceFn}
          mechanisms={EMPTY_MECHANISMS}
          draggables={EMPTY_DRAGGABLES}
          keypads={EMPTY_KEYPADS}
          rotators={EMPTY_ROTATORS}
          interactables={dynamicInteractables}
          onInteractObject={handleInteractObject}
          echoRecorderRef={echoRecorderRef}
          onPushTrolley={handlePushTrolley}
          onTrolleyActive={setTrolleyPushing}
          trolleyPushing={trolleyPushing}
          safetyPushColliders={safetyPushColliders}
          partitionPushToken={partitionPushToken}
          clues={CHAPTER_CLUES[chapter]}
          voiceTriggers={CHAPTER_VOICE_TRIGGERS[chapter]}
          exitZ={cfg.exitZ}
          settings={settings}
          echoRun={EMPTY_ECHO_RUN}
          restartToken={restartToken}
          resetToken={resetToken}
          audio={audio}
          glitches={glitches}
          onRunSample={(run) => {
            liveRunRef.current = run
          }}
          onEchoPose={() => {}}
          onEchoTrailPose={() => {}}
          onEchoStatus={() => {}}
          onActiveMechanisms={() => {}}
          onClueInteract={handleClueInteract}
          onNearbyPrompt={setNearbyPrompt}
          onMapPosition={setMapPosition}
          onVoiceLine={(line) => showSubtitle(line)}
          onExitChapter={handleExitChapter}
          onMoving={setMoving}
          onInteracting={setInteracting}
          onGlitchTick={setGlitch}
          onSwitchToggle={() => {}}
        />
      </Canvas>

      <GlitchOverlay
        glitch={glitch}
        brightness={settings.brightness}
        transitionText={transitionText}
        transitionVisible={transitionVisible}
      />

      {muted && screen !== 'menu' && (
        <div className="muted-pill">AUDIO MUTED · M</div>
      )}

      {screen === 'cutscene' && activeCutscene && (
        <CutsceneHUD
          def={activeCutscene}
          subtitle={cutsceneSub.text}
          speaker={cutsceneSub.speaker}
          showTitleCard={cutsceneTitle}
          onSkip={finishCutscene}
        />
      )}

      {screen === 'finale' && (
        <FinaleOverlay hud={finaleHud} onSkip={finishFinale} />
      )}

      {contextLost && (
        <section className="overlay-screen">
          <div className="modal-panel">
            <div className="panel-kicker">RENDERER RECOVERY</div>
            <h2>GRAPHICS PAUSED</h2>
            <p className="panel-subtitle">Your browser reset the WebGL context. Reload to restore this chapter cleanly.</p>
            <div className="panel-actions">
              <button className="primary-button" onClick={() => window.location.reload()}>RELOAD GAME</button>
            </div>
          </div>
        </section>
      )}

      {screen === 'menu' && (
        <MainMenu
          save={save}
          preferredChapter={chapter}
          onPlayNew={() => {
            updateSave((prev) => ({
              ...createInitialSave(),
              unlockedChapters: prev.unlockedChapters.length > 0 ? prev.unlockedChapters : [1],
            }))
            enterChapter(1, false)
          }}
          onContinue={() => enterChapter(chapter, true)}
          onOpenChapters={() => setScreen('chapters')}
          onOpenSettings={() => {
            setSettingsFrom('menu')
            setWaitingFor(null)
            setScreen('settings')
          }}
        />
      )}

      {screen === 'chapters' && (
        <ChaptersMenu
          save={save}
          onSelectChapter={(ch) => enterChapter(ch, true)}
          onUnlockAll={() => updateSave((prev) => ({ ...prev, unlockedChapters: [...ALL_CHAPTERS] }))}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'playing' && (
        <HUD
          chapter={chapter}
          objective={objective}
          echoStatus={echoHudStatus}
          position={mapPosition}
          nearbyPrompt={anyModalOpen || hintOpen ? null : nearbyPrompt}
          subtitle={subtitle}
          activeClue={activeClue}
          onCloseClue={() => {
            setActiveClue(null)
            window.setTimeout(safeRequestPointerLock, 60)
          }}
          bindings={settings.bindings}
          onReplay={handleReplay}
          onPause={pause}
          stageProgress={stageBadge}
          carryingLabel={trolleyPushing ? 'Rolling Supply Trolley' : null}
          checkpointNotice={checkpointNotice}
          echoTracks={echoSnapshots}
          requiredTracks={formatRequiredTracksCount(chapter)}
          onSelectTrack={handleSelectTrack}
          onToggleArmTrack={handleToggleArmTrack}
          onClearTrack={handleClearTrack}
          hintAvailable={activeHintList.length > 0}
          hintOpen={hintOpen}
          onOpenHint={handleCycleHint}
        />
      )}

      {screen === 'playing' && hintOpen && activeHintList.length > 0 && (
        <HintPanel
          chapterTitle={CHAPTER_TITLES[chapter].name}
          hints={activeHintList}
          tier={hintTier}
          hintKeyLabel={settings.bindings.hint.replace('Key', '')}
          onNextTier={() => {
            setHintTier((t) => Math.min(3, t + 1) as 1 | 2 | 3)
            audio.playHintChime()
          }}
          onClose={() => {
            setHintOpen(false)
            window.setTimeout(safeRequestPointerLock, 60)
          }}
        />
      )}

      {screen === 'playing' && activeModal === 'fuse' && chapterState.chapter === 2 && (
        <FuseRoutingModal
          schematicHint={L2_FUSE_SCHEMATIC}
          slots={(chapterState as Level2State).fuseSlots}
          solved={isL2FusesSolved((chapterState as Level2State).fuseSlots)}
          error={fuseError}
          onSlotsChange={handleFuseSlotsChange}
          onReset={() => {
            setFuseError(false)
            handleFuseSlotsChange([null, null, null])
          }}
          onVerify={handleFuseVerify}
          onClose={closeActiveModal}
        />
      )}

      {screen === 'playing' && activeModal === 'patch' && chapterState.chapter === 4 && (
        <AudioPatchModal
          hint={L4_PATCH_HINT}
          connections={(chapterState as Level4State).patchConnections}
          offsets={(chapterState as Level4State).waveformOffsets}
          targetOffsets={[L4_TARGET_OFFSETS[0], L4_TARGET_OFFSETS[1], L4_TARGET_OFFSETS[2]]}
          tolerance={L4_WAVEFORM_TOLERANCE}
          waveformLabels={['METAL (WEST)', 'WOOD (EAST)', 'TILE (SOUTH)']}
          solved={isL4ModalSolved(chapterState as Level4State)}
          onConnect={handlePatchConnect}
          onOffsetChange={handlePatchOffset}
          onReset={() => {
            const cur = chapterStateRef.current
            if (cur.chapter !== 4) return
            applyChapterState({
              ...cur,
              patchConnections: { A: null, B: null, C: null },
              waveformOffsets: [0, 0, 0],
            })
          }}
          onClose={closeActiveModal}
        />
      )}

      {screen === 'playing' && activeModal === 'surveillance' && chapterState.chapter === 5 && (
        <SurveillanceModal
          frames={L5_SURVEILLANCE_FRAMES}
          order={mapL5OrderIds((chapterState as Level5State).surveillanceOrder)}
          phaseOffsets={(chapterState as Level5State).phaseOffsets}
          orderAligned={isL5ModalAligned(chapterState as Level5State)}
          phaseAligned={(chapterState as Level5State).receiversLocked}
          onSwapSlots={handleSurveillanceSwap}
          onPhaseChange={handleSurveillancePhase}
          onReset={() => {
            const cur = chapterStateRef.current
            if (cur.chapter !== 5) return
            applyChapterState({ ...cur, surveillanceOrder: [...L5_INITIAL_ORDER], phaseOffsets: [0, 0, 0] })
          }}
          onClose={closeActiveModal}
        />
      )}

      {screen === 'playing' && activeModal === 'photo' && chapterState.chapter === 6 && (() => {
        const s6 = chapterState as Level6State
        const frags = [0, 1, 2].map((i) => ({
          id: `frag-${i}`,
          label: `PIECE 0${i + 1}`,
          slide: SLIDE_NAMES[s6.photoSlides[i]] ?? 'center',
          rotate: s6.photoRotations[i] as PhotoRotation,
        })) as [
          { id: string; label: string; slide: PhotoSlide; rotate: PhotoRotation },
          { id: string; label: string; slide: PhotoSlide; rotate: PhotoRotation },
          { id: string; label: string; slide: PhotoSlide; rotate: PhotoRotation },
        ]
        return (
          <PhotoBoardModal
            fragments={frags}
            aligned={isL6ModalSolved(s6)}
            onSlide={handlePhotoSlide}
            onRotate={handlePhotoRotate}
            onReset={() => {
              const cur = chapterStateRef.current
              if (cur.chapter !== 6) return
              applyChapterState({ ...cur, photoSlides: [2, 0, 1], photoRotations: [90, 180, 270] })
            }}
            onClose={closeActiveModal}
          />
        )
      })()}

      {screen === 'playing' && activeModal === 'obs-map' && chapterState.chapter === 7 && (() => {
        const s7 = chapterState as Level7State
        const activeCount = s7.panelStates[0] + s7.panelStates[1] + s7.panelStates[2]
        const activeConfig: ObservationConfigId = activeCount >= 3 ? 3 : activeCount >= 2 ? 2 : 1
        return (
          <ObservationMapModal
            activeConfig={activeConfig}
            solved={isL7ModalSolved(s7)}
            onSelectConfig={handleSelectObsConfig}
            onClose={closeActiveModal}
          />
        )
      })()}

      {screen === 'paused' && (
        <PauseMenu
          chapter={chapter}
          hasCheckpoint={hasCheckpoint}
          onResume={resume}
          onJournal={() => openJournal('paused')}
          onSettings={() => {
            setSettingsFrom('paused')
            setWaitingFor(null)
            setScreen('settings')
          }}
          onReplay={handleReplay}
          onRestartCheckpoint={restartFromCheckpoint}
          onRestartChapter={() => enterChapter(chapter, true, true)}
          onMainMenu={() => {
            document.exitPointerLock?.()
            audio.stopAllEmitters()
            setScreen('menu')
          }}
        />
      )}

      {screen === 'journal' && (
        <JournalModal collectedIds={save.collectedClues} onClose={closeJournal} />
      )}

      {screen === 'settings' && (
        <SettingsMenu
          settings={settings}
          waitingFor={waitingFor}
          onWaitFor={setWaitingFor}
          onUpdateSettings={handleUpdateSettings}
          onReset={() => {
            setSettings(DEFAULT_SETTINGS)
            persistSettings(DEFAULT_SETTINGS)
            setWaitingFor(null)
          }}
          onBack={() => setScreen(settingsFrom)}
        />
      )}

      {screen === 'ending' && (
        <EndingScreen
          clueCount={save.collectedClues.length}
          totalClues={TOTAL_CLUES}
          onPlayAgain={() => enterChapter(1, true)}
          onWatchEnding={() => startFinale()}
          onMainMenu={() => setScreen('menu')}
        />
      )}
    </main>
  )
}
