export type ChapterId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8

export type SurfaceType = 'tile' | 'carpet' | 'wood' | 'metal' | 'concrete'

export type GraphicsQuality = 'low' | 'medium' | 'high'

export type Action =
  | 'forward'
  | 'back'
  | 'left'
  | 'right'
  | 'jump'
  | 'crouch'
  | 'sprint'
  | 'selectEchoA'
  | 'selectEchoB'
  | 'selectEchoC'
  | 'saveEcho'
  | 'replay'
  | 'syncEchoes'
  | 'hint'
  | 'interact'
  | 'pause'

export type Bindings = Record<Action, string>

export const DEFAULT_BINDINGS: Bindings = {
  forward: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  crouch: 'KeyC',
  sprint: 'ShiftLeft',
  selectEchoA: 'Digit1',
  selectEchoB: 'Digit2',
  selectEchoC: 'Digit3',
  saveEcho: 'KeyT',
  replay: 'KeyR',
  syncEchoes: 'KeyG',
  hint: 'KeyH',
  interact: 'KeyE',
  pause: 'Escape',
}

export const ACTION_LABELS: Record<Action, string> = {
  forward: 'Move forward',
  back: 'Move backward',
  left: 'Move left',
  right: 'Move right',
  jump: 'Jump',
  crouch: 'Crouch',
  sprint: 'Sprint',
  selectEchoA: 'Select Echo A',
  selectEchoB: 'Select Echo B',
  selectEchoC: 'Select Echo C',
  saveEcho: 'Save recording to Echo track',
  replay: 'Play / replay armed Echoes',
  syncEchoes: 'Sync & restart armed Echoes',
  hint: 'Cycle progressive hint',
  interact: 'Interact',
  pause: 'Pause',
}

export type GameSettings = {
  mouseSensitivity: number
  masterVolume: number
  sfxVolume: number
  musicVolume: number
  vfxIntensity: number
  reducedEffects: boolean
  autoPlayCutscenes: boolean
  brightness: number
  graphicsQuality: GraphicsQuality
  bindings: Bindings
}

export const DEFAULT_SETTINGS: GameSettings = {
  mouseSensitivity: 1.0,
  masterVolume: 0.78,
  sfxVolume: 0.85,
  musicVolume: 0.65,
  vfxIntensity: 0.75,
  reducedEffects: false,
  autoPlayCutscenes: true,
  brightness: 1.0,
  graphicsQuality: 'high',
  bindings: DEFAULT_BINDINGS,
}

export type Pose = {
  t: number
  x: number
  y: number
  feetY: number
  z: number
  yaw: number
  pitch: number
  crouching?: boolean
  jumping?: boolean
  interacting?: boolean
}

export type Run = Pose[]

export type EchoStatus = 'recording' | 'ready' | 'active' | 'finished'

export type EchoTrackId = 'A' | 'B' | 'C'

export type EchoTrackStatus =
  | 'empty'
  | 'saved'
  | 'armed'
  | 'playing'
  | 'stable'
  | 'phased'
  | 'finished'

export type EchoPlaybackMode = 'once' | 'hold' | 'loop'

export type EchoEvent = {
  targetId: string
  t: number
  action: string
  duration: number
  data?: Record<string, string | number | boolean>
}

export type EchoFootstep = {
  t: number
  x: number
  y: number
  z: number
  surface: SurfaceType
}

export type EchoTake = {
  id: EchoTrackId
  poses: Pose[]
  events: EchoEvent[]
  footsteps: EchoFootstep[]
  duration: number
  mode: EchoPlaybackMode
}

export type EchoTrackSnapshot = {
  id: EchoTrackId
  status: EchoTrackStatus
  duration: number
  eventCount: number
  footstepCount: number
  armed: boolean
  selected: boolean
  playbackTime: number
  mode: EchoPlaybackMode
  phase?: 'stable' | 'phased'
}

export type Collider = {
  id: string
  x: number
  z: number
  w: number
  d: number
  h: number
}

export type Platform = {
  x: number
  z: number
  w: number
  d: number
  top: number
}

export type RoomBounds = {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  corridorMinZ?: number
  corridorHalfWidth?: number
}

export type MechanismKind = 'plate' | 'switch' | 'anchor' | 'tape'

export type MechanismDef = {
  id: string
  kind: MechanismKind
  label: string
  x: number
  z: number
  feetY?: number
  radius: number
  requiresEcho?: boolean
  sequenceOrder?: number
}

export type InteractableDef = {
  id: string
  kind: string
  label: string
  x: number
  y?: number
  z: number
  feetY?: number
  radius: number
  holdDuration?: number
  recordable?: boolean
  echoSlot?: EchoTrackId
}

export type DraggableDef = {
  id: string
  label: string
  x: number
  z: number
  size: number
  height: number
  color?: string
  targetX: number
  targetZ: number
  targetRadius: number
}

export type KeypadDef = {
  id: string
  label: string
  x: number
  y?: number
  z: number
  rotY?: number
  radius: number
  code: string
  hint: string
  title: string
}

export type RotatorDef = {
  id: string
  label: string
  x: number
  y?: number
  z: number
  feetY?: number
  radius: number
  targetStep: 0 | 1 | 2 | 3
  initialStep: 0 | 1 | 2 | 3
}

export type ClueDef = {
  id: string
  title: string
  excerpt: string
  x: number
  y: number
  z: number
  radius: number
}

export type VoiceTriggerDef = {
  id: string
  lines: string[]
  pos: [number, number, number]
  occluded?: boolean
  zone: { x: number; z: number; radius: number }
  subtitlePrefix?: string
  playMusicCue?: boolean
}

export type CheckpointDef = {
  id: string
  label: string
  x: number
  z: number
  yaw: number
  requiredStage: string
}

export type HintSet = [string, string, string]

export type SaveCheckpoint = {
  chapter: ChapterId
  stageId?: string
  x: number
  z: number
  yaw: number
}

export type SaveData = {
  version: 2
  currentChapter: ChapterId
  unlockedChapters: ChapterId[]
  completedChapters: ChapterId[]
  collectedClues: string[]
  checkpoint: SaveCheckpoint | null
  endingReached: boolean
}

export type GlitchType = 'visual' | 'spatial' | 'temporal' | 'audio' | 'echo' | 'env'

export type GlitchSnapshot = {
  intensity: number
  chromatic: number
  tearY: number
  tearOpacity: number
  staticAlpha: number
  echoGhostOffset: number
  envFlip: boolean
  clockDrift: number
  activeLabel: string | null
}

export type ScreenMode =
  | 'menu'
  | 'cutscene'
  | 'playing'
  | 'paused'
  | 'settings'
  | 'chapters'
  | 'journal'
  | 'transition'
  | 'ending'
  | 'finale'
