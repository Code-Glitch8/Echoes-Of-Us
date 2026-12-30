import type {
  ChapterId,
  CheckpointDef,
  Collider,
  DraggableDef,
  EchoTrackId,
  InteractableDef,
  KeypadDef,
  MechanismDef,
  Platform,
  RoomBounds,
  RotatorDef,
  SurfaceType,
} from './types'

export type SurfaceZone = {
  id: string
  surface: SurfaceType
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export type ShadowGateDef = {
  id: string
  label: string
  x: number
  z: number
  radius: number
  order: 0 | 1 | 2
}

export type SpringDoorDef = {
  id: string
  label: string
  x: number
  z: number
  w: number
  d: number
  h: number
  releaseId: string
  releaseX: number
  releaseZ: number
  holdDuration: number
  latchWindow: number
}

export type TrolleyConfig = {
  id: string
  label: string
  startX: number
  startZ: number
  startYaw: number
  sizeW: number
  sizeD: number
  height: number
  dockX: number
  dockZ: number
  dockRadius: number
  dockTargetYaw: number
  dockYawTolerance: number
}

export type CounterweightRailConfig = {
  id: string
  label: string
  z: number
  minX: number
  maxX: number
  startX: number
  lockPositions: readonly [number, number, number]
  targetIndex: 0 | 1 | 2
  snapRadius: number
}

export type AudioStationDef = {
  id: string
  label: string
  echoSlot: EchoTrackId
  surface: SurfaceType
  x: number
  z: number
  radius: number
  minFootsteps: number
}

export type PhaseReceiverDef = {
  id: string
  label: string
  x: number
  z: number
  radius: number
  requiredPhase: 'stable' | 'phased'
}

export type PartitionPanelDef = {
  id: 'A' | 'B' | 'C'
  label: string
  x: number
  z: number
  length: number
  thickness: number
  height: number
  initialState: 0 | 1
  targetState: 0 | 1
  closedAxis: 'vertical' | 'horizontal'
}

export type ChapterConfig = {
  id: ChapterId
  surface: SurfaceType
  surfaceZones?: SurfaceZone[]
  spawn: { x: number; z: number; yaw: number }
  bounds: RoomBounds
  platforms: Platform[]
  colliders: Collider[]
  sealedDoor: Collider | null
  exitZ: number
  echoSlots: EchoTrackId[]
  interactables: InteractableDef[]
  checkpoints: CheckpointDef[]
  mechanisms: MechanismDef[]
  draggables?: DraggableDef[]
  keypads?: KeypadDef[]
  rotators?: RotatorDef[]
  projectorPos?: { x: number; y: number; z: number }
  beamReceiverPos?: { x: number; y: number; z: number }
  shadowGates?: ShadowGateDef[]
  springDoors?: SpringDoorDef[]
  trolley?: TrolleyConfig
  liftPit?: { x: number; z: number; w: number; d: number }
  counterweightRail?: CounterweightRailConfig
  audioStations?: AudioStationDef[]
  phaseReceivers?: PhaseReceiverDef[]
  partitions?: PartitionPanelDef[]
  fogColor: string
  bgColor: string
  fogNear: number
  fogFar: number
  hasSequencePuzzle?: boolean
}

// Preserved for WardEnvironment / legacy callers
export const WARD_STEPS: Platform[] = [
  { x: 2.58, z: -4.45, w: 0.96, d: 1.15, top: 1.44 },
  { x: 3.53, z: -4.45, w: 0.96, d: 1.15, top: 0.72 },
]

// Shared Ward 04 landmarks used by BOTH Level 1 and Level 8 (and FinaleSequence.tsx)
export const VISITOR_CHAIR_POS = { x: -0.20, z: 4.38 } as const

export const VISITOR_CHAIR_COLLIDER: Collider = {
  id: 'visitor-chair',
  x: VISITOR_CHAIR_POS.x,
  z: VISITOR_CHAIR_POS.z,
  w: 0.56,
  d: 0.56,
  h: 0.88,
}

export const WARD04_POS = {
  bounds: {
    minX: -7.5,
    maxX: 7.5,
    minZ: -7.5,
    maxZ: 7.5,
    corridorMinZ: -10.4,
    corridorHalfWidth: 1.15,
  } satisfies RoomBounds,
  spawn: { x: 0, z: 1.9, yaw: 0 },
  exitZ: -8.4,
  sealedDoor: { id: 'ward-door', x: 0, z: -7.75, w: 2.65, d: 0.48, h: 3.55 } satisfies Collider,
  // Bed kept at z = 5.45 to match HospitalModels.tsx and FinaleSequence.tsx HELD_HANDS_W (-0.222, 0.761, 4.833)
  // and leave VISITOR_CHAIR_POS (-0.20, 4.38) cleanly beside the bed without clipping.
  bed: { x: 0, z: 5.45 },
  monitor: { x: 2.3, z: 4.15 },
  iv: { x: -1.3, z: 3.6 },
  bedsideCabinet: { x: -2.4, z: 5.0 },
  visitorChairL1: { x: -2.0, z: 3.1 },
  visitorChairL8: VISITOR_CHAIR_POS,
  privacyScreen: { x: 3.7, z: 2.4 },
  crashCart: { x: -5.6, z: 4.6 },
  storage: { x: -5.8, z: 1.8 },
  wheelchair: { x: -5.1, z: -4.8 },
  walker: { x: 5.5, z: 1.5 },
  supplyTable: { x: 5.2, z: -5.0 },
  electricalPanel: { x: 7.2, z: -2.0 },
  projector: { x: 5.0, y: 1.55, z: 2.0 },
  beamReceiver: { x: 0, y: 1.55, z: -7.22 },
} as const

const pedestal = (id: string, x: number, z: number, size = 0.42, h = 1.18): Collider => ({
  id: `ped-${id}`,
  x,
  z,
  w: size,
  d: size,
  h,
})

// Recognizable Ward 04 furniture shared by Level 1 & Level 8
export const WARD04_BLOCKS: Collider[] = [
  { id: 'hospital-bed', x: WARD04_POS.bed.x, z: WARD04_POS.bed.z, w: 2.34, d: 1.12, h: 1.18 },
  { id: 'patient-monitor', x: WARD04_POS.monitor.x, z: WARD04_POS.monitor.z, w: 0.68, d: 0.68, h: 1.10 },
  { id: 'iv-stand', x: WARD04_POS.iv.x, z: WARD04_POS.iv.z, w: 0.44, d: 0.44, h: 1.95 },
  { id: 'bedside-cabinet', x: WARD04_POS.bedsideCabinet.x, z: WARD04_POS.bedsideCabinet.z, w: 0.68, d: 0.88, h: 1.15 },
  { id: 'privacy-screen', x: WARD04_POS.privacyScreen.x, z: WARD04_POS.privacyScreen.z, w: 0.52, d: 1.68, h: 1.90 },
  { id: 'crash-cart', x: WARD04_POS.crashCart.x, z: WARD04_POS.crashCart.z, w: 0.62, d: 0.98, h: 1.30 },
  { id: 'storage-cabinet', x: WARD04_POS.storage.x, z: WARD04_POS.storage.z, w: 0.56, d: 1.08, h: 1.92 },
  { id: 'wheelchair', x: WARD04_POS.wheelchair.x, z: WARD04_POS.wheelchair.z, w: 0.92, d: 0.96, h: 1.02 },
  { id: 'mobility-walker', x: WARD04_POS.walker.x, z: WARD04_POS.walker.z, w: 0.74, d: 0.84, h: 1.04 },
  { id: 'supply-table', x: WARD04_POS.supplyTable.x, z: WARD04_POS.supplyTable.z, w: 1.15, d: 0.72, h: 0.88 },
  { id: 'electrical-panel', x: WARD04_POS.electricalPanel.x, z: WARD04_POS.electricalPanel.z, w: 0.36, d: 0.92, h: 1.65 },
]

// Level 7 architectural partitions — shared between chapter config & dynamic collision helpers
export const LEVEL7_PARTITIONS: readonly PartitionPanelDef[] = [
  {
    id: 'A',
    label: 'West Partition Panel A',
    x: -3.8,
    z: 0,
    length: 4.4,
    thickness: 0.36,
    height: 3.4,
    initialState: 0,
    targetState: 1,
    closedAxis: 'vertical',
  },
  {
    id: 'B',
    label: 'East Partition Panel B',
    x: 3.8,
    z: 0,
    length: 4.4,
    thickness: 0.36,
    height: 3.4,
    initialState: 0,
    targetState: 1,
    closedAxis: 'vertical',
  },
  {
    id: 'C',
    label: 'North Partition Panel C',
    x: 0,
    z: -3.8,
    length: 3.6,
    thickness: 0.36,
    height: 3.4,
    initialState: 0,
    targetState: 1,
    closedAxis: 'horizontal',
  },
] as const

/**
 * Pure dynamic collider generator for Level 7 rotating partitions.
 * State 0 uses `closedAxis`; State 1 rotates 90° to the perpendicular open orientation.
 */
export function getLevel7PartitionColliders(
  panelStates: readonly [0 | 1, 0 | 1, 0 | 1],
): Collider[] {
  return LEVEL7_PARTITIONS.map((panel, idx) => {
    const state = panelStates[idx] ?? panel.initialState
    const isHorizontal =
      (panel.closedAxis === 'horizontal' && state === 0) ||
      (panel.closedAxis === 'vertical' && state === 1)
    return {
      id: `l7-panel-${panel.id.toLowerCase()}`,
      x: panel.x,
      z: panel.z,
      w: isHorizontal ? panel.length : panel.thickness,
      d: isHorizontal ? panel.thickness : panel.length,
      h: panel.height,
    }
  })
}

function overlapsBox(
  x: number,
  z: number,
  c: Collider,
  radius: number,
): boolean {
  return (
    x + radius > c.x - c.w * 0.5 &&
    x - radius < c.x + c.w * 0.5 &&
    z + radius > c.z - c.d * 0.5 &&
    z - radius < c.z + c.d * 0.5
  )
}

/**
 * Pure safety resolver invoked whenever Level 7 partitions rotate.
 * Guarantees the player can NEVER remain trapped inside a newly rotated wall collider:
 * pushes outward along the shortest escape vector (with deterministic tie-break
 * away from the collider's center / previous safe side) and clamps inside Level 7 bounds.
 */
export function resolvePartitionSafetyPush(
  playerPos: { x: number; z: number },
  prevColliders: Collider[],
  nextColliders: Collider[],
  radius = 0.34,
): { x: number; z: number; pushed: boolean } {
  const bounds = { minX: -10.5, maxX: 10.5, minZ: -9.5, maxZ: 9.5 }
  const clampB = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

  let x = clampB(playerPos.x, bounds.minX + radius, bounds.maxX - radius)
  let z = clampB(playerPos.z, bounds.minZ + radius, bounds.maxZ - radius)
  let pushed = false

  // Track previous colliders by id so if a player was standing safely on one side
  // of a moving wall we bias push-out perpendicular to its new axis.
  const prevMap = new Map<string, Collider>()
  for (const c of prevColliders) prevMap.set(c.id, c)

  for (let pass = 0; pass < 6; pass++) {
    let movedThisPass = false
    for (const c of nextColliders) {
      if (!overlapsBox(x, z, c, radius)) continue
      pushed = true
      movedThisPass = true

      const halfW = c.w * 0.5 + radius + 0.02
      const halfD = c.d * 0.5 + radius + 0.02
      const dx = x - c.x
      const dz = z - c.z
      const penX = halfW - Math.abs(dx)
      const penZ = halfD - Math.abs(dz)

      const prev = prevMap.get(c.id)
      const rotated = prev && (Math.abs(prev.w - c.w) > 0.1 || Math.abs(prev.d - c.d) > 0.1)

      if (penX < penZ) {
        const dirX = dx === 0 ? (playerPos.x >= 0 ? 1 : -1) : Math.sign(dx)
        const candX = c.x + dirX * halfW
        if (candX >= bounds.minX + radius && candX <= bounds.maxX - radius) {
          x = candX
        } else {
          const dirZ = dz === 0 ? (rotated ? 1 : -1) : Math.sign(dz)
          z = clampB(c.z + dirZ * halfD, bounds.minZ + radius, bounds.maxZ - radius)
        }
      } else {
        const dirZ = dz === 0 ? (playerPos.z >= 0 ? 1 : -1) : Math.sign(dz)
        const candZ = c.z + dirZ * halfD
        if (candZ >= bounds.minZ + radius && candZ <= bounds.maxZ - radius) {
          z = candZ
        } else {
          const dirX = dx === 0 ? (rotated ? 1 : -1) : Math.sign(dx)
          x = clampB(c.x + dirX * halfW, bounds.minX + radius, bounds.maxX - radius)
        }
      }
    }
    if (!movedThisPass) break
  }

  return { x, z, pushed }
}

/**
 * Pure floor surface lookup supporting multi-zone levels (L2, L4, L6).
 */
export function getSurfaceAt(chapter: ChapterId, x: number, z: number): SurfaceType {
  const cfg = CHAPTER_CONFIGS[chapter]
  if (cfg.surfaceZones) {
    for (const zone of cfg.surfaceZones) {
      if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
        return zone.surface
      }
    }
  }
  return cfg.surface
}

export const CHAPTER_CONFIGS: Record<ChapterId, ChapterConfig> = {
  // ---------------------------------------------------------------------------
  // LEVEL 1 — THE WARD: A Shadow Is a Memory (16×16m, 1 Echo, optical beam)
  // ---------------------------------------------------------------------------
  1: {
    id: 1,
    surface: 'tile',
    spawn: { ...WARD04_POS.spawn },
    bounds: { ...WARD04_POS.bounds },
    platforms: [],
    colliders: [
      ...WARD04_BLOCKS,
      {
        id: 'visitor-chair-l1',
        x: WARD04_POS.visitorChairL1.x,
        z: WARD04_POS.visitorChairL1.z,
        w: 0.56,
        d: 0.56,
        h: 0.88,
      },
      pedestal('l1-mirror-a', -4.8, -2.5, 0.44, 1.2),
      pedestal('l1-mirror-b', 4.8, -2.5, 0.44, 1.2),
      pedestal('l1-shutter', 0, -5.6, 0.46, 1.25),
    ],
    sealedDoor: { ...WARD04_POS.sealedDoor },
    exitZ: WARD04_POS.exitZ,
    echoSlots: ['A'],
    projectorPos: { ...WARD04_POS.projector },
    beamReceiverPos: { ...WARD04_POS.beamReceiver },
    shadowGates: [
      { id: 'l1-gate-a', label: 'Shadow Gate A', x: -3.6, z: -0.5, radius: 1.05, order: 0 },
      { id: 'l1-gate-b', label: 'Shadow Gate B', x: 0, z: -1.8, radius: 1.05, order: 1 },
      { id: 'l1-gate-c', label: 'Shadow Gate C', x: 3.6, z: -0.5, radius: 1.05, order: 2 },
    ],
    interactables: [
      {
        id: 'l1-power',
        kind: 'switch',
        label: 'Projector Power Switch',
        x: 4.6,
        y: 1.2,
        z: 2.8,
        radius: 1.85,
      },
      {
        id: 'l1-mirror-a',
        kind: 'mirror',
        label: 'West Rotating Mirror',
        x: -4.8,
        y: 1.25,
        z: -2.5,
        radius: 1.85,
      },
      {
        id: 'l1-mirror-b',
        kind: 'mirror',
        label: 'East Rotating Mirror',
        x: 4.8,
        y: 1.25,
        z: -2.5,
        radius: 1.85,
      },
      {
        id: 'l1-shutter',
        kind: 'shutter',
        label: 'Optical Shutter Dial',
        x: 0,
        y: 1.3,
        z: -5.6,
        radius: 1.85,
      },
    ],
    checkpoints: [
      {
        id: 'l1-cp-beam',
        label: 'Beam Aligned',
        x: 0,
        z: 0.8,
        yaw: 0,
        requiredStage: 'beam',
      },
      {
        id: 'l1-cp-shadow',
        label: 'Shadow Sequence Captured',
        x: 0,
        z: -3.8,
        yaw: 0,
        requiredStage: 'shadow',
      },
    ],
    mechanisms: [
      { id: 'l1-gate-a', kind: 'anchor', label: 'Shadow Gate A', x: -3.6, z: -0.5, radius: 1.05, sequenceOrder: 1 },
      { id: 'l1-gate-b', kind: 'anchor', label: 'Shadow Gate B', x: 0, z: -1.8, radius: 1.05, sequenceOrder: 2 },
      { id: 'l1-gate-c', kind: 'anchor', label: 'Shadow Gate C', x: 3.6, z: -0.5, radius: 1.05, sequenceOrder: 3 },
    ],
    rotators: [
      {
        id: 'l1-mirror-a',
        label: 'West Rotating Mirror',
        x: -4.8,
        y: 1.25,
        z: -2.5,
        radius: 1.85,
        initialStep: 0,
        targetStep: 2,
      },
      {
        id: 'l1-mirror-b',
        label: 'East Rotating Mirror',
        x: 4.8,
        y: 1.25,
        z: -2.5,
        radius: 1.85,
        initialStep: 0,
        targetStep: 1,
      },
      {
        id: 'l1-shutter',
        label: 'Optical Shutter Dial',
        x: 0,
        y: 1.3,
        z: -5.6,
        radius: 1.85,
        initialStep: 0,
        targetStep: 3,
      },
    ],
    fogColor: '#141e25',
    bgColor: '#0d1419',
    fogNear: 11,
    fogFar: 32,
  },

  // ---------------------------------------------------------------------------
  // LEVEL 2 — THE SERVICE CORRIDOR: The Doors That Remember (28×12m, Echo A)
  // ---------------------------------------------------------------------------
  2: {
    id: 2,
    surface: 'tile',
    surfaceZones: [
      { id: 'l2-zone-delivery', surface: 'concrete', minX: -5.5, maxX: 5.5, minZ: 3.0, maxZ: 13.0 },
      { id: 'l2-zone-corridor', surface: 'tile', minX: -5.5, maxX: 5.5, minZ: -4.5, maxZ: 3.0 },
      { id: 'l2-zone-transfer', surface: 'metal', minX: -5.5, maxX: 5.5, minZ: -13.0, maxZ: -4.5 },
    ],
    spawn: { x: 0, z: 11.5, yaw: 0 },
    bounds: {
      minX: -5.5,
      maxX: 5.5,
      minZ: -13.0,
      maxZ: 13.0,
      corridorMinZ: -16.0,
      corridorHalfWidth: 1.15,
    },
    platforms: [],
    colliders: [
      // Zone divider walls flanking Door A (z = 3.0, opening X: -1.3..1.3)
      { id: 'l2-wall-a-w', x: -3.4, z: 3.0, w: 4.2, d: 0.38, h: 3.4 },
      { id: 'l2-wall-a-e', x: 3.4, z: 3.0, w: 4.2, d: 0.38, h: 3.4 },
      // Zone divider walls flanking Door B (z = -4.5, opening X: -1.3..1.3)
      { id: 'l2-wall-b-w', x: -3.4, z: -4.5, w: 4.2, d: 0.38, h: 3.4 },
      { id: 'l2-wall-b-e', x: 3.4, z: -4.5, w: 4.2, d: 0.38, h: 3.4 },
      // Service props kept against walls so trolley has generous pushing lanes
      { id: 'l2-rack-delivery-w', x: -4.9, z: 9.8, w: 0.72, d: 1.8, h: 1.9 },
      { id: 'l2-bench-e', x: 4.75, z: 6.4, w: 0.72, d: 1.9, h: 0.85 },
      { id: 'l2-bench-mid-w', x: -4.75, z: -0.6, w: 0.72, d: 2.0, h: 0.85 },
      { id: 'l2-shelf-mid-e', x: 4.85, z: 0.2, w: 0.62, d: 1.4, h: 1.85 },
      // Northern transfer cabinet facing south (trolley docks facing north into it)
      { id: 'l2-transfer-cabinet', x: 2.0, z: -12.35, w: 1.65, d: 0.72, h: 1.9 },
      { id: 'l2-crates-nw', x: -4.4, z: -9.8, w: 1.2, d: 1.4, h: 1.15 },
      pedestal('l2-release-a', -3.8, 4.2, 0.38, 1.18),
      pedestal('l2-release-b', 3.8, -3.2, 0.38, 1.18),
    ],
    sealedDoor: { id: 'l2-exit-door', x: 0, z: -13.25, w: 2.65, d: 0.48, h: 3.55 },
    exitZ: -13.9,
    echoSlots: ['A'],
    springDoors: [
      {
        id: 'l2-door-a',
        label: 'Spring Door A',
        x: 0,
        z: 3.0,
        w: 2.6,
        d: 0.28,
        h: 3.2,
        releaseId: 'l2-release-a',
        releaseX: -3.8,
        releaseZ: 4.2,
        holdDuration: 1.5,
        latchWindow: 6.0,
      },
      {
        id: 'l2-door-b',
        label: 'Spring Door B',
        x: 0,
        z: -4.5,
        w: 2.6,
        d: 0.28,
        h: 3.2,
        releaseId: 'l2-release-b',
        releaseX: 3.8,
        releaseZ: -3.2,
        holdDuration: 1.5,
        latchWindow: 6.0,
      },
    ],
    trolley: {
      id: 'l2-trolley',
      label: 'Rolling Supply Trolley',
      startX: -2.8,
      startZ: 8.8,
      startYaw: 0,
      sizeW: 0.78,
      sizeD: 1.12,
      height: 0.96,
      dockX: 2.0,
      dockZ: -10.2,
      dockRadius: 1.15,
      dockTargetYaw: 0,
      dockYawTolerance: 0.45,
    },
    interactables: [
      {
        id: 'l2-fuse-panel',
        kind: 'fuse-panel',
        label: 'Corridor Fuse Panel',
        x: 5.1,
        y: 1.35,
        z: 9.2,
        radius: 2.0,
      },
      {
        id: 'l2-release-a',
        kind: 'release-bar',
        label: 'Door A Release Bar',
        x: -3.8,
        y: 1.18,
        z: 4.2,
        radius: 1.85,
        holdDuration: 1.5,
        recordable: true,
        echoSlot: 'A',
      },
      {
        id: 'l2-release-b',
        kind: 'release-bar',
        label: 'Door B Release Bar',
        x: 3.8,
        y: 1.18,
        z: -3.2,
        radius: 1.85,
        holdDuration: 1.5,
        recordable: true,
        echoSlot: 'A',
      },
      {
        id: 'l2-trolley',
        kind: 'trolley',
        label: 'Rolling Supply Trolley',
        x: -2.8,
        y: 0.96,
        z: 8.8,
        radius: 1.9,
      },
      {
        id: 'l2-exit-panel',
        kind: 'panel',
        label: 'Transfer Exit Panel',
        x: 4.7,
        y: 1.35,
        z: -12.0,
        radius: 2.0,
      },
    ],
    checkpoints: [
      {
        id: 'l2-cp-power',
        label: 'Power Routed',
        x: 0,
        z: 7.5,
        yaw: 0,
        requiredStage: 'power',
      },
      {
        id: 'l2-cp-dock',
        label: 'Trolley Docked',
        x: 0,
        z: -8.5,
        yaw: 0,
        requiredStage: 'dock',
      },
    ],
    mechanisms: [
      { id: 'l2-release-a', kind: 'switch', label: 'Door A Release Bar', x: -3.8, z: 4.2, radius: 1.85 },
      { id: 'l2-release-b', kind: 'switch', label: 'Door B Release Bar', x: 3.8, z: -3.2, radius: 1.85 },
    ],
    draggables: [
      {
        id: 'l2-trolley',
        label: 'Rolling Supply Trolley',
        x: -2.8,
        z: 8.8,
        size: 0.78,
        height: 0.96,
        color: '#56636d',
        targetX: 2.0,
        targetZ: -10.2,
        targetRadius: 1.15,
      },
    ],
    fogColor: '#121920',
    bgColor: '#0a0f14',
    fogNear: 10,
    fogFar: 34,
  },

  // ---------------------------------------------------------------------------
  // LEVEL 3 — THE SERVICE SPINE: The Unmanned Lift (20×18m, Echo A & B)
  // ---------------------------------------------------------------------------
  3: {
    id: 3,
    surface: 'metal',
    spawn: { x: 0, z: 7.4, yaw: 0 },
    bounds: {
      minX: -9.5,
      maxX: 9.5,
      minZ: -8.5,
      maxZ: 8.5,
      corridorMinZ: -11.4,
      corridorHalfWidth: 1.2,
    },
    platforms: [
      // Lift cab platform flush at ground level when lowered (runtime lifts visually to catwalk)
      { x: 0, z: -0.5, w: 4.0, d: 4.0, top: 0 },
    ],
    colliders: [
      // Lift pit safety rails with wide south & north boarding openings (X: -1.15..1.15)
      { id: 'l3-pit-rail-w', x: -2.18, z: -0.5, w: 0.22, d: 4.36, h: 1.05 },
      { id: 'l3-pit-rail-e', x: 2.18, z: -0.5, w: 0.22, d: 4.36, h: 1.05 },
      { id: 'l3-pit-rail-sw', x: -1.65, z: 1.6, w: 0.96, d: 0.22, h: 1.05 },
      { id: 'l3-pit-rail-se', x: 1.65, z: 1.6, w: 0.96, d: 0.22, h: 1.05 },
      { id: 'l3-pit-rail-nw', x: -1.65, z: -2.6, w: 0.96, d: 0.22, h: 1.05 },
      { id: 'l3-pit-rail-ne', x: 1.65, z: -2.6, w: 0.96, d: 0.22, h: 1.05 },
      // West & East winch housings (players stand on inner side at ±7.4)
      { id: 'l3-winch-housing-w', x: -8.55, z: -1.2, w: 0.92, d: 2.8, h: 1.55 },
      { id: 'l3-winch-housing-e', x: 8.55, z: -1.2, w: 0.92, d: 2.8, h: 1.55 },
      // Counterweight floor track beam (leaves 3.0m walkways around BOTH ends at |x| > 6.5)
      { id: 'l3-cw-rail', x: 0, z: 4.2, w: 13.0, d: 0.28, h: 0.52 },
      // Maintenance desk matching Level03ServiceSpine.tsx [4.0, 0, 6.0]
      { id: 'l3-maint-desk', x: 4.0, z: 6.0, w: 1.56, d: 0.82, h: 0.82 },
      // Control pedestals
      pedestal('l3-main-brake', 0, 2.2, 0.44, 1.18),
      pedestal('l3-exit-lever', 0, -5.6, 0.44, 1.22),
    ],
    sealedDoor: { id: 'l3-exit-door', x: 0, z: -8.75, w: 2.65, d: 0.48, h: 3.55 },
    exitZ: -9.4,
    echoSlots: ['A', 'B'],
    liftPit: { x: 0, z: -0.5, w: 4.2, d: 4.2 },
    counterweightRail: {
      id: 'l3-counterweight',
      label: 'Counterweight Sled',
      z: 4.2,
      minX: -6.5,
      maxX: 6.5,
      startX: -5.4,
      lockPositions: [-3.5, 0.0, 3.5],
      targetIndex: 1,
      snapRadius: 0.75,
    },
    interactables: [
      {
        id: 'l3-west-brake',
        kind: 'brake',
        label: 'West Winch Brake',
        x: -7.4,
        y: 1.2,
        z: -0.35,
        radius: 1.85,
        recordable: true,
        echoSlot: 'A',
      },
      {
        id: 'l3-west-winch',
        kind: 'winch',
        label: 'West Lift Winch',
        x: -7.4,
        y: 1.2,
        z: -2.05,
        radius: 1.85,
        holdDuration: 1.2,
        recordable: true,
        echoSlot: 'A',
      },
      {
        id: 'l3-east-lock',
        kind: 'lock',
        label: 'East Winch Lock',
        x: 7.4,
        y: 1.2,
        z: -0.35,
        radius: 1.85,
        recordable: true,
        echoSlot: 'B',
      },
      {
        id: 'l3-east-winch',
        kind: 'winch',
        label: 'East Lift Winch',
        x: 7.4,
        y: 1.2,
        z: -2.05,
        radius: 1.85,
        holdDuration: 1.2,
        recordable: true,
        echoSlot: 'B',
      },
      {
        id: 'l3-counterweight',
        kind: 'sled',
        label: 'Counterweight Sled',
        x: -5.4,
        y: 0.9,
        z: 4.2,
        radius: 2.0,
      },
      {
        id: 'l3-main-brake',
        kind: 'brake',
        label: 'Main Lift Brake',
        x: 0,
        y: 1.18,
        z: 2.2,
        radius: 1.85,
      },
      {
        id: 'l3-exit-lever',
        kind: 'lever',
        label: 'Catwalk Exit Lever',
        x: 0,
        y: 1.22,
        z: -5.6,
        radius: 1.85,
      },
    ],
    checkpoints: [
      {
        id: 'l3-cp-winches',
        label: 'Winches Synchronized',
        x: 0,
        z: 5.8,
        yaw: 0,
        requiredStage: 'winches',
      },
      {
        id: 'l3-cp-lift',
        label: 'Lift Raised',
        x: 0,
        z: -3.9,
        yaw: 0,
        requiredStage: 'lift',
      },
    ],
    mechanisms: [
      { id: 'l3-west-winch', kind: 'switch', label: 'West Lift Winch', x: -7.4, z: -2.05, radius: 1.85 },
      { id: 'l3-east-winch', kind: 'switch', label: 'East Lift Winch', x: 7.4, z: -2.05, radius: 1.85 },
      { id: 'l3-main-brake', kind: 'switch', label: 'Main Lift Brake', x: 0, z: 2.2, radius: 1.85 },
    ],
    fogColor: '#14191c',
    bgColor: '#0b0e10',
    fogNear: 11,
    fogFar: 36,
  },

  // ---------------------------------------------------------------------------
  // LEVEL 4 — THE ARCHIVE: The Sound of the Missing Minute (18×18m, Echo A/B/C)
  // ---------------------------------------------------------------------------
  4: {
    id: 4,
    surface: 'tile',
    surfaceZones: [
      { id: 'l4-zone-metal', surface: 'metal', minX: -8.5, maxX: -5.4, minZ: -1.2, maxZ: 4.2 },
      { id: 'l4-zone-wood', surface: 'wood', minX: 5.4, maxX: 8.5, minZ: -1.2, maxZ: 4.2 },
      { id: 'l4-zone-tile', surface: 'tile', minX: -3.0, maxX: 3.0, minZ: 4.6, maxZ: 7.4 },
    ],
    spawn: { x: 0, z: 7.0, yaw: 0 },
    bounds: {
      minX: -8.5,
      maxX: 8.5,
      minZ: -8.5,
      maxZ: 8.5,
      corridorMinZ: -11.4,
      corridorHalfWidth: 1.15,
    },
    platforms: [],
    colliders: [
      // Central glass observation booth (open south side so player steps inside to tape deck)
      { id: 'l4-booth-w', x: -1.9, z: -0.4, w: 0.24, d: 3.4, h: 2.2 },
      { id: 'l4-booth-e', x: 1.9, z: -0.4, w: 0.24, d: 3.4, h: 2.2 },
      { id: 'l4-booth-n', x: 0, z: -2.0, w: 3.56, d: 0.24, h: 2.2 },
      { id: 'l4-tape-pedestal', x: 0, z: -0.3, w: 0.96, d: 0.62, h: 0.92 },
      // Archive CRT desks & shelves kept clear of audio stations and clue zones
      { id: 'l4-desk-w', x: -4.15, z: -3.4, w: 1.56, d: 0.82, h: 0.82 },
      { id: 'l4-desk-e', x: 4.15, z: -4.05, w: 1.56, d: 0.82, h: 0.82 },
      { id: 'l4-shelf-nw', x: -5.8, z: -7.6, w: 1.8, d: 0.68, h: 1.95 },
      { id: 'l4-shelf-ne', x: 5.8, z: -7.6, w: 1.8, d: 0.68, h: 1.95 },
      { id: 'l4-shelf-sw', x: -7.8, z: 6.4, w: 0.68, d: 1.8, h: 1.95 },
      { id: 'l4-shelf-se', x: 7.8, z: 6.4, w: 0.68, d: 1.8, h: 1.95 },
      pedestal('l4-patch-bay', 7.8, -1.0, 0.46, 1.38),
    ],
    sealedDoor: { id: 'l4-exit-door', x: 0, z: -8.75, w: 2.65, d: 0.48, h: 3.55 },
    exitZ: -9.4,
    echoSlots: ['A', 'B', 'C'],
    hasSequencePuzzle: true,
    audioStations: [
      { id: 'l4-station-a', label: 'Metal Panel Station (A)', echoSlot: 'A', surface: 'metal', x: -7.2, z: 1.5, radius: 1.5, minFootsteps: 3 },
      { id: 'l4-station-b', label: 'Wood Strip Station (B)', echoSlot: 'B', surface: 'wood', x: 7.2, z: 1.5, radius: 1.5, minFootsteps: 3 },
      { id: 'l4-station-c', label: 'Tile Strip Station (C)', echoSlot: 'C', surface: 'tile', x: 0, z: 6.0, radius: 1.5, minFootsteps: 3 },
    ],
    interactables: [
      {
        id: 'l4-station-a',
        kind: 'audio-station',
        label: 'West Metal Station (Echo A)',
        x: -7.2,
        y: 0.1,
        z: 1.5,
        radius: 1.9,
        recordable: true,
        echoSlot: 'A',
      },
      {
        id: 'l4-station-b',
        kind: 'audio-station',
        label: 'East Wood Station (Echo B)',
        x: 7.2,
        y: 0.1,
        z: 1.5,
        radius: 1.9,
        recordable: true,
        echoSlot: 'B',
      },
      {
        id: 'l4-station-c',
        kind: 'audio-station',
        label: 'South Tile Station (Echo C)',
        x: 0,
        y: 0.1,
        z: 6.0,
        radius: 1.9,
        recordable: true,
        echoSlot: 'C',
      },
      {
        id: 'l4-patch-bay',
        kind: 'patch-bay',
        label: 'Archive Patch & Waveform Bay',
        x: 7.8,
        y: 1.38,
        z: -1.0,
        radius: 1.95,
      },
      {
        id: 'l4-tape-deck',
        kind: 'tape-deck',
        label: 'Reel-to-Reel Tape Deck',
        x: 0,
        y: 0.98,
        z: -0.3,
        radius: 1.95,
      },
    ],
    checkpoints: [
      {
        id: 'l4-cp-tracks',
        label: 'Footstep Tracks Recorded',
        x: 0,
        z: 4.0,
        yaw: 0,
        requiredStage: 'tracks',
      },
      {
        id: 'l4-cp-patched',
        label: 'Waveforms Aligned',
        x: 0,
        z: 2.0,
        yaw: 0,
        requiredStage: 'patched',
      },
    ],
    mechanisms: [
      { id: 'l4-tape-deck', kind: 'tape', label: 'Reel-to-Reel Tape Deck', x: 0, z: -0.3, radius: 1.95 },
    ],
    fogColor: '#131b1c',
    bgColor: '#0b1011',
    fogNear: 10,
    fogFar: 32,
  },

  // ---------------------------------------------------------------------------
  // LEVEL 5 — THE WAITING ROOM: Between the Frames (16×16m, Echo A/B/C phase)
  // ---------------------------------------------------------------------------
  5: {
    id: 5,
    surface: 'carpet',
    spawn: { x: 0, z: 6.6, yaw: 0 },
    bounds: {
      minX: -7.5,
      maxX: 7.5,
      minZ: -7.5,
      maxZ: 7.5,
      corridorMinZ: -10.4,
      corridorHalfWidth: 1.15,
    },
    platforms: [],
    colliders: [
      // Reception desk + side consoles
      { id: 'l5-desk', x: 0, z: 2.45, w: 2.52, d: 0.88, h: 1.2 },
      // 4 waiting-room chair banks
      { id: 'l5-chairs-w1', x: -5.8, z: 2.1, w: 0.72, d: 2.16, h: 0.85 },
      { id: 'l5-chairs-w2', x: -5.8, z: -3.6, w: 0.72, d: 2.16, h: 0.85 },
      { id: 'l5-chairs-e1', x: 4.4, z: 2.6, w: 0.72, d: 2.16, h: 0.85 },
      { id: 'l5-chairs-e2', x: 4.4, z: -3.4, w: 0.72, d: 2.16, h: 0.85 },
      // Center magazine table, vending machine, water cooler
      { id: 'l5-table-c', x: 0, z: -2.4, w: 1.0, d: 0.64, h: 0.56 },
      { id: 'l5-vending', x: 6.35, z: -1.8, w: 0.90, d: 1.10, h: 1.95 },
      { id: 'l5-cooler', x: 6.35, z: 0.25, w: 0.48, d: 0.48, h: 1.48 },
      // Side lighting & surveillance pedestals flanking desk
      pedestal('l5-light-bank', -1.8, 2.45, 0.46, 1.22),
      pedestal('l5-surveillance', 1.8, 2.45, 0.46, 1.22),
    ],
    sealedDoor: { id: 'l5-exit-door', x: 0, z: -7.75, w: 2.65, d: 0.48, h: 3.55 },
    exitZ: -8.4,
    echoSlots: ['A', 'B', 'C'],
    phaseReceivers: [
      { id: 'l5-recv-a', label: 'Phase Receiver A (Stable)', x: -4.4, z: -0.9, radius: 1.05, requiredPhase: 'stable' },
      { id: 'l5-recv-b', label: 'Phase Receiver B (Phased)', x: 0, z: -4.1, radius: 1.05, requiredPhase: 'phased' },
      { id: 'l5-recv-c', label: 'Phase Receiver C (Stable)', x: 4.5, z: -0.4, radius: 1.05, requiredPhase: 'stable' },
    ],
    interactables: [
      {
        id: 'l5-light-bank',
        kind: 'light-bank',
        label: 'Lighting Phase Bank',
        x: -1.8,
        y: 1.22,
        z: 2.45,
        radius: 1.9,
      },
      {
        id: 'l5-surveillance',
        kind: 'surveillance',
        label: 'Surveillance Frame Terminal',
        x: 1.8,
        y: 1.22,
        z: 2.45,
        radius: 1.9,
      },
    ],
    checkpoints: [
      {
        id: 'l5-cp-receivers',
        label: 'Phase Receivers Locked',
        x: 0,
        z: 0.5,
        yaw: 0,
        requiredStage: 'receivers',
      },
      {
        id: 'l5-cp-footage',
        label: 'Footage Reordered',
        x: 0,
        z: -5.6,
        yaw: 0,
        requiredStage: 'footage',
      },
    ],
    mechanisms: [
      { id: 'l5-recv-a', kind: 'anchor', label: 'Phase Receiver A', x: -4.4, z: -0.9, radius: 1.05 },
      { id: 'l5-recv-b', kind: 'anchor', label: 'Phase Receiver B', x: 0, z: -4.1, radius: 1.05 },
      { id: 'l5-recv-c', kind: 'anchor', label: 'Phase Receiver C', x: 4.5, z: -0.4, radius: 1.05 },
    ],
    fogColor: '#191d1f',
    bgColor: '#101416',
    fogNear: 11,
    fogFar: 32,
  },

  // ---------------------------------------------------------------------------
  // LEVEL 6 — THE FAMILIAR PLACE: The Table of Three (15×16m, Echo A/B/C)
  // ---------------------------------------------------------------------------
  6: {
    id: 6,
    surface: 'wood',
    surfaceZones: [
      { id: 'l6-zone-living', surface: 'carpet', minX: -7.0, maxX: -0.8, minZ: -0.7, maxZ: 7.5 },
      { id: 'l6-zone-kitchen', surface: 'tile', minX: 1.5, maxX: 7.0, minZ: 1.0, maxZ: 7.5 },
    ],
    spawn: { x: 0, z: 6.2, yaw: 0 },
    bounds: {
      minX: -7.0,
      maxX: 7.0,
      minZ: -7.5,
      maxZ: 7.5,
      corridorMinZ: -10.4,
      corridorHalfWidth: 1.15,
    },
    platforms: [],
    colliders: [
      // Wide-opening drywall dividers separating the 4 apartment rooms + central hall
      { id: 'l6-part-w', x: -4.5, z: -0.9, w: 5.0, d: 0.34, h: 3.6 },
      { id: 'l6-part-e', x: 4.5, z: 0.85, w: 5.0, d: 0.34, h: 3.6 },
      // Central hallway mirror (walkable on both sides!)
      { id: 'l6-hall-mirror', x: 0, z: -5.8, w: 1.0, d: 0.18, h: 1.9 },
      // Living room (SW)
      { id: 'l6-sofa', x: -3.4, z: 3.1, w: 2.1, d: 0.90, h: 0.88 },
      { id: 'l6-coffee', x: -3.4, z: 1.65, w: 1.1, d: 0.60, h: 0.48 },
      { id: 'l6-books', x: -6.55, z: 2.8, w: 0.44, d: 1.18, h: 1.96 },
      // Bedroom (NW) — gap X: -7.0..-5.73 (1.27m) gives clean access to l6-curtain [-6.4, -4.0]
      { id: 'l6-bed', x: -4.85, z: -4.85, w: 1.76, d: 2.12, h: 0.96 },
      // Dining room (NE)
      { id: 'l6-dining', x: 3.45, z: -2.65, w: 1.80, d: 0.98, h: 0.8 },
      { id: 'l6-dchair-1', x: 2.75, z: -3.55, w: 0.50, d: 0.50, h: 0.88 },
      { id: 'l6-dchair-2', x: 4.15, z: -1.75, w: 0.50, d: 0.50, h: 0.88 },
      // Kitchen (SE)
      { id: 'l6-kitchen', x: 6.2, z: 3.65, w: 0.72, d: 2.0, h: 0.95 },
    ],
    sealedDoor: { id: 'l6-exit-door', x: 0, z: -7.75, w: 2.65, d: 0.48, h: 3.55 },
    exitZ: -8.4,
    echoSlots: ['A', 'B', 'C'],
    interactables: [
      {
        id: 'l6-curtain',
        kind: 'curtain',
        label: 'Bedroom Curtain Cord',
        x: -6.4,
        y: 1.45,
        z: -4.0,
        radius: 1.9,
        recordable: true,
        echoSlot: 'A',
      },
      {
        id: 'l6-lamp',
        kind: 'lamp',
        label: 'Living Room Floor Lamp',
        x: -6.0,
        y: 1.35,
        z: 4.7,
        radius: 1.9,
        recordable: true,
        echoSlot: 'B',
      },
      {
        id: 'l6-timer',
        kind: 'timer',
        label: 'Kitchen Analog Timer',
        x: 5.6,
        y: 1.05,
        z: 3.6,
        radius: 1.9,
        recordable: true,
        echoSlot: 'C',
      },
      {
        id: 'l6-photo-board',
        kind: 'photo-board',
        label: 'Dining Table Photo Board',
        x: 3.45,
        y: 0.9,
        z: -2.65,
        radius: 2.1,
      },
    ],
    checkpoints: [
      {
        id: 'l6-cp-memories',
        label: 'Three Memories Synchronized',
        x: 0,
        z: 0.5,
        yaw: 0,
        requiredStage: 'memories',
      },
      {
        id: 'l6-cp-photo',
        label: 'Photograph Reassembled',
        x: 0,
        z: -4.2,
        yaw: 0,
        requiredStage: 'photo',
      },
    ],
    mechanisms: [
      { id: 'l6-curtain', kind: 'anchor', label: 'Bedroom Curtain Cord', x: -6.4, z: -4.0, radius: 1.9 },
      { id: 'l6-lamp', kind: 'anchor', label: 'Living Room Floor Lamp', x: -6.0, z: 4.7, radius: 1.9 },
      { id: 'l6-timer', kind: 'anchor', label: 'Kitchen Analog Timer', x: 5.6, z: 3.6, radius: 1.9 },
    ],
    fogColor: '#231e18',
    bgColor: '#16120e',
    fogNear: 12,
    fogFar: 32,
  },

  // ---------------------------------------------------------------------------
  // LEVEL 7 — THE OBSERVATION WING: Rooms Out of Order (22×20m, dynamic walls)
  // ---------------------------------------------------------------------------
  7: {
    id: 7,
    surface: 'tile',
    spawn: { x: 0, z: 8.5, yaw: 0 },
    bounds: {
      minX: -10.5,
      maxX: 10.5,
      minZ: -9.5,
      maxZ: 9.5,
      corridorMinZ: -12.4,
      corridorHalfWidth: 1.2,
    },
    platforms: [],
    colliders: [
      // South divider walls separating Gallery from West/East Exam while keeping wide 2.3m doorways
      // so West release [-8.8, 1.5] and East release [8.8, 1.5] are reachable from spawn!
      { id: 'l7-wall-sw-out', x: -9.5, z: 3.8, w: 2.0, d: 0.36, h: 3.4 },
      { id: 'l7-wall-sw-in', x: -5.0, z: 3.8, w: 2.4, d: 0.36, h: 3.4 },
      { id: 'l7-wall-se-in', x: 5.0, z: 3.8, w: 2.4, d: 0.36, h: 3.4 },
      { id: 'l7-wall-se-out', x: 9.5, z: 3.8, w: 2.0, d: 0.36, h: 3.4 },
      // North divider walls separating North Control from West/East Exam
      { id: 'l7-wall-nw', x: -7.15, z: -3.8, w: 6.7, d: 0.36, h: 3.4 },
      { id: 'l7-wall-ne', x: 7.15, z: -3.8, w: 6.7, d: 0.36, h: 3.4 },
      // Console & release pedestals (dynamic partitions come from getLevel7PartitionColliders!)
      pedestal('l7-console', 0, 0, 0.56, 1.18),
      pedestal('l7-map-console', 0, -6.2, 0.52, 1.18),
      pedestal('l7-final-lock', 0, -8.1, 0.46, 1.22),
      pedestal('l7-west-release', -8.8, 1.5, 0.42, 1.18),
      pedestal('l7-east-release', 8.8, 1.5, 0.42, 1.18),
    ],
    sealedDoor: { id: 'l7-exit-door', x: 0, z: -9.75, w: 2.65, d: 0.48, h: 3.55 },
    exitZ: -10.4,
    echoSlots: ['A', 'B', 'C'],
    partitions: [...LEVEL7_PARTITIONS],
    interactables: [
      {
        id: 'l7-west-release',
        kind: 'release',
        label: 'West Wing Release',
        x: -8.8,
        y: 1.18,
        z: 1.5,
        radius: 1.85,
        holdDuration: 1.2,
        recordable: true,
        echoSlot: 'A',
      },
      {
        id: 'l7-east-release',
        kind: 'release',
        label: 'East Wing Release',
        x: 8.8,
        y: 1.18,
        z: 1.5,
        radius: 1.85,
        holdDuration: 1.2,
        recordable: true,
        echoSlot: 'B',
      },
      {
        id: 'l7-console',
        kind: 'partition-console',
        label: 'Central Partition Console',
        x: 0,
        y: 1.18,
        z: 0,
        radius: 2.0,
      },
      {
        id: 'l7-map-console',
        kind: 'map-console',
        label: 'North Control Map Console',
        x: 0,
        y: 1.18,
        z: -6.2,
        radius: 1.95,
      },
      {
        id: 'l7-final-lock',
        kind: 'final-lock',
        label: 'Observation Wing Final Lock',
        x: 0,
        y: 1.22,
        z: -8.1,
        radius: 1.95,
      },
    ],
    checkpoints: [
      {
        id: 'l7-cp-releases',
        label: 'Wing Releases Held',
        x: 0,
        z: 5.8,
        yaw: 0,
        requiredStage: 'releases',
      },
      {
        id: 'l7-cp-aligned',
        label: 'Wing Path Aligned',
        x: -2.2,
        z: -5.4,
        yaw: 0,
        requiredStage: 'aligned',
      },
    ],
    mechanisms: [
      { id: 'l7-west-release', kind: 'switch', label: 'West Wing Release', x: -8.8, z: 1.5, radius: 1.85 },
      { id: 'l7-east-release', kind: 'switch', label: 'East Wing Release', x: 8.8, z: 1.5, radius: 1.85 },
      { id: 'l7-final-lock', kind: 'switch', label: 'Final Wing Lock', x: 0, z: -8.1, radius: 1.95 },
    ],
    fogColor: '#151b22',
    bgColor: '#0c1116',
    fogNear: 12,
    fogFar: 38,
  },

  // ---------------------------------------------------------------------------
  // LEVEL 8 — WARD 04: Together Again (Exact return to Level 1 + visitor chair)
  // ---------------------------------------------------------------------------
  8: {
    id: 8,
    surface: 'tile',
    spawn: { ...WARD04_POS.spawn },
    bounds: { ...WARD04_POS.bounds },
    platforms: [],
    colliders: [
      ...WARD04_BLOCKS,
      VISITOR_CHAIR_COLLIDER,
    ],
    sealedDoor: { ...WARD04_POS.sealedDoor },
    exitZ: WARD04_POS.exitZ,
    echoSlots: ['A', 'B', 'C'],
    interactables: [
      {
        id: 'l8-monitor',
        kind: 'monitor',
        label: 'Patient Monitor Pulse',
        x: WARD04_POS.monitor.x,
        y: 1.25,
        z: WARD04_POS.monitor.z,
        radius: 1.9,
        recordable: true,
        echoSlot: 'A',
      },
      {
        id: 'l8-curtain',
        kind: 'curtain',
        label: 'Window Privacy Curtain',
        x: -6.4,
        y: 1.5,
        z: 2.2,
        radius: 2.0,
        recordable: true,
        echoSlot: 'B',
      },
      {
        id: 'l8-chair',
        kind: 'chair-sit',
        label: 'Visitor Chair Beside Bed',
        x: VISITOR_CHAIR_POS.x,
        y: 0.85,
        z: VISITOR_CHAIR_POS.z,
        radius: 1.7,
        recordable: true,
        echoSlot: 'C',
      },
      {
        id: 'l8-bedside-final',
        kind: 'finale-control',
        label: 'Bedside Hand Control',
        x: -1.5,
        y: 1.0,
        z: 4.7,
        radius: 1.85,
      },
    ],
    checkpoints: [
      {
        id: 'l8-cp-monitor',
        label: 'Monitor & Curtain Echoed',
        x: 0,
        z: 2.2,
        yaw: 0,
        requiredStage: 'monitor',
      },
      {
        id: 'l8-cp-sync',
        label: 'Three Memories Together',
        x: -0.2,
        z: 3.1,
        yaw: 0,
        requiredStage: 'sync',
      },
    ],
    mechanisms: [
      { id: 'l8-monitor', kind: 'anchor', label: 'Patient Monitor', x: WARD04_POS.monitor.x, z: WARD04_POS.monitor.z, radius: 1.9 },
      { id: 'l8-curtain', kind: 'anchor', label: 'Privacy Curtain', x: -6.4, z: 2.2, radius: 2.0 },
      { id: 'l8-chair', kind: 'anchor', label: 'Visitor Chair', x: VISITOR_CHAIR_POS.x, z: VISITOR_CHAIR_POS.z, radius: 1.7 },
    ],
    fogColor: '#141e25',
    bgColor: '#0d1419',
    fogNear: 11,
    fogFar: 32,
  },
}
