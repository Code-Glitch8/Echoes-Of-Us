import { DiegeticLabel, FlickerPointLight, GLBAsset, TexturedSlab } from './ChapterProps'
import { SealedDoor } from '../gameplay/PuzzleSystem'
import {
  CounterweightRail,
  CounterweightSled,
  InteractableBeacon,
  LiftPlatform,
  WinchController,
} from '../gameplay/LevelMechanisms'
import { DustMotes } from '../effects/DustMotes'
import { CHAPTER_CONFIGS } from '../data/chapters'
import type { Level3State } from '../gameplay/levelState'

export type Level03ServiceSpineProps = {
  state: Level3State
  solved: boolean
  liftHeight: number
}

const RAIL_LOCK_POSITIONS: [number, number, number] = [-3.5, 0, 3.5]
const PIT_CENTER: [number, number, number] = [0, 0, -0.5]
const CATWALK_Y = 2.25

/**
 * LEVEL 3 — THE SERVICE SPINE: The Unmanned Lift
 * 20×18m (X: -9.5..9.5, Z: -8.5..8.5) industrial machinery shaft with
 * recessed central lift pit, dual Echo winches, counterweight rail, and upper catwalk.
 */
export function Level03ServiceSpine({
  state,
  solved,
  liftHeight,
}: Level03ServiceSpineProps) {
  const cfg = CHAPTER_CONFIGS[3]
  const clampedLift = Math.max(0, Math.min(1, liftHeight))
  const sledX = Number.isFinite(state.sledX)
    ? state.sledX
    : (RAIL_LOCK_POSITIONS[state.sledIndex] ?? -5.4)
  const cwBalanced = state.sledIndex === 1 || solved
  const winchesSynced = state.winchesSynced || (state.westWinchActive && state.eastWinchActive) || solved
  const liftReady = winchesSynced && cwBalanced

  return (
    <>
      <color attach="background" args={[cfg.bgColor]} />
      <fog attach="fog" args={[cfg.fogColor, cfg.fogNear, cfg.fogFar]} />

      {/* Industrial machinery lighting — sodium-amber work pools vs cool steel shaft fill */}
      <ambientLight intensity={0.26} color="#9eb0ba" />
      <hemisphereLight args={['#a9bcc6', '#21262a', 0.42]} />
      <directionalLight
        position={[-5, 11, 4]}
        intensity={0.85}
        color="#c6d6de"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />

      {/* Overhead shaft & work bay fixtures */}
      <pointLight position={[0, 6.2, -0.5]} intensity={14} distance={22} decay={1.9} color="#c4d6de" />
      <FlickerPointLight position={[-7.4, 3.6, -1.2]} baseIntensity={9.5} distance={13} seed={0.8} color="#eba454" />
      <pointLight position={[7.4, 3.6, -1.2]} intensity={9.5} distance={13} decay={2} color="#eba454" />
      <pointLight position={[0, 3.4, 4.2]} intensity={cwBalanced ? 7.5 : 5.2} distance={12} decay={2} color={cwBalanced ? '#6cdcd0' : '#dfaa62'} />
      <pointLight position={[0, -0.45, -0.5]} intensity={3.2} distance={7.5} decay={2} color="#d68238" />
      <pointLight position={[0, 4.2, -6.4]} intensity={solved ? 10 : 5.5} distance={12} decay={2} color={solved ? '#7fd6e6' : '#e09d52'} />
      <pointLight position={[4.0, 2.5, 6.0]} intensity={5.2} distance={8} decay={2} color="#ebc07c" />

      {/* Main industrial deck built as 4 non-overlapping slabs around the 4.2×4.2m lift pit */}
      {/* Pit hole spans X: -2.1..2.1, Z: -2.6..1.6 */}
      <TexturedSlab texDir="diamond_plate_steel" size={[19.4, 0.16, 7.1]} position={[0, -0.08, 5.15]} repeat={[8, 3]} colorTint="#aeb8be" />
      <TexturedSlab texDir="diamond_plate_steel" size={[19.4, 0.16, 6.1]} position={[0, -0.08, -5.65]} repeat={[8, 3]} colorTint="#a6b0b6" />
      <TexturedSlab texDir="concrete_aged" size={[7.6, 0.16, 4.2]} position={[-5.9, -0.08, -0.5]} repeat={[3, 2]} colorTint="#a8aeb0" />
      <TexturedSlab texDir="concrete_aged" size={[7.6, 0.16, 4.2]} position={[5.9, -0.08, -0.5]} repeat={[3, 2]} colorTint="#a8aeb0" />
      {/* Exit alcove beyond north SealedDoor */}
      <TexturedSlab texDir="diamond_plate_steel" size={[3.4, 0.16, 3.6]} position={[0, -0.09, -10.3]} repeat={[2, 2]} colorTint="#8e9ba2" />

      {/* Central lift pit sump & inner concrete lining ([0, -1.2, -0.5], 4.2×4.2m) */}
      <group position={[0, 0, -0.5]}>
        <TexturedSlab texDir="concrete_aged" size={[4.4, 0.18, 4.4]} position={[0, -1.29, 0]} repeat={[2, 2]} colorTint="#6c7276" />
        <TexturedSlab texDir="concrete_aged" size={[0.2, 1.24, 4.4]} position={[-2.18, -0.62, 0]} repeat={[2, 1]} colorTint="#6c7276" />
        <TexturedSlab texDir="concrete_aged" size={[0.2, 1.24, 4.4]} position={[2.18, -0.62, 0]} repeat={[2, 1]} colorTint="#6c7276" />
        <TexturedSlab texDir="concrete_aged" size={[4.4, 1.24, 0.2]} position={[0, -0.62, -2.18]} repeat={[2, 1]} colorTint="#6c7276" />
        <TexturedSlab texDir="concrete_aged" size={[4.4, 1.24, 0.2]} position={[0, -0.62, 2.18]} repeat={[2, 1]} colorTint="#6c7276" />
        {/* Hazard stripe pit curb */}
        <TexturedSlab texDir="hazard_stripe" size={[4.5, 0.02, 0.18]} position={[0, 0.008, 2.16]} repeat={[6, 1]} />
        <TexturedSlab texDir="hazard_stripe" size={[4.5, 0.02, 0.18]} position={[0, 0.008, -2.16]} repeat={[6, 1]} />
        <TexturedSlab texDir="hazard_stripe" size={[0.18, 0.02, 4.5]} position={[-2.16, 0.008, 0]} repeat={[1, 6]} />
        <TexturedSlab texDir="hazard_stripe" size={[0.18, 0.02, 4.5]} position={[2.16, 0.008, 0]} repeat={[1, 6]} />
      </group>

      {/* Pit safety rails matching CHAPTER_CONFIGS[3].colliders EXACTLY (wide N/S boarding gates X: -1.15..1.15) */}
      {[
        { pos: [-2.18, 0.525, -0.5] as [number, number, number], size: [0.1, 1.05, 4.32] as [number, number, number] },
        { pos: [2.18, 0.525, -0.5] as [number, number, number], size: [0.1, 1.05, 4.32] as [number, number, number] },
        { pos: [-1.65, 0.525, 1.6] as [number, number, number], size: [0.96, 1.05, 0.1] as [number, number, number] },
        { pos: [1.65, 0.525, 1.6] as [number, number, number], size: [0.96, 1.05, 0.1] as [number, number, number] },
        { pos: [-1.65, 0.525, -2.6] as [number, number, number], size: [0.96, 1.05, 0.1] as [number, number, number] },
        { pos: [1.65, 0.525, -2.6] as [number, number, number], size: [0.96, 1.05, 0.1] as [number, number, number] },
      ].map((rail, i) => (
        <group key={`l3-rail-${i}`} position={rail.pos}>
          {/* Top handrail */}
          <mesh position={[0, rail.size[1] * 0.45, 0]} castShadow>
            <boxGeometry args={[rail.size[0], 0.07, rail.size[2]]} />
            <meshStandardMaterial color="#d4a03a" roughness={0.42} metalness={0.55} />
          </mesh>
          {/* Mid bar */}
          <mesh position={[0, 0, 0]} castShadow>
            <boxGeometry args={[rail.size[0] * 0.85, 0.045, rail.size[2] * 0.85]} />
            <meshStandardMaterial color="#464f56" roughness={0.48} metalness={0.68} />
          </mesh>
          {/* Corner stanchions */}
          <mesh position={[rail.size[0] > rail.size[2] ? -rail.size[0] * 0.44 : 0, 0, rail.size[2] > rail.size[0] ? -rail.size[2] * 0.44 : 0]} castShadow>
            <boxGeometry args={[0.08, rail.size[1], 0.08]} />
            <meshStandardMaterial color="#363e45" roughness={0.48} metalness={0.72} />
          </mesh>
          <mesh position={[rail.size[0] > rail.size[2] ? rail.size[0] * 0.44 : 0, 0, rail.size[2] > rail.size[0] ? rail.size[2] * 0.44 : 0]} castShadow>
            <boxGeometry args={[0.08, rail.size[1], 0.08]} />
            <meshStandardMaterial color="#363e45" roughness={0.48} metalness={0.72} />
          </mesh>
        </group>
      ))}

      {/* Soaring concrete perimeter shaft walls (inner faces at X = ±9.5, Z = ±8.5, height 7.4m) */}
      <TexturedSlab texDir="concrete_aged" size={[0.36, 7.4, 17.6]} position={[-9.68, 3.7, 0]} repeat={[6, 3]} colorTint="#8d969c" />
      <TexturedSlab texDir="concrete_aged" size={[0.36, 7.4, 17.6]} position={[9.68, 3.7, 0]} repeat={[6, 3]} colorTint="#8d969c" />
      <TexturedSlab texDir="concrete_aged" size={[19.6, 7.4, 0.36]} position={[0, 3.7, 8.68]} repeat={[6, 3]} colorTint="#8d969c" />
      {/* North bulkhead framing SealedDoor opening */}
      <TexturedSlab texDir="concrete_aged" size={[8.3, 7.4, 0.36]} position={[-5.55, 3.7, -8.68]} repeat={[3, 3]} colorTint="#899298" />
      <TexturedSlab texDir="concrete_aged" size={[8.3, 7.4, 0.36]} position={[5.55, 3.7, -8.68]} repeat={[3, 3]} colorTint="#899298" />
      <TexturedSlab texDir="concrete_aged" size={[2.9, 3.85, 0.36]} position={[0, 5.475, -8.68]} repeat={[1, 2]} colorTint="#899298" />
      {/* Exit alcove walls */}
      <GLBAsset label="exit l" file="environment/wall-modular-4m.glb" position={[-1.95, 0, -10.5]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="exit r" file="environment/wall-modular-4m.glb" position={[1.95, 0, -10.5]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="exit end" file="environment/wall-damaged-4m.glb" position={[0, 0, -12.1]} />
      <GLBAsset label="north frame" file="environment/wall-door-frame.glb" position={[0, 0, -8.56]} />

      {/* Tall industrial ceiling & steel structural I-beams / trusses */}
      <TexturedSlab texDir="painted_metal_grey" size={[19.8, 0.25, 17.8]} position={[0, 7.48, 0]} repeat={[6, 6]} receiveShadow={false} colorTint="#565f66" />
      {[-6.0, -2.0, 2.0, 6.0].map((z) => (
        <mesh key={`l3-beam-x-${z}`} position={[0, 6.95, z]}>
          <boxGeometry args={[19.4, 0.42, 0.28]} />
          <meshStandardMaterial color="#343d44" metalness={0.78} roughness={0.44} />
        </mesh>
      ))}
      {[-9.3, -4.6, 4.6, 9.3].map((x) => (
        <group key={`l3-col-${x}`}>
          <mesh position={[x, 3.7, -8.38]}>
            <boxGeometry args={[0.32, 7.4, 0.32]} />
            <meshStandardMaterial color="#384148" metalness={0.74} roughness={0.46} />
          </mesh>
          <mesh position={[x, 3.7, 8.38]}>
            <boxGeometry args={[0.32, 7.4, 0.32]} />
            <meshStandardMaterial color="#384148" metalness={0.74} roughness={0.46} />
          </mesh>
        </group>
      ))}

      {/* Upper maintenance catwalk framing north shaft overlook + east/west high walkways */}
      <group position={[0, CATWALK_Y, -7.2]}>
        <TexturedSlab texDir="diamond_plate_steel" size={[18.8, 0.14, 1.9]} position={[0, 0, 0]} repeat={[8, 1]} colorTint="#707d85" />
        <mesh position={[0, 0.56, 0.9]}>
          <boxGeometry args={[18.8, 0.06, 0.06]} />
          <meshStandardMaterial color="#d4a03a" roughness={0.45} metalness={0.55} />
        </mesh>
        <mesh position={[0, 1.02, 0.9]}>
          <boxGeometry args={[18.8, 0.07, 0.07]} />
          <meshStandardMaterial color="#d4a03a" roughness={0.45} metalness={0.55} />
        </mesh>
      </group>
      {[-8.4, 8.4].map((x) => (
        <group key={`l3-hi-cw-${x}`} position={[x, 4.5, 0]}>
          <TexturedSlab texDir="diamond_plate_steel" size={[1.8, 0.12, 16.4]} position={[0, 0, 0]} repeat={[1, 7]} colorTint="#637078" />
          <mesh position={[x < 0 ? 0.85 : -0.85, 0.95, 0]}>
            <boxGeometry args={[0.06, 0.06, 16.4]} />
            <meshStandardMaterial color="#58646c" roughness={0.48} metalness={0.7} />
          </mesh>
        </group>
      ))}

      {/* Overhead pipe runs & shaft ventilation */}
      <GLBAsset label="pipes w1" file="environment/wall-pipes-module.glb" position={[-9.32, 3.1, -4.0]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="pipes w2" file="environment/wall-pipes-module.glb" position={[-9.32, 3.1, 3.2]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="pipes e1" file="environment/wall-pipes-module.glb" position={[9.32, 3.1, -4.0]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="pipes e2" file="environment/wall-pipes-module.glb" position={[9.32, 3.1, 3.2]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="vent n" file="environment/ventilation-grille.glb" position={[-4.8, 5.4, -8.46]} />
      <GLBAsset label="vent s" file="environment/ventilation-grille.glb" position={[4.8, 5.4, 8.46]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="cables winch w" file="medical/exposed-cable-bundle.glb" position={[-9.3, 4.9, -1.2]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="cables winch e" file="medical/exposed-cable-bundle.glb" position={[9.3, 4.9, -1.2]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="emerg n" file="environment/emergency-light.glb" position={[-2.9, 4.0, -8.44]} />
      <GLBAsset label="exit sign" file="medical/fire-safety-sign.glb" position={[0, 3.9, -8.42]} />
      <GLBAsset label="fire ext" file="medical/fire-extinguisher.glb" position={[2.8, 0, -7.85]} />

      {/* Overhead steel hoist cables connecting West/East Winches into central lift shaft */}
      <mesh position={[-4.0, 5.5, -1.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.045, 0.045, 7.6, 8]} />
        <meshStandardMaterial color={state.westWinchActive ? '#6ddbd0' : '#4a545c'} metalness={0.85} roughness={0.32} />
      </mesh>
      <mesh position={[4.0, 5.5, -1.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.045, 0.045, 7.6, 8]} />
        <meshStandardMaterial color={state.eastWinchActive ? '#6ddbd0' : '#4a545c'} metalness={0.85} roughness={0.32} />
      </mesh>

      {/* Maintenance instruction board at [-9.2, 1.8, 5.5] (west wall facing east) */}
      <group position={[-9.2, 1.8, 5.5]} rotation={[0, Math.PI / 2, 0]}>
        <GLBAsset label="maintenance board" file="medical/noticeboard.glb" position={[0, 0, 0]} />
        <DiegeticLabel text="1:1 LIFT" position={[0, 0.85, 0.14]} active={liftReady} />
      </group>

      {/* Maintenance desk at [4.0, 0, 6.0] */}
      <group position={[4.0, 0, 6.0]} rotation={[0, -0.35, 0]}>
        <GLBAsset label="maintenance desk" file="archive/archive-desk.glb" position={[0, 0, 0]} />
        <GLBAsset label="desk lamp" file="archive/desk-lamp.glb" position={[-0.45, 0.77, -0.1]} rotation={[0, 0.6, 0]} />
        <GLBAsset label="desk clipboard" file="medical/clipboard.glb" position={[0.18, 0.77, 0.08]} rotation={[0, -0.3, 0]} />
        <GLBAsset label="desk chair" file="archive/office-chair.glb" position={[0.05, 0, 0.88]} rotation={[0, Math.PI + 0.25, 0]} />
      </group>

      {/* Storage cabinets along perimeter walls */}
      <GLBAsset label="storage cab ne" file="furniture/storage-cabinet.glb" position={[8.8, 0, -5.6]} rotation={[0, -Math.PI / 2, 0]} ground />
      <GLBAsset label="storage cab nw" file="furniture/storage-cabinet.glb" position={[-8.8, 0, -5.6]} rotation={[0, Math.PI / 2, 0]} ground />
      <GLBAsset label="storage cab se" file="furniture/storage-cabinet.glb" position={[8.8, 0, 5.6]} rotation={[0, -Math.PI / 2, 0]} ground />
      <GLBAsset label="shelf sw" file="furniture/shelf-unit.glb" position={[-6.8, 0, 7.85]} rotation={[0, Math.PI, 0]} />

      {/* Winch housings matching l3-winch-housing-w / l3-winch-housing-e */}
      <TexturedSlab texDir="painted_metal_grey" size={[0.92, 1.55, 2.8]} position={[-8.55, 0.775, -1.2]} repeat={[1, 2]} colorTint="#545f66" />
      <TexturedSlab texDir="painted_metal_grey" size={[0.92, 1.55, 2.8]} position={[8.55, 0.775, -1.2]} repeat={[1, 2]} colorTint="#545f66" />

      {/* === Level 3 Interactive Mechanisms === */}
      <LiftPlatform
        position={PIT_CENTER}
        heightOffset={clampedLift * 2.25}
        balanced={cwBalanced}
        chainsTight={winchesSynced}
      />

      {/* West Winch (Echo A) */}
      <WinchController
        position={[-7.4, 0, -1.2]}
        side="west"
        brakeReleased={state.westBrakeReleased || solved}
        active={state.westWinchActive || solved}
        label="ECHO A · WEST"
      />
      <InteractableBeacon position={[-7.4, 1.95, -0.35]} label="W-BRAKE" active={state.westBrakeReleased || solved} color="#8ab8d0" />
      <InteractableBeacon position={[-7.4, 1.95, -2.05]} label="W-WINCH" active={state.westWinchActive || solved} color="#8ab8d0" />

      {/* East Winch (Echo B) */}
      <WinchController
        position={[7.4, 0, -1.2]}
        side="east"
        brakeReleased={state.eastLockReleased || solved}
        active={state.eastWinchActive || solved}
        label="ECHO B · EAST"
      />
      <InteractableBeacon position={[7.4, 1.95, -0.35]} label="E-LOCK" active={state.eastLockReleased || solved} color="#e5b064" />
      <InteractableBeacon position={[7.4, 1.95, -2.05]} label="E-WINCH" active={state.eastWinchActive || solved} color="#e5b064" />

      {/* Counterweight Rail & Sliding Sled at z = 4.2 */}
      <CounterweightRail
        z={4.2}
        startX={-6.5}
        endX={6.5}
        lockPositions={RAIL_LOCK_POSITIONS}
      />
      <CounterweightSled
        x={sledX}
        z={4.2}
        balanced={cwBalanced}
        label="CW-01"
      />
      <DiegeticLabel text="1:1" position={[0, 1.15, 4.2]} active={cwBalanced} />

      {/* Main lift brake pedestal [0, 0, 2.2] */}
      <group position={[0, 0, 2.2]}>
        <mesh position={[0, 0.59, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.44, 1.18, 0.44]} />
          <meshStandardMaterial color="#3c464d" metalness={0.68} roughness={0.42} />
        </mesh>
        <mesh position={[0, 1.24, 0]} rotation={[state.liftRaised || solved ? -0.55 : 0.55, 0, 0]} castShadow>
          <boxGeometry args={[0.08, 0.42, 0.08]} />
          <meshStandardMaterial color={liftReady ? '#55ded0' : '#d89042'} emissive={liftReady ? '#2cb5a8' : '#7a4514'} emissiveIntensity={liftReady ? 1.1 : 0.4} roughness={0.38} metalness={0.5} />
        </mesh>
        <InteractableBeacon position={[0, 1.85, 0]} label="MAIN BRAKE" active={state.liftRaised || solved} color={liftReady ? '#6cdcd0' : '#e09a4e'} />
      </group>

      {/* Exit lever pedestal [0, 0, -5.6] */}
      <group position={[0, 0, -5.6]}>
        <mesh position={[0, 0.61, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.44, 1.22, 0.44]} />
          <meshStandardMaterial color="#3c464d" metalness={0.68} roughness={0.42} />
        </mesh>
        <mesh position={[0, 1.28, 0]} rotation={[state.exitLeverPulled || solved ? -0.55 : 0.55, 0, 0]} castShadow>
          <boxGeometry args={[0.08, 0.42, 0.08]} />
          <meshStandardMaterial color={solved ? '#55ded0' : '#e09a4e'} emissive={solved ? '#2cb5a8' : '#804c18'} emissiveIntensity={solved ? 1.3 : 0.4} roughness={0.38} metalness={0.5} />
        </mesh>
        <InteractableBeacon position={[0, 1.9, 0]} label="EXIT LEVER" active={state.exitLeverPulled || solved} color="#76dfd4" />
      </group>

      <SealedDoor position={[0, 0, -8.5]} solved={solved} />

      <DustMotes count={180} area={[17.5, 6.8, 16]} color="#c0ccd4" opacity={0.25} />
    </>
  )
}
