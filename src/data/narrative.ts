import type { ChapterId, ClueDef, VoiceTriggerDef } from './types'

export const CHAPTER_TITLES: Record<ChapterId, { code: string; name: string; area: string; introObjective: string; solvedObjective: string; exitLine: string }> = {
  1: {
    code: 'CHAPTER 01',
    name: 'THE WARD',
    area: 'WARD 04 · RECOVERY',
    introObjective: 'Drag the east supply crate onto the SW floor outline, unlock the west keypad (check the wristwatch & record), climb the ledge to turn the valve to 2/4, and leave your Echo on the floor plate.',
    solvedObjective: 'The interlock released. Step through the bulkhead door.',
    exitLine: 'The hum of Ward 04 fades behind you…',
  },
  2: {
    code: 'CHAPTER 02',
    name: 'THE CORRIDOR',
    area: 'EAST SERVICE WING',
    introObjective: 'Slide the service crate into the bay outline, enter the keypad code from the maintenance slip, align the 3 conduit valves (1 · 3 · 2), and hold the West Alcove plate with your Echo.',
    solvedObjective: 'All wing conduits hold steady. Proceed down the corridor.',
    exitLine: 'Wait… the person walking behind you looks younger…',
  },
  3: {
    code: 'CHAPTER 03',
    name: 'THE ARCHIVE',
    area: 'OBSERVATION RECORDS',
    introObjective: 'Slide record crates A & B into their floor outlines, unlock the booth keypad using the CRT order (02→04→01→03), set the reel dial to 3/4, and hold the Tape Station with your Echo.',
    solvedObjective: 'The record lock clears. Step into the waiting area.',
    exitLine: 'Magnetic tape hisses quietly into the silence…',
  },
  4: {
    code: 'CHAPTER 04',
    name: 'THE WAITING ROOM',
    area: 'GRAND RECEPTION LOBBY',
    introObjective: 'Drag the triage crate to the East floor slot, unlock the reception keypad using the stopped clock/pass, turn the West & East dials (2/4 · 1/4), and leave your Echo on the Triage plate.',
    solvedObjective: 'Warm light spills beneath the far door. Walk through.',
    exitLine: 'The fluorescent hum gives way to something warmer…',
  },
  5: {
    code: 'CHAPTER 05',
    name: 'THE FAMILIAR PLACE',
    area: 'APARTMENT · EVENING',
    introObjective: 'Carry both memory boxes to their marked outlines, unlock the hallway keypad (card by the lamp), turn the kitchen dial to 3/4, and leave your Echo by the bedroom lamp.',
    solvedObjective: 'The memory holds. Open the doorway back to where it began.',
    exitLine: 'You know that room waiting behind the door…',
  },
  6: {
    code: 'CHAPTER 06',
    name: 'WARD 04 — RETURN',
    area: 'WARD 04 · THE CHAIR BY THE BED',
    introObjective: 'Slot the heavy crate, unlock the west keypad (1842), align the upper ledge valve (2/4), then record a walk onto the floor plate and press R.',
    solvedObjective: 'Replay your Echo onto the floor plate.',
    exitLine: 'Please wake up…',
  },
}

export const CHAPTER_CLUES: Record<ChapterId, ClueDef[]> = {
  1: [
    {
      id: 'ch1-chart',
      title: 'Observation Record — Bed 01',
      excerpt: 'Unit: Ward 04. Lockout: stopped-time override. Note penciled in margin: "Upper valve must point straight south (STEP 2 / 4). Move the heavy crate onto the marked SW pad."',
      x: -5.5, y: 1.15, z: -3.55, radius: 1.9,
    },
    {
      id: 'ch1-belongings',
      title: 'Unclaimed Canvas Bag',
      excerpt: 'Two wristbands, a chipped mug, and a stopped wristwatch reading 18:42. Keypad code etched inside the bezel: 1-8-4-2.',
      x: -1.45, y: 0.45, z: 6.25, radius: 1.85,
    },
  ],
  2: [
    {
      id: 'ch2-note',
      title: 'Folded Maintenance Slip',
      excerpt: 'SERVICE CODE: 0-4-2-9. Conduit valve alignment: [ V1 → 1/4 · V2 → 3/4 · V3 → 2/4 ]. Margin note: "Slide the east crate into the west bay outline. I can\'t carry you out myself."',
      x: -3.4, y: 1.35, z: -2.2, radius: 1.9,
    },
  ],
  3: [
    {
      id: 'ch3-sequence',
      title: 'Archive Desk CRT Log',
      excerpt: 'BOOTH KEYPAD: [ 02 → 04 → 01 → 03 ] (2413). Reel selector target: STEP 3 / 4. Place both record crates A & B onto the north floor outlines, then hold the tape deck.',
      x: -4.15, y: 1.0, z: -2.2, radius: 2.25,
    },
    {
      id: 'ch3-photo',
      title: 'Faded Photograph — East Desk',
      excerpt: 'Two boys by a bright window — the taller one with his arm around the younger. On the back in marker: "REEL 3 · KEEP A & B TOGETHER."',
      x: 4.15, y: 1.0, z: -2.85, radius: 2.0,
    },
  ],
  4: [
    {
      id: 'ch4-slip',
      title: 'Visitor Pass — Lobby Desk',
      excerpt: 'CHECK-IN: 06:42 (CODE 0642). Vent & power dial trim: WEST → 2/4, EAST → 1/4. Move the triage case to the east slot while you hold Triage. "Please let me sit by his bed until morning."',
      x: 0.0, y: 1.15, z: 2.45, radius: 2.1,
    },
  ],
  5: [
    {
      id: 'ch5-note',
      title: 'Handwritten Card by the Lamp',
      excerpt: 'Since 1998 (CODE 1998). "Put the photo & keepsake boxes back in their spots, turn the kitchen dial to 3/4, and leave the corner lamp on for me."',
      x: -3.8, y: 0.9, z: -3.2, radius: 2.1,
    },
  ],
  6: [
    {
      id: 'ch6-chair-note',
      title: 'Warm Wooden Chair',
      excerpt: 'The cushion is still warm. Under the armrest someone wrote: "1842 · Valve 2/4 · Crate home · Stand on the plate and remember me."',
      x: -0.20, y: 0.72, z: 4.38, radius: 1.25,
    },
  ],
}

/**
 * Hidden ambient voice triggers placed against far, recessed back walls on
 * distinct walls per chapter with tight proximity radii (1.5–1.75 m) so voices
 * never auto-play on spawn or while solving the main puzzle.
 */
export const CHAPTER_VOICE_TRIGGERS: Record<ChapterId, VoiceTriggerDef[]> = {
  1: [
    {
      id: 'ch1-hidden-voice',
      lines: [
        'Can you hear me?',
        'They said we should keep talking to you.',
        'I am right here.',
      ],
      pos: [0, 1.5, 6.9],
      occluded: true,
      zone: { x: 0.0, z: 6.45, radius: 1.65 },
      playMusicCue: true,
    },
  ],
  2: [
    {
      id: 'ch2-intercom',
      lines: [
        'The hall looks longer when you\'re alone.',
        'I kept walking back and forth waiting for the doctors…',
        'Please stay with me.',
      ],
      pos: [4.85, 1.8, 6.2],
      occluded: true,
      zone: { x: 4.15, z: 5.8, radius: 1.65 },
    },
  ],
  3: [
    {
      id: 'ch3-tape',
      lines: [
        'Every evening at six forty-two, I sat beside your bed.',
        'Even when the room sounded empty.',
        'You always answered me when we were kids.',
      ],
      pos: [-6.4, 1.5, 6.1],
      occluded: true,
      zone: { x: -5.5, z: 5.6, radius: 1.65 },
      playMusicCue: true,
    },
  ],
  4: [
    {
      id: 'ch4-announcement',
      lines: [
        'Visiting hours ended hours ago…',
        'They let me stay in the chair anyway.',
        'Follow the light back to your room.',
      ],
      pos: [6.4, 2.0, 6.4],
      occluded: true,
      zone: { x: 5.6, z: 5.9, radius: 1.65 },
    },
  ],
  5: [
    {
      id: 'ch5-lamp',
      lines: [
        'Remember how you left the lamp on for me?',
        'I never stopped turning it on.',
        'Come home, okay?',
      ],
      pos: [-2.6, 1.6, -6.9],
      occluded: true,
      zone: { x: -2.6, z: -6.05, radius: 1.65 },
      playMusicCue: true,
    },
  ],
  6: [
    {
      id: 'ch6-return',
      lines: [
        'Why are we back in this room?',
        'The chair beside your bed wasn\'t empty…',
      ],
      pos: [-4.2, 1.4, 6.8],
      occluded: true,
      zone: { x: -3.5, z: 6.0, radius: 1.65 },
      playMusicCue: true,
    },
  ],
}

export const ENDING_DIALOGUE = [
  'I was right here, holding your hand the entire time…',
  'Hoping you\'d wake up. And you finally woke up.',
  'I thought I was going to lose you.',
]
