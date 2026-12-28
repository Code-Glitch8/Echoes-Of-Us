import { DiegeticLabel, GLBAsset, TexturedSlab } from './ChapterProps'
import { DoorControlPanel, DraggableCrate, KeypadPanel, PressurePlate, RotatorValve, SealedDoor } from '../gameplay/PuzzleSystem'
import { DustMotes } from '../effects/DustMotes'
import { CHAPTER_CONFIGS } from '../data/chapters'

const DIAL_META: Record<string, { rot: [number, number, number]; badge: string }> = {
  'c4-rot-1': { rot: [0, Math.PI / 2, 0], badge: 'W' },
  'c4-rot-2': { rot: [0, -Math.PI / 2, 0], badge: 'E' },
}

export function Chapter04Waiting({
  solved,
  activeMechanisms,
  cratePositions = {},
  carriedCrateId = null,
  crateStates = {},
  keypadStates = {},
  rotatorStates = {},
}: {
  solved: boolean
  activeMechanisms: string[]
  switchStates?: Record<string, boolean>
  cratePositions?: Record<string, { x: number; z: number }>
  carriedCrateId?: string | null
  crateStates?: Record<string, boolean>
  keypadStates?: Record<string, boolean>
  rotatorStates?: Record<string, number>
}) {
  const cfg = CHAPTER_CONFIGS[4]
  const plateOn = activeMechanisms.includes('c4-triage-plate') || solved
  const crate = cfg.draggables?.[0]
  const keypad = cfg.keypads?.[0]
  const rotators = cfg.rotators ?? []

  const cratePos = crate ? (cratePositions[crate.id] ?? { x: crate.x, z: crate.z }) : null
  const crateSlotted = crate ? Boolean(crateStates[crate.id] || solved) : false
  const keypadUnlocked = keypad ? Boolean(keypadStates[keypad.id] || solved) : false

  return (
    <>
      <color attach="background" args={['#101416']} />
      <fog attach="fog" args={['#191d1f', 11, 32]} />

      <ambientLight intensity={0.34} color="#c9ccc6" />
      <hemisphereLight args={['#d4d6ce', '#2d3133', 0.46]} />
      <directionalLight position={[-3, 8, 4]} intensity={0.85} color="#dcdad0" castShadow shadow-mapSize={[1024, 1024]} />

      <pointLight position={[0, 4.9, 2.2]} intensity={12} distance={18} decay={2} color="#e2e0d4" />
      <pointLight position={[-4.8, 3.6, -1.2]} intensity={6.5} distance={10} decay={2} color="#d6dce0" />
      <pointLight position={[5.6, 2.4, -1.8]} intensity={5.8} distance={9} decay={2} color="#b7d3d8" />
      {/* Warm golden glow spilling under the closed exit door */}
      <pointLight position={[0, 0.45, -6.7]} intensity={8.2} distance={9} decay={2} color="#f2b86e" />
      <pointLight position={[0, 3.0, -9.0]} intensity={solved ? 10.5 : 4.2} distance={10} decay={2} color={solved ? '#ffd296' : '#e0a058'} />

      {/* Expanded 14.8 x 15.6m Grand Lobby floor & ceiling */}
      <TexturedSlab texDir="carpet_corridor" size={[15.2, 0.16, 16.0]} position={[0, -0.08, 0.2]} repeat={[6, 6]} colorTint="#c2bdb4" />
      <TexturedSlab texDir="wood_oak_floor" size={[3.6, 0.16, 4.4]} position={[0, -0.09, -9.4]} repeat={[2, 2]} />
      {[-5.2, -1.7, 1.7, 5.2].map((x) => (
        [-5.2, -1.7, 1.7, 5.2].map((z) => (
          <GLBAsset key={`c4-c-${x}-${z}`} label="ceiling" file="environment/ceiling-panel-module.glb" position={[x, 5.2, z]} castShadow={false} receiveShadow={false} />
        ))
      ))}
      <GLBAsset label="fluor" file="environment/ceiling-light-fluorescent.glb" position={[0, 5.18, 2.2]} castShadow={false} />
      <GLBAsset label="fluor 2" file="environment/ceiling-light-fluorescent.glb" position={[-3.8, 5.18, -2.6]} castShadow={false} />
      <GLBAsset label="fluor 3" file="environment/ceiling-light-fluorescent.glb" position={[3.8, 5.18, -2.6]} castShadow={false} />

      {/* Perimeter Walls (staggered slightly for zero z-fighting) */}
      {[-5.2, -1.3, 2.6, 6.2].map((x, i) => (
        <GLBAsset key={`c4-sw-${x}`} label="south wall" file="environment/wall-modular-4m.glb" position={[x, 0, 7.85 + (i % 2) * 0.02]} rotation={[0, Math.PI, 0]} />
      ))}
      {[-5.2, -1.3, 2.6, 6.2].map((z, i) => (
        <group key={`c4-ew-${z}`}>
          <GLBAsset label="west wall" file="environment/wall-modular-4m.glb" position={[-7.45 - (i % 2) * 0.02, 0, z]} rotation={[0, Math.PI / 2, 0]} />
          <GLBAsset label="east wall" file="environment/wall-modular-4m.glb" position={[7.45 + (i % 2) * 0.02, 0, z]} rotation={[0, -Math.PI / 2, 0]} />
        </group>
      ))}
      <GLBAsset label="north frame" file="environment/wall-door-frame.glb" position={[0, 0, -7.45]} />
      <GLBAsset label="north left" file="environment/wall-modular-4m.glb" position={[-3.5, 0, -7.48]} />
      <GLBAsset label="north left ext" file="environment/wall-modular-4m.glb" position={[-6.2, 0, -7.51]} />
      <GLBAsset label="north right" file="environment/wall-modular-4m.glb" position={[3.5, 0, -7.48]} />
      <GLBAsset label="north right ext" file="environment/wall-modular-4m.glb" position={[6.2, 0, -7.51]} />
      <GLBAsset label="exit l" file="environment/wall-modular-4m.glb" position={[-1.9, 0, -9.4]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="exit r" file="environment/wall-modular-4m.glb" position={[1.9, 0, -9.4]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="exit end" file="environment/wall-modular-4m.glb" position={[0, 0, -11.2]} />

      {/* West Triage Frosted Partition Alcove */}
      <TexturedSlab texDir="ward_wall_plaster" size={[0.42, 2.6, 5.4]} position={[-3.25, 1.3, -1.6]} repeat={[2, 1]} colorTint="#c2c8ca" />
      <mesh position={[-3.25, 3.1, -1.6]}>
        <boxGeometry args={[0.08, 1.0, 5.3]} />
        <meshStandardMaterial color="#a6bcc4" transparent opacity={0.28} roughness={0.2} />
      </mesh>

      {/* Grand Lobby Furniture & Props (every solid piece matched in chapters.ts) */}
      <GLBAsset label="reception desk" file="waiting/reception-desk.glb" position={[0, 0, 2.45]} />
      <GLBAsset label="chairs west 1" file="furniture/hospital-waiting-room-chairs.glb" position={[-5.65, 0, 1.8]} rotation={[0, Math.PI / 2, 0]} scale={1.1} ground />
      <GLBAsset label="chairs west 2" file="furniture/hospital-waiting-room-chairs.glb" position={[-5.65, 0, -3.6]} rotation={[0, Math.PI / 2, 0]} scale={1.1} ground />
      <GLBAsset label="chairs east 1" file="furniture/hospital-waiting-room-chairs.glb" position={[3.65, 0, 2.2]} rotation={[0, -Math.PI / 2, 0]} scale={1.1} ground />
      <GLBAsset label="chairs east 2" file="furniture/hospital-waiting-room-chairs.glb" position={[3.65, 0, -2.6]} rotation={[0, -Math.PI / 2, 0]} scale={1.1} ground />
      <GLBAsset label="magazine table" file="waiting/magazine-table.glb" position={[0, 0, -2.4]} />
      <GLBAsset label="vending machine" file="waiting/vending-machine.glb" position={[6.35, 0, -1.8]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="water dispenser" file="waiting/water-dispenser.glb" position={[6.35, 0, 0.25]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="plant nw" file="waiting/indoor-plant.glb" position={[-6.1, 0, -6.0]} />
      <GLBAsset label="plant se" file="waiting/indoor-plant.glb" position={[6.1, 0, 5.8]} />
      <GLBAsset label="plant sw" file="waiting/indoor-plant.glb" position={[-6.1, 0, 5.8]} />
      <GLBAsset label="crt tv" file="waiting/old-television.glb" position={[-5.2, 2.85, -7.08]} rotation={[0, 0.35, 0]} />
      <GLBAsset label="clock" file="medical/wall-clock.glb" position={[3.6, 3.65, -7.28]} playClip="Tick" />
      <GLBAsset label="noticeboard" file="medical/noticeboard.glb" position={[-7.28, 1.9, 1.8]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="personal belongings" file="medical/personal-belongings.glb" position={[1.2, 0, -2.4]} rotation={[0, 0.75, 0]} />
      <GLBAsset label="blanket on chair" file="medical/pillow-and-blanket.glb" position={[-5.6, 0.42, -3.2]} rotation={[0, Math.PI / 2, 0]} scale={0.62} />
      <GLBAsset label="frosted window w" file="environment/window-frosted.glb" position={[-7.28, 2.6, -2.4]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="exit sign" file="medical/fire-safety-sign.glb" position={[0, 3.85, -7.28]} />

      {/* Warm light bar spilling beneath the far closed door (lifted cleanly above carpet) */}
      <mesh position={[0, 0.024, -6.92]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.55, 0.62]} />
        <meshBasicMaterial color="#ffca84" transparent opacity={solved ? 0.54 : 0.30} depthWrite={false} />
      </mesh>
      <DustMotes count={130} area={[12.5, 4.5, 13]} color="#e2dcc8" opacity={0.22} />

      {/* Triage Supply Case -> East floor slot */}
      {crate && cratePos && (
        <DraggableCrate
          position={[cratePos.x, 0, cratePos.z]}
          size={crate.size}
          height={crate.height}
          color={crate.color}
          carried={carriedCrateId === crate.id}
          slotted={crateSlotted}
          label="TRIAGE"
          targetPosition={[crate.targetX, 0, crate.targetZ]}
          targetRadius={crate.targetRadius}
        />
      )}

      {/* Reception Desk Keypad (code 0642 from visitor pass / clock) */}
      {keypad && (
        <>
          <KeypadPanel
            position={[keypad.x, keypad.y ?? 1.32, keypad.z]}
            rotation={[0, keypad.rotY ?? 0, 0]}
            unlocked={keypadUnlocked}
            label={keypad.label}
            pedestal
            pedestalHeight={keypad.y ?? 1.32}
          />
          <DiegeticLabel
            text="KEY"
            position={[keypad.x, (keypad.y ?? 1.32) + 0.44, keypad.z]}
            active={keypadUnlocked}
          />
        </>
      )}

      {/* West Vent Dial (2/4) & East Power Dial (1/4) */}
      {rotators.map((rot) => {
        const step = rotatorStates[rot.id] ?? rot.initialStep
        const aligned = step === rot.targetStep || solved
        const meta = DIAL_META[rot.id] ?? { rot: [0, 0, 0], badge: 'D' }
        return (
          <group key={rot.id}>
            <RotatorValve
              position={[rot.x, rot.y ?? 1.18, rot.z]}
              rotation={meta.rot}
              step={step}
              aligned={aligned}
              label={rot.label}
              pedestal
              pedestalHeight={rot.y ?? 1.18}
            />
            <DiegeticLabel
              text={meta.badge}
              position={[rot.x, (rot.y ?? 1.18) + 0.56, rot.z]}
              active={aligned}
            />
          </group>
        )
      })}

      {/* Echo holds West Triage Plate */}
      <PressurePlate position={[-4.85, 0, -1.1]} pressed={plateOn} />
      <DoorControlPanel position={[1.75, 1.44, -7.28]} solved={solved} />
      <SealedDoor position={[0, 0, -7.18]} solved={solved} />
    </>
  )
}
