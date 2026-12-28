import { WardEnvironment } from '../WardEnvironment'
import { HospitalModels } from '../HospitalModels'
import { DraggableCrate, KeypadPanel, RotatorValve } from '../gameplay/PuzzleSystem'
import { DustMotes } from '../effects/DustMotes'
import { DiegeticLabel } from './ChapterProps'
import { CHAPTER_CONFIGS } from '../data/chapters'

/**
 * CHAPTER 06 — WARD 04 RETURN.
 * Uses the exact same Ward 04 recovery room map as Chapter 01, plus a warm oak
 * visitor chair beside the hospital bed. During the ending finale, transforms
 * seamlessly into a clean, sunlit, vibrant real hospital room.
 */
export function Chapter06Threshold({
  solved,
  activeMechanisms,
  vibrantMode = false,
  cratePositions = {},
  carriedCrateId = null,
  crateStates = {},
  keypadStates = {},
  rotatorStates = {},
}: {
  solved: boolean
  activeMechanisms: string[]
  switchStates?: Record<string, boolean>
  vibrantMode?: boolean
  cratePositions?: Record<string, { x: number; z: number }>
  carriedCrateId?: string | null
  crateStates?: Record<string, boolean>
  keypadStates?: Record<string, boolean>
  rotatorStates?: Record<string, number>
}) {
  const cfg = CHAPTER_CONFIGS[6]
  const platePressed = activeMechanisms.includes('c6-plate') || solved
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
      <WardEnvironment
        solved={solved}
        platePressed={platePressed}
        vibrantMode={vibrantMode}
        showVisitorChair
      />
      <HospitalModels vibrantMode={vibrantMode} />

      {/* Return puzzle mechanisms (hidden during vibrant sunlit wake-up ending) */}
      {!vibrantMode && (
        <>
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
        </>
      )}

      <DustMotes
        count={vibrantMode ? 180 : 120}
        area={[11, 5.2, 12]}
        color={vibrantMode ? '#fff2cc' : '#cce0e6'}
        opacity={vibrantMode ? 0.42 : 0.24}
      />
    </>
  )
}
