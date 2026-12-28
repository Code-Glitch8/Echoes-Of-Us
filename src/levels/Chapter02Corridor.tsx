import { DiegeticLabel, FlickerPointLight, GLBAsset, SwapPlane, TexturedSlab } from './ChapterProps'
import { DoorControlPanel, DraggableCrate, KeypadPanel, PressurePlate, RotatorValve, SealedDoor } from '../gameplay/PuzzleSystem'
import { DustMotes } from '../effects/DustMotes'
import { CHAPTER_CONFIGS } from '../data/chapters'

const VALVE_ROTS: Record<string, [number, number, number]> = {
  'c2-rot-1': [0, -Math.PI / 2, 0],
  'c2-rot-2': [0, -Math.PI / 2, 0],
  'c2-rot-3': [0, Math.PI / 2, 0],
}

const VALVE_BADGES: Record<string, string> = {
  'c2-rot-1': 'V1',
  'c2-rot-2': 'V2',
  'c2-rot-3': 'V3',
}

export function Chapter02Corridor({
  solved,
  activeMechanisms,
  glitchEnvFlip,
  cratePositions = {},
  carriedCrateId = null,
  crateStates = {},
  keypadStates = {},
  rotatorStates = {},
}: {
  solved: boolean
  activeMechanisms: string[]
  switchStates?: Record<string, boolean>
  glitchEnvFlip: boolean
  cratePositions?: Record<string, { x: number; z: number }>
  carriedCrateId?: string | null
  crateStates?: Record<string, boolean>
  keypadStates?: Record<string, boolean>
  rotatorStates?: Record<string, number>
}) {
  const cfg = CHAPTER_CONFIGS[2]
  const plateOn = activeMechanisms.includes('c2-plate-a') || solved
  const crate = cfg.draggables?.[0]
  const keypad = cfg.keypads?.[0]
  const rotators = cfg.rotators ?? []

  const cratePos = crate ? (cratePositions[crate.id] ?? { x: crate.x, z: crate.z }) : null
  const crateSlotted = crate ? Boolean(crateStates[crate.id] || solved) : false
  const keypadUnlocked = keypad ? Boolean(keypadStates[keypad.id] || solved) : false

  return (
    <>
      <color attach="background" args={['#0a0f14']} />
      <fog attach="fog" args={['#121920', 10, 33]} />

      <ambientLight intensity={0.29} color="#b4c4cb" />
      <hemisphereLight args={['#bfd0d6', '#252f34', 0.42]} />
      <directionalLight position={[2, 7.5, 4]} intensity={0.78} color="#cbdbe0" castShadow shadow-mapSize={[1024, 1024]} />

      {/* Long pools of institutional light down the expanded wing */}
      <pointLight position={[0, 4.9, 10.2]} intensity={11} distance={15} decay={2} color="#d6e6eb" />
      <FlickerPointLight position={[0, 4.9, 3.5]} baseIntensity={11} distance={15} seed={1.2} />
      <pointLight position={[0, 4.9, -3.5]} intensity={10} distance={15} decay={2} color="#cfe2e6" />
      <pointLight position={[0, 4.9, -10.2]} intensity={10} distance={14} decay={2} color="#d0e0e6" />
      <pointLight position={[-3.2, 3.8, 2.4]} intensity={5.8} distance={9} decay={2} color="#e5984b" />
      <pointLight position={[3.8, 3.6, 5.2]} intensity={4.8} distance={8} decay={2} color="#e2aa68" />
      <pointLight position={[0, 3.0, -14.2]} intensity={solved ? 9.5 : 3.5} distance={10} decay={2} color={solved ? '#7fd6e6' : '#d8924c'} />

      {/* Expanded carpeted corridor floor (10.8 x 26.2m) — single clean slab, zero z-fighting */}
      <TexturedSlab texDir="carpet_corridor" size={[11.2, 0.16, 26.6]} position={[0, -0.08, 0.0]} repeat={[5, 11]} />
      <TexturedSlab texDir="carpet_corridor" size={[3.2, 0.16, 5.0]} position={[0, -0.09, -14.9]} repeat={[1.5, 2]} />

      {/* Ceiling grid spanning x=-5.4..+5.4, z=-12..+12 */}
      {[-12, -8, -4, 0, 4, 8, 12].map((z) => (
        <group key={`c2-c-${z}`}>
          <GLBAsset label="ceiling" file="environment/ceiling-panel-module.glb" position={[-3.4, 5.2, z]} castShadow={false} receiveShadow={false} />
          <GLBAsset label="ceiling" file="environment/ceiling-panel-module.glb" position={[0.0, 5.2, z]} castShadow={false} receiveShadow={false} />
          <GLBAsset label="ceiling" file="environment/ceiling-panel-module.glb" position={[3.4, 5.2, z]} castShadow={false} receiveShadow={false} />
          {z !== -12 && z !== 12 && (
            <GLBAsset label="light" file="environment/ceiling-light-fluorescent.glb" position={[0, 5.18, z]} castShadow={false} />
          )}
        </group>
      ))}

      {/* Repeating modular East & West outer walls (staggered 0.02m to eliminate coplanar z-fighting) */}
      {[-11, -7, -3, 1, 5, 9, 12].map((z, i) => (
        <group key={`c2-w-${z}`}>
          <GLBAsset label="west wall" file={i % 2 === 1 ? 'environment/wall-damaged-4m.glb' : 'environment/wall-modular-4m.glb'} position={[-5.45 - (i % 2) * 0.02, 0, z]} rotation={[0, Math.PI / 2, 0]} />
          <GLBAsset label="east wall" file={i % 3 === 1 ? 'environment/wall-damaged-4m.glb' : 'environment/wall-modular-4m.glb'} position={[5.45 + (i % 2) * 0.02, 0, z]} rotation={[0, -Math.PI / 2, 0]} />
          {i < 5 && (
            <>
              <GLBAsset label="side door west" file="environment/door-standard.glb" position={[-5.26, 0, z + 1.1]} rotation={[0, Math.PI / 2, 0]} />
              <GLBAsset label="side door east" file="environment/door-standard.glb" position={[5.26, 0, z - 0.8]} rotation={[0, -Math.PI / 2, 0]} />
            </>
          )}
        </group>
      ))}

      {/* Split spine partition walls forming West Service Bay & East Maintenance Bay */}
      <GLBAsset label="divider south" file="environment/wall-modular-4m.glb" position={[-1.25, 0, 5.4]} rotation={[0, Math.PI / 2, 0]} scale={[1.55, 0.56, 1.1]} />
      <GLBAsset label="divider north" file="environment/wall-damaged-4m.glb" position={[-1.25, 0, -4.4]} rotation={[0, Math.PI / 2, 0]} scale={[1.65, 0.56, 1.1]} />
      <GLBAsset label="divider east" file="environment/wall-modular-4m.glb" position={[2.05, 0, 0.6]} rotation={[0, -Math.PI / 2, 0]} scale={[1.30, 0.56, 1.1]} />

      {/* North sealed bulkhead & South rear wall */}
      <GLBAsset label="north frame" file="environment/wall-door-frame.glb" position={[0, 0, -12.98]} />
      <GLBAsset label="north left" file="environment/wall-modular-4m.glb" position={[-3.6, 0, -13.02]} />
      <GLBAsset label="north right" file="environment/wall-modular-4m.glb" position={[3.6, 0, -13.02]} />
      <GLBAsset label="south back" file="environment/wall-modular-4m.glb" position={[0, 0, 12.95]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="south back l" file="environment/wall-modular-4m.glb" position={[-3.8, 0, 12.98]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="south back r" file="environment/wall-modular-4m.glb" position={[3.8, 0, 12.98]} rotation={[0, Math.PI, 0]} />

      {/* Exit corridor alcove beyond sealed door */}
      <GLBAsset label="exit l" file="environment/wall-modular-4m.glb" position={[-1.9, 0, -14.9]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="exit r" file="environment/wall-modular-4m.glb" position={[1.9, 0, -14.9]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="exit end" file="environment/wall-damaged-4m.glb" position={[0, 0, -16.6]} />

      {/* Storytelling hardware & matched solid furniture */}
      <GLBAsset label="handrail e1" file="environment/wall-handrail.glb" position={[5.28, 0.96, 8.2]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="handrail e2" file="environment/wall-handrail.glb" position={[5.28, 0.96, 0.8]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="pipes w" file="environment/wall-pipes-module.glb" position={[-5.28, 3.85, 2.0]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="pipes e" file="environment/wall-pipes-module.glb" position={[5.28, 3.85, -4.5]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="window w" file="environment/window-frosted.glb" position={[-5.28, 2.4, -2.6]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="intercom" file="medical/intercom-speaker.glb" position={[5.28, 1.72, -1.6]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="noticeboard" file="medical/noticeboard.glb" position={[5.28, 1.9, 3.4]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="emerg light" file="environment/emergency-light.glb" position={[-2.8, 3.85, -12.82]} />
      <GLBAsset label="exit sign" file="medical/fire-safety-sign.glb" position={[0, 3.85, -12.82]} />
      <GLBAsset label="chairs e" file="furniture/hospital-waiting-room-chairs.glb" position={[4.35, 0, 7.4]} rotation={[0, -Math.PI / 2, 0]} scale={1.08} ground />
      <GLBAsset label="chairs w" file="furniture/hospital-waiting-room-chairs.glb" position={[-4.35, 0, -3.2]} rotation={[0, Math.PI / 2, 0]} scale={1.08} ground />
      <GLBAsset label="crash cart" file="furniture/medical-crash-cart.glb" position={[4.25, 0, -5.6]} rotation={[0, -Math.PI / 2, 0]} scale={0.68} ground />
      <GLBAsset label="storage cab" file="furniture/storage-cabinet.glb" position={[-4.45, 0, 8.6]} rotation={[0, Math.PI / 2, 0]} ground />
      <GLBAsset label="shelf east" file="furniture/shelf-unit.glb" position={[4.45, 0, 2.8]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="waste bin n" file="furniture/waste-bin.glb" position={[-2.25, 0, -10.8]} />
      <GLBAsset label="cables" file="medical/exposed-cable-bundle.glb" position={[-5.28, 4.3, 4.2]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="clock" file="medical/wall-clock.glb" position={[0.0, 3.9, 12.78]} rotation={[0, Math.PI, 0]} playClip="Tick" />

      {/* Glitching corridor direction sign */}
      <SwapPlane
        texA="signage/sign_corridor_a.png"
        texB="signage/sign_corridor_b.png"
        flipped={glitchEnvFlip}
        size={[1.65, 0.62]}
        position={[0.45, 3.05, -0.7]}
        rotation={[0, 0, 0]}
        emissive={0.48}
      />

      {/* Faint lingering silhouette behind west frosted glass */}
      <mesh position={[-5.39, 2.05, -2.6]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.52, 1.5]} />
        <meshBasicMaterial color="#0b1116" transparent opacity={glitchEnvFlip ? 0.72 : 0.34} />
      </mesh>
      <DustMotes count={140} area={[9.5, 4.4, 22]} color="#b8d0d8" opacity={0.22} />

      {/* Service Crate -> West Bay slot */}
      {crate && cratePos && (
        <DraggableCrate
          position={[cratePos.x, 0, cratePos.z]}
          size={crate.size}
          height={crate.height}
          color={crate.color}
          carried={carriedCrateId === crate.id}
          slotted={crateSlotted}
          label="SERVICE"
          targetPosition={[crate.targetX, 0, crate.targetZ]}
          targetRadius={crate.targetRadius}
        />
      )}

      {/* Wing Security Keypad (code 0429 from maintenance slip) */}
      {keypad && (
        <>
          <KeypadPanel
            position={[keypad.x, keypad.y ?? 1.4, keypad.z]}
            rotation={[0, keypad.rotY ?? Math.PI / 2, 0]}
            unlocked={keypadUnlocked}
            label={keypad.label}
            pedestal
            pedestalHeight={keypad.y ?? 1.4}
          />
          <DiegeticLabel
            text="KEY"
            position={[keypad.x, (keypad.y ?? 1.4) + 0.44, keypad.z]}
            active={keypadUnlocked}
          />
        </>
      )}

      {/* 3 Conduit Valves: V1->1/4, V2->3/4, V3->2/4 */}
      {rotators.map((rot) => {
        const step = rotatorStates[rot.id] ?? rot.initialStep
        const aligned = step === rot.targetStep || solved
        return (
          <group key={rot.id}>
            <RotatorValve
              position={[rot.x, rot.y ?? 1.18, rot.z]}
              rotation={VALVE_ROTS[rot.id] ?? [0, 0, 0]}
              step={step}
              aligned={aligned}
              label={rot.label}
              pedestal
              pedestalHeight={rot.y ?? 1.18}
            />
            <DiegeticLabel
              text={VALVE_BADGES[rot.id] ?? 'V'}
              position={[rot.x, (rot.y ?? 1.18) + 0.56, rot.z]}
              active={aligned}
            />
          </group>
        )
      })}

      {/* Echo holds West Alcove Plate */}
      <PressurePlate position={[-3.35, 0, 2.4]} pressed={plateOn} />
      <DoorControlPanel position={[1.75, 1.44, -12.82]} solved={solved} />
      <SealedDoor position={[0, 0, -12.72]} solved={solved} />
    </>
  )
}
