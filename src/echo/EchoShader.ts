import * as THREE from 'three'

export type EchoAgeProfile = {
  modelFile: 'models/characters/echo-character.glb' | 'models/characters/younger-brother.glb'
  bodyScale: number
  headScale: number
  opacity: number
  tintHex: string
  tintStrength: number
  roughnessBoost: number
  label: string
}

/**
 * Progressive visual aging across Chapters 01–06:
 * Starts nearly indistinguishable from the solid protagonist (real shadows,
 * real clothing & skin PBR) and subtly shifts younger, slightly smaller,
 * and warmer every chapter until Chapter 06 reveals his younger brother.
 */
export const ECHO_AGE_PROFILES: Record<1 | 2 | 3 | 4 | 5 | 6, EchoAgeProfile> = {
  1: {
    modelFile: 'models/characters/echo-character.glb',
    bodyScale: 1.00,
    headScale: 1.00,
    opacity: 0.94,
    tintHex: '#9ba6ad',
    tintStrength: 0.10,
    roughnessBoost: 0.04,
    label: 'Identical echo',
  },
  2: {
    modelFile: 'models/characters/echo-character.glb',
    bodyScale: 0.95,
    headScale: 1.00,
    opacity: 0.93,
    tintHex: '#abb5ba',
    tintStrength: 0.12,
    roughnessBoost: 0.02,
    label: 'Slightly younger',
  },
  3: {
    modelFile: 'models/characters/echo-character.glb',
    bodyScale: 0.90,
    headScale: 1.00,
    opacity: 0.92,
    tintHex: '#bac2bf',
    tintStrength: 0.14,
    roughnessBoost: 0.0,
    label: 'Younger build',
  },
  4: {
    modelFile: 'models/characters/younger-brother.glb',
    bodyScale: 1.09,
    headScale: 1.00,
    opacity: 0.91,
    tintHex: '#c8cfcf',
    tintStrength: 0.10,
    roughnessBoost: -0.02,
    label: 'Youthful silhouette',
  },
  5: {
    modelFile: 'models/characters/younger-brother.glb',
    bodyScale: 1.05,
    headScale: 1.00,
    opacity: 0.90,
    tintHex: '#d8d6cc',
    tintStrength: 0.08,
    roughnessBoost: -0.03,
    label: 'Teen memory',
  },
  6: {
    modelFile: 'models/characters/younger-brother.glb',
    bodyScale: 1.00,
    headScale: 1.00,
    opacity: 0.88,
    tintHex: '#e2dfd5',
    tintStrength: 0.04,
    roughnessBoost: -0.04,
    label: 'Younger brother',
  },
}

/**
 * Realistic solid/near-solid human PBR material clone for the Echo (NO blue ghost!).
 * Preserves full skeletal skinning, skin/fabric/hair textures, normal maps,
 * and shadow casting while allowing subtle opacity/warmth transitions.
 */
export function createEchoMaterial(
  source: THREE.Material,
  _sharedTime?: { value: number },
  opacity = 0.94,
  tintHex = '#b2bec4',
  tintStrength = 0.14,
): THREE.MeshStandardMaterial {
  const mat = source.clone() as THREE.MeshStandardMaterial
  const clamped = Math.max(0.12, Math.min(1.0, opacity))
  mat.transparent = clamped < 0.995
  mat.opacity = clamped
  mat.depthWrite = true
  mat.side = THREE.FrontSide

  if (mat.color && tintStrength > 0) {
    mat.color.lerp(new THREE.Color(tintHex), tintStrength)
  }
  if (mat.emissive) {
    mat.emissive.set('#000000')
    mat.emissiveIntensity = 0
  }
  mat.needsUpdate = true
  return mat
}
