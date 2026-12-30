import * as THREE from 'three'
import type { ChapterId, EchoTrackId } from '../data/types'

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

export type TrackTint = {
  hex: string
  strength: number
  collarHex: string
  label: string
}

/**
 * Subtle warm/cool fabric differentiation for tracks A, B, and C.
 * Keeps every Echo looking like a grounded human in real clothing
 * (slate, linen, sage) — never cartoon neon ghosts.
 */
export const TRACK_TINTS: Record<EchoTrackId, TrackTint> = {
  A: {
    hex: '#b3c0c8',
    strength: 0.14,
    collarHex: '#7d9aab',
    label: 'Cool slate',
  },
  B: {
    hex: '#cfc3ae',
    strength: 0.16,
    collarHex: '#b3986d',
    label: 'Warm linen',
  },
  C: {
    hex: '#b0c0b5',
    strength: 0.15,
    collarHex: '#72947f',
    label: 'Muted sage',
  },
}

/**
 * Progressive visual aging across Chapters 01–08:
 * Strictly monotonic height reduction from the adult protagonist
 * (`echo-character.glb`, 1.805m, Ch 1–4) down into the younger brother
 * (`younger-brother.glb`, 1.434m, Ch 5–8):
 *   Ch1: 1.805m -> Ch2: 1.733m -> Ch3: 1.661m -> Ch4: 1.588m
 *   Ch5: 1.549m -> Ch6: 1.506m -> Ch7: 1.463m -> Ch8: 1.434m
 */
export const ECHO_AGE_PROFILES: Record<ChapterId, EchoAgeProfile> = {
  1: {
    modelFile: 'models/characters/echo-character.glb',
    bodyScale: 1.00,
    headScale: 1.00,
    opacity: 0.94,
    tintHex: '#9ba6ad',
    tintStrength: 0.08,
    roughnessBoost: 0.04,
    label: 'Identical echo',
  },
  2: {
    modelFile: 'models/characters/echo-character.glb',
    bodyScale: 0.96,
    headScale: 1.00,
    opacity: 0.93,
    tintHex: '#a6b0b5',
    tintStrength: 0.09,
    roughnessBoost: 0.03,
    label: 'Slightly younger',
  },
  3: {
    modelFile: 'models/characters/echo-character.glb',
    bodyScale: 0.92,
    headScale: 1.00,
    opacity: 0.92,
    tintHex: '#b2babd',
    tintStrength: 0.10,
    roughnessBoost: 0.02,
    label: 'Lighter build',
  },
  4: {
    modelFile: 'models/characters/echo-character.glb',
    bodyScale: 0.88,
    headScale: 1.00,
    opacity: 0.91,
    tintHex: '#bdc2c0',
    tintStrength: 0.10,
    roughnessBoost: 0.01,
    label: 'Faded echo',
  },
  5: {
    modelFile: 'models/characters/younger-brother.glb',
    bodyScale: 1.08,
    headScale: 1.00,
    opacity: 0.91,
    tintHex: '#c8ccca',
    tintStrength: 0.09,
    roughnessBoost: 0.00,
    label: 'Youthful silhouette',
  },
  6: {
    modelFile: 'models/characters/younger-brother.glb',
    bodyScale: 1.05,
    headScale: 1.00,
    opacity: 0.90,
    tintHex: '#d4d3ca',
    tintStrength: 0.07,
    roughnessBoost: -0.02,
    label: 'Remembered youth',
  },
  7: {
    modelFile: 'models/characters/younger-brother.glb',
    bodyScale: 1.02,
    headScale: 1.00,
    opacity: 0.89,
    tintHex: '#dcd8ce',
    tintStrength: 0.05,
    roughnessBoost: -0.03,
    label: 'Nearer self',
  },
  8: {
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

const _tmpTint = new THREE.Color()
const _tmpPhaseColor = new THREE.Color('#cad5dc')
const _tmpPhaseEmissive = new THREE.Color('#2c3d47')

/**
 * Updates a cloned Echo PBR material in place with zero allocations.
 *
 * Uses Three.js native stochastic `alphaHash` whenever `opacity < 0.99` so
 * skinned body parts (torso, arms, legs, head) NEVER depth-fight or disappear,
 * NEVER combining `transparent: true` with `depthWrite: true`.
 */
export function applyEchoMaterialState(
  mat: THREE.Material,
  opacity: number,
  tintHex = '#b2bec4',
  tintStrength = 0.14,
  phaseBlend = 0,
  roughnessBoost = 0,
): void {
  const sm = mat as THREE.MeshStandardMaterial
  const clampedOpacity = Math.max(0.12, Math.min(1.0, opacity))
  const clampedPhase = Math.max(0.0, Math.min(1.0, phaseBlend))
  const isOpaque = clampedOpacity >= 0.99

  const nextTransparent = false
  const nextAlphaHash = !isOpaque
  const modeChanged =
    sm.transparent !== nextTransparent ||
    sm.alphaHash !== nextAlphaHash ||
    sm.depthWrite !== true ||
    sm.depthTest !== true ||
    sm.side !== THREE.FrontSide

  sm.transparent = nextTransparent
  sm.alphaHash = nextAlphaHash
  sm.opacity = clampedOpacity
  sm.depthWrite = true
  sm.depthTest = true
  sm.side = THREE.FrontSide

  if (sm.color) {
    let baseColor = sm.userData.__echoBaseColor as THREE.Color | undefined
    if (!baseColor) {
      baseColor = sm.color.clone()
      sm.userData.__echoBaseColor = baseColor
    }
    sm.color.copy(baseColor)
    if (tintStrength > 0) {
      _tmpTint.set(tintHex)
      sm.color.lerp(_tmpTint, Math.max(0, Math.min(1, tintStrength)))
    }
    if (clampedPhase > 0) {
      sm.color.lerp(_tmpPhaseColor, clampedPhase * 0.18)
    }
  }

  if (typeof sm.roughness === 'number') {
    if (typeof sm.userData.__echoBaseRoughness !== 'number') {
      sm.userData.__echoBaseRoughness = sm.roughness
    }
    const baseRoughness = sm.userData.__echoBaseRoughness as number
    sm.roughness = Math.max(0.08, Math.min(1.0, baseRoughness + roughnessBoost + clampedPhase * 0.08))
  }

  if (sm.emissive) {
    if (clampedPhase > 0.005) {
      sm.emissive.copy(_tmpPhaseEmissive)
      sm.emissiveIntensity = clampedPhase * 0.06
    } else {
      sm.emissive.setRGB(0, 0, 0)
      sm.emissiveIntensity = 0
    }
  }

  if (modeChanged || !sm.userData.__echoInitialized) {
    sm.userData.__echoInitialized = true
    sm.needsUpdate = true
  }
}

/**
 * Realistic solid / alpha-hashed human PBR material clone for an Echo (NO blue ghost!).
 * Preserves full skeletal skinning, skin/fabric/hair textures, normal maps,
 * and shadow casting while avoiding transparent skinned depth-sorting artifacts.
 */
export function createEchoMaterial(
  source: THREE.Material,
  _sharedTime?: { value: number },
  opacity = 0.94,
  tintHex = '#b2bec4',
  tintStrength = 0.14,
  roughnessBoost = 0,
): THREE.MeshStandardMaterial {
  const mat = source.clone() as THREE.MeshStandardMaterial
  if (mat.color) {
    mat.userData.__echoBaseColor = mat.color.clone()
  }
  if (typeof mat.roughness === 'number') {
    mat.userData.__echoBaseRoughness = mat.roughness
  }
  applyEchoMaterialState(mat, opacity, tintHex, tintStrength, 0, roughnessBoost)
  return mat
}
