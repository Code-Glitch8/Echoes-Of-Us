import { DiegeticLabel, FlickerPointLight, GLBAsset, TexturedSlab } from './ChapterProps'
import { DoorControlPanel, DraggableCrate, KeypadPanel, PressurePlate, RotatorValve, SealedDoor } from '../gameplay/PuzzleSystem'
import { DustMotes } from '../effects/DustMotes'
import { CHAPTER_CONFIGS } from '../data/chapters'

export function Chapter03Archive({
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
  const cfg = CHAPTER_CONFIGS[3]
  const tapeHeld = activeMechanisms.includes('c3-tape-plate') || solved
  const draggables = cfg.draggables ?? []
  const keypad = cfg.keypads?.[0]
  const reel = cfg.rotators?.[0]

  const keypadUnlocked = keypad ? Boolean(keypadStates[keypad.id] || solved) : false
  const reelStep = reel ? (rotatorStates[reel.id] ?? reel.initialStep) : 0
  const reelAligned = reel ? (reelStep === reel.targetStep || solved) : false

  return (
    <>
      <color attach="background" args={['#0b1011']} />
      <fog attach="fog" args={['#131b1c', 10, 30]} />

      <ambientLight intensity={0.28} color="#adc0be" />
      <hemisphereLight args={['#bccdcb', '#262f2c', 0.38]} />
      <directionalLight position={[-4, 7.8, 3]} intensity={0.72} color="#c9dad6" castShadow shadow-mapSize={[1024, 1024]} />

      {/* Concentrated pools over desks, booth island & relays */}
      <pointLight position={[-4.0, 1.75, -2.0]} intensity={8.6} distance={9} decay={2} color="#f0bc74" />
      <pointLight position={[4.0, 1.75, -2.6]} intensity={7.2} distance={9} decay={2} color="#e8b26e" />
      <pointLight position={[0, 2.8, -0.2]} intensity={6.5} distance={9} decay={2} color="#b4dbe0" />
      <FlickerPointLight position={[0, 4.9, 3.2]} baseIntensity={9} distance={15} seed={2.5} />
      <pointLight position={[0, 3.0, -8.6]} intensity={solved ? 9.5 : 3.2} distance={9} decay={2} color={solved ? '#7fd6e6' : '#d8924c'} />

      {/* Expanded 14.4 x 15.0m Vault floor & acoustic ceiling — single floor slab prevents seam flicker */}
      <TexturedSlab texDir="floor_ceramic_tile" size={[14.8, 0.16, 15.4]} position={[0, -0.08, 0.2]} repeat={[6, 6]} />
      <TexturedSlab texDir="floor_ceramic_tile" size={[3.6, 0.16, 4.2]} position={[0, -0.09, -9.0]} repeat={[2, 2]} />
      {[-5.2, -1.7, 1.7, 5.2].map((x) => (
        [-5.2, -1.7, 1.7, 5.2].map((z) => (
          <GLBAsset key={`c3-c-${x}-${z}`} label="ceiling" file="environment/ceiling-panel-module.glb" position={[x, 5.2, z]} castShadow={false} receiveShadow={false} />
        ))
      ))}

      {/* Perimeter Walls (staggered 0.02m for zero z-fighting) */}
      {[-5.2, -1.3, 2.6, 6.2].map((x, i) => (
        <GLBAsset key={`c3-sw-${x}`} label="south wall" file="environment/wall-modular-4m.glb" position={[x, 0, 7.65 + (i % 2) * 0.02]} rotation={[0, Math.PI, 0]} />
      ))}
      {[-5.2, -1.3, 2.6, 6.2].map((z, i) => (
        <group key={`c3-ew-${z}`}>
          <GLBAsset label="west wall" file={i === 1 ? 'environment/wall-damaged-4m.glb' : 'environment/wall-modular-4m.glb'} position={[-7.25 - (i % 2) * 0.02, 0, z]} rotation={[0, Math.PI / 2, 0]} />
          <GLBAsset label="east wall" file={i === 0 ? 'environment/wall-damaged-4m.glb' : 'environment/wall-modular-4m.glb'} position={[7.25 + (i % 2) * 0.02, 0, z]} rotation={[0, -Math.PI / 2, 0]} />
        </group>
      ))}
      <GLBAsset label="north frame" file="environment/wall-door-frame.glb" position={[0, 0, -7.28]} />
      <GLBAsset label="north left" file="environment/wall-modular-4m.glb" position={[-3.5, 0, -7.32]} />
      <GLBAsset label="north left ext" file="environment/wall-modular-4m.glb" position={[-6.2, 0, -7.34]} />
      <GLBAsset label="north right" file="environment/wall-modular-4m.glb" position={[3.5, 0, -7.32]} />
      <GLBAsset label="north right ext" file="environment/wall-modular-4m.glb" position={[6.2, 0, -7.34]} />
      <GLBAsset label="exit l" file="environment/wall-modular-4m.glb" position={[-1.9, 0, -9.2]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="exit r" file="environment/wall-modular-4m.glb" position={[1.9, 0, -9.2]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="exit end" file="environment/wall-modular-4m.glb" position={[0, 0, -11.0]} />
      <GLBAsset label="fluor 1" file="environment/ceiling-light-fluorescent.glb" position={[0, 5.18, 3.2]} castShadow={false} />
      <GLBAsset label="exit sign" file="medical/fire-safety-sign.glb" position={[0, 3.85, -7.1]} />

      {/* Central Observation Booth Island (forces tactical loop around central glass bay!) */}
      <TexturedSlab texDir="archive_metal_olive" size={[0.36, 1.35, 3.2]} position={[-1.45, 0.675, -0.2]} repeat={[1, 2]} />
      <TexturedSlab texDir="archive_metal_olive" size={[0.36, 1.35, 3.2]} position={[1.45, 0.675, -0.2]} repeat={[1, 2]} />
      <TexturedSlab texDir="archive_metal_olive" size={[2.6, 1.35, 0.42]} position={[0, 0.675, -1.65]} repeat={[2, 1]} />
      <mesh position={[-1.45, 2.0, -0.2]}>
        <boxGeometry args={[0.06, 1.3, 3.1]} />
        <meshStandardMaterial color="#8eb2b8" transparent opacity={0.22} roughness={0.12} metalness={0.2} />
      </mesh>
      <mesh position={[1.45, 2.0, -0.2]}>
        <boxGeometry args={[0.06, 1.3, 3.1]} />
        <meshStandardMaterial color="#8eb2b8" transparent opacity={0.22} roughness={0.12} metalness={0.2} />
      </mesh>

      {/* Archive Hero Desks, CRT Monitors, Old Computers, Tape Deck & Changing Photo */}
      <GLBAsset label="archive desk west" file="archive/archive-desk.glb" position={[-4.15, 0, -2.2]} />
      <GLBAsset label="office chair west" file="archive/office-chair.glb" position={[-4.25, 0, -3.1]} rotation={[0, 0.35, 0]} />
      <GLBAsset label="crt monitor west" file="archive/crt-monitor.glb" position={[-4.55, 0.77, -2.3]} rotation={[0, 0.25, 0]} />
      <GLBAsset label="old computer" file="archive/old-computer.glb" position={[-3.85, 0.77, -2.28]} />
      <GLBAsset label="tape recorder" file="archive/tape-recorder.glb" position={[-3.65, 0.77, -2.0]} playClip={tapeHeld ? 'Spin' : undefined} />
      <GLBAsset label="desk lamp w" file="archive/desk-lamp.glb" position={[-4.78, 0.77, -2.1]} rotation={[0, 0.8, 0]} />
      <GLBAsset label="clipboard" file="medical/clipboard.glb" position={[-4.15, 0.77, -1.9]} rotation={[0, -0.22, 0]} />

      <GLBAsset label="archive desk east" file="archive/archive-desk.glb" position={[4.15, 0, -2.85]} rotation={[0, -0.35, 0]} />
      <GLBAsset label="office chair east" file="archive/office-chair.glb" position={[4.25, 0, -3.75]} rotation={[0, -0.25, 0]} />
      <GLBAsset label="crt monitor east" file="archive/crt-monitor.glb" position={[3.85, 0.77, -2.88]} rotation={[0, -0.65, 0]} />
      <GLBAsset label="desk lamp e" file="archive/desk-lamp.glb" position={[4.65, 0.77, -2.75]} rotation={[0, -1.1, 0]} />
      <GLBAsset
        label="memory photo"
        file={glitchEnvFlip ? 'archive/photo-frame-b.glb' : 'archive/photo-frame-a.glb'}
        position={[4.25, 0.77, -2.62]}
        rotation={[0, -0.55, 0]}
      />

      {/* Filing cabinets & archive shelves (all with matched colliders) */}
      <GLBAsset label="cab 1" file="archive/filing-cabinet.glb" position={[-6.2, 0, 3.6]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="cab 2" file="archive/filing-cabinet.glb" position={[-6.2, 0, 2.65]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="cab 3" file="archive/filing-cabinet.glb" position={[-6.2, 0, -4.2]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="shelf 1" file="furniture/shelf-unit.glb" position={[6.25, 0, 3.2]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="shelf 2" file="furniture/shelf-unit.glb" position={[6.25, 0, 0.6]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="shelf nw" file="furniture/shelf-unit.glb" position={[-4.8, 0, -6.2]} />
      <GLBAsset label="shelf ne" file="furniture/shelf-unit.glb" position={[4.8, 0, -6.2]} />
      <GLBAsset label="boxes" file="medical/medical-supply-box.glb" position={[6.25, 0.15, 3.2]} scale={0.85} />
      <GLBAsset label="files" file="medical/paper-files-folder.glb" position={[6.25, 0.97, 0.6]} />
      <GLBAsset label="observation window" file="environment/window-frosted.glb" position={[-7.08, 2.35, 0]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="cables" file="medical/exposed-cable-bundle.glb" position={[0, 4.1, -7.1]} />

      <DustMotes count={130} area={[12, 4.5, 13]} color="#d6d8c8" opacity={0.22} />

      {/* 2 Archive Record Crates A & B -> north floor slots */}
      {draggables.map((d, idx) => {
        const pos = cratePositions[d.id] ?? { x: d.x, z: d.z }
        const slotted = Boolean(crateStates[d.id] || solved)
        const shortLabel = idx === 0 ? 'REC A' : 'REC B'
        return (
          <group key={d.id}>
            <DraggableCrate
              position={[pos.x, 0, pos.z]}
              size={d.size}
              height={d.height}
              color={d.color}
              carried={carriedCrateId === d.id}
              slotted={slotted}
              label={shortLabel}
              targetPosition={[d.targetX, 0, d.targetZ]}
              targetRadius={d.targetRadius}
            />
            <DiegeticLabel
              text={idx === 0 ? 'A' : 'B'}
              position={[d.targetX, 0.92, d.targetZ]}
              active={slotted}
            />
          </group>
        )
      })}

      {/* Observation Booth Keypad (CRT log order: 02->04->01->03 = 2413) */}
      {keypad && (
        <>
          <KeypadPanel
            position={[keypad.x, keypad.y ?? 1.35, keypad.z]}
            rotation={[0, keypad.rotY ?? 0, 0]}
            unlocked={keypadUnlocked}
            label={keypad.label}
            pedestal
            pedestalHeight={keypad.y ?? 1.35}
          />
          <DiegeticLabel
            text="LOG"
            position={[keypad.x, (keypad.y ?? 1.35) + 0.44, keypad.z]}
            active={keypadUnlocked}
          />
        </>
      )}

      {/* Reel Selector Dial (target step 3/4 per photo clue) */}
      {reel && (
        <>
          <RotatorValve
            position={[reel.x, reel.y ?? 1.18, reel.z]}
            rotation={[0, -Math.PI / 2, 0]}
            step={reelStep}
            aligned={reelAligned}
            label={reel.label}
            pedestal
            pedestalHeight={reel.y ?? 1.18}
          />
          <DiegeticLabel
            text="R3"
            position={[reel.x, (reel.y ?? 1.18) + 0.56, reel.z]}
            active={reelAligned}
          />
        </>
      )}

      {/* Echo holds Tape Recording Station */}
      <PressurePlate position={[-4.15, 0, 1.35]} pressed={tapeHeld} />
      <DoorControlPanel position={[1.75, 1.44, -7.1]} solved={solved} />
      <SealedDoor position={[0, 0, -7.0]} solved={solved} />
    </>
  )
}
