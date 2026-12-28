export type Pose = {
  t: number
  x: number
  y: number
  feetY?: number
  z: number
  yaw: number
  pitch: number
  crouching?: boolean
  interacting?: boolean
}

export type Run = Pose[]

export type Collider = {
  id: string
  x: number
  z: number
  w: number
  d: number
  h: number
}

export const ROOM_BOUNDS = {
  minX: -6.05,
  maxX: 6.05,
  minZ: -6.95,
  maxZ: 6.95,
  corridorMinZ: -10.5,
  corridorHalfWidth: 1.05,
}

export const LEDGE = {
  x: 0,
  z: -4.45,
  w: 4.2,
  d: 3.1,
  top: 2.15,
}

export const PRESSURE_PLATE = {
  x: -2.35,
  z: -2.15,
  radius: 0.78,
}

export const MONITOR_INTERACT = {
  x: 2.05,
  z: 5.65,
  radius: 2.15,
}

export const SEALED_DOOR: Collider = {
  id: 'sealed-door',
  x: 0,
  z: -7.2,
  w: 2.65,
  d: 0.48,
  h: 3.55,
}

// Box colliders matched directly against asset_audit.json world dimensions & rotations
export const BLOCKS: Collider[] = [
  // Major furniture (verified footprints)
  { id: 'hospital-bed', x: 0, z: 5.45, w: 2.34, d: 1.12, h: 1.18 },
  { id: 'patient-monitor', x: 2.05, z: 5.65, w: 0.96, d: 1.12, h: 1.10 },
  { id: 'privacy-screen', x: 3.75, z: 2.75, w: 0.72, d: 1.72, h: 1.90 },
  { id: 'bedside-cabinet', x: -5.55, z: -3.55, w: 0.74, d: 1.38, h: 1.15 },
  { id: 'waiting-room-chairs', x: 5.55, z: 0.35, w: 0.62, d: 2.14, h: 0.84 },
  { id: 'wheelchair', x: 4.75, z: -5.65, w: 0.92, d: 0.96, h: 1.02 },
  { id: 'crash-cart', x: -5.45, z: 4.55, w: 0.62, d: 0.98, h: 1.30 },
  { id: 'mobility-walker', x: -4.85, z: 1.35, w: 0.74, d: 0.84, h: 1.04 },
  { id: 'iv-stand', x: -1.55, z: 5.25, w: 0.56, d: 0.56, h: 1.95 },
  // New furniture & solid props
  { id: 'side-table', x: 1.95, z: 3.85, w: 0.84, d: 0.62, h: 0.88 },
  { id: 'storage-cabinet', x: -5.82, z: 2.75, w: 0.56, d: 1.08, h: 1.92 },
  { id: 'shelf-unit', x: 5.25, z: -6.82, w: 1.22, d: 0.52, h: 1.88 },
  { id: 'waste-bin-south', x: -4.45, z: 5.85, w: 0.38, d: 0.42, h: 0.55 },
  { id: 'waste-bin-north', x: -4.55, z: -3.85, w: 0.38, d: 0.42, h: 0.55 },
  { id: 'supply-boxes', x: 4.18, z: -6.82, w: 0.46, d: 0.38, h: 0.44 },
  { id: 'fire-extinguisher', x: -5.52, z: -6.62, w: 0.32, d: 0.32, h: 0.65 },
]

export const assetUrl = (relPath: string) =>
  `${import.meta.env.BASE_URL}assets/${relPath.replace(/^\/+/, '')}`
