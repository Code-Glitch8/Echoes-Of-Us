import { useMemo } from 'react'
import * as THREE from 'three'
import { DiegeticLabel, FlickerPointLight, GLBAsset, TexturedSlab } from './ChapterProps'
import { DoorControlPanel, SealedDoor } from '../gameplay/PuzzleSystem'
import {
  EchoShadowGate,
  ExaminationProjector,
  InteractableBeacon,
  MemoryProjectionReceiver,
  PivotMirror,
  ProjectionShutter,
} from '../gameplay/LevelMechanisms'
import { DustMotes } from '../effects/DustMotes'
import { WARD04_POS } from '../data/chapters'
import { L1_MIRROR_TARGETS, L1_SHUTTER_TARGET } from '../gameplay/puzzleRules'
import type { Level1State } from '../gameplay/levelState'

export type Level01WardProps = {
  state: Level1State
  solved: boolean
  beamAligned: boolean
  glitchEnvFlip?: boolean
}

const PROJECTOR_POS: [number, number, number] = [5.0, 1.8, 2.0]
const MIRROR_A_POS: [number, number, number] = [-4.8, 0, -2.5]
const MIRROR_B_POS: [number, number, number] = [4.8, 0, -2.5]
const MIRROR_A_OPTIC: [number, number, number] = [-4.8, 1.25, -2.5]
const MIRROR_B_OPTIC: [number, number, number] = [4.8, 1.25, -2.5]
const RECEIVER_POS: [number, number, number] = [0, 2.3, -7.22]
const SHUTTER_POS: [number, number, number] = [0, 0, -5.6]
const POWER_SWITCH_POS: [number, number, number] = [4.6, 1.3, 2.8]
const SEALED_DOOR_POS: [number, number, number] = [0, 0, -7.42]

const UP = new THREE.Vector3(0, 1, 0)

function BeamSegment({
  from,
  to,
  color = '#8ceef0',
  radius = 0.032,
  opacity = 0.62,
}: {
  from: [number, number, number]
  to: [number, number, number]
  color?: string
  radius?: number
  opacity?: number
}) {
  const { midpoint, quaternion, length } = useMemo(() => {
    const a = new THREE.Vector3(from[0], from[1], from[2])
    const b = new THREE.Vector3(to[0], to[1], to[2])
    const delta = b.clone().sub(a)
    const len = Math.max(0.01, delta.length())
    const mid = a.clone().add(b).multiplyScalar(0.5)
    const quat = new THREE.Quaternion().setFromUnitVectors(UP, delta.clone().normalize())
    return { midpoint: mid, quaternion: quat, length: len }
  }, [from[0], from[1], from[2], to[0], to[1], to[2]])

  return (
    <group position={midpoint} quaternion={quaternion}>
      {/* Core optical ray */}
      <mesh>
        <cylinderGeometry args={[radius * 0.45, radius * 0.45, length, 8]} />
        <meshBasicMaterial color="#e8ffff" transparent opacity={Math.min(1, opacity + 0.25)} depthWrite={false} />
      </mesh>
      {/* Soft scatter halo */}
      <mesh>
        <cylinderGeometry args={[radius * 1.4, radius * 1.4, length, 10]} />
        <meshBasicMaterial color={color} transparent opacity={opacity * 0.38} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  )
}

function getDeflectedEndpoint(
  origin: [number, number, number],
  step: number,
): [number, number, number] {
  const ang = step * (Math.PI / 2) + 0.45
  return [
    origin[0] + Math.sin(ang) * 2.35,
    origin[1] - 0.12,
    origin[2] + Math.cos(ang) * 2.35,
  ]
}

/**
 * LEVEL 1 — THE WARD: A Shadow Is a Memory
 * Exact Ward 04 recognizable architecture built from shared Ward 04 textures & GLB models,
 * sized 1:1 to CHAPTER_CONFIGS[1] (X: -7.5..7.5, Z: -7.5..7.5) with NO raised ledge and NO old plate.
 */
export function Level01Ward({
  state,
  solved,
  beamAligned,
  glitchEnvFlip = false,
}: Level01WardProps) {
  const mirrorAAligned = state.mirrorAStep === L1_MIRROR_TARGETS.mirrorA || solved
  const mirrorBAligned = state.mirrorBStep === L1_MIRROR_TARGETS.mirrorB || solved
  const shutterAligned = state.shutterStep === L1_SHUTTER_TARGET || solved
  const powerOn = state.powerOn || solved
  const effectiveBeamAligned = beamAligned || (powerOn && mirrorAAligned && mirrorBAligned)

  const mirrorBDeflectEnd = useMemo(
    () => getDeflectedEndpoint(MIRROR_B_OPTIC, state.mirrorBStep),
    [state.mirrorBStep],
  )
  const mirrorADeflectEnd = useMemo(
    () => getDeflectedEndpoint(MIRROR_A_OPTIC, state.mirrorAStep),
    [state.mirrorAStep],
  )

  return (
    <>
      <color attach="background" args={['#0d1419']} />
      <fog attach="fog" args={['#141e25', 11, 32]} />

      {/* Cold hospital Ward 04 lighting matching WardEnvironment.tsx mood */}
      <ambientLight intensity={0.34} color="#bcc9ce" />
      <hemisphereLight args={['#c8d8de', '#2b353b', 0.48]} />
      <directionalLight
        position={[-5, 8.5, 3]}
        intensity={0.95}
        color="#d4e2e8"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={28}
        shadow-bias={-0.0004}
      />

      {/* Overhead fluorescent ceiling pools */}
      <pointLight position={[0, 5.9, 3.8]} intensity={14} distance={26} decay={1.8} color="#dbe9ec" />
      <FlickerPointLight position={[-3.6, 5.9, -1.6]} baseIntensity={12} distance={16} color="#dcecf0" seed={0.3} />
      <pointLight position={[3.6, 5.9, -1.6]} intensity={11} distance={24} decay={1.8} color="#d6e6ea" />

      {/* West window cold daylight seep & amber emergency accents */}
      <pointLight position={[-6.0, 3.4, 2.0]} intensity={5.0} distance={10} decay={2} color="#9fc4d4" />
      <pointLight position={[-2.6, 4.0, -6.7]} intensity={5.2} distance={9} decay={2} color="#e89a4a" />
      <pointLight position={[5.8, 3.8, 5.8]} intensity={3.8} distance={10} decay={2} color="#e29448" />
      <pointLight position={[0, 3.0, -9.8]} intensity={solved ? 9.5 : 3.2} distance={10} decay={2} color={solved ? '#7fd6e6' : '#d8924c'} />

      {/* Subtle projector beam bounce illumination */}
      {powerOn && (
        <pointLight position={[4.5, 1.8, 0.8]} intensity={3.6} distance={8} decay={2} color="#8ceef0" />
      )}
      {effectiveBeamAligned && (
        <pointLight position={[0, 2.4, -5.8]} intensity={4.8} distance={9} decay={2} color="#96f4ef" />
      )}

      {/* === Room Shell (inner faces flush at X = ±7.5, Z = ±7.5, floor top Y = 0, ceiling Y = 6.5) === */}
      <TexturedSlab texDir="floor_ceramic_tile" size={[15.6, 0.16, 15.6]} position={[0, -0.08, 0]} repeat={[6, 6]} />
      <TexturedSlab texDir="floor_ceramic_tile" size={[3.6, 0.16, 4.2]} position={[0, -0.09, -9.5]} repeat={[2, 2]} colorTint="#cad4d6" />
      <TexturedSlab texDir="ceiling_acoustic_tile" size={[15.8, 0.18, 15.8]} position={[0, 6.59, 0]} repeat={[6, 6]} receiveShadow={false} />
      <GLBAsset label="corridor ceiling" file="environment/ceiling-panel-module.glb" position={[0, 3.85, -9.4]} castShadow={false} />

      {/* Fluorescent ceiling troffer fixtures */}
      {[[-3.6, 6.49, -1.6], [0, 6.49, 3.8], [3.6, 6.49, -1.6], [0, 6.49, -1.6]].map((pos, i) => (
        <GLBAsset key={`l1-fl-${i}`} label="fluorescent light" file="environment/ceiling-light-fluorescent.glb" position={pos as [number, number, number]} castShadow={false} />
      ))}

      {/* Perimeter structural backing walls (zero gaps at ±7.5!) */}
      <TexturedSlab texDir="ward_wall_plaster" size={[0.32, 6.5, 15.6]} position={[-7.66, 3.25, 0]} repeat={[5, 2]} />
      <TexturedSlab texDir="ward_wall_wainscot" size={[0.04, 1.35, 15.2]} position={[-7.49, 0.675, 0]} repeat={[5, 1]} />
      <TexturedSlab texDir="ward_wall_plaster" size={[0.32, 6.5, 15.6]} position={[7.66, 3.25, 0]} repeat={[5, 2]} />
      <TexturedSlab texDir="ward_wall_wainscot" size={[0.04, 1.35, 15.2]} position={[7.49, 0.675, 0]} repeat={[5, 1]} />
      <TexturedSlab texDir="ward_wall_plaster" size={[15.6, 6.5, 0.32]} position={[0, 3.25, 7.66]} repeat={[5, 2]} />
      <TexturedSlab texDir="ward_wall_wainscot" size={[15.2, 1.35, 0.04]} position={[0, 0.675, 7.49]} repeat={[5, 1]} />
      {/* North bulkhead flanking SealedDoor opening (X: -1.35..1.35, Y: 0..3.55) */}
      <TexturedSlab texDir="ward_wall_plaster" size={[6.3, 6.5, 0.32]} position={[-4.5, 3.25, -7.66]} repeat={[2, 2]} />
      <TexturedSlab texDir="ward_wall_plaster" size={[6.3, 6.5, 0.32]} position={[4.5, 3.25, -7.66]} repeat={[2, 2]} />
      <TexturedSlab texDir="ward_wall_plaster" size={[2.9, 2.95, 0.32]} position={[0, 5.025, -7.66]} repeat={[1, 1]} />
      <TexturedSlab texDir="ward_wall_wainscot" size={[6.1, 1.35, 0.04]} position={[-4.45, 0.675, -7.49]} repeat={[2, 1]} />
      <TexturedSlab texDir="ward_wall_wainscot" size={[6.1, 1.35, 0.04]} position={[4.45, 0.675, -7.49]} repeat={[2, 1]} />

      {/* Exit corridor alcove beyond SealedDoor */}
      <GLBAsset label="corridor left" file="environment/wall-modular-4m.glb" position={[-1.95, 0, -9.45]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="corridor right" file="environment/wall-modular-4m.glb" position={[1.95, 0, -9.45]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="corridor end" file="environment/wall-damaged-4m.glb" position={[0, 0, -11.35]} />
      <GLBAsset label="corridor lamp" file="environment/emergency-light.glb" position={[0, 3.15, -11.18]} />

      {/* Ward 04 corner pilasters & architectural dressing */}
      {[[-7.38, 0, -7.38], [7.38, 0, -7.38], [-7.38, 0, 7.38], [7.38, 0, 7.38]].map((pos, i) => (
        <GLBAsset key={`l1-cn-${i}`} label="corner pilaster" file="environment/wall-corner-inner.glb" position={pos as [number, number, number]} scale={[1.18, 1, 1.18]} />
      ))}
      <GLBAsset label="north door frame" file="environment/wall-door-frame.glb" position={[0, 0, -7.45]} />
      <GLBAsset label="side ward door" file="environment/door-standard.glb" position={[-3.6, 0, 7.42]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="west window 1" file="environment/window-frosted.glb" position={[-7.42, 2.85, -1.6]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="west window 2" file="environment/window-frosted.glb" position={[-7.42, 2.85, 2.4]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="pipes east" file="environment/wall-pipes-module.glb" position={[7.4, 4.45, -2.5]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="pipes north" file="environment/wall-pipes-module.glb" position={[-4.5, 4.45, -7.4]} />
      <GLBAsset label="electrical panel" file="environment/electrical-panel.glb" position={[WARD04_POS.electricalPanel.x, 1.45, WARD04_POS.electricalPanel.z]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="handrail east" file="environment/wall-handrail.glb" position={[7.4, 0.96, 3.25]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="handrail west" file="environment/wall-handrail.glb" position={[-7.4, 0.96, -0.85]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="vent north" file="environment/ventilation-grille.glb" position={[4.2, 5.25, -7.4]} />
      <GLBAsset label="vent west" file="environment/ventilation-grille.glb" position={[-7.4, 5.25, 0.8]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="emerg north" file="environment/emergency-light.glb" position={[-2.6, 4.05, -7.4]} />
      <GLBAsset label="emerg south" file="environment/emergency-light.glb" position={[5.6, 3.95, 7.4]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="wall clock" file="medical/wall-clock.glb" position={[4.2, 3.85, -7.42]} playClip="Tick" />
      <GLBAsset label="intercom north" file="medical/intercom-speaker.glb" position={[-2.85, 1.72, -7.42]} />
      <GLBAsset label="headwall panel" file="medical/wall-control-panel.glb" position={[0, 1.72, 7.42]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="dispenser south" file="medical/wall-dispenser.glb" position={[-2.35, 1.66, 7.42]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="dispenser north" file="medical/wall-dispenser.glb" position={[2.65, 1.66, -7.42]} />
      <GLBAsset label="exit safety sign" file="medical/fire-safety-sign.glb" position={[0, 3.88, -7.4]} />
      <GLBAsset label="fire extinguisher" file="medical/fire-extinguisher.glb" position={[-6.4, 0, -6.9]} rotation={[0, 0.55, 0]} />
      <GLBAsset label="noticeboard" file="medical/noticeboard.glb" position={[7.4, 1.88, 0.8]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="cables west" file="medical/exposed-cable-bundle.glb" position={[-7.4, 5.15, -3.5]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="cables south" file="medical/exposed-cable-bundle.glb" position={[3.2, 5.05, 7.4]} rotation={[0, Math.PI, 0]} />

      {/* Subtle aging decals (staggered Y + polygonOffset, zero z-fighting) */}
      <GLBAsset label="grime bed" file="environment/decal-grime-puddle.glb" position={[-1.4, 0.014, 4.8]} castShadow={false} polygonOffset />
      <GLBAsset label="grime north" file="environment/decal-grime-puddle.glb" position={[3.8, 0.016, -4.1]} rotation={[0, 0.8, 0]} scale={1.15} castShadow={false} polygonOffset />
      <GLBAsset label="scuff center" file="environment/decal-scuff-marks.glb" position={[0.2, 0.018, 0.4]} rotation={[0, 0.25, 0]} castShadow={false} polygonOffset />
      <GLBAsset label="water leak" file="environment/decal-water-leak.glb" position={[7.38, 3.3, -4.6]} rotation={[0, -Math.PI / 2, 0]} castShadow={false} polygonOffset />

      {/* === Exact Ward 04 Furniture matched 1:1 to WARD04_POS & WARD04_BLOCKS === */}
      <GLBAsset label="hospital bed" file="furniture/adjustable-hospital-bed.glb" position={[WARD04_POS.bed.x, 0, WARD04_POS.bed.z]} rotation={[0, Math.PI / 2, 0]} scale={1.0} ground />
      <GLBAsset label="patient monitor" file="furniture/hospital-patient-monitor.glb" position={[WARD04_POS.monitor.x, 0, WARD04_POS.monitor.z]} rotation={[0, -Math.PI / 2, 0]} scale={0.58} ground />
      <GLBAsset label="iv stand" file="furniture/abandoned-iv-stand.glb" position={[WARD04_POS.iv.x, 0, WARD04_POS.iv.z]} rotation={[0, 0.5, 0]} scale={0.95} ground />
      <GLBAsset label="bedside cabinet" file="furniture/hospital-bedside-cabinet.glb" position={[WARD04_POS.bedsideCabinet.x, 0, WARD04_POS.bedsideCabinet.z]} rotation={[0, Math.PI / 2, 0]} scale={0.72} ground />
      <GLBAsset label="visitor chair l1" file="furniture/visitor-chair.glb" position={[WARD04_POS.visitorChairL1.x, 0, WARD04_POS.visitorChairL1.z]} rotation={[0, 0.45, 0]} ground />
      <GLBAsset label="privacy screen" file="furniture/hospital-privacy-screen.glb" position={[WARD04_POS.privacyScreen.x, 0, WARD04_POS.privacyScreen.z]} rotation={[0, Math.PI / 2, 0]} ground />
      <GLBAsset label="crash cart" file="furniture/medical-crash-cart.glb" position={[WARD04_POS.crashCart.x, 0, WARD04_POS.crashCart.z]} rotation={[0, Math.PI / 2, 0]} scale={0.68} ground />
      <GLBAsset label="storage cabinet" file="furniture/storage-cabinet.glb" position={[WARD04_POS.storage.x, 0, WARD04_POS.storage.z]} rotation={[0, Math.PI / 2, 0]} ground />
      <GLBAsset label="wheelchair" file="furniture/hospital-wheelchair.glb" position={[WARD04_POS.wheelchair.x, 0, WARD04_POS.wheelchair.z]} rotation={[0, 0.65, 0]} ground />
      <GLBAsset label="mobility walker" file="furniture/mobility-walker-frame.glb" position={[WARD04_POS.walker.x, 0, WARD04_POS.walker.z]} rotation={[0, -0.45, 0]} scale={0.55} ground />
      <GLBAsset label="supply table" file="furniture/side-table.glb" position={[WARD04_POS.supplyTable.x, 0, WARD04_POS.supplyTable.z]} rotation={[0, -Math.PI / 6, 0]} ground />

      {/* Subtle clue storytelling props matching CHAPTER_CLUES[1] */}
      <GLBAsset label="curtain rail" file="medical/curtain-rail-set.glb" position={[-2.1, 0.12, 4.85]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="personal belongings" file="medical/personal-belongings.glb" position={[-1.45, 0, 6.25]} rotation={[0, 0.35, 0]} ground />
      <GLBAsset label="patient chart" file="medical/patient-chart.glb" position={[WARD04_POS.bedsideCabinet.x, 1.13, WARD04_POS.bedsideCabinet.z - 0.12]} rotation={[0, 1.25, 0]} />
      <GLBAsset label="clipboard" file="medical/clipboard.glb" position={[WARD04_POS.bedsideCabinet.x, 1.13, WARD04_POS.bedsideCabinet.z + 0.18]} rotation={[0, 1.85, 0]} />
      <GLBAsset label="bp monitor" file="medical/blood-pressure-monitor.glb" position={[WARD04_POS.supplyTable.x - 0.16, 0.87, WARD04_POS.supplyTable.z - 0.05]} rotation={[0, -0.45, 0]} />
      <GLBAsset label="medical tray" file="medical/medical-tray.glb" position={[WARD04_POS.supplyTable.x + 0.14, 0.87, WARD04_POS.supplyTable.z + 0.08]} scale={0.78} />
      <GLBAsset
        label="two brothers photo"
        file={glitchEnvFlip ? 'archive/photo-frame-b.glb' : 'archive/photo-frame-a.glb'}
        position={[WARD04_POS.supplyTable.x - 0.02, 0.87, WARD04_POS.supplyTable.z + 0.2]}
        rotation={[0, -0.35, 0]}
      />
      <GLBAsset label="medical diagram plaque" file="medical/paper-files-folder.glb" position={[WARD04_POS.supplyTable.x + 0.25, 0.87, WARD04_POS.supplyTable.z - 0.12]} />

      {/* Grounded projector tripod stand reaching y=0 under ExaminationProjector [5.0, 1.8, 2.0] */}
      <mesh position={[PROJECTOR_POS[0], PROJECTOR_POS[1] * 0.5, PROJECTOR_POS[2]]} castShadow>
        <cylinderGeometry args={[0.045, 0.06, PROJECTOR_POS[1], 10]} />
        <meshStandardMaterial color="#374249" metalness={0.78} roughness={0.36} />
      </mesh>
      <mesh position={[PROJECTOR_POS[0], 0.04, PROJECTOR_POS[2]]} receiveShadow>
        <cylinderGeometry args={[0.24, 0.28, 0.08, 12]} />
        <meshStandardMaterial color="#2c353b" metalness={0.72} roughness={0.44} />
      </mesh>

      {/* Power switch beacon & compact wall-style box behind privacy screen ([4.6, 1.3, 2.8]) */}
      <group position={POWER_SWITCH_POS}>
        <mesh castShadow>
          <boxGeometry args={[0.18, 0.28, 0.1]} />
          <meshStandardMaterial color="#343f46" metalness={0.65} roughness={0.42} />
        </mesh>
        <mesh position={[0, 0, -0.058]}>
          <boxGeometry args={[0.07, 0.11, 0.03]} />
          <meshStandardMaterial
            color={powerOn ? '#7ef0e4' : '#e59546'}
            emissive={powerOn ? '#45d8ca' : '#d67a28'}
            emissiveIntensity={powerOn ? 1.8 : 0.9}
            roughness={0.3}
          />
        </mesh>
      </group>
      {!powerOn && (
        <InteractableBeacon position={[POWER_SWITCH_POS[0], POWER_SWITCH_POS[1] + 0.5, POWER_SWITCH_POS[2]]} label="POWER" color="#e8a454" />
      )}

      {/* === Level 1 Optical & Shadow Mechanisms === */}
      <ExaminationProjector
        position={PROJECTOR_POS}
        powered={powerOn}
        beamTarget={powerOn ? MIRROR_B_OPTIC : undefined}
        beamColor="#8ceef0"
      />

      {/* Live routed optical beam segments: Projector -> Mirror B -> Mirror A -> North Wall Receiver */}
      {powerOn && (
        mirrorBAligned ? (
          <>
            <BeamSegment from={MIRROR_B_OPTIC} to={MIRROR_A_OPTIC} color="#8ceef0" />
            {mirrorAAligned ? (
              <BeamSegment from={MIRROR_A_OPTIC} to={RECEIVER_POS} color="#9cf7ec" radius={0.038} opacity={0.76} />
            ) : (
              <BeamSegment from={MIRROR_A_OPTIC} to={mirrorADeflectEnd} color="#9ad6e2" radius={0.024} opacity={0.34} />
            )}
          </>
        ) : (
          <BeamSegment from={MIRROR_B_OPTIC} to={mirrorBDeflectEnd} color="#9ad6e2" radius={0.024} opacity={0.34} />
        )
      )}

      <PivotMirror
        position={MIRROR_A_POS}
        step={state.mirrorAStep}
        aligned={mirrorAAligned}
        label="MIRROR A"
      />
      <DiegeticLabel text={`A ${state.mirrorAStep}/4`} position={[MIRROR_A_POS[0], 1.98, MIRROR_A_POS[2]]} active={mirrorAAligned} />

      <PivotMirror
        position={MIRROR_B_POS}
        step={state.mirrorBStep}
        aligned={mirrorBAligned}
        label="MIRROR B"
      />
      <DiegeticLabel text={`B ${state.mirrorBStep}/4`} position={[MIRROR_B_POS[0], 1.98, MIRROR_B_POS[2]]} active={mirrorBAligned} />

      {/* Three Echo Shadow Gates (optical sensor frames — NOT pressure plates!) */}
      <EchoShadowGate position={[-3.6, 0, -0.5]} order={0} active={state.shadowStage >= 1 || solved} label="GATE A" />
      <EchoShadowGate position={[0, 0, -1.8]} order={1} active={state.shadowStage >= 2 || solved} label="GATE B" />
      <EchoShadowGate position={[3.6, 0, -0.5]} order={2} active={state.shadowStage >= 3 || solved} label="GATE C" />

      {/* North wall Memory Projection Receiver & Optical Shutter */}
      <MemoryProjectionReceiver
        position={RECEIVER_POS}
        beamAligned={effectiveBeamAligned}
        progress={solved ? 3 : state.shadowStage}
        shutterAligned={shutterAligned}
        revealedText="WARD 04"
      />
      <ProjectionShutter
        position={SHUTTER_POS}
        step={state.shutterStep}
        aligned={shutterAligned}
        label="SHUTTER"
      />
      <DiegeticLabel text={`${state.shutterStep}/4`} position={[SHUTTER_POS[0], 1.92, SHUTTER_POS[2]]} active={shutterAligned} />

      {/* Exit Door & Control Panel */}
      <DoorControlPanel position={[1.78, 1.44, -7.42]} solved={solved} />
      <SealedDoor position={SEALED_DOOR_POS} solved={solved} />

      <DustMotes count={130} area={[13.2, 5.4, 13.2]} color="#cce0e6" opacity={0.24} />
    </>
  )
}
