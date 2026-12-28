import type {
  ChapterId,
  Collider,
  DraggableDef,
  KeypadDef,
  MechanismDef,
  Platform,
  RoomBounds,
  RotatorDef,
  SurfaceType,
} from './types'
import { BLOCKS as WARD_BLOCKS, LEDGE as WARD_LEDGE, ROOM_BOUNDS as WARD_BOUNDS, SEALED_DOOR as WARD_DOOR } from '../wardData'

export type ChapterConfig = {
  id: ChapterId
  surface: SurfaceType
  spawn: { x: number; z: number; yaw: number }
  bounds: RoomBounds
  platforms: Platform[]
  colliders: Collider[]
  sealedDoor: Collider | null
  exitZ: number
  mechanisms: MechanismDef[]
  draggables?: DraggableDef[]
  keypads?: KeypadDef[]
  rotators?: RotatorDef[]
  fogColor: string
  bgColor: string
  fogNear: number
  fogFar: number
  hasSequencePuzzle?: boolean
}

// Industrial step risers on east side of the Ward raised ledge (matching ledge-steps.glb at [2.58, 0, -4.45])
export const WARD_STEPS: Platform[] = [
  { x: 2.58, z: -4.45, w: 0.96, d: 1.15, top: 1.44 },
  { x: 3.53, z: -4.45, w: 0.96, d: 1.15, top: 0.72 },
]

// Visitor chair beside the Ward bed in Chapter 06 (both dark & vibrant ending)
export const VISITOR_CHAIR_POS = { x: -0.20, z: 4.38 }
export const VISITOR_CHAIR_COLLIDER: Collider = {
  id: 'visitor-chair',
  x: VISITOR_CHAIR_POS.x,
  z: VISITOR_CHAIR_POS.z,
  w: 0.56,
  d: 0.56,
  h: 0.88,
}

const switchPedestal = (id: string, x: number, z: number): Collider => ({
  id: `ped-${id}`,
  x,
  z,
  w: 0.40,
  d: 0.40,
  h: 1.18,
})

export const CHAPTER_CONFIGS: Record<ChapterId, ChapterConfig> = {
  // CHAPTER 01 — THE WARD
  // Crate c1-crate-1 -> SW slot | Keypad c1-keypad (1842) | Upper Ledge Valve c1-valve-top (step 2) | Echo on ch1-plate
  1: {
    id: 1,
    surface: 'tile',
    spawn: { x: 0, z: 1.9, yaw: 0 },
    bounds: { ...WARD_BOUNDS, corridorMinZ: -10.2, corridorHalfWidth: 1.05 },
    platforms: [WARD_LEDGE, ...WARD_STEPS],
    colliders: [...WARD_BLOCKS, switchPedestal('c1-breaker', -5.45, -1.6)],
    sealedDoor: WARD_DOOR,
    exitZ: -8.3,
    mechanisms: [
      { id: 'c1-breaker', kind: 'switch', label: 'Auxiliary Ward Breaker (Optional)', x: -5.45, z: -1.6, radius: 1.9 },
      { id: 'ch1-plate', kind: 'plate', label: 'Floor Plate', x: -2.35, z: -2.15, radius: 0.88, requiresEcho: false },
    ],
    draggables: [
      {
        id: 'c1-crate-1',
        label: 'Heavy Supply Crate',
        x: 3.15,
        z: -1.05,
        size: 0.64,
        height: 0.64,
        color: '#6b5d4d',
        targetX: -2.65,
        targetZ: 2.65,
        targetRadius: 0.95,
      },
    ],
    keypads: [
      {
        id: 'c1-keypad',
        label: 'West Override Keypad',
        x: -5.82,
        y: 1.4,
        z: -0.25,
        rotY: Math.PI / 2,
        radius: 1.85,
        code: '1842',
        hint: 'Check the stopped wristwatch in the canvas bag.',
        title: 'WARD 04 · LOCKOUT KEYPAD',
      },
    ],
    rotators: [
      {
        id: 'c1-valve-top',
        label: 'Upper Ledge Valve',
        x: 1.45,
        y: 3.15,
        z: -4.45,
        feetY: 2.15,
        radius: 1.9,
        targetStep: 2,
        initialStep: 0,
      },
    ],
    fogColor: '#141e25',
    bgColor: '#0d1419',
    fogNear: 11,
    fogFar: 32,
  },

  // CHAPTER 02 — THE CORRIDOR
  // 3 Conduit Valves (1, 3, 2) | Keypad 0429 | Service Crate -> West Bay slot | Echo on c2-plate-a
  2: {
    id: 2,
    surface: 'carpet',
    spawn: { x: 0, z: 11.4, yaw: 0 },
    bounds: { minX: -4.92, maxX: 4.92, minZ: -12.6, maxZ: 12.6, corridorMinZ: -15.6, corridorHalfWidth: 1.1 },
    platforms: [],
    colliders: [
      // Split central spine walls forming West Service Bay, Main Hall & East Maintenance Alcove
      { id: 'c2-divider-s', x: -1.25, z: 5.4, w: 0.48, d: 6.2, h: 3.4 },
      { id: 'c2-divider-n', x: -1.25, z: -4.4, w: 0.48, d: 6.6, h: 3.4 },
      { id: 'c2-divider-e', x: 2.05, z: 0.6, w: 0.48, d: 5.2, h: 3.4 },
      // Solid furniture matched 1:1 with rendered models
      { id: 'c2-bench-e', x: 4.35, z: 7.4, w: 0.72, d: 2.15, h: 0.85 },
      { id: 'c2-bench-w', x: -4.35, z: -3.2, w: 0.72, d: 2.15, h: 0.85 },
      { id: 'c2-cart-e', x: 4.25, z: -5.6, w: 0.68, d: 1.0, h: 1.25 },
      { id: 'c2-cabinet-w', x: -4.45, z: 8.6, w: 0.65, d: 1.12, h: 1.92 },
      { id: 'c2-shelf-e', x: 4.45, z: 2.8, w: 0.56, d: 1.24, h: 1.9 },
      { id: 'c2-bin-n', x: -2.25, z: -10.8, w: 0.44, d: 0.44, h: 0.58 },
      switchPedestal('c2-rot-1', 4.35, 5.2),
      switchPedestal('c2-rot-2', 4.25, -1.8),
      switchPedestal('c2-rot-3', -3.35, -9.6),
    ],
    sealedDoor: { id: 'c2-door', x: 0, z: -12.85, w: 2.65, d: 0.48, h: 3.55 },
    exitZ: -13.9,
    mechanisms: [
      { id: 'c2-plate-a', kind: 'plate', label: 'West Alcove Plate', x: -3.35, z: 2.4, radius: 0.96, requiresEcho: false },
    ],
    draggables: [
      {
        id: 'c2-crate-1',
        label: 'Service Crate',
        x: 3.1,
        z: 8.6,
        size: 0.62,
        height: 0.62,
        color: '#56636d',
        targetX: -2.95,
        targetZ: 7.0,
        targetRadius: 0.95,
      },
    ],
    keypads: [
      {
        id: 'c2-keypad',
        label: 'Wing Security Keypad',
        x: -4.68,
        y: 1.4,
        z: 5.0,
        rotY: Math.PI / 2,
        radius: 1.85,
        code: '0429',
        hint: 'Read the folded maintenance slip in the west wing.',
        title: 'EAST WING · CONDUIT LOCK',
      },
    ],
    rotators: [
      {
        id: 'c2-rot-1',
        label: 'Conduit Valve 1',
        x: 4.35,
        y: 1.18,
        z: 5.2,
        radius: 1.95,
        initialStep: 0,
        targetStep: 1,
      },
      {
        id: 'c2-rot-2',
        label: 'Conduit Valve 2',
        x: 4.25,
        y: 1.18,
        z: -1.8,
        radius: 1.95,
        initialStep: 1,
        targetStep: 3,
      },
      {
        id: 'c2-rot-3',
        label: 'Conduit Valve 3',
        x: -3.35,
        y: 1.18,
        z: -9.6,
        radius: 1.95,
        initialStep: 0,
        targetStep: 2,
      },
    ],
    fogColor: '#121920',
    bgColor: '#0a0f14',
    fogNear: 10,
    fogFar: 33,
  },

  // CHAPTER 03 — THE ARCHIVE
  // 2 Record Crates A & B -> north slots | Keypad 2413 (CRT 02->04->01->03) | Reel dial (step 3) | Echo on c3-tape-plate
  3: {
    id: 3,
    surface: 'tile',
    spawn: { x: 0, z: 6.4, yaw: 0 },
    bounds: { minX: -6.9, maxX: 6.9, minZ: -6.9, maxZ: 7.4, corridorMinZ: -10.2, corridorHalfWidth: 1.1 },
    platforms: [],
    colliders: [
      // Central glass-topped observation booth island creating looping aisles
      { id: 'c3-island-w', x: -1.45, z: -0.2, w: 0.36, d: 3.2, h: 1.35 },
      { id: 'c3-island-e', x: 1.45, z: -0.2, w: 0.36, d: 3.2, h: 1.35 },
      { id: 'c3-island-n', x: 0, z: -1.65, w: 2.6, d: 0.42, h: 1.35 },
      // Desks & chairs
      { id: 'c3-desk-w', x: -4.15, z: -2.2, w: 1.56, d: 0.82, h: 0.82 },
      { id: 'c3-chair-w', x: -4.25, z: -3.1, w: 0.62, d: 0.62, h: 0.92 },
      { id: 'c3-desk-e', x: 4.15, z: -2.85, w: 1.56, d: 0.82, h: 0.82 },
      { id: 'c3-chair-e', x: 4.25, z: -3.75, w: 0.62, d: 0.62, h: 0.92 },
      // Filing cabinets & shelving stacks
      { id: 'c3-cab-1', x: -6.2, z: 3.6, w: 0.68, d: 0.72, h: 1.38 },
      { id: 'c3-cab-2', x: -6.2, z: 2.65, w: 0.68, d: 0.72, h: 1.38 },
      { id: 'c3-cab-3', x: -6.2, z: -4.2, w: 0.68, d: 0.72, h: 1.38 },
      { id: 'c3-shelf-e1', x: 6.25, z: 3.2, w: 0.62, d: 1.24, h: 1.9 },
      { id: 'c3-shelf-e2', x: 6.25, z: 0.6, w: 0.62, d: 1.24, h: 1.9 },
      { id: 'c3-shelf-nw', x: -4.8, z: -6.2, w: 1.24, d: 0.62, h: 1.9 },
      { id: 'c3-shelf-ne', x: 4.8, z: -6.2, w: 1.24, d: 0.62, h: 1.9 },
      switchPedestal('c3-keypad', 0.0, -0.45),
      switchPedestal('c3-rot-1', 5.85, -4.15),
    ],
    sealedDoor: { id: 'c3-door', x: 0, z: -7.15, w: 2.65, d: 0.48, h: 3.55 },
    exitZ: -8.3,
    hasSequencePuzzle: true,
    mechanisms: [
      { id: 'c3-tape-plate', kind: 'tape', label: 'Tape Recording Station', x: -4.15, z: 1.35, radius: 0.95, requiresEcho: false },
    ],
    draggables: [
      {
        id: 'c3-crate-a',
        label: 'Record Crate A',
        x: 2.65,
        z: 5.25,
        size: 0.60,
        height: 0.58,
        color: '#5f6b64',
        targetX: -2.55,
        targetZ: -4.65,
        targetRadius: 0.95,
      },
      {
        id: 'c3-crate-b',
        label: 'Record Crate B',
        x: -2.35,
        z: 4.95,
        size: 0.60,
        height: 0.58,
        color: '#6c6052',
        targetX: 2.55,
        targetZ: -4.65,
        targetRadius: 0.95,
      },
    ],
    keypads: [
      {
        id: 'c3-keypad',
        label: 'Booth Vault Keypad',
        x: 0.0,
        y: 1.35,
        z: -0.45,
        rotY: 0,
        radius: 1.75,
        code: '2413',
        hint: 'Follow the Archive CRT log sequence: 02 → 04 → 01 → 03.',
        title: 'ARCHIVE · OBSERVATION LOCK',
      },
    ],
    rotators: [
      {
        id: 'c3-rot-1',
        label: 'Reel Selector Dial',
        x: 5.85,
        y: 1.18,
        z: -4.15,
        radius: 1.85,
        initialStep: 1,
        targetStep: 3,
      },
    ],
    fogColor: '#131b1c',
    bgColor: '#0b1011',
    fogNear: 10,
    fogFar: 30,
  },

  // CHAPTER 04 — THE WAITING ROOM
  // Triage crate -> East slot | Reception keypad 0642 | 2 vent/power dials (2, 1) | Echo on c4-triage-plate
  4: {
    id: 4,
    surface: 'carpet',
    spawn: { x: 0, z: 6.6, yaw: 0 },
    bounds: { minX: -7.1, maxX: 7.1, minZ: -7.1, maxZ: 7.6, corridorMinZ: -10.4, corridorHalfWidth: 1.1 },
    platforms: [],
    colliders: [
      // Reception island & frosted triage alcove wall
      { id: 'c4-desk', x: 0, z: 2.45, w: 2.52, d: 0.88, h: 1.2 },
      { id: 'c4-triage-wall', x: -3.25, z: -1.6, w: 0.42, d: 5.4, h: 2.6 },
      // Seating & tables
      { id: 'c4-chairs-w1', x: -5.65, z: 1.8, w: 0.70, d: 2.18, h: 0.85 },
      { id: 'c4-chairs-w2', x: -5.65, z: -3.6, w: 0.70, d: 2.18, h: 0.85 },
      { id: 'c4-chairs-e1', x: 3.65, z: 2.2, w: 0.70, d: 2.18, h: 0.85 },
      { id: 'c4-chairs-e2', x: 3.65, z: -2.6, w: 0.70, d: 2.18, h: 0.85 },
      { id: 'c4-table-c', x: 0, z: -2.4, w: 1.0, d: 0.64, h: 0.56 },
      // Vending wing & plants
      { id: 'c4-vending', x: 6.35, z: -1.8, w: 0.90, d: 1.10, h: 1.95 },
      { id: 'c4-cooler', x: 6.35, z: 0.25, w: 0.48, d: 0.48, h: 1.48 },
      { id: 'c4-plant-nw', x: -6.1, z: -6.0, w: 0.58, d: 0.58, h: 1.1 },
      { id: 'c4-plant-se', x: 6.1, z: 5.8, w: 0.58, d: 0.58, h: 1.1 },
      { id: 'c4-plant-sw', x: -6.1, z: 5.8, w: 0.58, d: 0.58, h: 1.1 },
      switchPedestal('c4-keypad', 0, 3.45),
      switchPedestal('c4-rot-1', -6.25, 3.9),
      switchPedestal('c4-rot-2', 5.95, -4.65),
    ],
    sealedDoor: { id: 'c4-door', x: 0, z: -7.35, w: 2.65, d: 0.48, h: 3.55 },
    exitZ: -8.5,
    mechanisms: [
      { id: 'c4-triage-plate', kind: 'plate', label: 'Triage Floor Plate', x: -4.85, z: -1.1, radius: 0.96, requiresEcho: false },
    ],
    draggables: [
      {
        id: 'c4-crate-1',
        label: 'Triage Supply Case',
        x: -3.85,
        z: 5.15,
        size: 0.62,
        height: 0.56,
        color: '#5d6470',
        targetX: 5.25,
        targetZ: 2.25,
        targetRadius: 0.95,
      },
    ],
    keypads: [
      {
        id: 'c4-keypad',
        label: 'Reception Desk Keypad',
        x: 0.0,
        y: 1.32,
        z: 3.45,
        rotY: 0,
        radius: 1.95,
        code: '0642',
        hint: 'Check the visitor pass and check-in time on the desk.',
        title: 'LOBBY · RECEPTION ACCESS',
      },
    ],
    rotators: [
      {
        id: 'c4-rot-1',
        label: 'West Vent Dial',
        x: -6.25,
        y: 1.18,
        z: 3.9,
        radius: 1.95,
        initialStep: 0,
        targetStep: 2,
      },
      {
        id: 'c4-rot-2',
        label: 'East Power Dial',
        x: 5.95,
        y: 1.18,
        z: -4.65,
        radius: 1.95,
        initialStep: 3,
        targetStep: 1,
      },
    ],
    fogColor: '#191d1f',
    bgColor: '#101416',
    fogNear: 11,
    fogFar: 32,
  },

  // CHAPTER 05 — THE FAMILIAR PLACE
  // 2 memory crates | Hallway keypad 1998 | Kitchen dial (step 3) | Echo on c5-anchor-lamp
  5: {
    id: 5,
    surface: 'wood',
    spawn: { x: 0, z: 6.2, yaw: 0 },
    bounds: { minX: -6.9, maxX: 6.9, minZ: -6.9, maxZ: 7.2, corridorMinZ: -10.2, corridorHalfWidth: 1.1 },
    platforms: [],
    colliders: [
      // Interior drywall partition dividers creating Bedroom (NW), Living (SW), Dining (NE), Kitchen (SE)
      { id: 'c5-part-w', x: -4.2, z: -0.9, w: 4.8, d: 0.34, h: 3.9 },
      { id: 'c5-part-e', x: 4.35, z: 0.85, w: 4.6, d: 0.34, h: 3.9 },
      // Living room (SW)
      { id: 'c5-sofa', x: -3.2, z: 3.1, w: 2.18, d: 0.92, h: 0.88 },
      { id: 'c5-coffee', x: -3.2, z: 1.65, w: 1.22, d: 0.66, h: 0.48 },
      { id: 'c5-books', x: -6.45, z: 2.8, w: 0.44, d: 1.18, h: 1.96 },
      // Bedroom (NW)
      { id: 'c5-bed', x: -4.85, z: -4.85, w: 1.76, d: 2.12, h: 0.96 },
      { id: 'c5-lamp-b', x: -6.15, z: -2.4, w: 0.46, d: 0.46, h: 1.65 },
      // Dining room (NE)
      { id: 'c5-dining', x: 3.45, z: -2.65, w: 1.80, d: 0.98, h: 0.8 },
      { id: 'c5-dchair-1', x: 2.75, z: -3.45, w: 0.50, d: 0.50, h: 0.88 },
      { id: 'c5-dchair-2', x: 4.15, z: -1.85, w: 0.50, d: 0.50, h: 0.88 },
      { id: 'c5-plant-ne', x: 5.95, z: -5.75, w: 0.55, d: 0.55, h: 1.1 },
      // Kitchen (SE)
      { id: 'c5-kitchen', x: 6.15, z: 3.65, w: 0.74, d: 2.02, h: 0.95 },
      switchPedestal('c5-rot-1', 5.85, 2.05),
      switchPedestal('c5-keypad', -1.65, 1.65),
    ],
    sealedDoor: { id: 'c5-door', x: 0, z: -7.15, w: 2.65, d: 0.48, h: 3.55 },
    exitZ: -8.3,
    mechanisms: [
      { id: 'c5-anchor-lamp', kind: 'anchor', label: 'Bedroom Lamp Memory', x: -2.65, z: -4.2, radius: 1.0, requiresEcho: false },
    ],
    draggables: [
      {
        id: 'c5-crate-living',
        label: 'Memory Box — Photo',
        x: -4.85,
        z: 4.85,
        size: 0.56,
        height: 0.52,
        color: '#7c6550',
        targetX: 3.45,
        targetZ: -4.55,
        targetRadius: 0.95,
      },
      {
        id: 'c5-crate-bed',
        label: 'Memory Box — Keepsake',
        x: 3.65,
        z: 3.45,
        size: 0.56,
        height: 0.52,
        color: '#636d78',
        targetX: -2.55,
        targetZ: -2.45,
        targetRadius: 0.95,
      },
    ],
    keypads: [
      {
        id: 'c5-keypad',
        label: 'Hallway Memory Keypad',
        x: -1.65,
        y: 1.32,
        z: 1.65,
        rotY: Math.PI / 2,
        radius: 1.95,
        code: '1998',
        hint: 'Read the handwritten card beside the bedroom lamp.',
        title: 'APARTMENT · HALLWAY LOCK',
      },
    ],
    rotators: [
      {
        id: 'c5-rot-1',
        label: 'Kitchen Rotary Dial',
        x: 5.85,
        y: 1.18,
        z: 2.05,
        radius: 1.9,
        initialStep: 0,
        targetStep: 3,
      },
    ],
    fogColor: '#231e18',
    bgColor: '#16120e',
    fogNear: 12,
    fogFar: 32,
  },

  // CHAPTER 06 — WARD 04 RETURN (Exact same Ward 04 map as Ch 01 + visitor chair next to the bed!)
  // Crate c6-crate-1 + Keypad 1842 + Upper valve (step 2) -> Replay Echo onto c6-plate triggers finale
  6: {
    id: 6,
    surface: 'tile',
    spawn: { x: 0, z: 1.9, yaw: 0 },
    bounds: { ...WARD_BOUNDS, corridorMinZ: -10.2, corridorHalfWidth: 1.05 },
    platforms: [WARD_LEDGE, ...WARD_STEPS],
    colliders: [
      ...WARD_BLOCKS,
      VISITOR_CHAIR_COLLIDER,
    ],
    sealedDoor: WARD_DOOR,
    exitZ: -8.3,
    mechanisms: [
      { id: 'c6-plate', kind: 'plate', label: 'Floor Plate (Replay Echo)', x: -2.35, z: -2.15, radius: 0.92, requiresEcho: false },
    ],
    draggables: [
      {
        id: 'c6-crate-1',
        label: 'Heavy Supply Crate',
        x: 3.15,
        z: -1.05,
        size: 0.64,
        height: 0.64,
        color: '#6b5d4d',
        targetX: -2.65,
        targetZ: 2.65,
        targetRadius: 0.95,
      },
    ],
    keypads: [
      {
        id: 'c6-keypad',
        label: 'West Override Keypad',
        x: -5.82,
        y: 1.4,
        z: -0.25,
        rotY: Math.PI / 2,
        radius: 1.85,
        code: '1842',
        hint: 'The year… or the stopped time on Ward 04.',
        title: 'WARD 04 · RETURN LOCK',
      },
    ],
    rotators: [
      {
        id: 'c6-valve-top',
        label: 'Upper Ledge Valve',
        x: 1.45,
        y: 3.15,
        z: -4.45,
        feetY: 2.15,
        radius: 1.95,
        targetStep: 2,
        initialStep: 0,
      },
    ],
    fogColor: '#141e25',
    bgColor: '#0d1419',
    fogNear: 11,
    fogFar: 32,
  },
}
