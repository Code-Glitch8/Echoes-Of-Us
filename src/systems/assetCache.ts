import { createContext } from 'react'
import { useGLTF } from '@react-three/drei'
import type * as THREE from 'three'
import { assetUrl } from '../wardData'

export const ChapterIdContext = createContext<number>(1)

/**
 * Tracks chapter GLB URLs for diagnostics and preloads core shared rigs.
 *
 * IMPORTANT: We intentionally do NOT call `.dispose()` on `useGLTF`-cached
 * geometries, materials, or textures during chapter transitions. Doing so
 * caused returning chapters (especially Ch 04, Ch 05, and Ch 06's return to
 * Ward 04) to bind disposed GPU handles and render invisible beds, ledges,
 * and props.
 */
const registeredUrls = new Set<string>()

export function registerChapterAsset(_chapter: number, url: string, _scene?: THREE.Object3D) {
  registeredUrls.add(url)
}

export function releaseChapterAssets(_oldChapter: number, _activeChapter: number) {
  // No-op for GPU geometry/texture disposal so shared & revisited GLBs always stay valid.
  // Three.js renderer.renderLists.dispose() (called in App.tsx) safely frees frame lists.
}

export function preloadCoreCharacters() {
  for (const url of [
    assetUrl('models/characters/player-character.glb'),
    assetUrl('models/characters/echo-character.glb'),
    assetUrl('models/characters/younger-brother.glb'),
    assetUrl('models/characters/player-fp-arms.glb'),
    assetUrl('models/puzzle/sealed-door.glb'),
    assetUrl('models/puzzle/door-control-panel.glb'),
  ]) {
    useGLTF.preload(url)
  }
}
