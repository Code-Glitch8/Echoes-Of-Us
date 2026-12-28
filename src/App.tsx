import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { CHAPTER_CONFIGS, VISITOR_CHAIR_POS } from './data/chapters'
import { CUTSCENES } from './data/cutscenes'
import type { CutsceneDef, CutsceneId } from './data/cutscenes'
import { CHAPTER_CLUES, CHAPTER_TITLES, CHAPTER_VOICE_TRIGGERS } from './data/narrative'
import { DEFAULT_SETTINGS } from './data/types'
import type {
  Action,
  ChapterId,
  ClueDef,
  EchoStatus,
  GameSettings,
  GlitchSnapshot,
  GlitchType,
  KeypadDef,
  Pose,
  Run,
  SaveData,
  ScreenMode,
} from './data/types'
import { AudioManager } from './systems/AudioManager'
import { ChapterIdContext, releaseChapterAssets } from './systems/assetCache'
import { GlitchController } from './systems/GlitchController'
import { createInitialSave, loadSave, loadSettings, persistSave, persistSettings } from './systems/SaveManager'
import { EchoCharacter, FirstPersonArms } from './characters/CharacterRigs'
import { CutsceneDirector, CutsceneHUD } from './cutscenes/CutsceneEngine'
import { FinaleDirector, FinaleOverlay } from './cutscenes/FinaleSequence'
import type { FinaleHUDState } from './cutscenes/FinaleSequence'
import { PlayerController, safeRequestPointerLock } from './gameplay/PlayerController'
import { evaluateChapterPuzzle, isCh6ReadyForFinale } from './gameplay/puzzleRules'
import { GlitchOverlay } from './effects/GlitchOverlay'
import { HUD } from './ui/HUD'
import { JournalModal } from './ui/JournalModal'
import { KeypadModal } from './ui/KeypadModal'
import { ChaptersMenu, EndingScreen, MainMenu, PauseMenu, SettingsMenu } from './ui/Menus'
import { Chapter01Ward } from './levels/Chapter01Ward'
import { Chapter02Corridor } from './levels/Chapter02Corridor'
import { Chapter03Archive } from './levels/Chapter03Archive'
import { Chapter04Waiting } from './levels/Chapter04Waiting'
import { Chapter05Familiar } from './levels/Chapter05Familiar'
import { Chapter06Threshold } from './levels/Chapter06Threshold'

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
}

const TOTAL_CLUES = Object.values(CHAPTER_CLUES).reduce((s, arr) => s + arr.length, 0)

function parseCutsceneParam(): CutsceneId | null {
  const raw = new URLSearchParams(window.location.search).get('cutscene')
  if (raw && raw in CUTSCENES) return raw as CutsceneId
  return null
}

function parseFinaleParam(): boolean {
  const q = new URLSearchParams(window.location.search)
  return q.get('finale') === '1' || q.get('cutscene') === 'ending'
}

function initCratePositions(ch: ChapterId): Record<string, { x: number; z: number }> {
  const out: Record<string, { x: number; z: number }> = {}
  for (const d of CHAPTER_CONFIGS[ch].draggables ?? []) out[d.id] = { x: d.x, z: d.z }
  return out
}

function initRotatorStates(ch: ChapterId): Record<string, number> {
  const out: Record<string, number> = {}
  for (const r of CHAPTER_CONFIGS[ch].rotators ?? []) out[r.id] = r.initialStep
  return out
}

function deriveCrateStates(
  ch: ChapterId,
  positions: Record<string, { x: number; z: number }>,
): Record<string, boolean> {
  const out: Record<string, boolean> = {}
  for (const d of CHAPTER_CONFIGS[ch].draggables ?? []) {
    const p = positions[d.id] ?? { x: d.x, z: d.z }
    out[d.id] = Math.hypot(p.x - d.targetX, p.z - d.targetZ) <= d.targetRadius
  }
  return out
}

function countCh6Done(
  crateStates: Record<string, boolean>,
  keypadStates: Record<string, boolean>,
  rotatorStates: Record<string, number>,
): number {
  return (
    Number(Boolean(crateStates['c6-crate-1'])) +
    Number(Boolean(keypadStates['c6-keypad'])) +
    Number(rotatorStates['c6-valve-top'] === 2)
  )
}

function MenuCamera({ active, chapter }: { active: boolean; chapter: ChapterId }) {
  const { camera } = useThree()
  useFrame(({ clock }) => {
    if (!active) return
    const t = clock.getElapsedTime()
    if (chapter === 1 || chapter === 6) {
      camera.position.set(Math.sin(t * 0.14) * 1.45 - 1.2, 2.15 + Math.sin(t * 0.22) * 0.08, 5.15)
      camera.lookAt(0, 1.35, -3.6)
    } else {
      const cfg = CHAPTER_CONFIGS[chapter]
      camera.position.set(Math.sin(t * 0.12) * 1.2, 2.15, cfg.spawn.z + 1.2)
      camera.lookAt(0, 1.35, cfg.exitZ * 0.5)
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

export default function App() {
  const initialFinale = useMemo(() => parseFinaleParam(), [])
  const initialCutsceneId = useMemo(() => (initialFinale ? null : parseCutsceneParam()), [initialFinale])
  const [save, setSave] = useState<SaveData>(() => loadSave())
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings())
  const [screen, setScreen] = useState<ScreenMode>('menu')
  const [settingsFrom, setSettingsFrom] = useState<'menu' | 'paused'>('menu')
  const initialChapter = useMemo<ChapterId>(() => {
    if (initialFinale) return 6
    if (initialCutsceneId) return CUTSCENES[initialCutsceneId].chapter
    const qp = Number(new URLSearchParams(window.location.search).get('chapter'))
    if (qp >= 1 && qp <= 6) return qp as ChapterId
    return loadSave().currentChapter
  }, [initialFinale, initialCutsceneId])
  const [chapter, setChapter] = useState<ChapterId>(initialChapter)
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

  const [liveRun, setLiveRun] = useState<Run>([])
  const [echoRun, setEchoRun] = useState<Run>([])
  const [echoPose, setEchoPose] = useState<Pose | null>(null)
  const [echoTrailPose, setEchoTrailPose] = useState<Pose | null>(null)
  const [echoStatus, setEchoStatus] = useState<EchoStatus>('recording')
  const [activeMechanisms, setActiveMechanisms] = useState<string[]>([])
  const [switchStates, setSwitchStates] = useState<Record<string, boolean>>({})
  const [sequenceStep, setSequenceStep] = useState(0)
  const [cratePositions, setCratePositions] = useState<Record<string, { x: number; z: number }>>(() => initCratePositions(initialChapter))
  const [carriedCrateId, setCarriedCrateId] = useState<string | null>(null)
  const [keypadStates, setKeypadStates] = useState<Record<string, boolean>>({})
  const [activeKeypad, setActiveKeypad] = useState<KeypadDef | null>(null)
  const [keypadInput, setKeypadInput] = useState('')
  const [keypadError, setKeypadError] = useState(false)
  const [rotatorStates, setRotatorStates] = useState<Record<string, number>>(() => initRotatorStates(initialChapter))
  const [puzzleSolved, setPuzzleSolved] = useState(false)
  const [timerSeconds, setTimerSeconds] = useState<number | null>(null)

  const crateStates = useMemo(() => deriveCrateStates(chapter, cratePositions), [chapter, cratePositions])

  const [moving, setMoving] = useState(false)
  const [interacting, setInteracting] = useState(false)
  const [mapPosition, setMapPosition] = useState({ x: 0, z: 1.9 })
  const [objective, setObjective] = useState(CHAPTER_TITLES[1].introObjective)
  const [nearbyPrompt, setNearbyPrompt] = useState<string | null>(null)
  const [subtitle, setSubtitle] = useState<string | null>(null)
  const [activeClue, setActiveClue] = useState<ClueDef | null>(null)
  const [glitch, setGlitch] = useState<GlitchSnapshot>(INITIAL_GLITCH)
  const [transitionText, setTransitionText] = useState<string | null>(null)
  const [transitionVisible, setTransitionVisible] = useState(false)

  const [restartToken, setRestartToken] = useState(0)
  const [resetToken, setResetToken] = useState(0)

  const audio = useMemo(() => new AudioManager(), [])
  const glitches = useMemo(() => new GlitchController(), [])

  const liveRef = useRef(liveRun)
  liveRef.current = liveRun
  const subtitleTimer = useRef<number | null>(null)
  const transitionTimers = useRef<number[]>([])
  const solvedRef = useRef(puzzleSolved)
  solvedRef.current = puzzleSolved
  const echoRunRef = useRef(echoRun)
  echoRunRef.current = echoRun
  const switchRef = useRef(switchStates)
  switchRef.current = switchStates
  const seqRef = useRef(sequenceStep)
  seqRef.current = sequenceStep
  const activeMechRef = useRef(activeMechanisms)
  activeMechRef.current = activeMechanisms
  const cratePositionsRef = useRef(cratePositions)
  cratePositionsRef.current = cratePositions
  const crateStatesRef = useRef(crateStates)
  crateStatesRef.current = crateStates
  const keypadStatesRef = useRef(keypadStates)
  keypadStatesRef.current = keypadStates
  const rotatorStatesRef = useRef(rotatorStates)
  rotatorStatesRef.current = rotatorStates
  const keypadErrorTimer = useRef<number | null>(null)
  const afterCutsceneRef = useRef<(() => void) | null>(null)
  const lastCutsceneVoiceRef = useRef<string | null>(null)
  const queryStarted = useRef(false)
  const prevChapterRef = useRef<ChapterId>(chapter)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const mutedRef = useRef(muted)
  mutedRef.current = muted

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

  const clearTransitionTimers = useCallback(() => {
    for (const tid of transitionTimers.current) window.clearTimeout(tid)
    transitionTimers.current = []
  }, [])

  // Sync audio, mute & accessibility settings cleanly
  useEffect(() => {
    audio.setVolumes(muted ? 0 : settings.masterVolume, settings.sfxVolume, settings.musicVolume)
    glitches.setAccessibility(settings.vfxIntensity, settings.reducedEffects)
  }, [settings, muted, audio, glitches])

  // Timed interlock countdown for Chapters 02, 04, and 05
  useEffect(() => {
    if (screen !== 'playing' || puzzleSolved || timerSeconds === null) return
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev === null) return null
        if (prev <= 0.1) {
          audio.playGlitchBurst(0.45)
          glitches.trigger('temporal', 0.35, 0.4)
          setSwitchStates((old) => {
            const next = { ...old }
            if (chapter === 2) delete next['c2-relay-1']
            if (chapter === 4) delete next['c4-relay-west']
            if (chapter === 5) delete next['c5-photo-done']
            switchRef.current = next
            return next
          })
          setObjective('The interlock timed out! Re-trigger the timed switch while your Echo holds position.')
          return null
        }
        return Number((prev - 0.1).toFixed(1))
      })
    }, 100)
    return () => window.clearInterval(id)
  }, [screen, puzzleSolved, timerSeconds, chapter, audio, glitches])

  useEffect(() => {
    return () => {
      audio.dispose()
      clearTransitionTimers()
      if (subtitleTimer.current) window.clearTimeout(subtitleTimer.current)
      if (keypadErrorTimer.current) window.clearTimeout(keypadErrorTimer.current)
    }
  }, [audio, clearTransitionTimers])

  const showSubtitle = useCallback((line: string) => {
    setSubtitle(line)
    if (subtitleTimer.current) window.clearTimeout(subtitleTimer.current)
    subtitleTimer.current = window.setTimeout(() => setSubtitle(null), 5200)
  }, [])

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    setSave((prev) => {
      const next = updater(prev)
      persistSave(next)
      return next
    })
  }, [])

  const resetChapterState = useCallback((target: ChapterId) => {
    setChapter(target)
    setPuzzleSolved(false)
    solvedRef.current = false
    setTimerSeconds(null)
    setFinaleVibrant(false)
    setFinaleHud(INITIAL_FINALE_HUD)
    setLiveRun([])
    liveRef.current = []
    setEchoRun([])
    echoRunRef.current = []
    setEchoPose(null)
    setEchoTrailPose(null)
    setEchoStatus('recording')
    setActiveMechanisms([])
    activeMechRef.current = []
    setSwitchStates({})
    switchRef.current = {}
    setSequenceStep(0)
    seqRef.current = 0
    const nextCrates = initCratePositions(target)
    const nextRotators = initRotatorStates(target)
    const nextCrateStates = deriveCrateStates(target, nextCrates)
    setCratePositions(nextCrates)
    cratePositionsRef.current = nextCrates
    crateStatesRef.current = nextCrateStates
    setCarriedCrateId(null)
    setKeypadStates({})
    keypadStatesRef.current = {}
    if (keypadErrorTimer.current) {
      window.clearTimeout(keypadErrorTimer.current)
      keypadErrorTimer.current = null
    }
    setActiveKeypad(null)
    setKeypadInput('')
    setKeypadError(false)
    setRotatorStates(nextRotators)
    rotatorStatesRef.current = nextRotators
    setActiveClue(null)
    setNearbyPrompt(null)
    setSubtitle(null)
    setGlitch(INITIAL_GLITCH)
    setObjective(CHAPTER_TITLES[target].introObjective)
    setResetToken((v) => v + 1)
    glitches.setChapter(target)
    audio.stopVoice()
    audio.setChapterAmbience(target)
  }, [audio, glitches])

  const handleCutsceneSubtitle = useCallback((text: string | null, speaker?: 'voice' | 'caption') => {
    setCutsceneSub({ text, speaker })
    if (text && speaker === 'voice' && text !== lastCutsceneVoiceRef.current) {
      lastCutsceneVoiceRef.current = text
      if (!mutedRef.current) audio.playSpatialVoice([text], [0, 1.8, -3.2], false)
    }
    if (!text) lastCutsceneVoiceRef.current = null
  }, [audio])

  const handleCutsceneGlitch = useCallback((type: GlitchType, strength: number, dur: number) => {
    glitches.trigger(type, strength, dur)
    if (strength >= 0.32 && !mutedRef.current) audio.playGlitchBurst(strength)
  }, [audio, glitches])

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

  const playCutscene = useCallback((id: CutsceneId, onDone: () => void) => {
    clearTransitionTimers()
    const def = CUTSCENES[id]
    afterCutsceneRef.current = onDone
    lastCutsceneVoiceRef.current = null
    audio.unlock()
    audio.stopVoice()
    audio.setChapterAmbience(def.chapter)
    if (def.musicCue) audio.playMusicCue(def.musicCue)
    setChapter(def.chapter)
    glitches.setChapter(def.chapter)
    setActiveClue(null)
    setNearbyPrompt(null)
    setSubtitle(null)
    setCutsceneSub({ text: null })
    setCutsceneTitle(false)
    setCutsceneEnvFlip(false)
    setGlitch(INITIAL_GLITCH)
    setActiveCutscene(def)
    setScreen('cutscene')
    document.exitPointerLock?.()
  }, [audio, clearTransitionTimers, glitches])

  const startFinale = useCallback((recorded?: Run) => {
    clearTransitionTimers()
    audio.unlock()
    audio.stopVoice()
    glitches.resolveGently()
    setChapter(6)
    setTimerSeconds(null)
    setActiveClue(null)
    setNearbyPrompt(null)
    setSubtitle(null)
    setEchoPose(null)
    setEchoTrailPose(null)
    setFinaleVibrant(false)
    setFinaleHud(INITIAL_FINALE_HUD)
    setFinaleRun(recorded && recorded.length >= 2 ? recorded : liveRef.current)
    setScreen('finale')
    document.exitPointerLock?.()
    audio.playMusicCue('warm')
  }, [audio, clearTransitionTimers, glitches])

  const finishFinale = useCallback(() => {
    audio.stopVoice()
    setFinaleVibrant(false)
    setFinaleHud(INITIAL_FINALE_HUD)
    updateSave((prev) => ({
      ...prev,
      endingReached: true,
      completedChapters: prev.completedChapters.includes(6)
        ? prev.completedChapters
        : ([...prev.completedChapters, 6].sort() as ChapterId[]),
    }))
    // Per user direction: after showing ECHOES OF US · TOGETHER AGAIN, cut cleanly to Main Menu!
    resetChapterState(1)
    setScreen('menu')
  }, [audio, resetChapterState, updateSave])

  const enterChapter = useCallback((target: ChapterId, withCurtain = true, skipCutscene = false) => {
    clearTransitionTimers()
    audio.unlock()
    const spawn = CHAPTER_CONFIGS[target].spawn
    updateSave((prev) => ({
      ...prev,
      currentChapter: target,
      checkpoint: { chapter: target, x: spawn.x, z: spawn.z, yaw: spawn.yaw },
      unlockedChapters: prev.unlockedChapters.includes(target)
        ? prev.unlockedChapters
        : ([...prev.unlockedChapters, target].sort() as ChapterId[]),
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
  }, [audio, clearTransitionTimers, playCutscene, resetChapterState, settings.autoPlayCutscenes, updateSave])

  // Direct query previews: ?finale=1 / ?cutscene=ending or ?cutscene=<id>
  useEffect(() => {
    if (queryStarted.current) return
    if (initialFinale) {
      queryStarted.current = true
      resetChapterState(6)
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

  const markSolved = useCallback((ch: ChapterId) => {
    if (solvedRef.current) return
    solvedRef.current = true
    setPuzzleSolved(true)
    setTimerSeconds(null)
    audio.playMechanical('doorOpen')
    audio.playMusicCue(ch >= 5 ? 'warm' : 'discovery')
    setObjective(CHAPTER_TITLES[ch].solvedObjective)
    updateSave((prev) => ({
      ...prev,
      checkpoint: { chapter: ch, x: CHAPTER_CONFIGS[ch].spawn.x, z: CHAPTER_CONFIGS[ch].exitZ + 2.2, yaw: 0 },
    }))
    glitches.trigger('env', 0.45, 0.7)
  }, [audio, glitches, updateSave])

  const evaluatePuzzle = useCallback((
    activeIds: string[],
    switches: Record<string, boolean>,
    seq: number,
    nextCrateStates: Record<string, boolean> = crateStatesRef.current,
    nextKeypadStates: Record<string, boolean> = keypadStatesRef.current,
    nextRotatorStates: Record<string, number> = rotatorStatesRef.current,
  ) => {
    if (solvedRef.current || chapter === 6) return
    const ok = evaluateChapterPuzzle({
      chapter,
      activeIds,
      switches,
      sequenceStep: seq,
      hasEcho: echoRunRef.current.length > 1,
      timerActive: timerSeconds !== null && timerSeconds > 0,
      crateStates: nextCrateStates,
      keypadStates: nextKeypadStates,
      rotatorStates: nextRotatorStates,
    })
    if (ok) markSolved(chapter)
  }, [chapter, markSolved, timerSeconds])

  const updateCh6Objective = useCallback((
    nextCrateStates: Record<string, boolean>,
    nextKeypadStates: Record<string, boolean>,
    nextRotatorStates: Record<string, number>,
  ) => {
    if (chapter !== 6) return
    if (isCh6ReadyForFinale({ crateStates: nextCrateStates, keypadStates: nextKeypadStates, rotatorStates: nextRotatorStates })) {
      setObjective('All three locks cleared! Walk onto the floor plate, step off, and press R to replay your Echo.')
    } else {
      const done = countCh6Done(nextCrateStates, nextKeypadStates, nextRotatorStates)
      setObjective(`Ward 04 return locks ${done}/3 cleared. Slot the crate, unlock keypad 1842, and set the upper valve to 2/4.`)
    }
  }, [chapter])

  const replay = useCallback(() => {
    const run = liveRef.current
    if (run.length < 8) {
      setObjective('Record a little movement first, then press REPLAY LAST RUN.')
      return
    }
    audio.unlock()
    // Chapter 06 Twist Finale! Once crate + keypad + valve are solved, replaying Echo onto c6-plate triggers the ending!
    if (
      chapter === 6 &&
      isCh6ReadyForFinale({
        crateStates: crateStatesRef.current,
        keypadStates: keypadStatesRef.current,
        rotatorStates: rotatorStatesRef.current,
      })
    ) {
      startFinale(run)
      return
    }
    audio.playMechanical('echoStart')
    setEchoRun(run)
    echoRunRef.current = run
    setLiveRun([])
    liveRef.current = []
    setEchoPose(null)
    setEchoTrailPose(null)
    setEchoStatus('active')
    setObjective(chapter === 6
      ? 'ECHO ACTIVE — slot the crate, unlock the west keypad (1842), and align the upper valve (2/4) first.'
      : 'ECHO ACTIVE — use your replay while completing the room mechanisms.')
    setRestartToken((v) => v + 1)
    if (chapter >= 2 && chapter <= 5) glitches.trigger('echo', 0.35, 0.55)
  }, [audio, chapter, glitches, startFinale])

  const handleActiveMechanisms = useCallback((ids: string[]) => {
    setActiveMechanisms((prev) => {
      const gained = ids.some((id) => !prev.includes(id))
      const lost = prev.some((id) => !ids.includes(id))
      if (gained) audio.playMechanical('plateDown')
      else if (lost) audio.playMechanical('plateUp')
      return ids
    })
    activeMechRef.current = ids
    evaluatePuzzle(ids, switchRef.current, seqRef.current)
  }, [audio, evaluatePuzzle])

  const handleSwitchToggle = useCallback((id: string) => {
    audio.unlock()
    audio.playMechanical('switch')
    const nextSw = { ...switchRef.current, [id]: true }
    setSwitchStates(nextSw)
    switchRef.current = nextSw
    if (chapter === 1 && id === 'c1-breaker') {
      setObjective('Auxiliary breaker energized. Complete the crate slot, keypad (1842), upper valve (2/4), and Echo plate.')
    }
    evaluatePuzzle(activeMechRef.current, nextSw, seqRef.current)
  }, [audio, chapter, evaluatePuzzle])

  const handleToggleCarry = useCallback((id: string | null) => {
    setCarriedCrateId(id)
    if (id === null) {
      evaluatePuzzle(activeMechRef.current, switchRef.current, seqRef.current)
    }
  }, [evaluatePuzzle])

  const handleCrateMove = useCallback((id: string, x: number, z: number) => {
    const prevStates = crateStatesRef.current
    const nextPositions = { ...cratePositionsRef.current, [id]: { x, z } }
    cratePositionsRef.current = nextPositions
    setCratePositions(nextPositions)

    const nextStates = deriveCrateStates(chapter, nextPositions)
    crateStatesRef.current = nextStates

    if (!prevStates[id] && nextStates[id]) {
      const def = CHAPTER_CONFIGS[chapter].draggables?.find((d) => d.id === id)
      audio.playMechanical('plateDown')
      if (chapter === 6) {
        updateCh6Objective(nextStates, keypadStatesRef.current, rotatorStatesRef.current)
      } else if (def) {
        setObjective(`${def.label} seated in its floor outline.`)
      }
      evaluatePuzzle(activeMechRef.current, switchRef.current, seqRef.current, nextStates)
    }
  }, [audio, chapter, evaluatePuzzle, updateCh6Objective])

  const handleOpenKeypad = useCallback((kp: KeypadDef) => {
    if (keypadStatesRef.current[kp.id]) return
    audio.unlock()
    document.exitPointerLock?.()
    if (keypadErrorTimer.current) {
      window.clearTimeout(keypadErrorTimer.current)
      keypadErrorTimer.current = null
    }
    setActiveKeypad(kp)
    setKeypadInput('')
    setKeypadError(false)
  }, [audio])

  const closeKeypad = useCallback(() => {
    if (keypadErrorTimer.current) {
      window.clearTimeout(keypadErrorTimer.current)
      keypadErrorTimer.current = null
    }
    setActiveKeypad(null)
    setKeypadInput('')
    setKeypadError(false)
    window.setTimeout(safeRequestPointerLock, 60)
  }, [])

  const handleKeypadDigit = useCallback((d: string) => {
    if (!activeKeypad || !/^\d$/.test(d)) return
    setKeypadError(false)
    setKeypadInput((prev) => {
      if (prev.length >= activeKeypad.code.length) return prev
      audio.playKeypadBeep(960 + Number(d) * 45)
      return prev + d
    })
  }, [activeKeypad, audio])

  const handleKeypadBackspace = useCallback(() => {
    if (!activeKeypad) return
    setKeypadError(false)
    setKeypadInput((prev) => {
      if (!prev.length) return prev
      audio.playKeypadBeep(720)
      return prev.slice(0, -1)
    })
  }, [activeKeypad, audio])

  const handleKeypadClear = useCallback(() => {
    if (!activeKeypad) return
    setKeypadError(false)
    setKeypadInput('')
    audio.playKeypadBeep(620)
  }, [activeKeypad, audio])

  const handleKeypadSubmit = useCallback(() => {
    if (!activeKeypad) return
    if (keypadInput === activeKeypad.code) {
      audio.playKeypadUnlock()
      const nextKp = { ...keypadStatesRef.current, [activeKeypad.id]: true }
      keypadStatesRef.current = nextKp
      setKeypadStates(nextKp)
      const unlockedTitle = activeKeypad.label
      setActiveKeypad(null)
      setKeypadInput('')
      setKeypadError(false)
      if (chapter === 6) {
        updateCh6Objective(crateStatesRef.current, nextKp, rotatorStatesRef.current)
      } else {
        setObjective(`${unlockedTitle} unlocked.`)
      }
      window.setTimeout(safeRequestPointerLock, 80)
      evaluatePuzzle(activeMechRef.current, switchRef.current, seqRef.current, crateStatesRef.current, nextKp, rotatorStatesRef.current)
    } else {
      audio.playKeypadError()
      glitches.trigger('visual', 0.28, 0.35)
      setKeypadError(true)
      if (keypadErrorTimer.current) window.clearTimeout(keypadErrorTimer.current)
      keypadErrorTimer.current = window.setTimeout(() => {
        setKeypadError(false)
        setKeypadInput('')
        keypadErrorTimer.current = null
      }, 480)
    }
  }, [activeKeypad, keypadInput, audio, chapter, glitches, evaluatePuzzle, updateCh6Objective])

  const handleRotateDial = useCallback((rot: { id: string; label: string; initialStep: number; targetStep: number }) => {
    const cur = rotatorStatesRef.current[rot.id] ?? rot.initialStep
    const nextStep = (cur + 1) % 4
    const nextRot = { ...rotatorStatesRef.current, [rot.id]: nextStep }
    rotatorStatesRef.current = nextRot
    setRotatorStates(nextRot)

    if (nextStep === rot.targetStep) {
      audio.playMechanical('plateDown')
      if (chapter === 6) {
        updateCh6Objective(crateStatesRef.current, keypadStatesRef.current, nextRot)
      } else {
        setObjective(`${rot.label} aligned (${nextStep}/4).`)
      }
      evaluatePuzzle(activeMechRef.current, switchRef.current, seqRef.current, crateStatesRef.current, keypadStatesRef.current, nextRot)
    } else if (chapter === 6) {
      updateCh6Objective(crateStatesRef.current, keypadStatesRef.current, nextRot)
    }
  }, [audio, chapter, evaluatePuzzle, updateCh6Objective])

  const handleExitChapter = useCallback(() => {
    updateSave((prev) => ({
      ...prev,
      completedChapters: prev.completedChapters.includes(chapter)
        ? prev.completedChapters
        : ([...prev.completedChapters, chapter].sort() as ChapterId[]),
    }))
    if (chapter === 6) {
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

  const handleClueInteract = useCallback((clue: ClueDef) => {
    setActiveClue((cur) => (cur?.id === clue.id ? null : clue))
    updateSave((prev) => ({
      ...prev,
      collectedClues: prev.collectedClues.includes(clue.id)
        ? prev.collectedClues
        : [...prev.collectedClues, clue.id],
    }))
    if (chapter >= 3) glitches.trigger('env', 0.42, 0.9)
  }, [chapter, glitches, updateSave])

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

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (waitingFor) {
        e.preventDefault()
        if (e.code === 'Escape') { setWaitingFor(null); return }
        handleUpdateBinding(waitingFor, e.code)
        setWaitingFor(null)
        return
      }
      if (e.code === 'KeyM' && !activeKeypad) {
        e.preventDefault()
        setMuted((v) => !v)
        return
      }
      if (activeKeypad && screen === 'playing') {
        if (e.key >= '0' && e.key <= '9') {
          e.preventDefault()
          handleKeypadDigit(e.key)
          return
        }
        if (e.code === 'Backspace') {
          e.preventDefault()
          handleKeypadBackspace()
          return
        }
        if (e.code === 'Enter') {
          e.preventDefault()
          handleKeypadSubmit()
          return
        }
        if (e.code === 'Escape' || e.code === settings.bindings.pause || e.code === settings.bindings.interact) {
          e.preventDefault()
          closeKeypad()
          return
        }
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
        if (screen === 'playing') { e.preventDefault(); openJournal('playing'); return }
        if (screen === 'paused') { e.preventDefault(); openJournal('paused'); return }
        if (screen === 'journal') { e.preventDefault(); closeJournal(); return }
      }
      if (activeClue && (e.code === settings.bindings.interact || e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault()
        setActiveClue(null)
        window.setTimeout(safeRequestPointerLock, 60)
        return
      }
      if (e.code === settings.bindings.pause) {
        if (screen === 'journal') { e.preventDefault(); closeJournal(); return }
        if (activeClue) {
          e.preventDefault()
          setActiveClue(null)
          window.setTimeout(safeRequestPointerLock, 60)
          return
        }
        if (screen === 'playing') { e.preventDefault(); pause() }
        else if (screen === 'paused') { e.preventDefault(); resume() }
      }
      if (screen === 'playing' && e.code === settings.bindings.replay) {
        e.preventDefault()
        replay()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [
    settings.bindings,
    screen,
    waitingFor,
    activeClue,
    activeKeypad,
    pause,
    resume,
    replay,
    openJournal,
    closeJournal,
    finishCutscene,
    finishFinale,
    handleUpdateBinding,
    handleKeypadDigit,
    handleKeypadBackspace,
    handleKeypadSubmit,
    closeKeypad,
  ])

  const cfg = CHAPTER_CONFIGS[chapter]
  const dpr: [number, number] = settings.graphicsQuality === 'low' ? [1, 1] : settings.graphicsQuality === 'medium' ? [1, 1.3] : [1, 1.6]
  const shadows = settings.graphicsQuality === 'low' ? false : 'percentage'
  const echoHudStatus: EchoStatus = echoPose
    ? echoStatus === 'finished' ? 'finished' : 'active'
    : liveRun.length >= 8 ? 'ready' : 'recording'
  const effectiveSolved = Boolean(activeCutscene?.forceSolved) || puzzleSolved
  const effectivePlatePressed = Boolean(activeCutscene?.forcePlatePressed) || activeMechanisms.includes('ch1-plate') || puzzleSolved
  const effectiveEnvFlip = cutsceneEnvFlip || glitch.envFlip
  const ch6Progress = chapter === 6
    ? `WARD ${countCh6Done(crateStates, keypadStates, rotatorStates)}/3`
    : null
  const carryingLabel = carriedCrateId
    ? (cfg.draggables?.find((d) => d.id === carriedCrateId)?.label ?? null)
    : null

  return (
    <main className="game-shell">
      <Canvas
        shadows={shadows}
        camera={{ fov: 72, near: 0.08, far: 80 }}
        dpr={dpr}
        gl={{ antialias: settings.graphicsQuality !== 'low', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: finaleVibrant ? 1.12 : 1.04, powerPreference: 'default' }}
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
          if (screen === 'playing' && !activeClue && !activeKeypad && document.pointerLockElement !== document.querySelector('canvas')) {
            safeRequestPointerLock()
          }
        }}
      >
        <MenuCamera active={screen === 'menu'} chapter={chapter} />

        <ChapterIdContext.Provider value={chapter}>
          {chapter === 1 && (
            <Chapter01Ward
              solved={effectiveSolved}
              platePressed={effectivePlatePressed}
              switchStates={switchStates}
              cratePositions={cratePositions}
              carriedCrateId={carriedCrateId}
              crateStates={crateStates}
              keypadStates={keypadStates}
              rotatorStates={rotatorStates}
            />
          )}
          {chapter === 2 && (
            <Chapter02Corridor
              solved={effectiveSolved}
              activeMechanisms={activeMechanisms}
              switchStates={switchStates}
              glitchEnvFlip={effectiveEnvFlip}
              cratePositions={cratePositions}
              carriedCrateId={carriedCrateId}
              crateStates={crateStates}
              keypadStates={keypadStates}
              rotatorStates={rotatorStates}
            />
          )}
          {chapter === 3 && (
            <Chapter03Archive
              solved={effectiveSolved}
              activeMechanisms={activeMechanisms}
              switchStates={switchStates}
              glitchEnvFlip={effectiveEnvFlip}
              cratePositions={cratePositions}
              carriedCrateId={carriedCrateId}
              crateStates={crateStates}
              keypadStates={keypadStates}
              rotatorStates={rotatorStates}
            />
          )}
          {chapter === 4 && (
            <Chapter04Waiting
              solved={effectiveSolved}
              activeMechanisms={activeMechanisms}
              switchStates={switchStates}
              cratePositions={cratePositions}
              carriedCrateId={carriedCrateId}
              crateStates={crateStates}
              keypadStates={keypadStates}
              rotatorStates={rotatorStates}
            />
          )}
          {chapter === 5 && (
            <Chapter05Familiar
              solved={effectiveSolved}
              activeMechanisms={activeMechanisms}
              switchStates={switchStates}
              glitchEnvFlip={effectiveEnvFlip}
              cratePositions={cratePositions}
              carriedCrateId={carriedCrateId}
              crateStates={crateStates}
              keypadStates={keypadStates}
              rotatorStates={rotatorStates}
            />
          )}
          {chapter === 6 && (
            <Chapter06Threshold
              solved={effectiveSolved}
              activeMechanisms={activeMechanisms}
              switchStates={switchStates}
              vibrantMode={finaleVibrant}
              cratePositions={cratePositions}
              carriedCrateId={carriedCrateId}
              crateStates={crateStates}
              keypadStates={keypadStates}
              rotatorStates={rotatorStates}
            />
          )}
        </ChapterIdContext.Provider>

        <EchoCharacter
          pose={screen === 'cutscene' || screen === 'finale' ? null : echoPose}
          trailPose={screen === 'cutscene' || screen === 'finale' ? null : echoTrailPose}
          chapter={chapter}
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
            onHeartbeat={(s) => { if (!mutedRef.current) audio.playHeartbeat(s) }}
            onVoice={(line) => { if (!mutedRef.current) audio.playSpatialVoice([line], [VISITOR_CHAIR_POS.x, 1.15, VISITOR_CHAIR_POS.z], false) }}
            onComplete={finishFinale}
          />
        )}

        <PlayerController
          active={screen === 'playing' && !activeClue && !activeKeypad}
          chapter={chapter}
          spawn={cfg.spawn}
          bounds={cfg.bounds}
          colliders={cfg.colliders}
          platforms={cfg.platforms}
          sealedDoorCollider={cfg.sealedDoor}
          doorOpen={puzzleSolved}
          surface={cfg.surface}
          mechanisms={cfg.mechanisms}
          draggables={cfg.draggables}
          cratePositions={cratePositions}
          carriedCrateId={carriedCrateId}
          onToggleCarry={handleToggleCarry}
          onCrateMove={handleCrateMove}
          keypads={cfg.keypads}
          keypadStates={keypadStates}
          onOpenKeypad={handleOpenKeypad}
          rotators={cfg.rotators}
          rotatorStates={rotatorStates}
          onRotateDial={handleRotateDial}
          clues={CHAPTER_CLUES[chapter]}
          voiceTriggers={CHAPTER_VOICE_TRIGGERS[chapter]}
          exitZ={cfg.exitZ}
          settings={settings}
          echoRun={echoRun}
          switchStates={switchStates}
          restartToken={restartToken}
          resetToken={resetToken}
          audio={audio}
          glitches={glitches}
          onRunSample={setLiveRun}
          onEchoPose={setEchoPose}
          onEchoTrailPose={setEchoTrailPose}
          onEchoStatus={setEchoStatus}
          onActiveMechanisms={handleActiveMechanisms}
          onClueInteract={handleClueInteract}
          onNearbyPrompt={setNearbyPrompt}
          onMapPosition={setMapPosition}
          onVoiceLine={(line) => showSubtitle(line)}
          onExitChapter={handleExitChapter}
          onMoving={setMoving}
          onInteracting={setInteracting}
          onGlitchTick={setGlitch}
          onSwitchToggle={handleSwitchToggle}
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
            const fresh = createInitialSave()
            persistSave(fresh)
            setSave(fresh)
            enterChapter(1, false)
          }}
          onContinue={() => enterChapter(chapter, true)}
          onOpenChapters={() => setScreen('chapters')}
          onOpenSettings={() => { setSettingsFrom('menu'); setWaitingFor(null); setScreen('settings') }}
        />
      )}

      {screen === 'chapters' && (
        <ChaptersMenu
          save={save}
          onSelectChapter={(ch) => enterChapter(ch, true)}
          onUnlockAll={() => updateSave((prev) => ({ ...prev, unlockedChapters: [1, 2, 3, 4, 5, 6] }))}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'playing' && (
        <HUD
          chapter={chapter}
          objective={objective}
          echoStatus={echoHudStatus}
          position={mapPosition}
          nearbyPrompt={activeKeypad ? null : nearbyPrompt}
          subtitle={subtitle}
          activeClue={activeClue}
          onCloseClue={() => setActiveClue(null)}
          bindings={settings.bindings}
          onReplay={replay}
          onPause={pause}
          sequenceProgress={ch6Progress}
          timerSeconds={timerSeconds}
          carryingLabel={carryingLabel}
        />
      )}

      {screen === 'playing' && activeKeypad && (
        <KeypadModal
          title={activeKeypad.title}
          hint={activeKeypad.hint}
          codeLength={activeKeypad.code.length}
          value={keypadInput}
          error={keypadError}
          onDigit={handleKeypadDigit}
          onBackspace={handleKeypadBackspace}
          onClear={handleKeypadClear}
          onSubmit={handleKeypadSubmit}
          onClose={closeKeypad}
        />
      )}

      {screen === 'paused' && (
        <PauseMenu
          chapter={chapter}
          onResume={resume}
          onJournal={() => openJournal('paused')}
          onSettings={() => { setSettingsFrom('paused'); setWaitingFor(null); setScreen('settings') }}
          onReplay={replay}
          onRestartChapter={() => enterChapter(chapter, true, true)}
          onMainMenu={() => { document.exitPointerLock?.(); audio.stopVoice(); setScreen('menu') }}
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
          onReset={() => { setSettings(DEFAULT_SETTINGS); persistSettings(DEFAULT_SETTINGS); setWaitingFor(null) }}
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
