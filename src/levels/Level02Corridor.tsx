import { useMemo } from 'react'
import { DiegeticLabel, FlickerPointLight, GLBAsset, SwapPlane, TexturedSlab } from './ChapterProps'
import { DoorControlPanel, SealedDoor } from '../gameplay/PuzzleSystem'
import {
  EchoDoorRelease,
  FuseRoutingPanel,
  InteractableBeacon,
  RollingSupplyTrolley,
  SpringLoadedDoor,
  TransferDock,
} from '../gameplay/LevelMechanisms'
import { DustMotes } from '../effects/DustMotes'
import { CHAPTER_CONFIGS } from '../data/chapters'
import { isL2FusesSolved } from '../gameplay/puzzleRules'
import type { Level2State } from '../gameplay/levelState'

export type Level02CorridorProps = {
  state: Level2State
  solved: boolean
  doorAOpen: number
  doorBOpen: number
  trolleyPos: { x: number; z: number; yaw: number }
  trolleyCarried?: boolean
  glitchEnvFlip?: boolean
}

const FUSE_PANEL_POS: [number, number, number] = [5.1, 1.5, 9.2]
const SEALED_DOOR_POS: [number, number, number] = [0, 0, -13.1]
const EXIT_PANEL_POS: [number, number, number] = [4.7, 1.35, -12.0]

/**
 * LEVEL 2 — THE SERVICE CORRIDOR: The Doors That Remember
 * 28×12m (X: -5.5..5.5, Z: -13..13) with three distinct floor zones:
 *   concrete delivery bay (z >= 3.0)
 *   tile central corridor (-4.5 <= z < 3.0)
 *   metal transfer room (z < -4.5)
 */
export function Level02Corridor({
  state,
  solved,
  doorAOpen,
  doorBOpen,
  trolleyPos,
  trolleyCarried = false,
  glitchEnvFlip = false,
}: Level02CorridorProps) {
  const cfg = CHAPTER_CONFIGS[2]
  const doorADef = cfg.springDoors?.[0]
  const doorBDef = cfg.springDoors?.[1]
  const dockX = cfg.trolley?.dockX ?? 2.0
  const dockZ = cfg.trolley?.dockZ ?? -10.2

  const fusesSolved = useMemo(() => isL2FusesSolved(state.fuseSlots) || solved, [state.fuseSlots, solved])
  const doorAHeld = state.doorALatchRemaining > 0 || doorAOpen > 0.15
  const doorBHeld = state.doorBLatchRemaining > 0 || doorBOpen > 0.15
  const trolleyDocked = state.trolleyDocked || solved

  return (
    <>
      <color attach="background" args={[cfg.bgColor]} />
      <fog attach="fog" args={[cfg.fogColor, cfg.fogNear, cfg.fogFar]} />

      {/* Institutional corridor lighting — warm amber delivery bay, clinical tile spine, cold steel transfer room */}
      <ambientLight intensity={0.28} color="#b4c4cb" />
      <hemisphereLight args={['#c2d2d8', '#222b30', 0.44]} />
      <directionalLight
        position={[2.5, 8.2, 5.0]}
        intensity={0.72}
        color="#d0e0e6"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />

      {/* Zone light pools */}
      <pointLight position={[0, 4.7, 9.6]} intensity={11} distance={15} decay={2} color="#ebd3b0" />
      <pointLight position={[4.2, 2.5, 9.2]} intensity={fusesSolved ? 4.2 : 6.4} distance={7.5} decay={2} color={fusesSolved ? '#7ce2d4' : '#e69b4e'} />
      <FlickerPointLight position={[0, 4.7, -0.4]} baseIntensity={10.5} distance={14} seed={1.4} color="#cfe2e6" />
      <pointLight position={[-3.4, 2.8, 4.2]} intensity={doorAHeld ? 5.2 : 2.6} distance={7} decay={2} color={doorAHeld ? '#7ce2d4' : '#d8924c'} />
      <pointLight position={[3.4, 2.8, -3.2]} intensity={doorBHeld ? 5.2 : 2.6} distance={7} decay={2} color={doorBHeld ? '#7ce2d4' : '#d8924c'} />
      <pointLight position={[0, 4.7, -8.8]} intensity={10} distance={15} decay={2} color="#b4d2dc" />
      <pointLight position={[dockX, 2.6, dockZ]} intensity={trolleyDocked ? 6.5 : 3.2} distance={8} decay={2} color={trolleyDocked ? '#7ae4d8' : '#d6a460'} />
      <pointLight position={[0, 3.0, -14.6]} intensity={solved ? 9.5 : 3.2} distance={10} decay={2} color={solved ? '#7fd6e6' : '#d8924c'} />

      {/* Three distinct non-overlapping floor zones matching CHAPTER_CONFIGS[2].surfaceZones */}
      {/* Delivery bay: concrete (z: 3.0..13.0) */}
      <TexturedSlab texDir="concrete_aged" size={[11.4, 0.16, 10.2]} position={[0, -0.08, 8.1]} repeat={[4, 4]} colorTint="#c6cac8" />
      {/* Central corridor: ceramic tile (z: -4.5..3.0) */}
      <TexturedSlab texDir="floor_ceramic_tile" size={[11.4, 0.16, 7.5]} position={[0, -0.08, -0.75]} repeat={[5, 3]} />
      {/* Northern transfer room: metal diamond plate (z: -13.0..-4.5) */}
      <TexturedSlab texDir="diamond_plate_steel" size={[11.4, 0.16, 8.7]} position={[0, -0.08, -8.85]} repeat={[4, 3]} colorTint="#b8c4c9" />
      {/* Exit alcove beyond north sealed door */}
      <TexturedSlab texDir="diamond_plate_steel" size={[3.2, 0.16, 3.6]} position={[0, -0.09, -14.8]} repeat={[2, 2]} colorTint="#9eb0b8" />

      {/* Threshold transition plates under Door A & Door B */}
      <mesh position={[0, 0.008, 3.0]} receiveShadow>
        <boxGeometry args={[2.7, 0.016, 0.36]} />
        <meshStandardMaterial color="#3c464d" metalness={0.72} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.008, -4.5]} receiveShadow>
        <boxGeometry args={[2.7, 0.016, 0.36]} />
        <meshStandardMaterial color="#3c464d" metalness={0.72} roughness={0.38} />
      </mesh>

      {/* Solid acoustic ceiling slab + modular ceiling panels & fluorescent troffers */}
      <TexturedSlab texDir="ceiling_acoustic_tile" size={[11.6, 0.18, 26.8]} position={[0, 5.29, 0]} repeat={[4, 10]} receiveShadow={false} colorTint="#c8d0d2" />
      {[-11.5, -8.5, -2.5, 0.5, 5.5, 9.8].map((z) => (
        <GLBAsset key={`l2-fl-${z}`} label="fluorescent light" file="environment/ceiling-light-fluorescent.glb" position={[0, 5.18, z]} castShadow={false} />
      ))}
      <GLBAsset label="exit ceiling" file="environment/ceiling-panel-module.glb" position={[0, 3.85, -14.9]} castShadow={false} />

      {/* Watertight outer perimeter backing walls (inner faces flush at X = ±5.5, Z = ±13.0) */}
      <TexturedSlab texDir="ward_wall_plaster" size={[0.32, 5.3, 26.6]} position={[-5.66, 2.65, 0]} repeat={[9, 2]} colorTint="#b7c2c4" />
      <TexturedSlab texDir="ward_wall_plaster" size={[0.32, 5.3, 26.6]} position={[5.66, 2.65, 0]} repeat={[9, 2]} colorTint="#b7c2c4" />
      <TexturedSlab texDir="ward_wall_wainscot" size={[11.6, 5.3, 0.32]} position={[0, 2.65, 13.16]} repeat={[4, 2]} colorTint="#aeb9bc" />
      {/* North outer bulkhead flanking SealedDoor opening (X: -1.35..1.35, Y: 0..3.55) */}
      <TexturedSlab texDir="ward_wall_plaster" size={[4.3, 5.3, 0.32]} position={[-3.5, 2.65, -13.16]} repeat={[2, 2]} colorTint="#b4bfc2" />
      <TexturedSlab texDir="ward_wall_plaster" size={[4.3, 5.3, 0.32]} position={[3.5, 2.65, -13.16]} repeat={[2, 2]} colorTint="#b4bfc2" />
      <TexturedSlab texDir="ward_wall_plaster" size={[2.7, 1.75, 0.32]} position={[0, 4.425, -13.16]} repeat={[1, 1]} colorTint="#b4bfc2" />

      {/* Repeating modular wall dressing & institutional side doors (staggered slightly off outer walls) */}
      {[-11, -7, -2.5, 1.5, 6, 10].map((z, i) => (
        <group key={`l2-wd-${z}`}>
          <GLBAsset
            label="west wall panel"
            file={i % 2 === 1 ? 'environment/wall-damaged-4m.glb' : 'environment/wall-modular-4m.glb'}
            position={[-5.58 - (i % 2) * 0.02, 0, z]}
            rotation={[0, Math.PI / 2, 0]}
            castShadow={false}
          />
          <GLBAsset
            label="east wall panel"
            file={i % 3 === 1 ? 'environment/wall-damaged-4m.glb' : 'environment/wall-modular-4m.glb'}
            position={[5.58 + (i % 2) * 0.02, 0, z]}
            rotation={[0, -Math.PI / 2, 0]}
            castShadow={false}
          />
        </group>
      ))}
      <GLBAsset label="west side door" file="environment/door-standard.glb" position={[-5.46, 0, 7.6]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="east side door" file="environment/door-standard.glb" position={[5.46, 0, -8.2]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="north door frame" file="environment/wall-door-frame.glb" position={[0, 0, -13.06]} />

      {/* Exit corridor alcove beyond SealedDoor */}
      <GLBAsset label="exit l" file="environment/wall-modular-4m.glb" position={[-1.9, 0, -15.0]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="exit r" file="environment/wall-modular-4m.glb" position={[1.9, 0, -15.0]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="exit end" file="environment/wall-damaged-4m.glb" position={[0, 0, -16.6]} />

      {/* Zone divider walls flanking SpringLoadedDoor A (z = 3.0) — exact match to l2-wall-a-w / l2-wall-a-e */}
      <TexturedSlab texDir="ward_wall_wainscot" size={[4.2, 3.4, 0.38]} position={[-3.4, 1.7, 3.0]} repeat={[2, 1]} colorTint="#b5bfc2" />
      <TexturedSlab texDir="ward_wall_wainscot" size={[4.2, 3.4, 0.38]} position={[3.4, 1.7, 3.0]} repeat={[2, 1]} colorTint="#b5bfc2" />
      <TexturedSlab texDir="painted_metal_grey" size={[11.1, 1.82, 0.4]} position={[0, 4.31, 3.0]} repeat={[4, 1]} colorTint="#8d99a0" />
      {/* Door A steel jambs */}
      <mesh position={[-1.34, 1.62, 3.0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 3.24, 0.44]} />
        <meshStandardMaterial color="#37424a" metalness={0.72} roughness={0.36} />
      </mesh>
      <mesh position={[1.34, 1.62, 3.0]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 3.24, 0.44]} />
        <meshStandardMaterial color="#37424a" metalness={0.72} roughness={0.36} />
      </mesh>
      <DiegeticLabel text="DOOR A" position={[0, 3.72, 3.28]} active={doorAHeld || solved} />

      {/* Zone divider walls flanking SpringLoadedDoor B (z = -4.5) — exact match to l2-wall-b-w / l2-wall-b-e */}
      <TexturedSlab texDir="ward_wall_wainscot" size={[4.2, 3.4, 0.38]} position={[-3.4, 1.7, -4.5]} repeat={[2, 1]} colorTint="#adb8bc" />
      <TexturedSlab texDir="ward_wall_wainscot" size={[4.2, 3.4, 0.38]} position={[3.4, 1.7, -4.5]} repeat={[2, 1]} colorTint="#adb8bc" />
      <TexturedSlab texDir="painted_metal_grey" size={[11.1, 1.82, 0.4]} position={[0, 4.31, -4.5]} repeat={[4, 1]} colorTint="#87939a" />
      {/* Door B steel jambs */}
      <mesh position={[-1.34, 1.62, -4.5]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 3.24, 0.44]} />
        <meshStandardMaterial color="#37424a" metalness={0.72} roughness={0.36} />
      </mesh>
      <mesh position={[1.34, 1.62, -4.5]} castShadow receiveShadow>
        <boxGeometry args={[0.14, 3.24, 0.44]} />
        <meshStandardMaterial color="#37424a" metalness={0.72} roughness={0.36} />
      </mesh>
      <DiegeticLabel text="DOOR B" position={[0, 3.72, -4.22]} active={doorBHeld || solved} />

      {/* Overhead conduits, handrails, signage, and damaged intercom */}
      <GLBAsset label="pipes west delivery" file="environment/wall-pipes-module.glb" position={[-5.35, 3.9, 8.0]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="pipes west mid" file="environment/wall-pipes-module.glb" position={[-5.35, 3.9, -0.8]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="pipes east transfer" file="environment/wall-pipes-module.glb" position={[5.35, 3.9, -8.5]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="cables fuse bay" file="medical/exposed-cable-bundle.glb" position={[5.35, 4.15, 7.6]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="cables intercom" file="medical/exposed-cable-bundle.glb" position={[5.35, 2.35, -1.6]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="handrail east delivery" file="environment/wall-handrail.glb" position={[5.36, 0.96, 11.2]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="handrail west transfer" file="environment/wall-handrail.glb" position={[-5.36, 0.96, -7.2]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="handrail east transfer" file="environment/wall-handrail.glb" position={[5.36, 0.96, -6.2]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="ventilation transfer" file="environment/ventilation-grille.glb" position={[-3.4, 4.35, -12.92]} />
      <GLBAsset label="damaged intercom" file="medical/intercom-speaker.glb" position={[5.42, 1.72, -1.6]} rotation={[0.08, -Math.PI / 2, -0.14]} />
      <GLBAsset label="noticeboard mid" file="medical/noticeboard.glb" position={[-5.42, 1.85, 1.1]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="emerg light a" file="environment/emergency-light.glb" position={[-2.6, 3.9, 3.24]} />
      <GLBAsset label="emerg light b" file="environment/emergency-light.glb" position={[2.6, 3.9, -4.26]} />
      <GLBAsset label="emerg light n" file="environment/emergency-light.glb" position={[-2.8, 3.9, -12.9]} />
      <GLBAsset label="exit sign" file="medical/fire-safety-sign.glb" position={[0, 3.85, -12.88]} />
      <GLBAsset label="fire ext delivery" file="medical/fire-extinguisher.glb" position={[5.05, 0, 12.2]} rotation={[0, -0.6, 0]} />
      <GLBAsset label="wall clock south" file="medical/wall-clock.glb" position={[0, 3.9, 12.9]} rotation={[0, Math.PI, 0]} playClip="Tick" />

      {/* Glitching corridor direction signage */}
      <SwapPlane
        texA="signage/sign_corridor_a.png"
        texB="signage/sign_corridor_b.png"
        flipped={glitchEnvFlip}
        size={[1.65, 0.62]}
        position={[0, 3.15, -0.8]}
        rotation={[0, 0, 0]}
        emissive={0.44}
      />

      {/* Clue plaque mounted on Door A east wall south face (matching ch2-fuse-map) */}
      <mesh position={[3.65, 1.48, 3.21]}>
        <boxGeometry args={[0.92, 0.56, 0.03]} />
        <meshStandardMaterial color="#2b3338" roughness={0.62} metalness={0.35} />
      </mesh>
      <DiegeticLabel text="FUSE MAP" position={[3.65, 1.48, 3.24]} active={fusesSolved} />

      {/* Matched service props & colliders from CHAPTER_CONFIGS[2].colliders */}
      {/* l2-rack-delivery-w: [-4.9, 9.8], w=0.72, d=1.8 */}
      <GLBAsset label="delivery rack" file="furniture/shelf-unit.glb" position={[-4.95, 0, 9.8]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="delivery box 1" file="medical/medical-supply-box.glb" position={[-4.95, 0.15, 9.45]} scale={0.85} />
      <GLBAsset label="delivery box 2" file="medical/medical-supply-box.glb" position={[-4.95, 0.55, 10.05]} scale={0.78} />

      {/* l2-bench-e: [4.75, 6.4], w=0.72, d=1.9, h=0.85 */}
      <group position={[4.75, 0, 6.4]}>
        <TexturedSlab texDir="painted_metal_grey" size={[0.72, 0.08, 1.9]} position={[0, 0.81, 0]} repeat={[1, 2]} />
        <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.64, 0.78, 1.78]} />
          <meshStandardMaterial color="#3c464d" roughness={0.62} metalness={0.45} />
        </mesh>
        <GLBAsset label="bench tray" file="medical/medical-tray.glb" position={[-0.08, 0.85, -0.35]} scale={0.78} />
        <GLBAsset label="bench gloves" file="medical/disposable-gloves.glb" position={[0.06, 0.85, 0.35]} />
      </group>

      {/* l2-bench-mid-w: [-4.75, -0.6], w=0.72, d=2.0, h=0.85 */}
      <group position={[-4.75, 0, -0.6]}>
        <TexturedSlab texDir="painted_metal_grey" size={[0.72, 0.08, 2.0]} position={[0, 0.81, 0]} repeat={[1, 2]} />
        <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.64, 0.78, 1.88]} />
          <meshStandardMaterial color="#39434a" roughness={0.65} metalness={0.45} />
        </mesh>
        <GLBAsset label="mid clipboard" file="medical/clipboard.glb" position={[0.08, 0.85, -0.45]} rotation={[0, 0.3, 0]} />
        <GLBAsset label="mid bandages" file="medical/bandage-rolls.glb" position={[0.02, 0.85, 0.45]} />
      </group>

      {/* l2-shelf-mid-e: [4.85, 0.2], w=0.62, d=1.4 */}
      <GLBAsset label="mid east shelf" file="furniture/shelf-unit.glb" position={[4.85, 0, 0.2]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="mid east files" file="medical/paper-files-folder.glb" position={[4.85, 0.97, 0.2]} />

      {/* l2-transfer-cabinet: [2.0, -12.35], w=1.65, d=0.72, h=1.9 */}
      <group position={[2.0, 0, -12.35]}>
        <TexturedSlab texDir="archive_metal_olive" size={[1.65, 1.9, 0.72]} position={[0, 0.95, 0]} repeat={[1, 2]} colorTint="#8ea09c" />
        <mesh position={[0, 1.38, 0.37]}>
          <boxGeometry args={[1.38, 0.56, 0.03]} />
          <meshStandardMaterial color={trolleyDocked ? '#1e423e' : '#2d3438'} emissive={trolleyDocked ? '#3cc9b8' : '#1a2024'} emissiveIntensity={trolleyDocked ? 0.55 : 0.15} roughness={0.4} metalness={0.5} />
        </mesh>
        <mesh position={[-0.4, 0.55, 0.37]}>
          <boxGeometry args={[0.66, 0.72, 0.03]} />
          <meshStandardMaterial color="#3c464a" roughness={0.52} metalness={0.6} />
        </mesh>
        <mesh position={[0.4, 0.55, 0.37]}>
          <boxGeometry args={[0.66, 0.72, 0.03]} />
          <meshStandardMaterial color="#3c464a" roughness={0.52} metalness={0.6} />
        </mesh>
      </group>

      {/* l2-crates-nw: [-4.4, -9.8], w=1.2, d=1.4, h=1.15 */}
      <group position={[-4.4, 0, -9.8]}>
        <TexturedSlab texDir="cardboard" size={[1.18, 0.76, 1.36]} position={[0, 0.38, 0]} repeat={[1, 1]} colorTint="#b59d82" />
        <GLBAsset label="nw supply box 1" file="medical/medical-supply-box.glb" position={[-0.18, 0.76, -0.22]} rotation={[0, 0.18, 0]} scale={0.92} />
        <GLBAsset label="nw supply box 2" file="medical/medical-supply-box.glb" position={[0.24, 0.76, 0.25]} rotation={[0, -0.24, 0]} scale={0.82} />
      </group>

      {/* Floor power conduit connecting Fuse Panel -> Door A & Door B */}
      <mesh position={[5.42, 2.35, 6.1]} receiveShadow>
        <boxGeometry args={[0.06, 0.06, 6.2]} />
        <meshStandardMaterial color={fusesSolved ? '#48c8ba' : '#7b5835'} emissive={fusesSolved ? '#2ea89b' : '#523114'} emissiveIntensity={fusesSolved ? 0.8 : 0.25} roughness={0.45} metalness={0.65} />
      </mesh>

      {/* === Level 2 Interactive Mechanisms === */}
      <FuseRoutingPanel
        position={FUSE_PANEL_POS}
        rotation={[0, -Math.PI / 2, 0]}
        solved={fusesSolved}
        label="FUSE PANEL"
      />
      {!fusesSolved && (
        <InteractableBeacon position={[4.85, 2.25, 9.2]} label="FUSES" color="#e8a454" />
      )}

      {/* Spring-loaded Doors A & B */}
      <SpringLoadedDoor
        position={[doorADef?.x ?? 0, 0, doorADef?.z ?? 3.0]}
        openAmount={doorAOpen}
        label="DOOR A"
      />
      <SpringLoadedDoor
        position={[doorBDef?.x ?? 0, 0, doorBDef?.z ?? -4.5]}
        openAmount={doorBOpen}
        label="DOOR B"
      />

      {/* Echo Door Release pedestals matching CHAPTER_CONFIGS[2] */}
      <group position={[-3.8, 0, 4.2]}>
        <mesh position={[0, 0.59, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.38, 1.18, 0.38]} />
          <meshStandardMaterial color="#384248" roughness={0.55} metalness={0.58} />
        </mesh>
        <EchoDoorRelease
          position={[0, 1.18, 0]}
          rotation={[0, Math.PI / 4, 0]}
          held={doorAHeld}
          powered={fusesSolved}
          label="DOOR A RELEASE"
        />
      </group>
      <group position={[3.8, 0, -3.2]}>
        <mesh position={[0, 0.59, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.38, 1.18, 0.38]} />
          <meshStandardMaterial color="#384248" roughness={0.55} metalness={0.58} />
        </mesh>
        <EchoDoorRelease
          position={[0, 1.18, 0]}
          rotation={[0, -Math.PI / 4, 0]}
          held={doorBHeld}
          powered={fusesSolved}
          label="DOOR B RELEASE"
        />
      </group>

      {/* Rolling Supply Trolley + Northern Transfer Dock */}
      <RollingSupplyTrolley
        position={[trolleyPos.x, 0, trolleyPos.z]}
        yaw={trolleyPos.yaw}
        docked={trolleyDocked}
        carried={trolleyCarried}
        label="TROLLEY"
      />
      <TransferDock
        position={[dockX, 0, dockZ]}
        active={trolleyDocked}
        label="DOCK NORTH"
      />

      {/* Northern Transfer Exit Panel + Sealed Exit Door */}
      <DoorControlPanel position={EXIT_PANEL_POS} rotation={[0, -Math.PI / 6, 0]} solved={solved} />
      {trolleyDocked && !solved && (
        <InteractableBeacon position={[EXIT_PANEL_POS[0], EXIT_PANEL_POS[1] + 0.65, EXIT_PANEL_POS[2]]} label="EXIT" active={false} color="#6cdcd0" />
      )}
      <SealedDoor position={SEALED_DOOR_POS} solved={solved} />

      <DustMotes count={140} area={[9.8, 4.4, 24]} color="#c4d6dc" opacity={0.22} />
    </>
  )
}
