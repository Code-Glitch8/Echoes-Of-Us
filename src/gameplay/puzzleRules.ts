import type { ChapterId } from '../data/types'

export type PuzzleStateInput = {
  chapter: ChapterId
  activeIds: string[]
  switches: Record<string, boolean>
  sequenceStep: number
  hasEcho: boolean
  timerActive: boolean
  crateStates: Record<string, boolean>
  keypadStates: Record<string, boolean>
  rotatorStates: Record<string, number>
}

/** Ch 03 non-sequential relay/keypad code discovered on the Archive desk CRT log. */
export const CH3_RELAY_SEQUENCE = [2, 4, 1, 3] as const

/** Canonical keypad passcodes per chapter (also mirrored on each KeypadDef). */
export const CHAPTER_KEYPAD_CODES: Record<ChapterId, string> = {
  1: '1842',
  2: '0429',
  3: '2413',
  4: '0642',
  5: '1998',
  6: '1842',
}

/** Timer durations (seconds) reserved for optional timed interlocks. */
export const CHAPTER_TIMERS: Partial<Record<ChapterId, number>> = {
  2: 14,
  4: 15,
  5: 14,
}

/**
 * Pure production puzzle evaluator shared by App.tsx and automated tests.
 * Every chapter requires tactile multi-step solving: dragging crates into floor
 * slots, cracking diegetic keypad codes, aligning rotating valves/dials, and
 * holding an anchor plate with the Echo.
 */
export function evaluateChapterPuzzle(s: PuzzleStateInput): boolean {
  const { chapter, activeIds, hasEcho, crateStates, keypadStates, rotatorStates } = s
  switch (chapter) {
    case 1:
      // Heavy supply crate on SW slot + Keypad 1842 + Upper ledge valve aligned (step 2) + Echo on plate
      return (
        Boolean(crateStates['c1-crate-1']) &&
        Boolean(keypadStates['c1-keypad']) &&
        rotatorStates['c1-valve-top'] === 2 &&
        hasEcho &&
        activeIds.includes('ch1-plate')
      )
    case 2:
      // Service crate on bay slot + Keypad 0429 + 3 conduit valves (1, 3, 2) + Echo on West plate
      return (
        Boolean(crateStates['c2-crate-1']) &&
        Boolean(keypadStates['c2-keypad']) &&
        rotatorStates['c2-rot-1'] === 1 &&
        rotatorStates['c2-rot-2'] === 3 &&
        rotatorStates['c2-rot-3'] === 2 &&
        hasEcho &&
        activeIds.includes('c2-plate-a')
      )
    case 3:
      // 2 archive crates on slots A & B + Keypad 2413 (CRT order 02->04->01->03) + Reel dial (step 3) + Echo on tape station
      return (
        Boolean(crateStates['c3-crate-a']) &&
        Boolean(crateStates['c3-crate-b']) &&
        Boolean(keypadStates['c3-keypad']) &&
        rotatorStates['c3-rot-1'] === 3 &&
        hasEcho &&
        activeIds.includes('c3-tape-plate')
      )
    case 4:
      // Triage crate on East slot + Reception keypad 0642 + 2 vent/power dials (2, 1) + Echo on Triage plate
      return (
        Boolean(crateStates['c4-crate-1']) &&
        Boolean(keypadStates['c4-keypad']) &&
        rotatorStates['c4-rot-1'] === 2 &&
        rotatorStates['c4-rot-2'] === 1 &&
        hasEcho &&
        activeIds.includes('c4-triage-plate')
      )
    case 5:
      // Both memory boxes slotted + Hallway keypad 1998 + Kitchen rotary dial (step 3) + Echo on Bedroom lamp anchor
      return (
        Boolean(crateStates['c5-crate-living']) &&
        Boolean(crateStates['c5-crate-bed']) &&
        Boolean(keypadStates['c5-keypad']) &&
        rotatorStates['c5-rot-1'] === 3 &&
        hasEcho &&
        activeIds.includes('c5-anchor-lamp')
      )
    case 6:
      // Ward 04 Return: crate + keypad 1842 + upper valve (step 2), then Echo replayed on c6-plate triggers finale
      return (
        isCh6ReadyForFinale(s) &&
        hasEcho &&
        activeIds.includes('c6-plate')
      )
    default:
      return false
  }
}

export function isCh6ReadyForFinale(
  input: Pick<PuzzleStateInput, 'crateStates' | 'keypadStates' | 'rotatorStates'>,
): boolean {
  return (
    Boolean(input.crateStates['c6-crate-1']) &&
    Boolean(input.keypadStates['c6-keypad']) &&
    input.rotatorStates['c6-valve-top'] === 2
  )
}
