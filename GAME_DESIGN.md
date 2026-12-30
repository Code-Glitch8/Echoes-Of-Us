# ECHOES OF US · TOGETHER AGAIN — Game Design Document (`GAME_DESIGN.md`)

**Tagline:** *Some moments refuse to disappear.*
**Subtitle:** *A story told in the spaces between memories.*

## 1. Identity & Tone

A browser-based, first-person atmospheric 3D puzzle mystery built with React Three Fiber, Three.js, and Web Audio. There is no combat, no monsters, and no cheap jump scares. Tension and warmth grow from familiar spaces, spatialized far-wall voice triggers, subtle accessibility-safe memory glitches, and the **3-track Echo** cooperative replay system.

## 2. Core Mechanic: 3-Track Echo (`1 / 2 / 3 / T / R / G / H`)

- **Controls:**
  - `1` / `2` / `3`: Select Echo track **`A`**, **`B`**, or **`C`** (up to 3 independent takes).
  - `T`: Save current movement, recorded `EchoEvent`s, and `EchoFootstep`s into the selected track (`EchoRecorder` → immutable `EchoTake`).
  - `R`: Play / replay armed Echo tracks.
  - `G`: **Sync Restart** all armed tracks simultaneously from `t = 0` (`syncRestartArmed()`).
  - `H`: Cycle progressive in-level hint.
  - `E`: Interact / hold / toggle / open console modals (close with `E` / `Esc`).
  - `W A S D` Move · `Mouse` (or arrows/drag) Look · `Space` Jump / Skip · `C`/`Ctrl` Crouch · `Shift` Sprint · `J` Memory Journal · `M` Mute · `Esc` Pause.
- **Deterministic Playback (`EchoPlayback.ts` & `EchoTrackManager.ts`):**
  - Half-open `(prevT, curT]` event and footstep crossing prevents duplicate triggers on consecutive frames.
  - Supports independent playback clocks across `A`/`B`/`C` and three modes: `once`, `hold`, and `loop`.
  - `EchoPhaseController` drives a deterministic **`2.35 s`** cycle (`0.90 s` Stable → `0.35 s` Transition → `0.75 s` Phased → `0.35 s` Transition). `reducedEffects` softens opacity swing and disables horizontal jitter while preserving exact gameplay phase state.

## 3. Echo Rendering Fix & Progressive Aging

- **Single Echo per track:** `CharacterRigs.tsx` renders **exact one** `<EchoBody>` per active track (`A`/`B`/`C`). Duplicate `trailPose` ghost bodies are eliminated so Echoes never double-render or smear.
- **Artifact-free translucency (`src/echo/EchoShader.ts`):** Translucent Echoes use Three.js stochastic **`alphaHash: true, transparent: false`** with `depthWrite: true` (never `transparent: true` + `depthWrite: true`), eliminating skinned limb sorting pops and color drift via cached `__echoBaseColor` / `__echoBaseRoughness`.
- **Monotonic height progression (`Ch 01 → Ch 08`):** Smoothly shrinks from adult `echo-character.glb` (`1.805 m`, Ch 1–4) to `younger-brother.glb` (`1.434 m`, Ch 5–8):
  - Ch 01 `1.00` (`1.805 m`) · Ch 02 `0.96` (`1.733 m`) · Ch 03 `0.92` (`1.661 m`) · Ch 04 `0.88` (`1.588 m`)
  - Ch 05 `1.08` (`1.549 m`) · Ch 06 `1.05` (`1.506 m`) · Ch 07 `1.02` (`1.463 m`) · Ch 08 `1.00` (`1.434 m`)
- Subtle grounded human fabric tints distinguish tracks without neon glow: **A** cool slate (`#b3c0c8`), **B** warm linen (`#cfc3ae`), **C** muted sage (`#b0c0b5`).

## 4. Eight-Level Progression (`src/data/chapters.ts` & `src/gameplay/puzzleRules.ts`)

| Level | Title | Subtitle | Size / Slots | Core Mechanics & Solution |
|---|---|---|---|---|
| **01** | **The Ward** | *A Shadow Is a Memory* | 15×15 m · `A` | Power projector, align West/East mirrors (`2`, `1`), walk Echo `A` through Shadow Gates **`A → B → C`**, set optical shutter (`3`). |
| **02** | **The Service Corridor** | *The Doors That Remember* | 11×26 m · `A` | Route fuses **`15A / 20A / 10A`**, coordinate hold/latch spring doors (`1.5 s` hold / `6.0 s` latch), dock rolling trolley facing north, hit exit panel. |
| **03** | **The Service Spine** | *The Unmanned Lift* | 19×17 m · `A, B` | Balance counterweight sled at middle scale (`0.0 m`), synchronize **both** West & East winches + brake/lock with `A` & `B`, raise lift & pull catwalk exit lever. |
| **04** | **The Archive** | *The Sound of the Missing Minute* | 17×17 m · `A, B, C` | Record ≥3 footsteps on **`metal` (A)**, **`wood` (B)**, and **`tile` (C)**; patch cables `A→2, B→3, C→1`; align waveform offsets `[0.4, -0.6, 0.8]` (`±0.25`); play reel tape deck. |
| **05** | **The Waiting Room** | *Between the Frames* | 15×15 m · `A, B, C` | Tune lighting bank offsets so Echoes match receivers (**`stable / phased / stable`**) on the `2.35 s` cycle; reorder surveillance frames **`[2, 0, 1]`**. |
| **06** | **The Familiar Place** | *The Table of Three* | 14×15 m · `A, B, C` | Sync curtain cord (`A`), floor lamp (`B`), and kitchen timer (`C`); slide & rotate dining-table photo fragments to `[0, 1, 2]` / `0°`. |
| **07** | **The Observation Wing** | *Rooms Out of Order* | 21×19 m · `A, B, C` | Hold West/East wing releases, rotate dynamic wall partitions `A/B/C` (`[0,0,0] → [1,1,1]`) with live collider swapping & `resolvePartitionSafetyPush`, confirm map console, unlock exit. |
| **08** | **Ward 04** | *Together Again* | 15×15 m · `A, B, C` | Exact architectural return to Level 1 + warm visitor chair at **`(-0.20, 4.38)`**. Sync monitor (`A`), privacy curtain (`B`), and chair (`C`), then activate the bedside hand control. |

**Save Migration (`v1 → v2`):** Legacy 6-chapter saves (`echoes-of-us-save-v1`) migrate cleanly (`1→1, 2→2, 3→4, 4→5, 5→6, 6→8`), remap clue IDs, clamp invalid chapter IDs, and keep `endingReached = false` so players experience the new Levels 3, 7, and 8.

## 5. `???` Masked Memory Journal (`src/ui/JournalModal.tsx`)

- Lists all fragments across **all 8 chapters** with live `recovered/total` progress.
- Undiscovered fragments are strictly masked as **`???`** (`??? ??? ???`) — zero `Undiscovered Fragment` title spoilers or leaked excerpts before discovery.

## 6. Far-Wall Spatial Voice Triggers (`src/data/narrative.ts`)

Every chapter places an **occluded** spatial voice trigger on a **distinct far back wall** (`>= 3.2 m` from spawn, tight radius `<= 2.0 m` at `1.65 m`) so nothing auto-plays at spawn:
- L1 `(0.0, 6.45)` — retains original 3 lines (*"Can you hear me?" / "They said we should keep talking to you." / "I am right here."*)
- L2 `(4.15, 5.8)` · L3 `(4.65, 5.85)` · L4 `(-5.5, 5.6)` · L5 `(5.6, 5.9)` · L6 `(-2.6, -6.05)` · L7 `(5.65, -5.65)` · L8 `(-3.5, 6.0)`.

## 7. Ward 04 Hand-Holding Finale (`src/cutscenes/FinaleSequence.tsx`)

Returning to **Ward 04** in Level 8 places the oak visitor chair beside the bed at **`(-0.20, 4.38)`** (`rotY = -0.18`). After synchronizing Echoes `A`, `B`, and `C` and activating the bedside control, the Echo walks around the west side of the chair, sits as the solid younger brother (`SitCry`), and as heartbeat and blackout clear, Ward 04 awakens in warm sunlit realism (`LieBedHoldHand` + `SitHoldHand`, clasped hands near `(-0.222, 0.761, 4.833)`) under **`ECHOES OF US · TOGETHER AGAIN`**.

## 8. Verification

Run `node scripts/verify_game_logic.mjs` to validate v1→v2 save migration, single-Echo rendering, `EchoShader` height progression & `alphaHash` drift-free stability, `EchoRecorder`/`EchoPlayback`/`EchoTrackManager`/`EchoPhaseController`, `JournalModal` `???` masking, 2D BFS reachability across all 8 levels (`r = 0.34 m`), far-wall voice placement, all L1–L8 puzzle evaluators, L7 dynamic partition safety pushes, L8 Ward 04 return parity, `GlitchController` accessibility, and GLB animation chunks (`SitHoldHand` / `LieBedHoldHand`).
