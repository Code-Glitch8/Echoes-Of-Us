# ECHOES OF US · TOGETHER AGAIN — Game Design Document (`GAME_DESIGN.md`)

**Tagline:** *Some moments refuse to disappear.*
**Subtitle:** *A story told in the spaces between memories.*

## 1. Identity & Tone

A browser-based, first-person atmospheric 3D puzzle mystery with subtle psychological and emotional depth. There is no combat, no monsters, and no cheap jump scares. Tension, loneliness, and warmth grow from familiar spaces, quiet lighting, spatialized far-wall voice fragments, controlled memory glitches, and the **Echo** replay mechanic.

## 2. Story Arc & Hand-Holding Finale

Two brothers are separated by silence after an accident leaves the older brother unconscious in Ward 04. His younger brother sits in the oak visitor chair beside the bed (`(-0.20, 4.38)`, `rotY = -0.18`), **holding his older brother's left hand** over the open near-side edge of the mattress (`held point ≈ (-0.222, 0.761, 4.833)`), speaking softly into the quiet and begging him to wake up.

Across Chapters 01–05, the **Echo** repeating the player's footsteps initially looks like an almost identical, solid human casting a real shadow. Every chapter, he subtly shifts younger, smaller, and warmer — until **Chapter 06** returns to the **exact same Ward 04 room** with the warm oak visitor chair beside the bed. Once the player clears the three Ward 04 locks (crate + keypad `1842` + upper valve `2/4`) and presses **`R`** to replay their Echo onto the floor plate, the Echo follows their footsteps halfway, stops, turns back around the west side of the chair, **sits down as the solid younger brother, and begins crying** (`"Please… wake up."`).

As dizziness and heartbeat fade to black, the protagonist wakes in the **clean, sunlit, vibrant real Ward 04 hospital room** (`LieBedHoldHand` + `SitHoldHand`, palm-to-palm FK contact within `2.2–3.8 cm`). The wake-up POV glances from the younger brother's relieved face down to **their clasped hands** and across the sunlit ward before pulling out from an unobstructed northwest angle framing both brothers holding hands under **`ECHOES OF US · TOGETHER AGAIN`**.

## 3. Core Mechanic: Solid Aging Echo

- **No blue ghost wash:** The Echo uses realistic human PBR textures (`echo-character.glb` → `younger-brother.glb`) with `castShadow = true` and `receiveShadow = true`.
- **Progressive aging (`ECHO_AGE_PROFILES` in `src/echo/EchoShader.ts`):**
  - Ch 01: `echo-character.glb`, scale `1.00`, head `1.00`, opacity `0.94`
  - Ch 02: `echo-character.glb`, scale `0.95`, head `1.03`, opacity `0.93`
  - Ch 03: `echo-character.glb`, scale `0.90`, head `1.05`, opacity `0.92`
  - Ch 04: `younger-brother.glb`, scale `0.86`, head `1.08`, opacity `0.90`
  - Ch 05: `younger-brother.glb`, scale `0.82`, head `1.10`, opacity `0.90`
  - Ch 06: `younger-brother.glb`, scale `0.78`, head `1.12`, opacity `0.86` → **`1.00` solid opaque** seated beside the bed
- **Animations (12 clips on 17-bone rig):** `Idle`, `Walk`, `Run`, `TurnLeft`, `TurnRight`, `LookAround`, `Interact`, `Crouch`, `SitIdle`, `SitCry`, `LieBed`, plus **`LieBedHoldHand`** (older brother) and **`SitHoldHand`** (younger brother).

## 4. Tactile Puzzle Mechanics (`src/gameplay/PuzzleSystem.tsx`)

All six chapters require combining four tactile mechanics — no single-switch shortcuts:
- **Draggable Crates (`DraggableCrate` + `TargetSlot`):** Press `E` within `1.65 m` to grab/carry a solid crate (`1.08 m` ahead with sub-stepped wall/furniture/crate collision sliding and a top-center `CARRYING · <label> · [E] DROP` pill). Uncarried crates remain solid movable box colliders. Match each crate into its glowing floor outline slot.
- **Institutional Keypads (`KeypadPanel` + `KeypadModal`):** Press `E` to unlock pointer and open the dark-glass passcode overlay (`0–9 · ENTER · ESC / E`). Wrong codes play a muffled double-buzz and gentle horizontal shake; codes are always discoverable via diegetic in-world clues.
- **Rotating Valves / Dials (`RotatorValve`):** Mechanical 4-detent rotary dials (`0..3`) with smooth 90° interpolation and metallic ratchet foley; press `E` to step forward until aligned to the clue's target step.
- **Echo Anchor Plates (`PressurePlate` / `MemoryAnchor`):** Record a walk onto the chapter's anchor/plate and press `R` so your Echo holds it while the locks are cleared.

## 5. Chapter Puzzles, Codes & Environmental Clues

| Chapter | Title | Crate(s) → Slot | Keypad & Clue Source | Rotator Valve(s) (`init → target`) | Echo Anchor |
|---|---|---|---|---|---|
| **01** | **The Ward** | `c1-crate-1` → SW outline | `c1-keypad` **`1842`** (stopped wristwatch in canvas bag) | `c1-valve-top` (`0 → 2`, raised ledge via steel steps) | `ch1-plate` |
| **02** | **The Corridor** | `c2-crate-1` → West bay | `c2-keypad` **`0429`** (folded maintenance slip) | `c2-rot-1` (`0→1`), `c2-rot-2` (`1→3`), `c2-rot-3` (`0→2`) | `c2-plate-a` |
| **03** | **The Archive** | `c3-crate-a`, `c3-crate-b` → north slots | `c3-keypad` **`2413`** (CRT log `02→04→01→03`) | `c3-rot-1` (`1 → 3`, East photo note) | `c3-tape-plate` |
| **04** | **The Waiting Room** | `c4-crate-1` → East slot | `c4-keypad` **`0642`** (visitor pass check-in `06:42`) | `c4-rot-1` (`0→2`), `c4-rot-2` (`3→1`) | `c4-triage-plate` |
| **05** | **The Familiar Place** | `c5-crate-living`, `c5-crate-bed` → outlines | `c5-keypad` **`1998`** (handwritten card by lamp) | `c5-rot-1` (`0 → 3`, kitchen dial) | `c5-anchor-lamp` |
| **06** | **Ward 04 — Return** | `c6-crate-1` → SW outline | `c6-keypad` **`1842`** (note under visitor chair armrest) | `c6-valve-top` (`0 → 2`, raised ledge) | `c6-plate` *(triggers finale)* |

## 6. Far-Wall Spatial Voice Triggers

Every chapter hides an occluded voice fragment on a **distinct far back wall**, strictly gated to **`dist <= 1.65 m`** and placed **`>= 4.5 m` from spawn** so voices never auto-play on load or during the main puzzle:
- Ch 01 (`4.55 m`): far south wall behind the bed `(0.0, 6.45)` — original 3 lines retained.
- Ch 02 (`6.97 m`): far east dead-end back wall `(4.15, 5.8)`.
- Ch 03 (`5.56 m`): far southwest back corner `(-5.5, 5.6)`.
- Ch 04 (`5.64 m`): far southeast corner `(5.6, 5.9)`.
- Ch 05 (`12.52 m`): far north-west bedroom window wall `(-2.6, -6.05)`.
- Ch 06 (`5.39 m`): far south-west corner back wall behind the bed `(-3.5, 6.0)`.

## 7. Controls, Audio & Verification

- `W A S D`: Move · `Mouse` (or `Arrow` keys / drag fallback): Look · `Space`: Jump (or Skip cutscene) · `C`/`Ctrl`: Crouch · `Shift`: Sprint · `E`: Interact / Grab / Drop / Rotate / Inspect / Close clue or keypad · `R`: Replay Echo · `J`: Memory Journal · `M`: Mute · `Esc`: Pause (or Skip cutscene/finale).
- Synthesized Web Audio foley (`src/systems/AudioManager.ts`): footsteps (`tile`/`carpet`/`wood`), crate grab/drop/slide, keypad beep/error/unlock solenoid, valve ratchet detent, heartbeat, glitch bursts, spatialized voices, and minimal chords.
- Automated verification: `node scripts/verify_game_logic.mjs` checks 2D BFS reachability (mechanisms, crate starts & targets, keypads, rotators, elevated ledge steps, clues, far-wall voices, open exit), strict `evaluateChapterPuzzle()` rules, far-wall voice placement, Echo aging, and GLB animation chunks (`SitHoldHand` / `LieBedHoldHand`).
