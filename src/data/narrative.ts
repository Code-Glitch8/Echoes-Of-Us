import type { ChapterId, ClueDef, HintSet, VoiceTriggerDef } from './types'

export type ChapterTitleDef = {
  code: string
  name: string
  subtitle: string
  area: string
  introObjective: string
  solvedObjective: string
  exitLine: string
}

export const CHAPTER_TITLES: Record<ChapterId, ChapterTitleDef> = {
  1: {
    code: 'CHAPTER 01',
    name: 'THE WARD',
    subtitle: 'A Shadow Is a Memory',
    area: 'WARD 04 · RECOVERY',
    introObjective: 'Power the examination projector behind the privacy screen, align the West and East Mirrors toward the north receiver, record Echo A passing Shadow Gates A → B → C, and align the optical shutter.',
    solvedObjective: 'The projection locks clear. Step through the bulkhead door.',
    exitLine: 'The hum of Ward 04 fades behind you…',
  },
  2: {
    code: 'CHAPTER 02',
    name: 'THE SERVICE CORRIDOR',
    subtitle: 'The Doors That Remember',
    area: 'EAST SERVICE WING',
    introObjective: 'Restore the fuse panel routing (DOOR-A, DOOR-B, LIGHT), record holding Door A and Door B release bars onto Echo A, push the rolling supply trolley north into the Transfer Dock, and engage the exit panel.',
    solvedObjective: 'Trolley docked and transfer interlock released. Proceed into the service spine.',
    exitLine: 'Wait… the person walking behind you looks younger…',
  },
  3: {
    code: 'CHAPTER 03',
    name: 'THE SERVICE SPINE',
    subtitle: 'The Unmanned Lift',
    area: 'VERTICAL MAINTENANCE SHAFT',
    introObjective: 'Slide the counterweight sled to the middle balance mark, record Echo A on the west brake/winch and Echo B on the east lock/winch, pull the main brake to raise the lift, and throw the catwalk exit lever.',
    solvedObjective: 'The lift locks cleanly at the upper landing. Step off into the archive.',
    exitLine: 'Iron cables groan as the floor pulls away beneath you…',
  },
  4: {
    code: 'CHAPTER 04',
    name: 'THE ARCHIVE',
    subtitle: 'The Sound of the Missing Minute',
    area: 'OBSERVATION RECORDS',
    introObjective: 'Record footsteps across all three floor stations (Echo A on metal, B on wood, C on tile), connect the patch bay cables and align the waveform sliders, then play the reel-to-reel tape deck in the booth.',
    solvedObjective: 'The missing minute plays cleanly through. Step into the waiting room.',
    exitLine: 'Magnetic tape hisses quietly into the silence…',
  },
  5: {
    code: 'CHAPTER 05',
    name: 'THE WAITING ROOM',
    subtitle: 'Between the Frames',
    area: 'GRAND RECEPTION LOBBY',
    introObjective: 'Tune the lighting phase bank so Echoes pass Receiver A (STABLE), Receiver B (PHASED), and Receiver C (STABLE), and reorder the three surveillance frames into chronological order (18:35 → 18:38 → 18:42).',
    solvedObjective: 'Warm light spills beneath the far door. Walk through.',
    exitLine: 'The fluorescent hum gives way to something warmer…',
  },
  6: {
    code: 'CHAPTER 06',
    name: 'THE FAMILIAR PLACE',
    subtitle: 'The Table of Three',
    area: 'APARTMENT · EVENING',
    introObjective: 'Coordinate three home memories with Echoes A, B, and C: draw the bedroom curtain cord, switch on the living room lamp, and wind the kitchen timer. Then align all three fragments on the dining-table photo board.',
    solvedObjective: 'The table remembers all three places. Open the doorway into the observation wing.',
    exitLine: 'Someone kept a chair pulled out for you the whole time…',
  },
  7: {
    code: 'CHAPTER 07',
    name: 'THE OBSERVATION WING',
    subtitle: 'Rooms Out of Order',
    area: 'OBSERVATION GALLERY',
    introObjective: 'Hold the West Wing release (Echo A) and East Wing release (Echo B) simultaneously, rotate Panels A, B, and C open from the central console, confirm the North Control map diagram, and open the final lock.',
    solvedObjective: 'The rooms fall back into order. Step through toward Ward 04.',
    exitLine: 'You know the exact room waiting behind that final door…',
  },
  8: {
    code: 'CHAPTER 08',
    name: 'WARD 04',
    subtitle: 'Together Again',
    area: 'WARD 04 · THE CHAIR BY THE BED',
    introObjective: 'Bring three Echoes home inside Ward 04: patient monitor pulse (Echo A), window privacy curtain (Echo B), and visitor chair beside the bed (Echo C). Once synchronized, activate the bedside hand control.',
    solvedObjective: 'Stand together in Ward 04 and wake up.',
    exitLine: 'Please wake up…',
  },
}

export const CHAPTER_HINTS: Record<ChapterId, HintSet[]> = {
  1: [
    [
      'Something mounted on the east side of Ward 04 needs power before the north wall wakes up.',
      'Check behind the privacy screen for the projector power switch, then follow the light beam between the two rotating mirrors.',
      'Turn on the projector switch behind the screen, rotate the West Mirror to 2/4 and East Mirror to 1/4 so the beam strikes the north receiver.',
    ],
    [
      'With the beam shining north, watch the three vertical optical gates across the center floor.',
      'Save a continuous walk with T onto Echo A (1) passing through Shadow Gates A → B → C in order, then align the north shutter dial.',
      'Walk West → Center → East through Gates A → B → C, save to Track A (T), replay (R) while the beam is aligned, and rotate the optical shutter to 3/4.',
    ],
  ],
  2: [
    [
      'The delivery bay has no steady relay power — inspect the east wall near spawn before pushing anything.',
      'Check the corridor fuse diagram clue for which amperage feeds DOOR-A, DOOR-B, and LIGHT.',
      'Open the fuse panel at the SE wall and seat DOOR-A → 15A, DOOR-B → 20A, and LIGHT → 10A to energize both spring-loaded doors.',
    ],
    [
      'The spring-loaded doors shut behind you quickly — use your Echo to hold a release bar while you roll the trolley through.',
      'Hold E on the Door A or Door B release bar for ~1.5 s, save it to Echo A (T), then press R to trigger the latch window (6.0 s).',
      'Push the rolling supply trolley north through Door A (z = 3.0) and Door B (z = -4.5), park it inside the north Transfer Dock facing north, and activate the exit panel.',
    ],
  ],
  3: [
    [
      'An unmanned lift will not rise until its weight balances across the floor rail and both side stations pull together.',
      'Check the grease-pencil chalk marks near the shaft rail for where the counterweight sled locks cleanly.',
      'Move the counterweight sled to the middle balance mark (0.0 m, between the left and right locks) before engaging the main brake.',
    ],
    [
      'Neither winch raises the cab alone — each side station has a brake/lock and a winch handle.',
      'Record holding the west brake and winch onto Echo A (1) and the east lock and winch onto Echo B (2), then sync them with G.',
      'Save both takes with T, press G to run Echo A and Echo B together, activate the main lift brake south of the pit, and pull the north catwalk exit lever.',
    ],
  ],
  4: [
    [
      'Three floor surfaces surround the central observation booth — each mic listens for a different footstep rhythm.',
      'Look at the West metal panels (A), East wood strip (B), and South tile strip (C). Each station needs at least 3 recorded footsteps.',
      'Walk onto each surface patch, take 3+ steps, save each to Track A (metal), B (wood), and C (tile) with T, then play/sync (R or G) so all three mics register them.',
    ],
    [
      'Once the three mics capture the missing minute, the East patch bay must route and time-align the channels.',
      'Check the archive patch bay card and CRT waveform log for the channel wiring and peak offsets.',
      'Inside the patch bay connect A → CH 02, B → CH 03, C → CH 01, set sliders near +0.4 / -0.6 / +0.8 (until gold), then play the reel-to-reel tape deck inside the booth.',
    ],
  ],
  5: [
    [
      'Notice the steady pulse in the waiting room — Echoes drift between solid (STABLE) and faded (PHASED) every 2.35 seconds.',
      'Each floor receiver demands a specific phase state when your Echo crosses it: check the ring color and track badge.',
      'Adjust the Lighting Phase Bank by the desk and pass Receiver A (West) STABLE, Receiver B (North) PHASED, and Receiver C (East) STABLE.',
    ],
    [
      'The lobby surveillance terminal holds three scrambled timestamps from the waiting-room camera.',
      'Read the visitor-clock photo sequence clue and compare the three frame times.',
      'Open the Surveillance Terminal east of the desk and reorder the frames chronologically: 18:35 (light surge) → 18:38 (clock skip) → 18:42 (bulkhead unlatches).',
    ],
  ],
  6: [
    [
      'Three small routines across the apartment belong to one evening shared at the dining table.',
      'Visit the bedroom (NW), living room (SW), and kitchen (SE) — each holds a recordable memory trigger.',
      'Save Echo A pulling the bedroom curtain cord, Echo B toggling the living room floor lamp, and Echo C starting the kitchen analog timer (wait for its ring).',
    ],
    [
      'Once all three memories hold together, the dining table reveals the torn photograph.',
      'Select tracks 1, 2, and 3, save each corner action with T, and trigger them together with G.',
      'Open the dining-table Photo Board and slide/rotate the three fragments into Left / Center / Right at 0° until the outline glows warm gold.',
    ],
  ],
  7: [
    [
      'The observation wing’s interior walls rotate around the central console once the side wing releases are held.',
      'Walk through the wide south openings into West Exam and East Exam to locate both release pedestals.',
      'Record holding the West Wing release onto Echo A (1) and East Wing release onto Echo B (2), then synchronize them together with G.',
    ],
    [
      'With both wing releases held, the rotating panels can line up into one unbroken corridor north.',
      'Check the North Control Map Console and gallery layout diagrams to verify all three panel positions.',
      'Rotate Panels A, B, and C open from the central console (all three open), confirm the layout map in North Control, and open the final lock.',
    ],
  ],
  8: [
    [
      'You are back in Ward 04 — look at what sits quietly beside the hospital bed now.',
      'Three memories converge in this room: the glowing patient monitor, the privacy curtain by the west wall, and the warm visitor chair.',
      'Save Echo A at the patient monitor (east of bed), Echo B at the window privacy curtain (west wall), and Echo C at the visitor chair beside the bed, then press G to sync them.',
    ],
    [
      'When all three Echoes hold their places together, the room settles quiet and warm.',
      'Ensure Echo C stays synced on the visitor chair beside the bed while A holds the monitor and B opens the curtain.',
      'Step up to the bedside hand control left of the bed once all three tracks synchronize, and wake up.',
    ],
  ],
}

export const CHAPTER_CLUES: Record<ChapterId, ClueDef[]> = {
  1: [
    {
      id: 'ch1-chart',
      title: 'Observation Record — Bed 01',
      excerpt: 'Unit: Ward 04. Optics check: power the projector behind the east privacy screen. Rotate West Mirror to 2/4 and East Mirror to 1/4 so the beam meets the north wall receiver.',
      x: -5.5, y: 1.15, z: -3.55, radius: 1.9,
    },
    {
      id: 'ch1-belongings',
      title: 'Unclaimed Canvas Bag',
      excerpt: 'Two wristbands, a chipped mug, and a folded alignment card: "After the beam locks north, walk your Echo through Shadow Gates A → B → C, then turn the shutter dial to 3/4."',
      x: -1.45, y: 0.45, z: 6.25, radius: 1.85,
    },
    {
      id: 'ch1-drawer',
      title: 'Bedside Drawer Slip',
      excerpt: 'Folded admission card tucked behind the drawer rail. Handwriting in the corner reads: "He never lets go of the blue ribbon when he sleeps."',
      x: 1.95, y: 0.78, z: 5.15, radius: 1.75,
    },
    {
      id: 'ch1-brothers-photo',
      title: 'Creased Photo — Two Brothers',
      excerpt: 'Two boys squinting beside a hospital window. The older one holds up a paper plane; the younger one stands half a step behind his shadow.',
      x: 4.55, y: 1.05, z: 3.15, radius: 1.8,
    },
  ],
  2: [
    {
      id: 'ch2-note',
      title: 'Folded Maintenance Slip',
      excerpt: 'Both spring-loaded corridor doors close fast after release (hold 1.5 s for a 6.0 s latch). "Record the bar on Echo A (1 → T → R) so you can wheel the trolley straight north into the Transfer Dock."',
      x: -3.4, y: 1.35, z: -2.2, radius: 1.9,
    },
    {
      id: 'ch2-fuse-map',
      title: 'Corridor Fuse Diagram',
      excerpt: 'Circuit map taped inside the service alcove: DOOR-A [15A] · DOOR-B [20A] · LIGHT [10A]. Penciled underneath: "Do not leave Door A unlatched — the spring closes fast."',
      x: 3.65, y: 1.28, z: 3.65, radius: 1.85,
    },
    {
      id: 'ch2-trolley-tag',
      title: 'Service Trolley Tag',
      excerpt: 'Stamped brass tag wired to the handle: "WARD 04 — TRANSFER DOCK. Park facing the north cabinet, then pull the east exit panel."',
      x: -2.85, y: 0.95, z: 8.15, radius: 1.85,
    },
  ],
  3: [
    {
      id: 'ch3-chalk-mark',
      title: 'Counterweight Chalk Mark',
      excerpt: 'White grease pencil along the shaft beam: "BALANCED AT 0.0 m — lock the sled on the middle mark BEFORE pulling the main brake. West (Echo A) and East (Echo B) winches must turn together."',
      x: -3.85, y: 1.15, z: 3.45, radius: 1.95,
    },
    {
      id: 'ch3-lift-log',
      title: 'Unmanned Lift Inspection Log',
      excerpt: 'Last manual override signed at 18:31. "Upper archive relay unlocked only after both side brakes release and the cab reaches the catwalk exit lever."',
      x: 3.65, y: 1.1, z: -1.85, radius: 1.95,
    },
    {
      id: 'ch3-shaft-tag',
      title: 'Maintenance Ribbon',
      excerpt: 'A frayed visitor wristband tied to the guardrail — faded marker spells the ward number "04" and a small arrow pointing up toward Observation.',
      x: -1.85, y: 1.0, z: -4.25, radius: 1.9,
    },
  ],
  4: [
    {
      id: 'ch4-sequence',
      title: 'Archive Desk CRT Log',
      excerpt: 'MIC STATIONS: West metal panels (Echo A) · East wood strip (Echo B) · South tile strip (Echo C). Record at least 3 footsteps on each surface, then patch and align the booth tape deck.',
      x: -4.15, y: 1.0, z: -2.2, radius: 2.25,
    },
    {
      id: 'ch4-photo',
      title: 'Faded Photograph — East Desk',
      excerpt: 'Two boys by a bright window — the taller one with his arm around the younger. On the back in marker: "KEEP ALL THREE VOICES ON TAPE."',
      x: 4.15, y: 1.0, z: -2.85, radius: 2.0,
    },
    {
      id: 'ch4-waveform-log',
      title: 'Missing-Minute Waveform Log',
      excerpt: 'Three overlapping footstep traces printed from 18:41 to 18:42. Calibration offsets: [ A → +0.4 s · B → -0.6 s · C → +0.8 s ]. Slide each peak onto the gold reference line.',
      x: -0.95, y: 1.05, z: -4.15, radius: 1.95,
    },
    {
      id: 'ch4-patch-card',
      title: 'Analog Patch Bay Card',
      excerpt: 'Hand-labeled routing card: "West Metal (A) → CH 02 · East Wood (B) → CH 03 · South Tile (C) → CH 01. Do not leave any channel muted."',
      x: 3.15, y: 1.0, z: 2.35, radius: 1.95,
    },
  ],
  5: [
    {
      id: 'ch5-slip',
      title: 'Visitor Pass — Lobby Desk',
      excerpt: 'RECEIVER CHECK: West A requires STABLE · North B requires PHASED · East C requires STABLE. "Please let me sit by his bed until morning."',
      x: 0.0, y: 1.15, z: 2.45, radius: 2.1,
    },
    {
      id: 'ch5-clock-frames',
      title: 'Visitor-Clock Photo Sequence',
      excerpt: 'Three Polaroids clipped in chronological order: [1] 18:35 fluorescent bank surges · [2] 18:38 visitor clock skips a beat · [3] 18:42 Ward 04 bulkhead unlatches.',
      x: -4.65, y: 1.1, z: 2.55, radius: 1.95,
    },
    {
      id: 'ch5-ballast-tag',
      title: 'Lighting Bank Sticker',
      excerpt: 'Maintenance warning: "Fluorescent cycle drifts every 2.35 s (stable 0.90 s / phased 0.75 s). Tune the phase bank until each Echo hits its receiver in the matching state."',
      x: 4.55, y: 1.15, z: -1.15, radius: 1.95,
    },
  ],
  6: [
    {
      id: 'ch6-note',
      title: 'Handwritten Card by the Lamp',
      excerpt: '"Draw the bedroom curtain (A), leave the living room lamp on (B), and let the kitchen timer ring (C). Then put our photograph back together on the dining table."',
      x: -3.8, y: 0.9, z: -3.2, radius: 2.1,
    },
    {
      id: 'ch6-timer-note',
      title: 'Kitchen Timer Note',
      excerpt: 'Pinned beside the kettle: "Give the timer a few seconds to ring — the drawer opens right after. He always came downstairs before it stopped."',
      x: 5.15, y: 1.05, z: 3.15, radius: 1.9,
    },
    {
      id: 'ch6-table-fragment',
      title: 'Tabletop Photo Corner',
      excerpt: 'Torn lower edge of a family print showing three place settings laid out at dusk. Penciled beneath the third plate: "Don\'t clear mine."',
      x: 3.1, y: 0.88, z: -2.05, radius: 1.9,
    },
  ],
  7: [
    {
      id: 'ch7-layout-diagram',
      title: 'Gallery Layout Diagram',
      excerpt: 'Three overlapping floorplans stamped I, II, and III. Red ink rotates Panels A, B, and C open together to link Gallery → West Wing → East Wing → North Control.',
      x: -3.45, y: 1.1, z: 2.65, radius: 2.0,
    },
    {
      id: 'ch7-hall-fragment',
      title: 'Hallway Photo Fragment',
      excerpt: 'A blurry strip of hallway wallpaper caught mid-stride — the same frame repeats three times in the glass, slightly younger each time.',
      x: 3.65, y: 1.05, z: 1.25, radius: 1.95,
    },
    {
      id: 'ch7-obs-log',
      title: 'Observation Wing Logbook',
      excerpt: '"Rooms Out of Order. Subject responds when West release (Echo A) and East release (Echo B) hold together so the central console can unlock all three walls."',
      x: -1.15, y: 1.05, z: -3.55, radius: 2.0,
    },
  ],
  8: [
    {
      id: 'ch8-chair-note',
      title: 'Warm Wooden Chair',
      excerpt: 'The cushion is still warm. Under the armrest someone wrote: "Monitor pulse (A) · Privacy curtain (B) · This chair (C). When we\'re all here, squeeze my hand."',
      x: -0.20, y: 0.72, z: 4.38, radius: 1.25,
    },
    {
      id: 'ch8-return-marks',
      title: 'Ward 04 Return Markings',
      excerpt: 'Faint chalk ticks beside the bedrail — one for every hour spent waiting in that chair. The last tick is smudged wet, as if drawn moments ago.',
      x: 1.65, y: 0.85, z: 3.55, radius: 1.75,
    },
    {
      id: 'ch8-bedside-log',
      title: 'Final Bedside Note',
      excerpt: '"Doctor said he might hear us even if he can\'t answer. If you find your way back to this room, touch the bedside control beside my chair."',
      x: -1.75, y: 0.9, z: 5.15, radius: 1.75,
    },
  ],
}

/**
 * Hidden ambient voice triggers placed against far, recessed back walls on
 * distinct walls per chapter with tight proximity radii (1.65 m) so voices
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
      id: 'ch3-shaft-echo',
      lines: [
        'Every cable hums like the window fan in our old room.',
        'Hold on — I\'m right behind the glass.',
      ],
      pos: [5.4, 1.6, 6.4],
      occluded: true,
      zone: { x: 4.65, z: 5.85, radius: 1.65 },
    },
  ],
  4: [
    {
      id: 'ch4-tape',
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
  5: [
    {
      id: 'ch5-announcement',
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
  6: [
    {
      id: 'ch6-lamp',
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
  7: [
    {
      id: 'ch7-observation',
      lines: [
        'All the rooms we built are folding back into one.',
        'Don\'t be afraid of the door at the end.',
      ],
      pos: [6.4, 1.7, -6.2],
      occluded: true,
      zone: { x: 5.65, z: -5.65, radius: 1.65 },
      playMusicCue: true,
    },
  ],
  8: [
    {
      id: 'ch8-return',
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
