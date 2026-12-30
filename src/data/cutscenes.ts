import type { ChapterId, GlitchType } from './types'

export type CutsceneId =
  | 'intro'
  | 'ch1_outro'
  | 'ch2_intro'
  | 'ch3_intro'
  | 'ch4_intro'
  | 'ch5_intro'
  | 'ch6_intro'
  | 'ch7_intro'
  | 'ch8_intro'
  | 'ending'

export type CameraKeyframe = {
  t: number
  pos: [number, number, number]
  target: [number, number, number]
  fov?: number
}

export type CutsceneLine = {
  at: number
  duration: number
  text: string
  speaker?: 'voice' | 'caption'
}

export type CutsceneGlitchCue = {
  at: number
  type: GlitchType
  strength: number
  duration: number
}

export type CutsceneActorDef = {
  kind: 'player' | 'echo'
  startPos: [number, number, number]
  endPos: [number, number, number]
  yaw: number
  clip: 'Idle' | 'Walk' | 'LookAround' | 'Interact'
  warm?: boolean
}

export type CutsceneDef = {
  id: CutsceneId
  chapter: ChapterId
  title: string
  kicker: string
  duration: number
  musicCue?: 'discovery' | 'warm' | 'ending'
  fadeIn?: number
  fadeOut?: number
  forceSolved?: boolean
  forcePlatePressed?: boolean
  forceEnvFlipAt?: [number, number]
  keyframes: CameraKeyframe[]
  lines: CutsceneLine[]
  glitches?: CutsceneGlitchCue[]
  actors?: CutsceneActorDef[]
  showTitleCardAt?: [number, number]
}

export const CUTSCENES: Record<CutsceneId, CutsceneDef> = {
  intro: {
    id: 'intro',
    chapter: 1,
    kicker: 'CHAPTER 01',
    title: 'THE WARD',
    duration: 9.5,
    musicCue: 'discovery',
    fadeIn: 1.0,
    fadeOut: 0.7,
    keyframes: [
      { t: 0.0, pos: [-2.4, 4.35, 5.5], target: [0.0, 1.25, 4.6], fov: 66 },
      { t: 3.0, pos: [-1.4, 2.05, 4.9], target: [0.2, 1.05, 2.2], fov: 68 },
      { t: 6.2, pos: [-1.6, 1.65, 1.1], target: [-2.35, 0.25, -2.15], fov: 70 },
      { t: 9.5, pos: [0.0, 1.65, 1.9], target: [0.0, 1.55, -5.2], fov: 72 },
    ],
    lines: [
      { at: 0.4, duration: 3.6, text: 'The room smells faintly of dust and cold metal.', speaker: 'caption' },
      { at: 4.5, duration: 3.4, text: 'A single floor plate hums beneath the fluorescent light.', speaker: 'caption' },
    ],
    glitches: [
      { at: 5.4, type: 'temporal', strength: 0.24, duration: 0.45 },
    ],
    actors: [
      { kind: 'player', startPos: [-0.45, 0, 1.85], endPos: [-0.15, 0, 1.85], yaw: Math.PI, clip: 'LookAround' },
    ],
    showTitleCardAt: [6.8, 9.2],
  },

  ch1_outro: {
    id: 'ch1_outro',
    chapter: 1,
    kicker: 'INTERLOCK RELEASED',
    title: 'ECHO RETAINED',
    duration: 5.6,
    musicCue: 'discovery',
    forceSolved: true,
    forcePlatePressed: true,
    keyframes: [
      { t: 0.0, pos: [-0.4, 1.55, -0.6], target: [-2.35, 1.0, -2.15], fov: 68 },
      { t: 2.6, pos: [0.0, 1.68, -4.2], target: [0.0, 1.85, -8.5], fov: 68 },
      { t: 5.6, pos: [0.0, 1.68, -7.8], target: [0.0, 1.8, -11.5], fov: 66 },
    ],
    lines: [
      { at: 0.25, duration: 2.6, text: 'It stayed behind to hold the door.', speaker: 'caption' },
      { at: 3.0, duration: 2.4, text: 'Don\'t forget the sound of my voice.', speaker: 'voice' },
    ],
    glitches: [
      { at: 3.4, type: 'echo', strength: 0.34, duration: 0.55 },
    ],
    actors: [
      { kind: 'echo', startPos: [-2.35, 0, -2.15], endPos: [-2.35, 0, -2.15], yaw: 0.25, clip: 'Idle' },
    ],
  },

  ch2_intro: {
    id: 'ch2_intro',
    chapter: 2,
    kicker: 'CHAPTER 02',
    title: 'THE SERVICE CORRIDOR',
    duration: 7.2,
    musicCue: 'discovery',
    forceEnvFlipAt: [4.2, 5.8],
    keyframes: [
      { t: 0.0, pos: [0.0, 2.35, 11.8], target: [0.0, 1.65, -2.0], fov: 68 },
      { t: 3.2, pos: [1.5, 2.1, 5.2], target: [0.4, 2.65, -1.8], fov: 62 },
      { t: 5.2, pos: [-2.8, 1.75, 5.2], target: [-3.35, 0.3, 2.4], fov: 68 },
      { t: 7.2, pos: [0.0, 1.65, 11.4], target: [0.0, 1.55, 0.0], fov: 72 },
    ],
    lines: [
      { at: 0.9, duration: 3.0, text: 'The wing stretches wider than before. Doors latch shut the instant you leave them.', speaker: 'caption' },
      { at: 4.1, duration: 2.8, text: 'Please stay with me.', speaker: 'voice' },
    ],
    glitches: [
      { at: 4.2, type: 'env', strength: 0.44, duration: 0.85 },
    ],
    showTitleCardAt: [4.8, 7.0],
  },

  ch3_intro: {
    id: 'ch3_intro',
    chapter: 3,
    kicker: 'CHAPTER 03',
    title: 'THE SERVICE SPINE',
    duration: 7.2,
    musicCue: 'discovery',
    keyframes: [
      { t: 0.0, pos: [-4.2, 2.6, 5.4], target: [0.0, 1.35, -1.8], fov: 66 },
      { t: 2.8, pos: [3.2, 2.1, 2.2], target: [0.0, 2.1, -3.2], fov: 62 },
      { t: 5.2, pos: [-1.4, 1.8, -0.8], target: [0.0, 1.2, -5.2], fov: 64 },
      { t: 7.2, pos: [0.0, 1.65, 5.8], target: [0.0, 1.45, -2.5], fov: 72 },
    ],
    lines: [
      { at: 0.7, duration: 3.1, text: 'Steel grating rattles underfoot. The service lift waits unmanned.', speaker: 'caption' },
      { at: 4.1, duration: 2.7, text: 'Balance the weight, then pull together.', speaker: 'voice' },
    ],
    glitches: [
      { at: 3.8, type: 'spatial', strength: 0.34, duration: 0.55 },
    ],
    showTitleCardAt: [4.9, 7.0],
  },

  ch4_intro: {
    id: 'ch4_intro',
    chapter: 4,
    kicker: 'CHAPTER 04',
    title: 'THE ARCHIVE',
    duration: 7.6,
    musicCue: 'discovery',
    forceEnvFlipAt: [4.4, 6.2],
    keyframes: [
      { t: 0.0, pos: [-3.2, 1.45, -0.4], target: [-4.15, 0.9, -2.2], fov: 58 },
      { t: 2.6, pos: [0.0, 2.6, 3.8], target: [0.0, 1.2, -0.6], fov: 66 },
      { t: 5.2, pos: [3.2, 1.45, -1.2], target: [4.15, 0.92, -2.85], fov: 54 },
      { t: 7.6, pos: [0.0, 1.65, 6.4], target: [0.0, 1.55, -2.5], fov: 72 },
    ],
    lines: [
      { at: 0.7, duration: 2.9, text: 'Four relays around the observation booth. One minute is missing from the tape.', speaker: 'caption' },
      { at: 4.2, duration: 2.8, text: 'The person in the photograph looks familiar.', speaker: 'caption' },
    ],
    glitches: [
      { at: 4.4, type: 'env', strength: 0.52, duration: 0.85 },
    ],
    showTitleCardAt: [5.4, 7.4],
  },

  ch5_intro: {
    id: 'ch5_intro',
    chapter: 5,
    kicker: 'CHAPTER 05',
    title: 'THE WAITING ROOM',
    duration: 7.0,
    musicCue: 'warm',
    keyframes: [
      { t: 0.0, pos: [-4.6, 2.0, 5.2], target: [0.0, 1.15, 2.45], fov: 66 },
      { t: 3.0, pos: [4.2, 1.75, 0.6], target: [6.2, 1.2, -1.8], fov: 64 },
      { t: 5.2, pos: [0.0, 1.35, -2.2], target: [0.0, 0.55, -7.1], fov: 62 },
      { t: 7.0, pos: [0.0, 1.65, 6.6], target: [0.0, 1.4, -3.0], fov: 72 },
    ],
    lines: [
      { at: 0.8, duration: 2.8, text: 'Visiting hours ended hours ago…', speaker: 'voice' },
      { at: 3.8, duration: 2.8, text: 'Between the flickering frames, someone stayed through the night.', speaker: 'caption' },
    ],
    glitches: [
      { at: 3.2, type: 'temporal', strength: 0.44, duration: 0.65 },
    ],
    showTitleCardAt: [4.9, 6.8],
  },

  ch6_intro: {
    id: 'ch6_intro',
    chapter: 6,
    kicker: 'CHAPTER 06',
    title: 'THE FAMILIAR PLACE',
    duration: 7.8,
    musicCue: 'warm',
    forceEnvFlipAt: [4.3, 5.1],
    keyframes: [
      { t: 0.0, pos: [-1.0, 2.0, 4.6], target: [-3.2, 0.9, 2.2], fov: 66 },
      { t: 2.6, pos: [-2.4, 1.85, -2.0], target: [-4.85, 1.0, -4.85], fov: 62 },
      { t: 5.0, pos: [2.4, 1.75, -0.6], target: [3.45, 0.9, -2.65], fov: 62 },
      { t: 7.8, pos: [0.0, 1.65, 6.2], target: [0.0, 1.35, -2.2], fov: 72 },
    ],
    lines: [
      { at: 0.7, duration: 3.0, text: 'Your home. Bedroom, living room, kitchen — all stitched around a table for three.', speaker: 'caption' },
      { at: 4.1, duration: 2.9, text: 'I never stopped leaving the lamp on for you.', speaker: 'voice' },
    ],
    glitches: [
      { at: 4.3, type: 'env', strength: 0.6, duration: 0.75 },
    ],
    showTitleCardAt: [5.5, 7.6],
  },

  ch7_intro: {
    id: 'ch7_intro',
    chapter: 7,
    kicker: 'CHAPTER 07',
    title: 'THE OBSERVATION WING',
    duration: 7.4,
    musicCue: 'discovery',
    forceEnvFlipAt: [3.6, 5.0],
    keyframes: [
      { t: 0.0, pos: [-4.4, 2.35, 5.2], target: [0.0, 1.5, -1.6], fov: 66 },
      { t: 2.6, pos: [3.8, 2.0, 1.8], target: [-1.2, 1.6, -2.8], fov: 62 },
      { t: 5.0, pos: [0.0, 2.8, -1.2], target: [0.0, 1.4, -6.2], fov: 64 },
      { t: 7.4, pos: [0.0, 1.65, 6.0], target: [0.0, 1.5, -2.6], fov: 72 },
    ],
    lines: [
      { at: 0.7, duration: 3.0, text: 'Walls stand out of order until the three perspectives agree.', speaker: 'caption' },
      { at: 4.0, duration: 2.9, text: 'We\'re almost back in the same room.', speaker: 'voice' },
    ],
    glitches: [
      { at: 3.6, type: 'spatial', strength: 0.56, duration: 0.75 },
    ],
    showTitleCardAt: [5.1, 7.2],
  },

  ch8_intro: {
    id: 'ch8_intro',
    chapter: 8,
    kicker: 'CHAPTER 08',
    title: 'WARD 04',
    duration: 7.6,
    musicCue: 'discovery',
    keyframes: [
      { t: 0.0, pos: [-2.4, 3.8, 0.8], target: [0.0, 1.15, 5.2], fov: 64 },
      { t: 2.8, pos: [2.1, 1.75, 2.6], target: [-0.20, 0.78, 4.38], fov: 56 },
      { t: 5.4, pos: [-1.4, 1.85, -0.5], target: [-2.35, 0.3, -2.15], fov: 68 },
      { t: 7.6, pos: [0.0, 1.65, 1.9], target: [0.0, 1.55, -5.2], fov: 72 },
    ],
    lines: [
      { at: 0.8, duration: 3.0, text: 'The exact same room. Except the chair beside the bed is warm.', speaker: 'caption' },
      { at: 4.2, duration: 2.8, text: 'One more echo… then wake up.', speaker: 'voice' },
    ],
    glitches: [
      { at: 2.6, type: 'temporal', strength: 0.38, duration: 0.6 },
    ],
    showTitleCardAt: [5.4, 7.4],
  },

  ending: {
    id: 'ending',
    chapter: 8,
    kicker: 'EPILOGUE',
    title: 'TOGETHER AGAIN',
    duration: 12.0,
    musicCue: 'ending',
    fadeIn: 0.5,
    fadeOut: 1.8,
    forceSolved: true,
    keyframes: [
      { t: 0.0, pos: [-2.2, 1.65, -0.5], target: [0.0, 1.35, -6.5], fov: 62 },
      { t: 3.8, pos: [0.0, 1.75, -1.8], target: [0.0, 1.4, -8.5], fov: 58 },
      { t: 7.8, pos: [0.8, 2.05, -3.2], target: [0.0, 1.45, -10.5], fov: 56 },
      { t: 12.0, pos: [0.0, 2.4, -4.6], target: [0.0, 1.8, -12.0], fov: 52 },
    ],
    lines: [
      { at: 1.2, duration: 3.6, text: 'I stayed where you left the echo.', speaker: 'voice' },
      { at: 5.5, duration: 4.0, text: 'We\'re finally back in the same moment.', speaker: 'voice' },
    ],
    actors: [
      // Player and warm golden Echo walk shoulder-to-shoulder together into morning light!
      { kind: 'player', startPos: [-0.38, 0, -2.2], endPos: [-0.38, 0, -9.8], yaw: Math.PI, clip: 'Walk' },
      { kind: 'echo', startPos: [0.42, 0, -2.2], endPos: [0.42, 0, -9.8], yaw: Math.PI, clip: 'Walk', warm: true },
    ],
    showTitleCardAt: [8.6, 11.8],
  },
}
