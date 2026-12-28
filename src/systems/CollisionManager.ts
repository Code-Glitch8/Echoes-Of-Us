import type { Collider, Platform, RoomBounds } from '../data/types'

export const PLAYER_RADIUS = 0.29

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export function overlapsAABB(
  x: number,
  z: number,
  bx: number,
  bz: number,
  w: number,
  d: number,
  radius = PLAYER_RADIUS,
): boolean {
  return (
    x + radius > bx - w * 0.5 &&
    x - radius < bx + w * 0.5 &&
    z + radius > bz - d * 0.5 &&
    z - radius < bz + d * 0.5
  )
}

export function resolveHorizontalMove(
  oldX: number,
  oldZ: number,
  dx: number,
  dz: number,
  feetY: number,
  bounds: RoomBounds,
  colliders: Collider[],
  platforms: Platform[],
  doorOpen: boolean,
): { x: number; z: number } {
  const blockedAt = (x: number, z: number) =>
    colliders.some((o) => feetY < o.h - 0.02 && feetY > -0.1 && overlapsAABB(x, z, o.x, o.z, o.w, o.d))

  const blockedPlatformAt = (x: number, z: number) =>
    platforms.some(
      (p) =>
        feetY < p.top - 0.02 &&
        feetY > -0.1 &&
        overlapsAABB(x, z, p.x, p.z, p.w, p.d),
    )

  const corrHalf = bounds.corridorHalfWidth ?? 1.05
  const inCorridorX = Math.abs(oldX) < corrHalf
  const zMin = doorOpen && bounds.corridorMinZ !== undefined && (inCorridorX || oldZ < bounds.minZ)
    ? bounds.corridorMinZ
    : bounds.minZ
  const xMin = oldZ < bounds.minZ - 0.12 ? -corrHalf : bounds.minX
  const xMax = oldZ < bounds.minZ - 0.12 ? corrHalf : bounds.maxX

  // Independent X and Z resolution so players slide smoothly along walls and furniture
  let nx = clamp(oldX + dx, xMin, xMax)
  if (blockedAt(nx, oldZ) || blockedPlatformAt(nx, oldZ)) nx = oldX

  let nz = clamp(oldZ + dz, zMin, bounds.maxZ)
  if (blockedAt(nx, nz) || blockedPlatformAt(nx, nz)) nz = oldZ

  return { x: nx, z: nz }
}

export function resolveFloorHeight(
  x: number,
  z: number,
  previousFeetY: number,
  vy: number,
  colliders: Collider[],
  platforms: Platform[],
): number {
  let floor = 0
  if (vy <= 0) {
    for (const p of platforms) {
      if (overlapsAABB(x, z, p.x, p.z, p.w, p.d) && previousFeetY >= p.top - 0.08) {
        floor = Math.max(floor, p.top)
      }
    }
    for (const o of colliders) {
      if (overlapsAABB(x, z, o.x, o.z, o.w, o.d) && previousFeetY >= o.h - 0.08) {
        floor = Math.max(floor, o.h)
      }
    }
  }
  return floor
}
