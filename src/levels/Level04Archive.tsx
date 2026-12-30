import { useMemo } from 'react'
import { FlickerPointLight, GLBAsset, TexturedSlab } from './ChapterProps'
import { SealedDoor } from '../gameplay/PuzzleSystem'
import {
  ArchiveMic,
  AudioPatchBay,
  InteractableBeacon,
  TapeDeckStation,
} from '../gameplay/LevelMechanisms'
import { DustMotes } from '../effects/DustMotes'
import { CHAPTER_CONFIGS } from '../data/chapters'
import {
  isL4PatchSolved,
  isL4TracksComplete,
  isL4WaveformsAligned,
} from '../gameplay/puzzleRules'
import type { Level4State } from '../gameplay/levelState'

export type Level04ArchiveProps = {
  state: Level4State
  solved: boolean
  glitchEnvFlip?: boolean
}

/**
 * LEVEL 4 — THE ARCHIVE: The Sound of the Missing Minute
 * 18×18m (X: -8.5..8.5, Z: -8.5..8.5), dark archival lighting with warm CRTs,
 * central glass observation booth, three distinct-floor Echo mic stations, and patch bay.
 */
export function Level04Archive({
  state,
  solved,
  glitchEnvFlip = false,
}: Level04ArchiveProps) {
  const cfg = CHAPTER_CONFIGS[4]
  const tracksComplete = useMemo(() => isL4TracksComplete(state.footstepCounts) || solved, [state.footstepCounts, solved])
  const patchSolved = useMemo(
    () => (isL4PatchSolved(state.patchConnections) && isL4WaveformsAligned(state.waveformOffsets)) || solved,
    [state.patchConnections, state.waveformOffsets, solved],
  )
  const tapePlaying = state.tapePlayed || solved

  return (
    <>
      <color attach="background" args={[cfg.bgColor]} />
      <fog attach="fog" args={[cfg.fogColor, cfg.fogNear, cfg.fogFar]} />

      {/* Dark archival lighting pierced by warm CRT pools and cool observation booth light */}
      <ambientLight intensity={0.25} color="#9fb0ae" />
      <hemisphereLight args={['#b0c2bf', '#1f2624', 0.36]} />
      <directionalLight
        position={[-4, 8.2, 3.5]}
        intensity={0.62}
        color="#c2d4d0"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />

      {/* Warm CRT desk pools */}
      <pointLight position={[-6.8, 1.9, -4.5]} intensity={8.2} distance={9} decay={2} color="#efb86c" />
      <pointLight position={[0, 1.9, -7.4]} intensity={7.2} distance={8.5} decay={2} color="#8fe0b4" />
      <pointLight position={[6.8, 1.9, -4.5]} intensity={8.0} distance={9} decay={2} color="#ebb066" />
      <pointLight position={[-4.15, 1.75, -3.4]} intensity={5.4} distance={7.5} decay={2} color="#e8b26a" />
      <pointLight position={[4.15, 1.75, -4.05]} intensity={5.4} distance={7.5} decay={2} color="#e8b26a" />
      {/* Central observation booth task pool */}
      <pointLight position={[0, 2.7, -0.3]} intensity={tapePlaying ? 9.2 : 6.8} distance={9.5} decay={2} color={tapePlaying ? '#80e8da' : '#b8d8de'} />
      {/* Station & patch bay accents */}
      <FlickerPointLight position={[0, 4.9, 4.2]} baseIntensity={7.8} distance={16} seed={2.1} color="#c2d4d2" />
      <pointLight position={[-7.2, 2.4, 1.5]} intensity={state.footstepCounts.A >= 3 ? 5.5 : 3.2} distance={7} decay={2} color={state.footstepCounts.A >= 3 ? '#78e2d8' : '#7ba6c2'} />
      <pointLight position={[7.2, 2.4, 1.5]} intensity={state.footstepCounts.B >= 3 ? 5.5 : 3.2} distance={7} decay={2} color={state.footstepCounts.B >= 3 ? '#78e2d8' : '#d8a660'} />
      <pointLight position={[0, 2.4, 6.0]} intensity={state.footstepCounts.C >= 3 ? 5.5 : 3.2} distance={7} decay={2} color={state.footstepCounts.C >= 3 ? '#78e2d8' : '#8cb89f'} />
      <pointLight position={[7.6, 2.0, -1.0]} intensity={patchSolved ? 5.8 : 4.0} distance={7} decay={2} color={patchSolved ? '#78e2d8' : '#e6a050'} />
      <pointLight position={[0, 3.0, -9.8]} intensity={solved ? 9.5 : 3.2} distance={10} decay={2} color={solved ? '#7fd6e6' : '#d8924c'} />

      {/* Main vault floor (18×18m) + exit alcove */}
      <TexturedSlab texDir="floor_ceramic_tile" size={[17.6, 0.16, 17.6]} position={[0, -0.08, 0]} repeat={[7, 7]} colorTint="#9ea8a6" />
      <TexturedSlab texDir="floor_ceramic_tile" size={[3.4, 0.16, 3.6]} position={[0, -0.09, -10.3]} repeat={[2, 2]} colorTint="#8f9a98" />

      {/* Three distinct acoustic floor strips matching CHAPTER_CONFIGS[4].surfaceZones */}
      {/* West: METAL (X: -8.5..-5.4, Z: -1.2..4.2) */}
      <group position={[-6.95, 0.008, 1.5]}>
        <TexturedSlab texDir="diamond_plate_steel" size={[3.1, 0.016, 5.4]} position={[0, 0, 0]} repeat={[2, 3]} colorTint="#b5c2c8" />
        <mesh position={[1.55, 0.004, 0]}>
          <boxGeometry args={[0.08, 0.022, 5.48]} />
          <meshStandardMaterial color="#3c464d" metalness={0.75} roughness={0.38} />
        </mesh>
      </group>
      {/* East: WOOD (X: 5.4..8.5, Z: -1.2..4.2) */}
      <group position={[6.95, 0.008, 1.5]}>
        <TexturedSlab texDir="wood_oak_floor" size={[3.1, 0.016, 5.4]} position={[0, 0, 0]} repeat={[2, 3]} colorTint="#c2a482" />
        <mesh position={[-1.55, 0.004, 0]}>
          <boxGeometry args={[0.08, 0.022, 5.48]} />
          <meshStandardMaterial color="#4a3d30" metalness={0.22} roughness={0.62} />
        </mesh>
      </group>
      {/* South: TILE (X: -3.0..3.0, Z: 4.6..7.4) */}
      <group position={[0, 0.008, 6.0]}>
        <TexturedSlab texDir="floor_ceramic_tile" size={[6.0, 0.016, 2.8]} position={[0, 0, 0]} repeat={[4, 2]} colorTint="#dfd8ca" />
        <mesh position={[0, 0.004, -1.4]}>
          <boxGeometry args={[6.08, 0.022, 0.08]} />
          <meshStandardMaterial color="#586366" metalness={0.55} roughness={0.45} />
        </mesh>
      </group>

      {/* Outer perimeter walls (inner faces at X = ±8.5, Z = ±8.5) */}
      <TexturedSlab texDir="archive_metal_olive" size={[0.36, 5.3, 17.6]} position={[-8.68, 2.65, 0]} repeat={[6, 2]} colorTint="#707d78" />
      <TexturedSlab texDir="archive_metal_olive" size={[0.36, 5.3, 17.6]} position={[8.68, 2.65, 0]} repeat={[6, 2]} colorTint="#707d78" />
      <TexturedSlab texDir="archive_metal_olive" size={[17.6, 5.3, 0.36]} position={[0, 2.65, 8.68]} repeat={[6, 2]} colorTint="#6e7b76" />
      {/* North bulkhead framing SealedDoor opening */}
      <TexturedSlab texDir="archive_metal_olive" size={[7.3, 5.3, 0.36]} position={[-5.05, 2.65, -8.68]} repeat={[3, 2]} colorTint="#6d7a75" />
      <TexturedSlab texDir="archive_metal_olive" size={[7.3, 5.3, 0.36]} position={[5.05, 2.65, -8.68]} repeat={[3, 2]} colorTint="#6d7a75" />
      <TexturedSlab texDir="archive_metal_olive" size={[2.9, 1.75, 0.36]} position={[0, 4.425, -8.68]} repeat={[1, 1]} colorTint="#6d7a75" />
      {/* Exit alcove walls */}
      <GLBAsset label="exit l" file="environment/wall-modular-4m.glb" position={[-1.95, 0, -10.5]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="exit r" file="environment/wall-modular-4m.glb" position={[1.95, 0, -10.5]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="exit end" file="environment/wall-modular-4m.glb" position={[0, 0, -12.1]} />
      <GLBAsset label="north door frame" file="environment/wall-door-frame.glb" position={[0, 0, -8.56]} />

      {/* Ceiling & acoustic grid */}
      <TexturedSlab texDir="ceiling_acoustic_tile" size={[17.8, 0.18, 17.8]} position={[0, 5.29, 0]} repeat={[6, 6]} receiveShadow={false} colorTint="#8e9896" />
      {[-4.2, 0, 4.2].map((z) => (
        <GLBAsset key={`l4-fl-${z}`} label="fluorescent light" file="environment/ceiling-light-fluorescent.glb" position={[0, 5.18, z]} castShadow={false} />
      ))}
      <GLBAsset label="exit sign" file="medical/fire-safety-sign.glb" position={[0, 3.85, -8.42]} />
      <GLBAsset label="emerg n" file="environment/emergency-light.glb" position={[-2.9, 4.0, -8.44]} />
      <GLBAsset label="wall clock e" file="medical/wall-clock.glb" position={[8.42, 3.45, 2.2]} rotation={[0, -Math.PI / 2, 0]} playClip="Tick" />
      <GLBAsset label="noticeboard w" file="medical/noticeboard.glb" position={[-8.42, 1.9, -1.6]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="obs window w" file="environment/window-frosted.glb" position={[-8.42, 2.7, 3.8]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="cables north" file="medical/exposed-cable-bundle.glb" position={[0, 4.15, -8.4]} />

      {/* === Central Glass Observation Booth [0, 0, -0.4] (open south entry) === */}
      {/* Exact match to l4-booth-w [-1.9,-0.4], l4-booth-e [1.9,-0.4], l4-booth-n [0,-2.0] */}
      <group position={[0, 0, -0.4]}>
        <TexturedSlab texDir="archive_metal_olive" size={[0.24, 1.05, 3.4]} position={[-1.9, 0.525, 0]} repeat={[1, 2]} colorTint="#707d78" />
        <TexturedSlab texDir="archive_metal_olive" size={[0.24, 1.05, 3.4]} position={[1.9, 0.525, 0]} repeat={[1, 2]} colorTint="#707d78" />
        <TexturedSlab texDir="archive_metal_olive" size={[3.56, 1.05, 0.24]} position={[0, 0.525, -1.6]} repeat={[2, 1]} colorTint="#707d78" />
        {/* Acoustic glass panes */}
        <mesh position={[-1.9, 1.85, 0]}>
          <boxGeometry args={[0.06, 1.6, 3.3]} />
          <meshStandardMaterial color="#8eb2b8" transparent opacity={0.22} roughness={0.1} metalness={0.18} depthWrite={false} />
        </mesh>
        <mesh position={[1.9, 1.85, 0]}>
          <boxGeometry args={[0.06, 1.6, 3.3]} />
          <meshStandardMaterial color="#8eb2b8" transparent opacity={0.22} roughness={0.1} metalness={0.18} depthWrite={false} />
        </mesh>
        <mesh position={[0, 1.85, -1.6]}>
          <boxGeometry args={[3.6, 1.6, 0.06]} />
          <meshStandardMaterial color="#8eb2b8" transparent opacity={0.22} roughness={0.1} metalness={0.18} depthWrite={false} />
        </mesh>
        {/* Booth dark aluminum corner mullions & top fascia */}
        {[-1.9, 1.9].map((mx) => (
          <group key={`l4-bm-${mx}`}>
            <mesh position={[mx, 1.6, -1.6]}>
              <boxGeometry args={[0.14, 3.2, 0.14]} />
              <meshStandardMaterial color="#272e30" metalness={0.78} roughness={0.38} />
            </mesh>
            <mesh position={[mx, 1.6, 1.68]}>
              <boxGeometry args={[0.14, 3.2, 0.14]} />
              <meshStandardMaterial color="#272e30" metalness={0.78} roughness={0.38} />
            </mesh>
            <mesh position={[mx, 2.75, 0]}>
              <boxGeometry args={[0.26, 0.24, 3.44]} />
              <meshStandardMaterial color="#2b3335" metalness={0.72} roughness={0.42} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 2.75, -1.6]}>
          <boxGeometry args={[3.96, 0.24, 0.26]} />
          <meshStandardMaterial color="#2b3335" metalness={0.72} roughness={0.42} />
        </mesh>
        <mesh position={[0, 2.75, 1.68]}>
          <boxGeometry args={[3.96, 0.24, 0.22]} />
          <meshStandardMaterial color="#2b3335" metalness={0.72} roughness={0.42} />
        </mesh>

        {/* Booth interior desk pedestal (l4-tape-pedestal: [0, -0.3], w=0.96, d=0.62, h=0.92) */}
        <TexturedSlab texDir="wood_laminate" size={[0.96, 0.08, 0.62]} position={[0, 0.88, 0.1]} repeat={[1, 1]} colorTint="#8c7d6b" />
        <mesh position={[0, 0.42, 0.1]} castShadow receiveShadow>
          <boxGeometry args={[0.84, 0.84, 0.5]} />
          <meshStandardMaterial color="#30383a" roughness={0.58} metalness={0.48} />
        </mesh>
        <GLBAsset label="booth chair" file="archive/office-chair.glb" position={[0, 0, -0.78]} rotation={[0, 0.12, 0]} />
        <GLBAsset label="booth lamp" file="archive/desk-lamp.glb" position={[-0.36, 0.92, -0.02]} rotation={[0, 0.85, 0]} />
        <GLBAsset label="booth computer" file="archive/old-computer.glb" position={[0.32, 0.92, -0.04]} scale={0.52} />
      </group>

      {/* Central Tape Deck Station inside observation booth */}
      <TapeDeckStation
        position={[0, 0.95, -0.3]}
        playing={tapePlaying}
        complete={solved}
        label="MISSING MINUTE"
      />
      {tracksComplete && patchSolved && !solved && (
        <InteractableBeacon position={[0, 1.68, -0.3]} label="PLAY TAPE" color="#7ce2d4" />
      )}

      {/* === 3 CRT Stations (West, North, East) === */}
      {/* West CRT Station [-6.8, 0, -4.5] */}
      <group position={[-6.8, 0, -4.5]} rotation={[0, Math.PI / 3, 0]}>
        <GLBAsset label="crt desk w" file="archive/archive-desk.glb" position={[0, 0, 0]} />
        <GLBAsset label="crt mon w" file="archive/crt-monitor.glb" position={[-0.25, 0.77, -0.1]} />
        <GLBAsset label="crt pc w" file="archive/old-computer.glb" position={[0.38, 0.77, -0.08]} />
        <GLBAsset label="crt lamp w" file="archive/desk-lamp.glb" position={[-0.55, 0.77, 0.08]} rotation={[0, 0.7, 0]} />
        <GLBAsset label="crt chair w" file="archive/office-chair.glb" position={[0.05, 0, 0.88]} rotation={[0, Math.PI + 0.2, 0]} />
      </group>

      {/* North CRT Station [0, 0, -7.8] */}
      <group position={[0, 0, -7.8]}>
        <GLBAsset label="crt desk n" file="archive/archive-desk.glb" position={[0, 0, 0]} scale={[0.92, 1, 0.85]} />
        <GLBAsset label="crt mon n" file="archive/crt-monitor.glb" position={[-0.22, 0.77, -0.05]} />
        <GLBAsset label="crt lamp n" file="archive/desk-lamp.glb" position={[0.42, 0.77, 0.05]} rotation={[0, -0.8, 0]} />
      </group>

      {/* East CRT Station [6.8, 0, -4.5] */}
      <group position={[6.8, 0, -4.5]} rotation={[0, -Math.PI / 3, 0]}>
        <GLBAsset label="crt desk e" file="archive/archive-desk.glb" position={[0, 0, 0]} />
        <GLBAsset label="crt mon e" file="archive/crt-monitor.glb" position={[0.2, 0.77, -0.1]} />
        <GLBAsset label="crt lamp e" file="archive/desk-lamp.glb" position={[-0.45, 0.77, 0.05]} rotation={[0, 0.7, 0]} />
        <GLBAsset label="crt chair e" file="archive/office-chair.glb" position={[-0.05, 0, 0.88]} rotation={[0, Math.PI - 0.25, 0]} />
        <GLBAsset
          label="memory photo"
          file={glitchEnvFlip ? 'archive/photo-frame-b.glb' : 'archive/photo-frame-a.glb'}
          position={[-0.08, 0.77, 0.16]}
          rotation={[0, -0.3, 0]}
        />
      </group>

      {/* Inner Archive Desks matching colliders l4-desk-w [-4.15, -3.4] & l4-desk-e [4.15, -4.05] */}
      <group position={[-4.15, 0, -3.4]}>
        <GLBAsset label="inner desk w" file="archive/archive-desk.glb" position={[0, 0, 0]} />
        <GLBAsset label="inner crt w" file="archive/crt-monitor.glb" position={[-0.28, 0.77, -0.08]} rotation={[0, 0.3, 0]} />
        <GLBAsset label="inner clip w" file="medical/clipboard.glb" position={[0.3, 0.77, 0.08]} rotation={[0, -0.25, 0]} />
      </group>
      <group position={[4.15, 0, -4.05]}>
        <GLBAsset label="inner desk e" file="archive/archive-desk.glb" position={[0, 0, 0]} />
        <GLBAsset label="inner crt e" file="archive/crt-monitor.glb" position={[0.24, 0.77, -0.08]} rotation={[0, -0.4, 0]} />
        <GLBAsset label="inner chart e" file="medical/patient-chart.glb" position={[-0.32, 0.77, 0.1]} rotation={[0, 0.2, 0]} />
      </group>

      {/* Perimeter Filing Cabinets, Shelves & Tape Boxes matching colliders */}
      <GLBAsset label="shelf nw" file="furniture/shelf-unit.glb" position={[-5.8, 0, -7.6]} />
      <GLBAsset label="shelf ne" file="furniture/shelf-unit.glb" position={[5.8, 0, -7.6]} />
      <GLBAsset label="shelf sw" file="furniture/shelf-unit.glb" position={[-7.8, 0, 6.4]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="shelf se" file="furniture/shelf-unit.glb" position={[7.8, 0, 6.4]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="cab nw" file="archive/filing-cabinet.glb" position={[-3.2, 0, -7.95]} />
      <GLBAsset label="cab ne" file="archive/filing-cabinet.glb" position={[3.2, 0, -7.95]} />
      <GLBAsset label="cab sw1" file="archive/filing-cabinet.glb" position={[-6.4, 0, 7.95]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="cab se1" file="archive/filing-cabinet.glb" position={[6.4, 0, 7.95]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="tape boxes nw" file="medical/medical-supply-box.glb" position={[-5.8, 0.15, -7.6]} scale={0.85} />
      <GLBAsset label="tape files ne" file="medical/paper-files-folder.glb" position={[5.8, 0.97, -7.6]} />
      <GLBAsset label="tape boxes sw" file="medical/medical-supply-box.glb" position={[-7.8, 0.55, 6.4]} scale={0.82} />
      <GLBAsset label="tape files se" file="medical/paper-files-folder.glb" position={[7.8, 0.97, 6.4]} />

      {/* Floor audio cable runs connecting the 3 mic stations to the booth & patch bay */}
      <mesh position={[-4.55, 0.015, 0.55]} rotation={[0, -0.35, 0]}>
        <boxGeometry args={[5.4, 0.02, 0.06]} />
        <meshStandardMaterial color={state.footstepCounts.A >= 3 ? '#5ad4c8' : '#2a3438'} roughness={0.62} metalness={0.35} />
      </mesh>
      <mesh position={[4.55, 0.015, 0.55]} rotation={[0, 0.35, 0]}>
        <boxGeometry args={[5.4, 0.02, 0.06]} />
        <meshStandardMaterial color={state.footstepCounts.B >= 3 ? '#5ad4c8' : '#3a3026'} roughness={0.62} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.015, 3.05]}>
        <boxGeometry args={[0.06, 0.02, 5.4]} />
        <meshStandardMaterial color={state.footstepCounts.C >= 3 ? '#5ad4c8' : '#2a3a30'} roughness={0.62} metalness={0.35} />
      </mesh>

      {/* === 3 ArchiveMic Audio Stations matching CHAPTER_CONFIGS[4].audioStations === */}
      <ArchiveMic
        position={[-7.2, 0, 1.5]}
        rotation={[0, Math.PI / 2, 0]}
        surface="metal"
        active={state.footstepCounts.A >= 3 || solved}
        label={`A · METAL (${Math.min(3, state.footstepCounts.A)}/3)`}
      />
      <ArchiveMic
        position={[7.2, 0, 1.5]}
        rotation={[0, -Math.PI / 2, 0]}
        surface="wood"
        active={state.footstepCounts.B >= 3 || solved}
        label={`B · WOOD (${Math.min(3, state.footstepCounts.B)}/3)`}
      />
      <ArchiveMic
        position={[0, 0, 6.0]}
        rotation={[0, Math.PI, 0]}
        surface="tile"
        active={state.footstepCounts.C >= 3 || solved}
        label={`C · TILE (${Math.min(3, state.footstepCounts.C)}/3)`}
      />

      {/* Audio Patch Bay at [7.8, 1.5, -1.0] (with grounded pedestal matching ped-l4-patch-bay) */}
      <mesh position={[7.8, 0.69, -1.0]} castShadow receiveShadow>
        <boxGeometry args={[0.46, 1.38, 0.46]} />
        <meshStandardMaterial color="#30383b" metalness={0.62} roughness={0.45} />
      </mesh>
      <AudioPatchBay
        position={[7.8, 1.5, -1.0]}
        rotation={[0, -Math.PI / 2, 0]}
        solved={patchSolved}
        label="PATCH BAY"
      />
      {tracksComplete && !patchSolved && (
        <InteractableBeacon position={[7.8, 2.35, -1.0]} label="PATCH & WAVE" color="#e8a454" />
      )}

      <SealedDoor position={[0, 0, -8.5]} solved={solved} />

      <DustMotes count={150} area={[15, 4.6, 15]} color="#d4d8c8" opacity={0.22} />
    </>
  )
}
