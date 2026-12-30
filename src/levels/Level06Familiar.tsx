import { GLBAsset, TexturedSlab } from './ChapterProps'
import {
  HallwayMirror,
  MemoryCurtainCord,
  MemoryKitchenTimer,
  MemoryLampSwitch,
  PhotoAlignmentBoard,
} from '../gameplay/LevelMechanisms'
import { SealedDoor } from '../gameplay/PuzzleSystem'
import { DustMotes } from '../effects/DustMotes'
import { CHAPTER_CONFIGS } from '../data/chapters'
import { isL6MemoriesSolved, isL6PhotoSolved } from '../gameplay/puzzleRules'
import type { Level6State } from '../gameplay/levelState'

export type Level06FamiliarProps = {
  state: Level6State
  solved: boolean
  glitchEnvFlip?: boolean
  timerRunning?: boolean
  timerProgress?: number
}

export function Level06Familiar({
  state,
  solved,
  glitchEnvFlip = false,
  timerRunning = false,
  timerProgress,
}: Level06FamiliarProps) {
  const cfg = CHAPTER_CONFIGS[6]
  const memoriesSynced =
    state.memoriesSynced ||
    isL6MemoriesSolved({
      curtainOpen: state.curtainOpen,
      lampOn: state.lampOn,
      timerRung: state.timerRung,
    }) ||
    solved
  const curtainOpen = state.curtainOpen || memoriesSynced
  const lampOn = state.lampOn || memoriesSynced
  const timerRung = state.timerRung || memoriesSynced
  const photoAligned = isL6PhotoSolved(state.photoSlides, state.photoRotations) || solved

  const matchedFragments = [0, 1, 2].filter(
    (idx) => state.photoSlides[idx] === idx && state.photoRotations[idx] === 0,
  ).length
  const foundMemories =
    (state.curtainOpen ? 1 : 0) +
    (state.lampOn ? 1 : 0) +
    (state.timerRung ? 1 : 0)
  const foundCount = solved ? 3 : Math.max(matchedFragments, foundMemories)
  const effectiveTimerProgress = timerProgress ?? (timerRung ? 1 : 0)

  const bgCol = glitchEnvFlip ? '#111619' : cfg.bgColor
  const fogCol = glitchEnvFlip ? '#182024' : cfg.fogColor
  const wallTint = glitchEnvFlip ? '#8c999d' : '#d8ccb8'
  const lampCol = glitchEnvFlip ? '#a8cbd8' : '#ffd194'

  return (
    <>
      <color attach="background" args={[bgCol]} />
      <fog attach="fog" args={[fogCol, cfg.fogNear, cfg.fogFar]} />

      {/* Warm apartment lighting */}
      <ambientLight intensity={glitchEnvFlip ? 0.28 : 0.38} color={glitchEnvFlip ? '#b6c4c8' : '#e4d5bc'} />
      <hemisphereLight args={[glitchEnvFlip ? '#c0cdd2' : '#f2e0c0', '#382e24', 0.50]} />
      <directionalLight
        position={[-3.2, 7.6, 4.0]}
        intensity={curtainOpen ? 1.15 : 0.78}
        color={lampCol}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />

      {/* Room-by-room warm evening lamps */}
      <pointLight
        position={[-6.0, 2.2, 4.7]}
        intensity={lampOn ? 14 : 4.2}
        distance={12}
        decay={2}
        color={lampCol}
      />
      <pointLight
        position={[-6.0, 2.4, -4.0]}
        intensity={curtainOpen ? 13 : 4.8}
        distance={11}
        decay={2}
        color={curtainOpen ? '#ffe8b8' : lampCol}
      />
      <pointLight position={[3.45, 2.65, -2.65]} intensity={photoAligned ? 14 : 10} distance={13} decay={2} color={lampCol} />
      <pointLight position={[5.6, 2.35, 3.6]} intensity={timerRung ? 10.5 : 7.5} distance={10} decay={2} color="#ffdfb0" />
      <pointLight position={[0, 2.5, -5.2]} intensity={lampOn ? 7.8 : 4.0} distance={9} decay={2} color="#ffda9e" />
      <pointLight position={[0, 3.0, -9.2]} intensity={solved ? 11 : 4.6} distance={10} decay={2} color="#ffe0ad" />

      {/* Warm oak floor slab spanning X: -7..7, Z: -7.5..7.5 */}
      <TexturedSlab texDir="wood_oak_floor" size={[14.8, 0.16, 15.8]} position={[0, -0.08, 0]} repeat={[5, 5]} />
      <TexturedSlab texDir="wood_oak_floor" size={[3.6, 0.16, 4.4]} position={[0, -0.09, -9.4]} repeat={[2, 2]} />

      {/* Subtle tactile floor zone inlays matching CHAPTER_CONFIGS[6].surfaceZones */}
      <TexturedSlab texDir="carpet_corridor" size={[6.0, 0.016, 8.0]} position={[-3.9, 0.008, 3.4]} repeat={[3, 4]} colorTint={glitchEnvFlip ? '#8a9599' : '#c8b89f'} />
      <TexturedSlab texDir="floor_ceramic_tile" size={[5.4, 0.018, 6.4]} position={[4.25, 0.009, 4.2]} repeat={[3, 3]} colorTint={glitchEnvFlip ? '#9aa5a9' : '#e0d3be'} />

      {/* Apartment ceiling */}
      <mesh position={[0, 4.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14.8, 15.8]} />
        <meshStandardMaterial color={glitchEnvFlip ? '#96a0a2' : '#d2c7b6'} roughness={0.88} />
      </mesh>

      {/* Outer faded striped wallpaper walls */}
      <TexturedSlab texDir="wallpaper_warm_faded" size={[14.6, 4.3, 0.28]} position={[0, 2.15, 7.64]} repeat={[5, 1.5]} colorTint={wallTint} />
      <TexturedSlab texDir="wallpaper_warm_faded" size={[0.28, 4.3, 15.4]} position={[-7.14, 2.15, 0]} repeat={[5, 1.5]} colorTint={wallTint} />
      <TexturedSlab texDir="wallpaper_warm_faded" size={[0.28, 4.3, 15.4]} position={[7.14, 2.15, 0]} repeat={[5, 1.5]} colorTint={wallTint} />
      <TexturedSlab texDir="wallpaper_warm_faded" size={[5.85, 4.3, 0.28]} position={[-4.22, 2.15, -7.64]} repeat={[2.2, 1.5]} colorTint={wallTint} />
      <TexturedSlab texDir="wallpaper_warm_faded" size={[5.85, 4.3, 0.28]} position={[4.22, 2.15, -7.64]} repeat={[2.2, 1.5]} colorTint={wallTint} />
      <TexturedSlab texDir="wallpaper_warm_faded" size={[3.2, 1.0, 0.28]} position={[0, 3.85, -7.64]} repeat={[1.2, 0.4]} colorTint={wallTint} />

      {/* Wide walkable room partitions matching CHAPTER_CONFIGS[6].colliders verbatim */}
      <TexturedSlab texDir="wallpaper_warm_faded" size={[5.0, 3.6, 0.34]} position={[-4.5, 1.8, -0.9]} repeat={[2, 1.3]} colorTint={wallTint} />
      <mesh position={[-2.0, 1.8, -0.9]} castShadow receiveShadow>
        <boxGeometry args={[0.08, 3.62, 0.38]} />
        <meshStandardMaterial color="#594330" roughness={0.62} />
      </mesh>
      <TexturedSlab texDir="wallpaper_warm_faded" size={[5.0, 3.6, 0.34]} position={[4.5, 1.8, 0.85]} repeat={[2, 1.3]} colorTint={wallTint} />
      <mesh position={[2.0, 1.8, 0.85]} castShadow receiveShadow>
        <boxGeometry args={[0.08, 3.62, 0.38]} />
        <meshStandardMaterial color="#594330" roughness={0.62} />
      </mesh>

      {/* --- Living Room (SW) --- */}
      <GLBAsset label="woven rug" file="domestic/woven-rug.glb" position={[-3.4, 0.022, 2.35]} polygonOffset />
      <GLBAsset label="sofa" file="domestic/sofa.glb" position={[-3.4, 0, 3.1]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="coffee table" file="domestic/coffee-table.glb" position={[-3.4, 0, 1.65]} />
      <GLBAsset label="personal belongings" file="medical/personal-belongings.glb" position={[-3.35, 0.46, 1.65]} scale={0.62} />
      <GLBAsset label="bookshelf" file="domestic/bookshelf.glb" position={[-6.55, 0, 2.8]} rotation={[0, Math.PI / 2, 0]} />
      <MemoryLampSwitch
        position={[-6.0, 0, 4.7]}
        lit={lampOn}
        label="FLOOR LAMP"
      />

      {/* --- Bedroom (NW) --- */}
      <GLBAsset label="domestic bed" file="domestic/domestic-bed.glb" position={[-4.85, 0, -4.85]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="bedroom corner lamp" file="domestic/floor-lamp.glb" position={[-6.25, 0, -6.3]} />
      <GLBAsset label="bedroom window" file="environment/window-frosted.glb" position={[-6.98, 2.35, -4.0]} rotation={[0, Math.PI / 2, 0]} />
      <MemoryCurtainCord
        position={[-6.94, 0, -4.0]}
        rotation={[0, Math.PI / 2, 0]}
        open={curtainOpen}
        label="CURTAIN CORD"
      />
      {/* Warm sunlight shaft & subtle glass mark revealed when curtain pulls open */}
      {curtainOpen && (
        <>
          <mesh position={[-5.1, 0.022, -4.0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[3.4, 2.1]} />
            <meshBasicMaterial color="#ffe7b0" transparent opacity={0.22} depthWrite={false} />
          </mesh>
          <mesh position={[-6.92, 2.32, -4.0]} rotation={[0, Math.PI / 2, 0]}>
            <ringGeometry args={[0.16, 0.22, 24]} />
            <meshBasicMaterial color="#fff3c4" transparent opacity={0.85} depthWrite={false} />
          </mesh>
        </>
      )}

      {/* --- Central Hallway --- */}
      <HallwayMirror position={[0, 1.5, -5.8]} symbolVisible={lampOn} />
      {/* Grounded hallway console shelf beneath the mirror */}
      <mesh position={[0, 0.44, -5.8]} castShadow receiveShadow>
        <boxGeometry args={[1.0, 0.05, 0.24]} />
        <meshStandardMaterial color="#5c422c" roughness={0.55} />
      </mesh>
      <mesh position={[-0.44, 0.22, -5.8]} castShadow receiveShadow>
        <boxGeometry args={[0.05, 0.44, 0.2]} />
        <meshStandardMaterial color="#3c2b1e" roughness={0.62} />
      </mesh>
      <mesh position={[0.44, 0.22, -5.8]} castShadow receiveShadow>
        <boxGeometry args={[0.05, 0.44, 0.2]} />
        <meshStandardMaterial color="#3c2b1e" roughness={0.62} />
      </mesh>
      {/* Framed photos along the bedroom divider wall with an empty missing center frame */}
      <mesh position={[-4.2, 1.38, -0.67]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.05, 0.14]} />
        <meshStandardMaterial color="#594330" roughness={0.6} />
      </mesh>
      <GLBAsset label="hall photo left" file="archive/photo-frame-a.glb" position={[-5.0, 1.405, -0.66]} rotation={[0, 0, 0]} />
      <mesh position={[-4.2, 1.66, -0.71]}>
        <boxGeometry args={[0.38, 0.46, 0.04]} />
        <meshStandardMaterial color="#3c3026" roughness={0.7} />
      </mesh>
      <mesh position={[-4.2, 1.66, -0.685]}>
        <planeGeometry args={[0.29, 0.37]} />
        <meshStandardMaterial color="#8d7c68" roughness={0.92} />
      </mesh>
      <GLBAsset label="hall photo right" file="archive/photo-frame-b.glb" position={[-3.4, 1.405, -0.66]} rotation={[0, 0, 0]} />
      <GLBAsset label="hall clock" file="medical/wall-clock.glb" position={[3.1, 2.95, -7.42]} playClip="Tick" />

      {/* --- Dining Room (NE) — Table of Three --- */}
      <GLBAsset label="dining table" file="domestic/dining-table.glb" position={[3.45, 0, -2.65]} />
      <GLBAsset label="dining chair 1" file="domestic/domestic-chair.glb" position={[2.75, 0, -3.55]} rotation={[0, 0.15, 0]} />
      <GLBAsset label="dining chair 2" file="domestic/domestic-chair.glb" position={[4.15, 0, -1.75]} rotation={[0, Math.PI - 0.12, 0]} />
      <GLBAsset label="dining chair 3" file="domestic/domestic-chair.glb" position={[4.55, 0, -2.65]} rotation={[0, -Math.PI / 2 + 0.18, 0]} />
      <PhotoAlignmentBoard
        position={[3.45, 0.8, -2.65]}
        aligned={photoAligned}
        foundCount={foundCount}
        label="PHOTO BOARD"
      />
      <GLBAsset label="dining plant" file="waiting/indoor-plant.glb" position={[5.95, 0, -6.1]} />

      {/* --- Kitchen (SE) --- */}
      <GLBAsset label="kitchen counter" file="domestic/kitchen-counter.glb" position={[6.2, 0, 3.65]} rotation={[0, -Math.PI / 2, 0]} />
      <group position={[5.6, 1.0, 3.6]} rotation={[0, -Math.PI / 2, 0]}>
        <MemoryKitchenTimer
          position={[0, 0, 0]}
          running={timerRunning}
          rung={timerRung}
          progress={effectiveTimerProgress}
          label="KITCHEN TIMER"
        />
      </group>

      {/* Subtle overlapping ward intrusion during cool memory glitch */}
      {glitchEnvFlip && (
        <GLBAsset label="monitor flicker" file="furniture/hospital-patient-monitor.glb" position={[-2.1, 0, -5.6]} rotation={[0, 0.8, 0]} scale={0.55} ground />
      )}

      <DustMotes count={150} area={[12.5, 3.8, 13.0]} color={glitchEnvFlip ? '#b2cbd6' : '#ffe2b0'} opacity={0.28} />

      {/* Exit corridor toward Observation Wing */}
      <GLBAsset label="exit left" file="environment/wall-modular-4m.glb" position={[-1.9, 0, -9.4]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="exit right" file="environment/wall-modular-4m.glb" position={[1.9, 0, -9.4]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="exit end" file="environment/wall-modular-4m.glb" position={[0, 0, -11.2]} />
      <SealedDoor position={[0, 0, -7.42]} solved={solved} />
    </>
  )
}
