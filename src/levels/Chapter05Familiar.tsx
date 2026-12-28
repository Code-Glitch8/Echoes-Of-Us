import { DiegeticLabel, GLBAsset, TexturedSlab } from './ChapterProps'
import { DraggableCrate, KeypadPanel, MemoryAnchor, RotatorValve, SealedDoor } from '../gameplay/PuzzleSystem'
import { DustMotes } from '../effects/DustMotes'
import { CHAPTER_CONFIGS } from '../data/chapters'

export function Chapter05Familiar({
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
  const cfg = CHAPTER_CONFIGS[5]
  const lampHeld = activeMechanisms.includes('c5-anchor-lamp') || solved
  const draggables = cfg.draggables ?? []
  const keypad = cfg.keypads?.[0]
  const kitchenDial = cfg.rotators?.[0]

  const keypadUnlocked = keypad ? Boolean(keypadStates[keypad.id] || solved) : false
  const dialStep = kitchenDial ? (rotatorStates[kitchenDial.id] ?? kitchenDial.initialStep) : 0
  const dialAligned = kitchenDial ? (dialStep === kitchenDial.targetStep || solved) : false

  const bgCol = glitchEnvFlip ? '#111619' : '#16120e'
  const fogCol = glitchEnvFlip ? '#182024' : '#231e18'
  const wallTint = glitchEnvFlip ? '#8c999d' : '#d6cab6'
  const lampCol = glitchEnvFlip ? '#a8cbd8' : '#ffcf8f'

  return (
    <>
      <color attach="background" args={[bgCol]} />
      <fog attach="fog" args={[fogCol, 12, 32]} />

      <ambientLight intensity={glitchEnvFlip ? 0.28 : 0.36} color={glitchEnvFlip ? '#b6c4c8' : '#e0d2ba'} />
      <hemisphereLight args={[glitchEnvFlip ? '#c0cdd2' : '#f0dfbe', '#362c22', 0.48]} />
      <directionalLight position={[-3, 7.5, 4]} intensity={0.8} color={lampCol} castShadow shadow-mapSize={[1024, 1024]} />

      {/* Warm domestic standing lamps */}
      <pointLight position={[-6.0, 2.0, -2.4]} intensity={12} distance={13} decay={2} color={lampCol} />
      <pointLight position={[-3.2, 2.4, 2.2]} intensity={9} distance={12} decay={2} color={lampCol} />
      <pointLight position={[3.45, 2.6, -2.65]} intensity={11} distance={13} decay={2} color={lampCol} />
      <pointLight position={[0, 3.0, -9.2]} intensity={solved ? 11 : 4.5} distance={10} decay={2} color="#ffe0ad" />

      {/* Expanded 14.4 x 14.8m Multi-Room Apartment oak floor & ceiling (single clean slab!) */}
      <TexturedSlab texDir="wood_oak_floor" size={[15.0, 0.16, 15.6]} position={[0, -0.08, 0.2]} repeat={[5, 5]} />
      <TexturedSlab texDir="wood_oak_floor" size={[3.6, 0.16, 4.4]} position={[0, -0.09, -9.4]} repeat={[2, 2]} />
      <mesh position={[0, 4.3, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[15.0, 15.6]} />
        <meshStandardMaterial color={glitchEnvFlip ? '#9aa3a4' : '#cfc5b4'} roughness={0.88} />
      </mesh>

      {/* Outer perimeter faded striped wallpaper walls */}
      <TexturedSlab texDir="wallpaper_warm_faded" size={[14.8, 4.3, 0.28]} position={[0, 2.15, 7.45]} repeat={[5, 1.5]} colorTint={wallTint} />
      <TexturedSlab texDir="wallpaper_warm_faded" size={[0.28, 4.3, 15.0]} position={[-7.25, 2.15, 0.2]} repeat={[5, 1.5]} colorTint={wallTint} />
      <TexturedSlab texDir="wallpaper_warm_faded" size={[0.28, 4.3, 15.0]} position={[7.25, 2.15, 0.2]} repeat={[5, 1.5]} colorTint={wallTint} />
      <TexturedSlab texDir="wallpaper_warm_faded" size={[5.9, 4.3, 0.28]} position={[-4.30, 2.15, -7.25]} repeat={[2.2, 1.5]} colorTint={wallTint} />
      <TexturedSlab texDir="wallpaper_warm_faded" size={[5.9, 4.3, 0.28]} position={[4.30, 2.15, -7.25]} repeat={[2.2, 1.5]} colorTint={wallTint} />
      <TexturedSlab texDir="wallpaper_warm_faded" size={[3.2, 1.0, 0.28]} position={[0, 3.85, -7.25]} repeat={[1.2, 0.4]} colorTint={wallTint} />

      {/* Real Interior Apartment Partitions creating Bedroom (NW), Living (SW), Dining (NE), Kitchen (SE) */}
      <TexturedSlab texDir="wallpaper_warm_faded" size={[4.8, 3.9, 0.34]} position={[-4.2, 1.95, -0.9]} repeat={[2, 1.4]} colorTint={wallTint} />
      <TexturedSlab texDir="wallpaper_warm_faded" size={[4.6, 3.9, 0.34]} position={[4.35, 1.95, 0.85]} repeat={[2, 1.4]} colorTint={wallTint} />

      {/* Living room (SW) */}
      <GLBAsset label="woven rug" file="domestic/woven-rug.glb" position={[-3.2, 0.015, 2.4]} polygonOffset />
      <GLBAsset label="sofa" file="domestic/sofa.glb" position={[-3.2, 0, 3.1]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="coffee table" file="domestic/coffee-table.glb" position={[-3.2, 0, 1.65]} />
      <GLBAsset label="personal belongings" file="medical/personal-belongings.glb" position={[-3.15, 0.46, 1.65]} scale={0.62} />
      <GLBAsset label="bookshelf" file="domestic/bookshelf.glb" position={[-6.45, 0, 2.8]} rotation={[0, Math.PI / 2, 0]} />

      {/* Bedroom (NW) */}
      <GLBAsset label="domestic bed" file="domestic/domestic-bed.glb" position={[-4.85, 0, -4.85]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="floor lamp" file="domestic/floor-lamp.glb" position={[-6.15, 0, -2.4]} />
      <GLBAsset label="window" file="environment/window-frosted.glb" position={[-7.08, 2.35, -4.0]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="window curtains" file="medical/curtain-rail-set.glb" position={[-6.86, 0.55, -4.0]} rotation={[0, Math.PI / 2, 0]} />

      {/* Dining room (NE) */}
      <GLBAsset label="dining table" file="domestic/dining-table.glb" position={[3.45, 0, -2.65]} />
      <GLBAsset label="dining chair 1" file="domestic/domestic-chair.glb" position={[2.75, 0, -3.45]} rotation={[0, 0.15, 0]} />
      <GLBAsset label="dining chair 2" file="domestic/domestic-chair.glb" position={[4.15, 0, -1.85]} rotation={[0, Math.PI - 0.12, 0]} />
      <GLBAsset
        label="memory photo"
        file={glitchEnvFlip ? 'archive/photo-frame-a.glb' : 'archive/photo-frame-b.glb'}
        position={[3.4, 0.785, -2.65]}
        rotation={[0, -0.35, 0]}
      />
      <GLBAsset label="indoor plant" file="waiting/indoor-plant.glb" position={[5.95, 0, -5.75]} />

      {/* Kitchen (SE) */}
      <GLBAsset label="kitchen counter" file="domestic/kitchen-counter.glb" position={[6.15, 0, 3.65]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="clock" file="medical/wall-clock.glb" position={[3.1, 2.95, -7.08]} playClip="Tick" />

      <DustMotes count={150} area={[12, 3.8, 12]} color={glitchEnvFlip ? '#b2cbd6' : '#ffe2b0'} opacity={0.28} />

      {/* Subtle overlapping intrusion: faint patient monitor appears during cool glitch */}
      {glitchEnvFlip && (
        <GLBAsset label="monitor flicker" file="furniture/hospital-patient-monitor.glb" position={[-2.1, 0, -5.4]} rotation={[0, 0.8, 0]} scale={0.55} ground />
      )}

      {/* 2 Memory Boxes -> matching floor outlines */}
      {draggables.map((d, idx) => {
        const pos = cratePositions[d.id] ?? { x: d.x, z: d.z }
        const slotted = Boolean(crateStates[d.id] || solved)
        const shortLabel = idx === 0 ? 'PHOTO' : 'KEEP'
        return (
          <DraggableCrate
            key={d.id}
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
        )
      })}

      {/* Hallway Memory Keypad (code 1998 from card by the bedroom lamp) */}
      {keypad && (
        <>
          <KeypadPanel
            position={[keypad.x, keypad.y ?? 1.32, keypad.z]}
            rotation={[0, keypad.rotY ?? Math.PI / 2, 0]}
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

      {/* Kitchen Rotary Dial (target step 3/4) */}
      {kitchenDial && (
        <>
          <RotatorValve
            position={[kitchenDial.x, kitchenDial.y ?? 1.18, kitchenDial.z]}
            rotation={[0, -Math.PI / 2, 0]}
            step={dialStep}
            aligned={dialAligned}
            label={kitchenDial.label}
            pedestal
            pedestalHeight={kitchenDial.y ?? 1.18}
          />
          <DiegeticLabel
            text={`${dialStep}/4`}
            position={[kitchenDial.x, (kitchenDial.y ?? 1.18) + 0.56, kitchenDial.z]}
            active={dialAligned}
          />
        </>
      )}

      {/* Echo holds Bedroom Lamp Memory Anchor */}
      <MemoryAnchor position={[-2.65, 0, -4.2]} active={lampHeld} warm />

      {/* Exit hallway back to Ward 04 */}
      <GLBAsset label="exit l" file="environment/wall-modular-4m.glb" position={[-1.9, 0, -9.4]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="exit r" file="environment/wall-modular-4m.glb" position={[1.9, 0, -9.4]} rotation={[0, -Math.PI / 2, 0]} />
      <SealedDoor position={[0, 0, -7.08]} solved={solved} />
    </>
  )
}
