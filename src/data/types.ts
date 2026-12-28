export type ChapterId = 1 | 2 | 3 | 4 | 5 | 6

export type SurfaceType = 'tile' | 'carpet' | 'wood'

export type GraphicsQuality = 'low' | 'medium' | 'high'

export type Action =
  | 'forward'
  | 'back'
  | 'left'
  | 'right'
  | 'jump'
  | 'crouch'
  | 'sprint'
  | 'replay'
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
  replay: 'KeyR',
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
  replay: 'Replay last run',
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

export type SaveData = {
  version: number
  currentChapter: ChapterId
  unlockedChapters: ChapterId[]
  completedChapters: ChapterId[]
  collectedClues: string[]
  checkpoint: { chapter: ChapterId; x: number; z: number; yaw: number } | null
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
