import { FlickerPointLight, GLBAsset, SwapPlane, TexturedSlab } from './ChapterProps'
import {
  LightingBankConsole,
  PhaseReceiver,
  SurveillanceMonitorPanel,
} from '../gameplay/LevelMechanisms'
import { SealedDoor } from '../gameplay/PuzzleSystem'
import { DustMotes } from '../effects/DustMotes'
import { CHAPTER_CONFIGS } from '../data/chapters'
import { isL5OrderSolved } from '../gameplay/puzzleRules'
import type { Level5State } from '../gameplay/levelState'

export type Level05WaitingProps = {
  state: Level5State
  solved: boolean
  glitchEnvFlip?: boolean
}

export function Level05Waiting({
  state,
  solved,
  glitchEnvFlip = false,
}: Level05WaitingProps) {
  const cfg = CHAPTER_CONFIGS[5]
  const receivers = cfg.phaseReceivers ?? []
  const orderAligned = isL5OrderSolved(state.surveillanceOrder) || solved
  const receiversActive = [
    state.receivers.a || state.receiversLocked || solved,
    state.receivers.b || state.receiversLocked || solved,
    state.receivers.c || state.receiversLocked || solved,
  ]

  const bgColor = glitchEnvFlip ? '#0c1215' : cfg.bgColor
  const fogColor = glitchEnvFlip ? '#131b1f' : cfg.fogColor
  const tubeTint = glitchEnvFlip ? '#a8cbd6' : '#dfe3d4'

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[fogColor, cfg.fogNear, cfg.fogFar]} />

      {/* Broken fluorescent waiting-room lighting */}
      <ambientLight intensity={glitchEnvFlip ? 0.28 : 0.33} color={glitchEnvFlip ? '#b2c8cf' : '#c6cbc2'} />
      <hemisphereLight args={[glitchEnvFlip ? '#bfd3d9' : '#d2d7cc', '#282d30', 0.44]} />
      <directionalLight
        position={[-3.5, 8.2, 3.8]}
        intensity={0.78}
        color={tubeTint}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />

      {/* Stuttering aging ballasts creating uneasy uneven illumination */}
      <FlickerPointLight position={[0, 4.95, 2.2]} baseIntensity={12} distance={18} color={tubeTint} seed={0.4} />
      <FlickerPointLight position={[-4.6, 4.85, -1.6]} baseIntensity={7.2} distance={12} color="#cdd8dc" seed={2.9} />
      <FlickerPointLight position={[4.6, 4.85, -1.4]} baseIntensity={9.5} distance={13} color="#e2dfd2" seed={5.1} />
      <pointLight position={[6.1, 2.4, -1.8]} intensity={5.4} distance={9} decay={2} color="#9ecfd6" />
      <pointLight position={[-5.2, 2.6, -6.5]} intensity={3.2} distance={8} decay={2} color="#8ab4c4" />

      {/* Emergency bulkhead & warm glow spilling under the closed north exit door */}
      <pointLight position={[-2.5, 3.85, -7.0]} intensity={3.8} distance={8} decay={2} color="#e69748" />
      <pointLight position={[0, 0.45, -6.9]} intensity={solved ? 10.2 : 6.4} distance={9} decay={2} color="#f2be76" />
      <pointLight position={[0, 3.0, -9.2]} intensity={solved ? 10.5 : 4.0} distance={10} decay={2} color={solved ? '#ffd296' : '#d99850'} />

      {/* 16×16m carpeted lobby floor & north exit extension */}
      <TexturedSlab texDir="carpet_corridor" size={[15.8, 0.16, 15.8]} position={[0, -0.08, 0]} repeat={[6, 6]} colorTint={glitchEnvFlip ? '#9aa4aa' : '#beb9ae'} />
      <TexturedSlab texDir="wood_oak_floor" size={[3.6, 0.16, 4.4]} position={[0, -0.09, -9.4]} repeat={[2, 2]} />

      {/* Ceiling grid & fluorescent troffers (one flickering dimmer) */}
      {[-5.4, -1.8, 1.8, 5.4].map((x) => (
        [-5.4, -1.8, 1.8, 5.4].map((z) => (
          <GLBAsset
            key={`l5-c-${x}-${z}`}
            label="ceiling panel"
            file="environment/ceiling-panel-module.glb"
            position={[x, 5.2, z]}
            castShadow={false}
            receiveShadow={false}
          />
        ))
      ))}
      <GLBAsset label="fluorescent center" file="environment/ceiling-light-fluorescent.glb" position={[0, 5.18, 2.2]} castShadow={false} />
      <GLBAsset label="fluorescent west" file="environment/ceiling-light-fluorescent.glb" position={[-4.5, 5.18, -2.0]} rotation={[0, 0.03, 0]} castShadow={false} />
      <GLBAsset label="fluorescent east" file="environment/ceiling-light-fluorescent.glb" position={[4.5, 5.18, -2.0]} castShadow={false} />
      <GLBAsset label="fluorescent north" file="environment/ceiling-light-fluorescent.glb" position={[0, 5.18, -4.8]} castShadow={false} />

      {/* Outer perimeter walls matching X: -7.5..7.5, Z: -7.5..7.5 (staggered 0.02m) */}
      {[-5.2, -1.3, 2.6, 6.2].map((x, i) => (
        <GLBAsset
          key={`l5-sw-${x}`}
          label="south wall"
          file={i === 2 ? 'environment/wall-damaged-4m.glb' : 'environment/wall-modular-4m.glb'}
          position={[x, 0, 7.62 + (i % 2) * 0.02]}
          rotation={[0, Math.PI, 0]}
        />
      ))}
      {[-5.2, -1.3, 2.6, 6.2].map((z, i) => (
        <group key={`l5-ew-${z}`}>
          <GLBAsset
            label="west wall"
            file={i === 1 ? 'environment/wall-damaged-4m.glb' : 'environment/wall-modular-4m.glb'}
            position={[-7.62 - (i % 2) * 0.02, 0, z]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <GLBAsset
            label="east wall"
            file="environment/wall-modular-4m.glb"
            position={[7.62 + (i % 2) * 0.02, 0, z]}
            rotation={[0, -Math.PI / 2, 0]}
          />
        </group>
      ))}
      <GLBAsset label="north frame" file="environment/wall-door-frame.glb" position={[0, 0, -7.52]} />
      <GLBAsset label="north left" file="environment/wall-modular-4m.glb" position={[-3.5, 0, -7.56]} />
      <GLBAsset label="north left ext" file="environment/wall-damaged-4m.glb" position={[-6.2, 0, -7.59]} />
      <GLBAsset label="north right" file="environment/wall-modular-4m.glb" position={[3.5, 0, -7.56]} />
      <GLBAsset label="north right ext" file="environment/wall-modular-4m.glb" position={[6.2, 0, -7.59]} />

      {/* Exit corridor alcove beyond the sealed door */}
      <GLBAsset label="exit left" file="environment/wall-modular-4m.glb" position={[-1.9, 0, -9.4]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="exit right" file="environment/wall-modular-4m.glb" position={[1.9, 0, -9.4]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="exit end" file="environment/wall-modular-4m.glb" position={[0, 0, -11.2]} />

      {/* Floor conduits connecting lighting bank -> phase receivers -> north exit */}
      {[
        { pos: [-3.1, 0.012, 0.775] as [number, number, number], size: [0.06, 0.016, 4.24] as [number, number, number], rot: Math.atan2(-2.6, -3.35), on: receiversActive[0] },
        { pos: [-0.9, 0.012, -0.825] as [number, number, number], size: [0.06, 0.016, 6.79] as [number, number, number], rot: Math.atan2(1.8, -6.55), on: receiversActive[1] },
        { pos: [1.35, 0.012, 1.025] as [number, number, number], size: [0.06, 0.016, 6.91] as [number, number, number], rot: Math.atan2(6.3, -2.85), on: receiversActive[2] },
      ].map((run, idx) => (
        <mesh key={`l5-conduit-${idx}`} position={run.pos} rotation={[0, run.rot, 0]} receiveShadow>
          <boxGeometry args={run.size} />
          <meshStandardMaterial
            color={run.on ? '#49d6c6' : '#3a464d'}
            emissive={run.on ? '#2cc4b4' : '#1e282d'}
            emissiveIntensity={run.on ? 1.1 : 0.25}
            roughness={0.45}
            metalness={0.5}
          />
        </mesh>
      ))}

      {/* Reception desk, 4 waiting chair banks, magazine table, vending & cooler */}
      <GLBAsset label="reception desk" file="waiting/reception-desk.glb" position={[0, 0, 2.45]} />
      <GLBAsset label="chairs west 1" file="furniture/hospital-waiting-room-chairs.glb" position={[-5.8, 0, 2.1]} rotation={[0, Math.PI / 2, 0]} scale={1.1} ground />
      <GLBAsset label="chairs west 2" file="furniture/hospital-waiting-room-chairs.glb" position={[-5.8, 0, -3.6]} rotation={[0, Math.PI / 2, 0]} scale={1.1} ground />
      <GLBAsset label="chairs east 1" file="furniture/hospital-waiting-room-chairs.glb" position={[4.4, 0, 2.6]} rotation={[0, -Math.PI / 2, 0]} scale={1.1} ground />
      <GLBAsset label="chairs east 2" file="furniture/hospital-waiting-room-chairs.glb" position={[4.4, 0, -3.4]} rotation={[0, -Math.PI / 2, 0]} scale={1.1} ground />
      <GLBAsset label="magazine table" file="waiting/magazine-table.glb" position={[0, 0, -2.4]} />
      <GLBAsset label="personal belongings" file="medical/personal-belongings.glb" position={[1.2, 0, -2.4]} rotation={[0, 0.72, 0]} />
      <GLBAsset label="chair blanket" file="medical/pillow-and-blanket.glb" position={[-5.75, 0.42, -3.2]} rotation={[0, Math.PI / 2, 0]} scale={0.62} />
      <GLBAsset label="vending machine" file="waiting/vending-machine.glb" position={[6.35, 0, -1.8]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="water dispenser" file="waiting/water-dispenser.glb" position={[6.35, 0, 0.25]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="waste bin" file="furniture/waste-bin.glb" position={[6.4, 0, -3.0]} />

      {/* Indoor plants tucked out of player lanes */}
      <GLBAsset label="plant nw" file="waiting/indoor-plant.glb" position={[-6.35, 0, -6.2]} />
      <GLBAsset label="plant se" file="waiting/indoor-plant.glb" position={[6.35, 0, 6.0]} />
      <GLBAsset label="plant sw" file="waiting/indoor-plant.glb" position={[-6.35, 0, 6.0]} />

      {/* Wall fixtures: old TV, wall clock, noticeboard, frosted window, signage */}
      <mesh position={[-5.2, 2.85, -7.36]}>
        <boxGeometry args={[0.28, 0.28, 0.56]} />
        <meshStandardMaterial color="#2a3136" roughness={0.55} metalness={0.65} />
      </mesh>
      <GLBAsset label="old television" file="waiting/old-television.glb" position={[-5.2, 2.85, -7.08]} rotation={[0, 0.35, 0]} />
      <GLBAsset label="analog wall clock" file="medical/wall-clock.glb" position={[3.6, 3.65, -7.28]} playClip="Tick" />
      <GLBAsset label="noticeboard" file="medical/noticeboard.glb" position={[-7.42, 1.9, 1.8]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="frosted window" file="environment/window-frosted.glb" position={[-7.42, 2.6, -2.4]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="exit safety sign" file="medical/fire-safety-sign.glb" position={[0, 3.85, -7.36]} />
      <GLBAsset label="emergency light" file="environment/emergency-light.glb" position={[-2.5, 4.0, -7.38]} />
      <GLBAsset label="wall dispenser" file="medical/wall-dispenser.glb" position={[2.65, 1.66, -7.38]} />
      <GLBAsset label="fire extinguisher" file="medical/fire-extinguisher.glb" position={[-6.85, 0, -6.9]} />

      {/* Glitching waiting-room directional sign */}
      <SwapPlane
        texA="signage/sign_corridor_a.png"
        texB="signage/sign_corridor_b.png"
        flipped={glitchEnvFlip}
        size={[1.55, 0.56]}
        position={[0, 3.35, -7.36]}
        emissive={0.42}
      />

      {/* Warm light strip spilling beneath the north exit door */}
      <mesh position={[0, 0.024, -7.0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.55, 0.62]} />
        <meshBasicMaterial color="#ffca84" transparent opacity={solved ? 0.56 : 0.30} depthWrite={false} />
      </mesh>
      <DustMotes count={130} area={[13.2, 4.6, 13.4]} color={glitchEnvFlip ? '#b4ced8' : '#ded9c4'} opacity={0.22} />

      {/* Supporting slim pedestals beneath the reception flank consoles */}
      <mesh position={[-1.8, 0.58, 2.45]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 1.16, 0.28]} />
        <meshStandardMaterial color="#2a3338" roughness={0.45} metalness={0.62} />
      </mesh>
      <mesh position={[1.8, 0.68, 2.45]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 1.36, 0.28]} />
        <meshStandardMaterial color="#2a3338" roughness={0.45} metalness={0.62} />
      </mesh>

      {/* Level 5 Mechanisms (each carries its own InteractableBeacon) */}
      <LightingBankConsole
        position={[-1.8, 1.45, 2.45]}
        offsets={state.phaseOffsets}
        label="PHASE BANK"
      />

      {/* Scaled slightly so the 2.56m panel sits cleanly above the reception desk wing */}
      <group position={[1.8, 1.58, 2.45]} scale={0.78}>
        <SurveillanceMonitorPanel
          position={[0, 0, 0]}
          aligned={orderAligned}
          label="SURVEILLANCE"
        />
      </group>

      {receivers.map((r, idx) => {
        const active = receiversActive[idx] ?? false
        const shortLetter = idx === 0 ? 'A' : idx === 1 ? 'B' : 'C'
        return (
          <PhaseReceiver
            key={r.id}
            position={[r.x, 0, r.z]}
            requiredPhase={r.requiredPhase}
            active={active}
            label={`${shortLetter} · ${r.requiredPhase.toUpperCase()}`}
          />
        )
      })}

      <SealedDoor position={[0, 0, -7.28]} solved={solved} />
    </>
  )
}
