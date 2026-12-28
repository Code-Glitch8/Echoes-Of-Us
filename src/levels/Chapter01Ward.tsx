import { WardEnvironment } from '../WardEnvironment'
import { HospitalModels } from '../HospitalModels'
import { DraggableCrate, HoldSwitch, KeypadPanel, RotatorValve } from '../gameplay/PuzzleSystem'
import { DustMotes } from '../effects/DustMotes'
import { DiegeticLabel } from './ChapterProps'
import { CHAPTER_CONFIGS } from '../data/chapters'

export function Chapter01Ward({
  solved,
  platePressed,
  switchStates = {},
  cratePositions = {},
  carriedCrateId = null,
  crateStates = {},
  keypadStates = {},
  rotatorStates = {},
}: {
  solved: boolean
  platePressed: boolean
  switchStates?: Record<string, boolean>
  cratePositions?: Record<string, { x: number; z: number }>
  carriedCrateId?: string | null
  crateStates?: Record<string, boolean>
  keypadStates?: Record<string, boolean>
  rotatorStates?: Record<string, number>
}) {
  const cfg = CHAPTER_CONFIGS[1]
  const crate = cfg.draggables?.[0]
  const keypad = cfg.keypads?.[0]
  const valve = cfg.rotators?.[0]

  const cratePos = crate ? (cratePositions[crate.id] ?? { x: crate.x, z: crate.z }) : null
  const crateSlotted = crate ? Boolean(crateStates[crate.id] || solved) : false
  const keypadUnlocked = keypad ? Boolean(keypadStates[keypad.id] || solved) : false
  const valveStep = valve ? (rotatorStates[valve.id] ?? valve.initialStep) : 0
  const valveAligned = valve ? (valveStep === valve.targetStep || solved) : false

  return (
    <>
      <WardEnvironment solved={solved} platePressed={platePressed} />
      <HospitalModels />

      {/* Optional auxiliary floor breaker */}
      <HoldSwitch position={[-5.45, 0, -1.6]} rotation={[0, Math.PI / 2, 0]} active={!!switchStates['c1-breaker'] || solved} />

      {/* Heavy supply crate -> SW target floor slot */}
      {crate && cratePos && (
        <DraggableCrate
          position={[cratePos.x, 0, cratePos.z]}
          size={crate.size}
          height={crate.height}
          color={crate.color}
          carried={carriedCrateId === crate.id}
          slotted={crateSlotted}
          label="SUPPLY"
          targetPosition={[crate.targetX, 0, crate.targetZ]}
          targetRadius={crate.targetRadius}
        />
      )}

      {/* West lockout keypad (code clue on stopped wristwatch in canvas bag) */}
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

      {/* Upper ledge valve (climb east steps -> align straight south, step 2/4) */}
      {valve && (
        <>
          <RotatorValve
            position={[valve.x, valve.y ?? 3.15, valve.z]}
            rotation={[0, 0, 0]}
            step={valveStep}
            aligned={valveAligned}
            label={valve.label}
            pedestal
            pedestalHeight={(valve.y ?? 3.15) - (valve.feetY ?? 0)}
          />
          <DiegeticLabel
            text={`${valveStep}/4`}
            position={[valve.x, (valve.y ?? 3.15) + 0.52, valve.z]}
            active={valveAligned}
          />
        </>
      )}

      <DustMotes count={120} area={[11, 5.2, 12]} color="#cce0e6" opacity={0.24} />
    </>
  )
}
