/**
 * Automated verification suite for the 8-level Echoes of Us expansion.
 * Bundles real TypeScript modules via esbuild and verifies:
 *  - Save Migration (v1 -> v2): chapter mapping, clue remapping, invalid clamping,
 *    and endingReached never falsely flipped true
 *  - Echo System: single-Echo rendering (no trailPose duplicate), EchoShader
 *    monotonic heights Ch 1-8 + alphaHash translucency + zero color drift,
 *    EchoRecorder, EchoPlayback half-open (prevT, curT] dedup, EchoTrackManager
 *    3 independent tracks + modes + syncRestartArmed, EchoPhaseController 2.35s
 *    cycle & reducedEffects safety
 *  - Memory Journal: JournalModal renders all 8 chapters and masks undiscovered
 *    entries with `???` (zero spoiler leak)
 *  - All 8 Levels: bounds, spawn clearance, 2D BFS reachability at radius 0.34m
 *    for every interactable, clue, checkpoint, doorway & open exit; far-wall
 *    voice triggers >= 3.2m from spawn, radius <= 2.0m, occluded, distinct walls,
 *    Ch 1 original 3 lines intact
 *  - Every level's puzzle rules (L1-L8), L7 dynamic partition colliders +
 *    resolvePartitionSafetyPush, L8 exact Ward 04 return geometry, GLB finale
 *    animation chunks (SitHoldHand / LieBedHoldHand), GlitchController & Cutscenes
 */
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = process.cwd()
const OUT_DIR = path.join(ROOT, '.tmp_verify')
const REACH_RADIUS = 0.34
const ALL_CHAPTERS = [1, 2, 3, 4, 5, 6, 7, 8]

mkdirSync(OUT_DIR, { recursive: true })

async function loadTsModule(entryRel, outName) {
  const outFile = path.join(OUT_DIR, `${outName}.mjs`)
  await build({
    entryPoints: [path.join(ROOT, entryRel)],
    outfile: outFile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
  })
  return import(pathToFileURL(outFile).href)
}

function readGlbAnimationNames(relPath) {
  const buf = readFileSync(path.join(ROOT, relPath))
  assert.ok(buf.length >= 20, `${relPath}: file too small for GLB header`)
  assert.equal(buf.readUInt32LE(0), 0x46546c67, `${relPath}: invalid GLB magic`)
  assert.equal(buf.readUInt32LE(4), 2, `${relPath}: expected glTF version 2`)
  const chunkLen = buf.readUInt32LE(12)
  const chunkType = buf.readUInt32LE(16)
  assert.equal(chunkType, 0x4e4f534a, `${relPath}: first chunk must be JSON`)
  const json = JSON.parse(buf.subarray(20, 20 + chunkLen).toString('utf8'))
  return (json.animations ?? []).map((a) => a.name)
}

let passed = 0
function test(name, fn) {
  fn()
  passed += 1
  console.log(`  PASS  ${name}`)
}

function buildWalkableGrid(cfg, overlapsAABB, radius, options = {}) {
  const step = 0.25
  const {
    doorOpen = false,
    springDoorsOpen = doorOpen,
    extraColliders = [],
    ignorePlatform = null,
  } = options
  const activeColliders = extraColliders.length > 0 ? [...cfg.colliders, ...extraColliders] : cfg.colliders

  const isFreeFloor = (x, z) => {
    const corrHalf = cfg.bounds.corridorHalfWidth ?? 1.05
    if (z < cfg.bounds.minZ - 0.12) {
      if (!doorOpen || Math.abs(x) > corrHalf || z < cfg.bounds.corridorMinZ) return false
    } else if (x < cfg.bounds.minX || x > cfg.bounds.maxX || z > cfg.bounds.maxZ || z < cfg.bounds.minZ) {
      return false
    }
    for (const o of activeColliders) {
      if (overlapsAABB(x, z, o.x, o.z, o.w, o.d, radius)) return false
    }
    for (const p of cfg.platforms) {
      // Flush floor platforms (top <= 0.02, e.g. lowered L3 lift cab) are walkable per CollisionManager.
      if (p.top <= 0.02) continue
      if (ignorePlatform && ignorePlatform(p)) continue
      if (overlapsAABB(x, z, p.x, p.z, p.w, p.d, radius)) return false
    }
    if (!doorOpen && cfg.sealedDoor) {
      const sd = cfg.sealedDoor
      if (overlapsAABB(x, z, sd.x, sd.z, sd.w, sd.d, radius)) return false
    }
    if (!springDoorsOpen && cfg.springDoors) {
      for (const d of cfg.springDoors) {
        if (overlapsAABB(x, z, d.x, d.z, d.w, d.d, radius)) return false
      }
    }
    return true
  }
  return { step, isFreeFloor }
}

function bfsDistances(cfg, startX, startZ, overlapsAABB, radius, options = {}) {
  const { step, isFreeFloor } = buildWalkableGrid(cfg, overlapsAABB, radius, options)
  const qx = Math.round(startX / step)
  const qz = Math.round(startZ / step)
  const key = (ix, iz) => `${ix},${iz}`
  const dist = new Map()
  if (!isFreeFloor(qx * step, qz * step)) return { dist, step }
  const queue = [[qx, qz]]
  dist.set(key(qx, qz), 0)
  for (let head = 0; head < queue.length; head++) {
    const [cx, cz] = queue[head]
    const cd = dist.get(key(cx, cz))
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx
      const nz = cz + dz
      const nk = key(nx, nz)
      if (dist.has(nk)) continue
      if (!isFreeFloor(nx * step, nz * step)) continue
      dist.set(nk, cd + step)
      queue.push([nx, nz])
    }
  }
  return { dist, step }
}

function minPathDistToCircle(distMap, step, tx, tz, interactRadius) {
  let best = Infinity
  for (const [k, d] of distMap.entries()) {
    const [ix, iz] = k.split(',').map(Number)
    if (Math.hypot(ix * step - tx, iz * step - tz) < interactRadius) {
      if (d < best) best = d
    }
  }
  return best
}

function makeMockLocalStorage() {
  const store = new Map()
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)) },
    removeItem: (k) => { store.delete(k) },
    clear: () => { store.clear() },
  }
  return store
}

function makePose(t, x, z, yaw = 0, extra = {}) {
  return { t, x, y: extra.crouching ? 1.08 : 1.65, feetY: 0, z, yaw, pitch: 0, ...extra }
}

try {
  const chaptersMod = await loadTsModule('src/data/chapters.ts', 'chapters')
  const rulesMod = await loadTsModule('src/gameplay/puzzleRules.ts', 'puzzleRules')
  const echoShaderMod = await loadTsModule('src/echo/EchoShader.ts', 'echoShader')
  const echoRecorderMod = await loadTsModule('src/echo/EchoRecorder.ts', 'echoRecorder')
  const echoPlaybackMod = await loadTsModule('src/echo/EchoPlayback.ts', 'echoPlayback')
  const echoTrackMod = await loadTsModule('src/echo/EchoTrackManager.ts', 'echoTrack')
  const echoPhaseMod = await loadTsModule('src/echo/EchoPhaseController.ts', 'echoPhase')
  const narrativeMod = await loadTsModule('src/data/narrative.ts', 'narrative')
  const cutscenesMod = await loadTsModule('src/data/cutscenes.ts', 'cutscenes')
  const collisionMod = await loadTsModule('src/systems/CollisionManager.ts', 'collision')
  const glitchMod = await loadTsModule('src/systems/GlitchController.ts', 'glitch')
  const saveMod = await loadTsModule('src/systems/SaveManager.ts', 'save')
  const threeMod = await loadTsModule('node_modules/three/build/three.module.js', 'three').catch(() => null)

  const {
    CHAPTER_CONFIGS,
    LEVEL7_PARTITIONS,
    VISITOR_CHAIR_COLLIDER,
    VISITOR_CHAIR_POS,
    WARD04_BLOCKS,
    WARD04_POS,
    getLevel7PartitionColliders,
    resolvePartitionSafetyPush,
  } = chaptersMod
  const {
    L1_MIRROR_TARGETS,
    L1_SHUTTER_TARGET,
    L2_HOLD_DURATION,
    L2_LATCH_WINDOW,
    L2_TARGET_FUSES,
    L3_TARGET_SLED_INDEX,
    L4_MIN_FOOTSTEPS,
    L4_STATION_SURFACES,
    L4_TARGET_OFFSETS,
    L4_TARGET_PATCH,
    L4_WAVEFORM_TOLERANCE,
    L5_RECEIVER_PHASES,
    L5_TARGET_ORDER,
    L6_TARGET_ROTATIONS,
    L6_TARGET_SLIDES,
    L7_TARGET_PANELS,
    advanceShadowSequence,
    countTrackFootstepsOnSurface,
    evaluateChapterPuzzle,
    isL1BeamAligned,
    isL1Complete,
    isL2Complete,
    isL2FusesSolved,
    isL2TrolleyDocked,
    isL3Complete,
    isL3CounterweightBalanced,
    isL3WinchesActive,
    isL4Complete,
    isL4PatchSolved,
    isL4TracksComplete,
    isL4WaveformsAligned,
    isL5Complete,
    isL5OrderSolved,
    isL5ReceiversSolved,
    isL6Complete,
    isL6MemoriesSolved,
    isL6PhotoSolved,
    isL7Complete,
    isL7PathAligned,
    isL8Complete,
    isL8SyncSolved,
  } = rulesMod
  const { ECHO_AGE_PROFILES, TRACK_TINTS, applyEchoMaterialState, createEchoMaterial } = echoShaderMod
  const { EchoRecorder } = echoRecorderMod
  const { getTakeDuration, isRunFinished, isTakeFinished, sampleRunAt, sampleTakeAt } = echoPlaybackMod
  const { ECHO_TRACK_IDS, EchoTrackManager } = echoTrackMod
  const {
    EchoPhaseController,
    PHASE_CYCLE_DURATION,
    PHASE_MAX_JITTER_X,
    PHASE_PHASED_DURATION,
    PHASE_STABLE_DURATION,
    PHASE_TRANSITION_DURATION,
    sampleEchoPhase,
  } = echoPhaseMod
  const { CHAPTER_CLUES, CHAPTER_TITLES, CHAPTER_VOICE_TRIGGERS } = narrativeMod
  const { CUTSCENES } = cutscenesMod
  const { PLAYER_RADIUS, overlapsAABB, resolveFloorHeight, resolveHorizontalMove } = collisionMod
  const { GlitchController } = glitchMod
  const { createInitialSave, loadSave, persistSave } = saveMod

  // =========================================================================
  // 1. Save Migration (v1 -> v2)
  // =========================================================================
  test('Save migration (v1->v2): maps legacy 6 chapters (1->1,2->2,3->4,4->5,5->6,6->8) & remaps clues', () => {
    const store = makeMockLocalStorage()
    const pairs = [
      [1, 1],
      [2, 2],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 8],
    ]
    for (const [v1Ch, expectedV2] of pairs) {
      store.clear()
      store.set('echoes-of-us-save-v1', JSON.stringify({
        version: 1,
        currentChapter: v1Ch,
        unlockedChapters: [1, v1Ch],
        completedChapters: [v1Ch],
        collectedClues: ['ch1-chart', 'ch1-belongings', 'ch2-note', 'ch3-sequence', 'ch3-photo', 'ch4-slip', 'ch5-note', 'ch6-chair-note'],
        endingReached: true,
      }))
      const migrated = loadSave()
      assert.equal(migrated.version, 2)
      assert.equal(migrated.currentChapter, expectedV2, `v1 ch ${v1Ch} should map to v2 ch ${expectedV2}`)
      assert.equal(migrated.endingReached, false, `v1 ch ${v1Ch} must never falsely set endingReached=true`)
      assert.ok(migrated.unlockedChapters.includes(1) && migrated.unlockedChapters.includes(expectedV2))
      assert.deepEqual(
        [...migrated.collectedClues].sort(),
        ['ch1-belongings', 'ch1-chart', 'ch2-note', 'ch4-photo', 'ch4-sequence', 'ch5-slip', 'ch6-note', 'ch8-chair-note'],
      )
    }
  })

  test('Save migration (v1->v2): clamps invalid chapter IDs & preserves valid v2 saves', () => {
    const store = makeMockLocalStorage()
    store.set('echoes-of-us-save-v1', JSON.stringify({
      version: 1,
      currentChapter: 99,
      unlockedChapters: [-1, 0, 7, 1.5, 'bad', 3, 6],
      completedChapters: [0, 8, 2, 6],
      collectedClues: ['', null, 123, 'ch3-photo', 'ch3-photo'],
      endingReached: true,
    }))
    const mig = loadSave()
    assert.equal(mig.currentChapter, 1, 'invalid v1 currentChapter must clamp to 1')
    assert.deepEqual(mig.unlockedChapters, [1, 4, 8])
    assert.deepEqual(mig.completedChapters, [2, 8])
    assert.deepEqual(mig.collectedClues, ['ch4-photo'])
    assert.equal(mig.endingReached, false)

    // Without old endingReached, v1 ch 6 is NOT marked completed in v2.
    store.set('echoes-of-us-save-v1', JSON.stringify({
      version: 1,
      currentChapter: 6,
      unlockedChapters: [1, 2, 3, 4, 5, 6],
      completedChapters: [1, 2, 3, 4, 5, 6],
      collectedClues: [],
      endingReached: false,
    }))
    const migNoEnd = loadSave()
    assert.equal(migNoEnd.completedChapters.includes(8), false)
    assert.equal(migNoEnd.endingReached, false)

    // Valid v2 save round-trips untouched, including invalid v2 chapter clamping
    store.clear()
    persistSave({
      ...createInitialSave(),
      currentChapter: 7,
      unlockedChapters: [1, 2, 3, 4, 5, 6, 7],
      completedChapters: [1, 2, 3, 4, 5, 6],
      checkpoint: { chapter: 7, stageId: 'aligned', x: -2.2, z: -5.4, yaw: 0.3 },
      endingReached: true,
    })
    const v2 = loadSave()
    assert.equal(v2.version, 2)
    assert.equal(v2.currentChapter, 7)
    assert.equal(v2.endingReached, true)
    assert.deepEqual(v2.checkpoint, { chapter: 7, stageId: 'aligned', x: -2.2, z: -5.4, yaw: 0.3 })

    store.set('echoes-of-us-save-v2', JSON.stringify({
      version: 2,
      currentChapter: 42,
      unlockedChapters: [0, 3, 9, 12],
      completedChapters: [-2, 5, 11],
      collectedClues: ['ch7-obs-log'],
      checkpoint: { chapter: 99, x: 0, z: 0, yaw: 0 },
      endingReached: false,
    }))
    const clampedV2 = loadSave()
    assert.equal(clampedV2.currentChapter, 1)
    assert.deepEqual(clampedV2.unlockedChapters, [1, 3])
    assert.deepEqual(clampedV2.completedChapters, [5])
    assert.equal(clampedV2.checkpoint, null)
  })

  // =========================================================================
  // 2. Echo System
  // =========================================================================
  test('Single Echo rendering: CharacterRigs.tsx never renders duplicate trailPose <EchoBody>', () => {
    const src = readFileSync(path.join(ROOT, 'src/characters/CharacterRigs.tsx'), 'utf8')
    const echoBodyUses = src.match(/<EchoBody\b/g) ?? []
    assert.equal(echoBodyUses.length, 2, `Expected exactly 2 <EchoBody> sites (EchoCharacter + EchoEnsemble), found ${echoBodyUses.length}`)
    assert.equal(/trailPose\s*&&\s*<EchoBody/.test(src), false, 'Must not render duplicate trailPose <EchoBody>!')
    assert.equal(/echoCharacter.*trailPose/is.test(src.slice(src.indexOf('export function EchoCharacter'))), false)
    assert.ok(src.includes('const ACTIVE_TRACK_ORDER: readonly EchoTrackId[] = [\'A\', \'B\', \'C\'] as const'))
    assert.ok(/activeIds\.map\(\(id\)\s*=>[\s\S]*?<EchoBody\s+key=\{id\}/.test(src), 'EchoEnsemble must render one EchoBody per track id')
  })

  test('EchoShader: monotonic heights Ch 1-8 (echo-character.glb -> younger-brother.glb)', () => {
    const heightOf = (p) => (p.modelFile.includes('younger-brother') ? 1.434 : 1.805) * p.bodyScale
    assert.equal(ECHO_AGE_PROFILES[1].modelFile, 'models/characters/echo-character.glb')
    assert.equal(ECHO_AGE_PROFILES[8].modelFile, 'models/characters/younger-brother.glb')
    for (let ch = 1; ch < 8; ch++) {
      const curH = heightOf(ECHO_AGE_PROFILES[ch])
      const nextH = heightOf(ECHO_AGE_PROFILES[ch + 1])
      assert.ok(
        nextH < curH,
        `Ch 0${ch + 1} (${nextH.toFixed(4)}m) not shorter than Ch 0${ch} (${curH.toFixed(4)}m)`,
      )
    }
    assert.ok(TRACK_TINTS.A && TRACK_TINTS.B && TRACK_TINTS.C)
  })

  test('EchoShader: alphaHash translucency (transparent: false), never transparent+depthWrite, zero color drift', () => {
    const shaderSrc = readFileSync(path.join(ROOT, 'src/echo/EchoShader.ts'), 'utf8')
    assert.ok(shaderSrc.includes('alphaHash'), 'EchoShader.ts must use alphaHash')
    assert.equal(/transparent\s*=\s*true/.test(shaderSrc), false, 'EchoShader.ts must never set transparent = true')

    // Exercise real applyEchoMaterialState + createEchoMaterial
    const makeFakeColor = (r, g, b) => ({
      r, g, b,
      clone() { return makeFakeColor(this.r, this.g, this.b) },
      copy(c) { this.r = c.r; this.g = c.g; this.b = c.b; return this },
      set(hex) {
        if (threeMod) {
          const c = new threeMod.Color(hex)
          this.r = c.r; this.g = c.g; this.b = c.b
        } else {
          const v = parseInt(hex.replace('#', ''), 16)
          this.r = ((v >> 16) & 255) / 255
          this.g = ((v >> 8) & 255) / 255
          this.b = (v & 255) / 255
        }
        return this
      },
      setRGB(nr, ng, nb) { this.r = nr; this.g = ng; this.b = nb; return this },
      lerp(c, t) {
        this.r += (c.r - this.r) * t
        this.g += (c.g - this.g) * t
        this.b += (c.b - this.b) * t
        return this
      },
    })
    const makeBaseMat = () => (
      threeMod
        ? new threeMod.MeshStandardMaterial({ color: '#c48f70', roughness: 0.65 })
        : {
            color: makeFakeColor(0.77, 0.56, 0.44),
            emissive: makeFakeColor(0, 0, 0),
            emissiveIntensity: 0,
            roughness: 0.65,
            transparent: false,
            alphaHash: false,
            depthWrite: true,
            depthTest: true,
            opacity: 1,
            side: 0,
            userData: {},
            needsUpdate: false,
            clone() { return makeBaseMat() },
          }
    )

    const mat = createEchoMaterial(makeBaseMat(), undefined, 0.62, '#b3c0c8', 0.14, 0.04)
    assert.equal(mat.alphaHash, true, 'Translucent Echo must enable alphaHash')
    assert.equal(mat.transparent, false, 'Translucent Echo must keep transparent=false')
    assert.equal(mat.depthWrite, true)
    assert.ok(!(mat.transparent && mat.depthWrite), 'Never combine transparent=true and depthWrite=true')

    // Record color & roughness after first application, then apply 50 times -> zero drift!
    const snapColor = { r: mat.color.r, g: mat.color.g, b: mat.color.b }
    const snapRough = mat.roughness
    for (let i = 0; i < 50; i++) {
      applyEchoMaterialState(mat, 0.62, '#b3c0c8', 0.14, 0.4, 0.04)
    }
    const snapPhased = { r: mat.color.r, g: mat.color.g, b: mat.color.b }
    const snapPhasedRough = mat.roughness
    for (let i = 0; i < 50; i++) {
      applyEchoMaterialState(mat, 0.62, '#b3c0c8', 0.14, 0.4, 0.04)
    }
    assert.ok(Math.abs(mat.color.r - snapPhased.r) < 1e-6)
    assert.ok(Math.abs(mat.color.g - snapPhased.g) < 1e-6)
    assert.ok(Math.abs(mat.color.b - snapPhased.b) < 1e-6)
    assert.ok(Math.abs(mat.roughness - snapPhasedRough) < 1e-6)

    // Returning to phase=0 recovers original tint & roughness identically (no drift!)
    applyEchoMaterialState(mat, 0.62, '#b3c0c8', 0.14, 0, 0.04)
    assert.ok(Math.abs(mat.color.r - snapColor.r) < 1e-6)
    assert.ok(Math.abs(mat.color.g - snapColor.g) < 1e-6)
    assert.ok(Math.abs(mat.color.b - snapColor.b) < 1e-6)
    assert.ok(Math.abs(mat.roughness - snapRough) < 1e-6)

    // Opaque (>= 0.99) disables alphaHash cleanly
    applyEchoMaterialState(mat, 1.0, '#b3c0c8', 0.14, 0, 0.04)
    assert.equal(mat.alphaHash, false)
    assert.equal(mat.transparent, false)
  })

  test('EchoRecorder records poses, EchoEvents & EchoFootsteps into deterministic sorted EchoTake', () => {
    const rec = new EchoRecorder()
    rec.reset(10.0)
    assert.equal(rec.getLength(), 0)
    rec.tick(0.05, 10.05, (t) => makePose(t, 0, 0))
    rec.tick(0.05, 10.10, (t) => makePose(t, 1, 0))
    rec.tick(0.02, 10.12, (t) => makePose(t, 9, 9)) // below 0.05s sample interval -> ignored
    rec.recordEvent({ targetId: 'ev-late', t: 1.5, action: 'hold', duration: 2.0, data: { door: 'A' } })
    rec.recordEvent({ targetId: 'ev-early', t: 0.4, action: 'press', duration: 0 })
    rec.recordFootstep(-7.0, 0, 1.5, 'metal', 1.1)
    rec.recordFootstep(-7.2, 0, 1.7, 'metal', 0.3)

    const take = rec.finalizeTake('A', 'hold')
    assert.equal(take.id, 'A')
    assert.equal(take.mode, 'hold')
    assert.equal(take.poses.length, 2)
    assert.deepEqual(take.events.map((e) => e.targetId), ['ev-early', 'ev-late'])
    assert.deepEqual(take.footsteps.map((f) => f.t), [0.3, 1.1])
    assert.ok(Math.abs(take.duration - 3.5) < 1e-6, 'duration must cover event t + duration')

    // Defensive clone: mutating recorder after finalizeTake must not mutate take
    rec.reset(20.0)
    assert.equal(take.poses.length, 2)
    assert.equal(take.events.length, 2)
    assert.equal(take.footsteps.length, 2)
  })

  test('EchoPlayback: half-open (prevT, curT] deduplication & shortest-angle yaw wrap', () => {
    const take = {
      id: 'A',
      poses: [
        makePose(0, 0, 0, Math.PI - 0.1),
        makePose(2, 2, -4, -Math.PI + 0.1),
      ],
      events: [
        { targetId: 'e0', t: 0.0, action: 'press', duration: 0 },
        { targetId: 'e1', t: 0.5, action: 'hold', duration: 1.0 },
        { targetId: 'e2', t: 1.0, action: 'press', duration: 0 },
      ],
      footsteps: [
        { t: 0.5, x: 0, y: 0, z: 0, surface: 'metal' },
        { t: 1.0, x: 1, y: 0, z: -1, surface: 'wood' },
      ],
      duration: 2.0,
      mode: 'once',
    }
    const mid = sampleRunAt(take.poses, 1)
    assert.ok(mid && Math.abs(Math.abs(mid.yaw) - Math.PI) < 0.01)
    assert.equal(isRunFinished(take.poses, 2), true)
    assert.equal(getTakeDuration(take), 2.0)
    assert.equal(isTakeFinished(take, 2.0), true)

    const trigEv = new Set()
    const trigFs = new Set()
    // Initial sample [0, 0.5] fires e0, e1 and fs0
    const s1 = sampleTakeAt(take, 0.5, -1, trigEv, trigFs)
    assert.deepEqual(s1.newlyCrossedEvents.map((e) => e.targetId), ['e0', 'e1'])
    assert.deepEqual(s1.newlyCrossedFootsteps.map((f) => f.surface), ['metal'])
    s1.newlyCrossedEventIndices.forEach((i) => trigEv.add(i))
    s1.newlyCrossedFootstepIndices.forEach((i) => trigFs.add(i))

    // Exact same boundary (0.5, 0.5] fires NOTHING
    const s2 = sampleTakeAt(take, 0.5, 0.5, trigEv, trigFs)
    assert.equal(s2.newlyCrossedEvents.length, 0)
    assert.equal(s2.newlyCrossedFootsteps.length, 0)
    assert.deepEqual(s2.activeEvents.map((e) => e.targetId), ['e1'])

    // Window (0.5, 1.0] fires ONLY e2 and fs1 (not e1 again!)
    const s3 = sampleTakeAt(take, 1.0, 0.5, trigEv, trigFs)
    assert.deepEqual(s3.newlyCrossedEvents.map((e) => e.targetId), ['e2'])
    assert.deepEqual(s3.newlyCrossedFootsteps.map((f) => f.surface), ['wood'])
    s3.newlyCrossedEventIndices.forEach((i) => trigEv.add(i))
    s3.newlyCrossedFootstepIndices.forEach((i) => trigFs.add(i))

    // Even re-querying wider range with triggered sets denies duplicates
    const s4 = sampleTakeAt(take, 1.5, -1, trigEv, trigFs)
    assert.equal(s4.newlyCrossedEvents.length, 0)
    assert.equal(s4.newlyCrossedFootsteps.length, 0)
  })

  test('EchoTrackManager: 3 independent tracks (A/B/C), replace/clear, clocks, syncRestartArmed & modes', () => {
    assert.deepEqual([...ECHO_TRACK_IDS], ['A', 'B', 'C'])
    const mgr = new EchoTrackManager()
    mgr.select('B')
    assert.equal(mgr.getSelected(), 'B')

    const makeTake = (id, mode, dur, xEnd, evT) => ({
      id,
      poses: [makePose(0, 0, 0), makePose(dur, xEnd, 0)],
      events: [{ targetId: `ev-${id}`, t: evT, action: 'hold', duration: dur }],
      footsteps: [{ t: evT, x: 0, y: 0, z: 0, surface: 'tile' }],
      duration: dur,
      mode,
    })

    mgr.saveTake('A', makeTake('A', 'once', 1.0, 1.0, 0.4), true)
    mgr.saveTake('B', makeTake('B', 'hold', 2.0, 4.0, 0.5), true)
    mgr.saveTake('C', makeTake('C', 'loop', 1.0, 2.0, 0.6), true)

    // Independent playback clocks
    mgr.playTrack('A')
    let r = mgr.step(0.2)
    assert.ok(r.poses.A && !r.poses.B && !r.poses.C)
    mgr.playTrack('B')
    r = mgr.step(0.2)
    const snapA = r.snapshots.find((s) => s.id === 'A')
    const snapB = r.snapshots.find((s) => s.id === 'B')
    assert.ok(snapA.playbackTime > snapB.playbackTime, 'Track A and B clocks must advance independently')

    // syncRestartArmed resets all armed tracks to t = 0 simultaneously
    mgr.syncRestartArmed()
    r = mgr.step(0.1) // first tick starts at t = 0 for all three
    for (const id of ['A', 'B', 'C']) {
      assert.equal(r.snapshots.find((s) => s.id === id).playbackTime, 0)
    }

    // Advance in 0.25s steps to check modes & zero duplicate events in single cycle
    const firedCounts = { A: 0, B: 0, C: 0 }
    for (let i = 0; i < 6; i++) {
      r = mgr.step(0.25)
      for (const fe of r.newlyFiredEvents) firedCounts[fe.trackId] += 1
    }
    // Total t = 1.5s: A ('once', dur 1.0) finished & hidden, B ('hold', dur 2.0) playing, C ('loop', dur 1.0) wrapped at 1.0s
    assert.equal(firedCounts.A, 1, 'Track A once must fire event exactly once')
    assert.equal(firedCounts.B, 1, 'Track B hold must fire event exactly once')
    assert.equal(firedCounts.C, 1, 'Track C loop wrapped at 1.0s -> 0.5s < 0.6s, so 1 fire so far')
    assert.equal(r.poses.A, null, 'once mode hides pose after finish')
    assert.ok(r.poses.B !== null)
    assert.ok(r.poses.C !== null)

    // Advance to 2.25s: B finished and holds final pose + active event; C fires on second loop iteration
    r = mgr.step(0.25) // t=1.75 (C crosses 0.6)
    const cLoopFire = r.newlyFiredEvents.filter((fe) => fe.trackId === 'C')
    assert.equal(cLoopFire.length, 1, 'loop mode must fire event again on next cycle')
    mgr.step(0.25) // t=2.0
    r = mgr.step(0.25) // t=2.25
    assert.ok(r.poses.B && Math.abs(r.poses.B.x - 4.0) < 1e-6, 'hold mode retains final pose')
    assert.ok(r.activeEvents.some((ae) => ae.trackId === 'B' && ae.event.targetId === 'ev-B'))

    // Replace & clear
    mgr.saveTake('B', makeTake('B', 'hold', 3.0, 9.0, 1.0), true)
    assert.equal(mgr.getTake('B').duration, 3.0)
    mgr.clearTrack('B')
    assert.equal(mgr.getTake('B'), null)
    assert.equal(mgr.getSnapshots().find((s) => s.id === 'B').status, 'empty')
    mgr.clearAll()
    assert.equal(mgr.hasAnySaved(), false)
  })

  test('EchoPhaseController: deterministic 2.35s cycle & reducedEffects safety', () => {
    assert.ok(Math.abs(PHASE_CYCLE_DURATION - 2.35) < 1e-9)
    assert.ok(Math.abs((PHASE_STABLE_DURATION + PHASE_TRANSITION_DURATION * 2 + PHASE_PHASED_DURATION) - 2.35) < 1e-9)
    assert.ok(PHASE_MAX_JITTER_X <= 0.03)

    const ctrl = new EchoPhaseController(0.5)
    assert.equal(ctrl.getOffset(), 0.5)
    assert.equal(sampleEchoPhase(0.2, 0, false).state, 'stable')
    assert.equal(sampleEchoPhase(1.5, 0, false).state, 'phased')

    // Exact 2.35s periodicity + reducedEffects preserves state while killing jitter & softening opacity
    for (const t of [0, 0.45, 1.05, 1.55, 2.15]) {
      const a = sampleEchoPhase(t, 0, false)
      const b = sampleEchoPhase(t + PHASE_CYCLE_DURATION, 0, false)
      assert.equal(a.state, b.state)
      assert.ok(Math.abs(a.blend - b.blend) < 1e-6)
      assert.ok(Math.abs(a.jitterX) <= 0.03)

      const red = sampleEchoPhase(t, 0, true)
      assert.equal(red.state, a.state, 'reducedEffects must never alter gameplay phase state')
      assert.equal(red.jitterX, 0, 'reducedEffects must disable jitter')
      assert.ok(red.opacity >= a.opacity - 1e-9, 'reducedEffects must soften opacity swing')
    }
    // Offset shifts phase deterministically
    const shifted = ctrl.sample(0.2, 1.3, false) // effective t = 1.5 -> phased
    assert.equal(shifted.state, 'phased')
  })

  // =========================================================================
  // 3. Memory Journal (8 chapters, ??? masking, zero spoiler leak)
  // =========================================================================
  test('Memory Journal: JournalModal.tsx renders all 8 chapters & masks undiscovered with ???', () => {
    const jSrc = readFileSync(path.join(ROOT, 'src/ui/JournalModal.tsx'), 'utf8')
    assert.ok(jSrc.includes('[1, 2, 3, 4, 5, 6, 7, 8]'), 'JournalModal must list all 8 chapters')
    assert.ok(jSrc.includes('???'), 'JournalModal must mask undiscovered entries with ???')
    assert.ok(jSrc.includes('??? ??? ???'), 'JournalModal must mask undiscovered excerpts')
    assert.equal(/Undiscovered Fragment/.test(jSrc), false, 'Must not leak "Undiscovered Fragment" heading')
    // Undiscovered branch (!found) must never reference clue.title or clue.excerpt
    const lockedMatch = jSrc.match(/if\s*\(!found\)\s*\{([\s\S]*?)\n\s*\}/)
    assert.ok(lockedMatch, 'JournalModal must have explicit !found masked branch')
    assert.equal(lockedMatch[1].includes('clue.title'), false, 'Locked entry must not leak clue.title')
    assert.equal(lockedMatch[1].includes('clue.excerpt'), false, 'Locked entry must not leak clue.excerpt')
    for (const ch of ALL_CHAPTERS) {
      assert.ok((CHAPTER_CLUES[ch] ?? []).length >= 1, `Chapter ${ch} missing journal clues`)
    }
  })

  // =========================================================================
  // 4. All 8 Levels — Bounds, Spawn, 2D BFS Reachability & Far-Wall Voices
  // =========================================================================
  test(`CollisionManager PLAYER_RADIUS (${PLAYER_RADIUS}) <= reachability audit radius (${REACH_RADIUS})`, () => {
    assert.ok(PLAYER_RADIUS <= REACH_RADIUS)
  })

  for (const ch of ALL_CHAPTERS) {
    const cfg = CHAPTER_CONFIGS[ch]
    test(`L${ch} spawn is inside bounds and clear of colliders/platforms (r=${REACH_RADIUS}m)`, () => {
      assert.ok(cfg.spawn.x >= cfg.bounds.minX && cfg.spawn.x <= cfg.bounds.maxX)
      assert.ok(cfg.spawn.z >= cfg.bounds.minZ && cfg.spawn.z <= cfg.bounds.maxZ)
      for (const o of cfg.colliders) {
        assert.equal(
          overlapsAABB(cfg.spawn.x, cfg.spawn.z, o.x, o.z, o.w, o.d, REACH_RADIUS),
          false,
          `L${ch} spawn overlaps collider ${o.id}`,
        )
      }
      for (const p of cfg.platforms) {
        if (p.top <= 0.02) continue
        assert.equal(
          overlapsAABB(cfg.spawn.x, cfg.spawn.z, p.x, p.z, p.w, p.d, REACH_RADIUS),
          false,
          `L${ch} spawn overlaps raised platform`,
        )
      }
    })

    test(`L${ch} 2D BFS (r=${REACH_RADIUS}m): sealed exit blocked, open exit/interactables/clues/checkpoints/voices reachable`, () => {
      const closedOpts = ch === 7
        ? { doorOpen: false, springDoorsOpen: false, extraColliders: getLevel7PartitionColliders([0, 0, 0]) }
        : { doorOpen: false, springDoorsOpen: false }
      const openOpts = ch === 7
        ? { doorOpen: true, springDoorsOpen: true, extraColliders: getLevel7PartitionColliders(L7_TARGET_PANELS) }
        : { doorOpen: true, springDoorsOpen: true }

      const { dist: closedDist, step } = bfsDistances(cfg, cfg.spawn.x, cfg.spawn.z, overlapsAABB, REACH_RADIUS, closedOpts)
      assert.ok(closedDist.size > 40, `L${ch} walkable area unexpectedly tiny (${closedDist.size})`)

      // Sealed door blocks exit while closed
      assert.equal(minPathDistToCircle(closedDist, step, 0, cfg.exitZ, 0.45), Infinity, `L${ch} exit reachable while sealed door closed!`)

      // Open door allows walking all the way into exitZ
      const { dist: openDist } = bfsDistances(cfg, cfg.spawn.x, cfg.spawn.z, overlapsAABB, REACH_RADIUS, openOpts)
      const ed = minPathDistToCircle(openDist, step, 0, cfg.exitZ - 0.1, 0.5)
      assert.ok(Number.isFinite(ed), `L${ch} open exit (${cfg.exitZ}) unreachable after door opens!`)

      // Checkpoints reachable once doors/partitions open
      assert.ok(cfg.checkpoints.length >= 1, `L${ch} missing checkpoints`)
      for (const cp of cfg.checkpoints) {
        const d = minPathDistToCircle(openDist, step, cp.x, cp.z, 0.6)
        assert.ok(Number.isFinite(d), `L${ch} checkpoint ${cp.id} (${cp.x},${cp.z}) unreachable!`)
      }

      // Every interactable reachable (for L2 behind spring doors & L7 behind aligned partitions, use openDist)
      assert.ok(cfg.interactables.length >= 1, `L${ch} missing interactables`)
      for (const it of cfg.interactables) {
        const r = Math.max(it.radius ?? 1.5, 1.0)
        const d = minPathDistToCircle(openDist, step, it.x, it.z, r)
        assert.ok(Number.isFinite(d), `L${ch} interactable ${it.id} (${it.x},${it.z}) unreachable!`)
      }

      // Every clue reachable
      for (const cl of CHAPTER_CLUES[ch]) {
        const d = minPathDistToCircle(openDist, step, cl.x, cl.z, cl.radius)
        assert.ok(Number.isFinite(d), `L${ch} clue ${cl.id} (${cl.x},${cl.z}) unreachable!`)
      }

      // Every voice trigger reachable
      for (const vt of CHAPTER_VOICE_TRIGGERS[ch]) {
        const d = minPathDistToCircle(openDist, step, vt.zone.x, vt.zone.z, vt.zone.radius)
        assert.ok(Number.isFinite(d), `L${ch} voice zone ${vt.id} (${vt.zone.x},${vt.zone.z}) unreachable!`)
      }
    })
  }

  test('All 8 chapters: far-wall voice triggers >= 3.2m from spawn, radius <= 2.0m, occluded, distinct walls, Ch 1 original 3 lines', () => {
    const seenPositions = new Set()
    for (const ch of ALL_CHAPTERS) {
      const cfg = CHAPTER_CONFIGS[ch]
      const triggers = CHAPTER_VOICE_TRIGGERS[ch]
      assert.ok(triggers.length >= 1, `L${ch} missing voice triggers`)
      for (const vt of triggers) {
        const dist = Math.hypot(vt.zone.x - cfg.spawn.x, vt.zone.z - cfg.spawn.z)
        assert.ok(dist >= 3.2, `L${ch} voice ${vt.id} too close to spawn (${dist.toFixed(2)}m < 3.2m)`)
        assert.ok(vt.zone.radius <= 2.0, `L${ch} voice ${vt.id} radius too wide (${vt.zone.radius}m > 2.0m)`)
        assert.equal(vt.occluded, true, `L${ch} voice ${vt.id} must be occluded: true`)
        const key = `${vt.zone.x.toFixed(2)},${vt.zone.z.toFixed(2)}`
        assert.equal(seenPositions.has(key), false, `L${ch} voice ${vt.id} duplicates wall coord ${key}`)
        seenPositions.add(key)
        assert.ok(CHAPTER_TITLES[ch].introObjective.length > 20)
      }
    }
    const ch1Voice = CHAPTER_VOICE_TRIGGERS[1][0]
    assert.deepEqual(ch1Voice.lines, [
      'Can you hear me?',
      'They said we should keep talking to you.',
      'I am right here.',
    ])
  })

  // =========================================================================
  // 5. Level-by-Level Puzzle Logic (L1 - L8)
  // =========================================================================
  test('L1 logic: beam mirror alignment, shadow gate order A->B->C, shutter, exit', () => {
    assert.equal(isL1BeamAligned(false, L1_MIRROR_TARGETS.mirrorA, L1_MIRROR_TARGETS.mirrorB), false)
    assert.equal(isL1BeamAligned(true, 0, L1_MIRROR_TARGETS.mirrorB), false)
    assert.equal(isL1BeamAligned(true, L1_MIRROR_TARGETS.mirrorA, 0), false)
    assert.equal(isL1BeamAligned(true, L1_MIRROR_TARGETS.mirrorA, L1_MIRROR_TARGETS.mirrorB), true)

    // Strict A -> B -> C order, requires beam aligned
    assert.equal(advanceShadowSequence(0, 0, false), 0)
    assert.equal(advanceShadowSequence(0, 1, true), 0)
    assert.equal(advanceShadowSequence(0, 2, true), 0)
    let st = advanceShadowSequence(0, 0, true)
    assert.equal(st, 1)
    assert.equal(advanceShadowSequence(st, 0, true), 1)
    assert.equal(advanceShadowSequence(st, 2, true), 1)
    st = advanceShadowSequence(st, 1, true)
    assert.equal(st, 2)
    st = advanceShadowSequence(st, 2, true)
    assert.equal(st, 3)

    assert.equal(isL1Complete({ powerOn: true, mirrorAStep: 2, mirrorBStep: 1, shadowStage: 2, shutterStep: 3 }), false)
    assert.equal(isL1Complete({ powerOn: true, mirrorAStep: 2, mirrorBStep: 1, shadowStage: 3, shutterStep: 1 }), false)
    assert.equal(isL1Complete({ powerOn: true, mirrorAStep: 2, mirrorBStep: 1, shadowStage: 3, shutterStep: L1_SHUTTER_TARGET }), true)
    assert.equal(evaluateChapterPuzzle({
      chapter: 1, activeIds: [], switches: { 'l1-power': true }, sequenceStep: 3,
      hasEcho: true, timerActive: false, crateStates: {}, keypadStates: {},
      rotatorStates: { 'l1-mirror-a': 2, 'l1-mirror-b': 1, 'l1-shutter': 3 },
    }), true)
  })

  test('L2 logic: fuses 15A/20A/10A, hold/latch doors block closed, trolley dock alignment, exit', () => {
    assert.deepEqual([...L2_TARGET_FUSES], ['15A', '20A', '10A'])
    assert.equal(isL2FusesSolved(['15A', '10A', '20A']), false)
    assert.equal(isL2FusesSolved(['15A', '20A', null]), false)
    assert.equal(isL2FusesSolved(['15A', '20A', '10A']), true)

    const cfg2 = CHAPTER_CONFIGS[2]
    assert.equal(cfg2.springDoors.length, 2)
    for (const sd of cfg2.springDoors) {
      assert.equal(sd.holdDuration, L2_HOLD_DURATION)
      assert.equal(sd.latchWindow, L2_LATCH_WINDOW)
    }
    // Isolated doors strictly block closed!
    const { dist: isoDist, step } = bfsDistances(cfg2, cfg2.spawn.x, cfg2.spawn.z, overlapsAABB, REACH_RADIUS, { doorOpen: false, springDoorsOpen: false })
    assert.equal(minPathDistToCircle(isoDist, step, 0, -1.0, 0.6), Infinity, 'L2 Door A must block closed')
    assert.equal(minPathDistToCircle(isoDist, step, 0, -8.0, 0.6), Infinity, 'L2 Door B must block closed')
    assert.ok(Number.isFinite(minPathDistToCircle(isoDist, step, -3.8, 4.2, 1.85)), 'L2 Door A release must be reachable from spawn')

    // Trolley docking requires position AND yaw alignment
    assert.equal(isL2TrolleyDocked({ x: 2.0, z: -10.2, yaw: 0 }, cfg2.trolley), true)
    assert.equal(isL2TrolleyDocked({ x: 2.0, z: -10.2, yaw: Math.PI }, cfg2.trolley), false)
    assert.equal(isL2TrolleyDocked({ x: 4.0, z: -10.2, yaw: 0 }, cfg2.trolley), false)

    assert.equal(isL2Complete({ fusesSolved: true, trolleyDocked: false, exitPanelActivated: true }), false)
    assert.equal(isL2Complete({ fusesSolved: true, trolleyDocked: true, exitPanelActivated: false }), false)
    assert.equal(isL2Complete({ fusesSolved: true, trolleyDocked: true, exitPanelActivated: true }), true)
  })

  test('L3 logic: dual winch active check (single winch locked!), counterweight middle balance, lift height, exit', () => {
    assert.equal(isL3WinchesActive({ westBrakeReleased: true, westWinchActive: true, eastLockReleased: false, eastWinchActive: false }), false)
    assert.equal(isL3WinchesActive({ westBrakeReleased: false, westWinchActive: false, eastLockReleased: true, eastWinchActive: true }), false)
    assert.equal(isL3WinchesActive({ westBrakeReleased: true, westWinchActive: true, eastLockReleased: true, eastWinchActive: false }), false)
    assert.equal(isL3WinchesActive({ westBrakeReleased: true, westWinchActive: true, eastLockReleased: true, eastWinchActive: true }), true)

    const rail = CHAPTER_CONFIGS[3].counterweightRail
    assert.equal(L3_TARGET_SLED_INDEX, 1)
    assert.equal(isL3CounterweightBalanced(0, rail.lockPositions[0], rail), false)
    assert.equal(isL3CounterweightBalanced(2, rail.lockPositions[2], rail), false)
    assert.equal(isL3CounterweightBalanced(1, rail.lockPositions[1], rail), true)
    assert.equal(isL3CounterweightBalanced(0, 0.3, rail), true) // within snapRadius

    assert.equal(isL3Complete({ winchesSynced: true, counterweightBalanced: true, liftRaised: false, exitLeverPulled: true }), false)
    assert.equal(isL3Complete({ winchesSynced: true, counterweightBalanced: true, liftRaised: true, exitLeverPulled: false }), false)
    assert.equal(isL3Complete({ winchesSynced: true, counterweightBalanced: true, liftRaised: true, exitLeverPulled: true }), true)
  })

  test('L4 logic: 3 footstep surfaces (metal/wood/tile), patch routing, waveform tolerance, tape completion, exit', () => {
    assert.deepEqual(L4_STATION_SURFACES, { A: 'metal', B: 'wood', C: 'tile' })
    const fs = [
      { t: 0.1, x: -7, y: 0, z: 1, surface: 'metal' },
      { t: 0.4, x: -7, y: 0, z: 1.4, surface: 'metal' },
      { t: 0.7, x: -7, y: 0, z: 1.8, surface: 'metal' },
      { t: 0.2, x: 7, y: 0, z: 1, surface: 'wood' },
      { t: 0.5, x: 7, y: 0, z: 1.4, surface: 'wood' },
    ]
    assert.equal(countTrackFootstepsOnSurface(fs, 'metal'), L4_MIN_FOOTSTEPS)
    assert.equal(countTrackFootstepsOnSurface(fs, 'wood'), 2)
    assert.equal(isL4TracksComplete({ A: 3, B: 2, C: 3 }), false)
    assert.equal(isL4TracksComplete({ A: 3, B: 3, C: 3 }), true)

    assert.equal(isL4PatchSolved({ A: '1', B: '3', C: '2' }), false)
    assert.equal(isL4PatchSolved(L4_TARGET_PATCH), true)

    const [t0, t1, t2] = L4_TARGET_OFFSETS
    assert.equal(isL4WaveformsAligned([t0 + L4_WAVEFORM_TOLERANCE - 0.01, t1 - L4_WAVEFORM_TOLERANCE + 0.01, t2]), true)
    assert.equal(isL4WaveformsAligned([t0 + L4_WAVEFORM_TOLERANCE + 0.05, t1, t2]), false)

    assert.equal(isL4Complete({ tracksComplete: true, patchSolved: true, waveformsAligned: true, tapePlayed: false }), false)
    assert.equal(isL4Complete({ tracksComplete: true, patchSolved: true, waveformsAligned: true, tapePlayed: true }), true)
  })

  test('L5 logic: stable/phased receiver compatibility, lighting offsets, surveillance frame order, exit', () => {
    assert.deepEqual(L5_RECEIVER_PHASES, {
      'l5-recv-a': 'stable',
      'l5-recv-b': 'phased',
      'l5-recv-c': 'stable',
    })
    assert.equal(CHAPTER_CONFIGS[5].phaseReceivers.length, 3)
    // Verify distinct lighting offsets can align receiver A (stable) & B (phased) at the exact same moment t=0.2
    const phaseA = sampleEchoPhase(0.2, 0.0, false)
    const phaseB = sampleEchoPhase(0.2, 1.3, false)
    assert.equal(phaseA.state, L5_RECEIVER_PHASES['l5-recv-a'])
    assert.equal(phaseB.state, L5_RECEIVER_PHASES['l5-recv-b'])

    assert.equal(isL5ReceiversSolved({ a: true, b: false, c: true }), false)
    assert.equal(isL5ReceiversSolved({ a: true, b: true, c: true }), true)

    assert.deepEqual([...L5_TARGET_ORDER], [2, 0, 1])
    assert.equal(isL5OrderSolved([0, 1, 2]), false)
    assert.equal(isL5OrderSolved([2, 0, 1]), true)

    assert.equal(isL5Complete({ receiversSolved: true, orderSolved: false }), false)
    assert.equal(isL5Complete({ receiversSolved: true, orderSolved: true }), true)
  })

  test('L6 logic: curtain/lamp/timer 3-Echo sync, photo fragment slide+rotate alignment, exit', () => {
    assert.equal(isL6MemoriesSolved({ curtainOpen: true, lampOn: true, timerRung: false }), false)
    assert.equal(isL6MemoriesSolved({ curtainOpen: true, lampOn: true, timerRung: true }), true)

    assert.equal(isL6PhotoSolved([2, 0, 1], [0, 0, 0]), false)
    assert.equal(isL6PhotoSolved(L6_TARGET_SLIDES, [90, 0, 0]), false)
    assert.equal(isL6PhotoSolved(L6_TARGET_SLIDES, L6_TARGET_ROTATIONS), true)
    assert.equal(isL6PhotoSolved([0, 1, 2], [360, -360, 720]), true)

    assert.equal(isL6Complete({ memoriesSynced: true, photoSolved: false }), false)
    assert.equal(isL6Complete({ memoriesSynced: true, photoSolved: true }), true)
  })

  test('L7 logic: dynamic partition colliders update (no stale barrier!), safety push escapes every overlap, path alignment, exit', () => {
    const cClosed = getLevel7PartitionColliders([0, 0, 0])
    const cOpen = getLevel7PartitionColliders([1, 1, 1])
    assert.equal(cClosed.length, 3)
    assert.equal(cOpen.length, 3)
    for (let i = 0; i < 3; i++) {
      assert.equal(cClosed[i].w, cOpen[i].d, `Panel ${LEVEL7_PARTITIONS[i].id} must swap w/d on rotate`)
      assert.equal(cClosed[i].d, cOpen[i].w, `Panel ${LEVEL7_PARTITIONS[i].id} must swap d/w on rotate`)
    }
    // Spot-check old Panel C horizontal barrier end is now free when Panel C rotates vertical!
    const oldEndX = -1.6
    const oldEndZ = -3.8
    assert.equal(overlapsAABB(oldEndX, oldEndZ, cClosed[2].x, cClosed[2].z, cClosed[2].w, cClosed[2].d, REACH_RADIUS), true)
    assert.equal(overlapsAABB(oldEndX, oldEndZ, cOpen[2].x, cOpen[2].z, cOpen[2].w, cOpen[2].d, REACH_RADIUS), false)

    // Safety push escapes EVERY overlapping point across all 8 panel-state transitions
    const states = []
    for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) states.push([a, b, c])
    for (const nextState of states) {
      const nextCols = getLevel7PartitionColliders(nextState)
      for (const panel of nextCols) {
        const testPts = [
          { x: panel.x, z: panel.z },
          { x: panel.x + panel.w * 0.25, z: panel.z },
          { x: panel.x - panel.w * 0.25, z: panel.z },
          { x: panel.x, z: panel.z + panel.d * 0.25 },
          { x: panel.x, z: panel.z - panel.d * 0.25 },
        ]
        for (const pt of testPts) {
          const res = resolvePartitionSafetyPush(pt, cClosed, nextCols, REACH_RADIUS)
          assert.equal(res.pushed, true)
          assert.ok(res.x >= -10.5 + REACH_RADIUS && res.x <= 10.5 - REACH_RADIUS)
          assert.ok(res.z >= -9.5 + REACH_RADIUS && res.z <= 9.5 - REACH_RADIUS)
          for (const col of nextCols) {
            assert.equal(
              overlapsAABB(res.x, res.z, col.x, col.z, col.w, col.d, REACH_RADIUS),
              false,
              `resolvePartitionSafetyPush left overlap with ${col.id} at (${res.x.toFixed(2)},${res.z.toFixed(2)})`,
            )
          }
        }
      }
    }

    assert.equal(isL7PathAligned([1, 0, 1]), false)
    assert.equal(isL7PathAligned(L7_TARGET_PANELS), true)
    assert.equal(isL7Complete({ westReleased: true, eastReleased: false, panelStates: [1, 1, 1], mapConfirmed: true, finalLockOpened: true }), false)
    assert.equal(isL7Complete({ westReleased: true, eastReleased: true, panelStates: [1, 1, 0], mapConfirmed: true, finalLockOpened: true }), false)
    assert.equal(isL7Complete({ westReleased: true, eastReleased: true, panelStates: [1, 1, 1], mapConfirmed: false, finalLockOpened: true }), false)
    assert.equal(isL7Complete({ westReleased: true, eastReleased: true, panelStates: [1, 1, 1], mapConfirmed: true, finalLockOpened: true }), true)
  })

  test('L8 logic: exact Ward 04 return geometry matching L1 (VISITOR_CHAIR_POS={-0.20,4.38}), 3-Echo sync & bedside trigger', () => {
    const l1 = CHAPTER_CONFIGS[1]
    const l8 = CHAPTER_CONFIGS[8]
    assert.deepEqual(l8.bounds, l1.bounds)
    assert.deepEqual(l8.spawn, l1.spawn)
    assert.equal(l8.exitZ, l1.exitZ)
    assert.deepEqual(l8.sealedDoor, l1.sealedDoor)
    assert.deepEqual(VISITOR_CHAIR_POS, { x: -0.20, z: 4.38 })
    assert.ok(l8.colliders.some((c) => c.id === VISITOR_CHAIR_COLLIDER.id))
    for (const blk of WARD04_BLOCKS) {
      assert.ok(l1.colliders.some((c) => c.id === blk.id), `L1 missing shared block ${blk.id}`)
      assert.ok(l8.colliders.some((c) => c.id === blk.id), `L8 missing shared block ${blk.id}`)
    }
    const bed = l8.colliders.find((c) => c.id === 'hospital-bed')
    assert.ok(bed && WARD04_POS.bed.z === 5.45)
    assert.equal(overlapsAABB(VISITOR_CHAIR_COLLIDER.x, VISITOR_CHAIR_COLLIDER.z, bed.x, bed.z, bed.w, bed.d, 0.2), false)

    assert.equal(isL8SyncSolved({ monitorDone: true, curtainOpen: true, chairHeld: false }), false)
    assert.equal(isL8SyncSolved({ monitorDone: true, curtainOpen: true, chairHeld: true }), true)
    assert.equal(isL8Complete({ syncSolved: true, bedsideActivated: false }), false)
    assert.equal(isL8Complete({ syncSolved: true, bedsideActivated: true }), true)
  })

  // =========================================================================
  // 6. Collision sliding, GlitchController & Cutscenes
  // =========================================================================
  test('Collision sliding, GlitchController accessibility/finale reset & all cutscenes valid', () => {
    const cfg1 = CHAPTER_CONFIGS[1]
    const closed = resolveHorizontalMove(0, cfg1.bounds.minZ + 0.05, 0.5, -1.0, 0, cfg1.bounds, cfg1.colliders, cfg1.platforms, false)
    assert.equal(closed.x, 0.5)
    assert.equal(closed.z, cfg1.bounds.minZ)
    const open = resolveHorizontalMove(0, cfg1.bounds.minZ + 0.05, 0, -1.2, 0, cfg1.bounds, cfg1.colliders, cfg1.platforms, true)
    assert.ok(open.z < cfg1.bounds.minZ)
    assert.equal(resolveFloorHeight(0, -0.5, 0, 0, CHAPTER_CONFIGS[3].colliders, CHAPTER_CONFIGS[3].platforms), 0)

    const gc = new GlitchController()
    gc.setChapter(8)
    gc.setAccessibility(1.0, true)
    gc.trigger('visual', 1.0, 1.0)
    const red = gc.step(0.05, 1.0)
    assert.equal(red.chromatic, 0)
    assert.ok(red.intensity <= 0.25)
    gc.resetForFinale()
    const clean = gc.step(0.05, 2.0)
    assert.equal(clean.intensity, 0)
    assert.equal(clean.envFlip, false)

    for (const id of ['intro', 'ch1_outro', 'ch2_intro', 'ch3_intro', 'ch4_intro', 'ch5_intro', 'ch6_intro', 'ch7_intro', 'ch8_intro', 'ending']) {
      assert.ok(CUTSCENES[id] && CUTSCENES[id].keyframes.length >= 3, `Missing/short cutscene ${id}`)
    }
  })

  // =========================================================================
  // 7. GLB Assets & Holding-Hand Finale Animations
  // =========================================================================
  test('All character/finale GLBs exist and contain SitHoldHand & LieBedHoldHand clips', () => {
    for (const rel of [
      'public/assets/models/characters/player-character.glb',
      'public/assets/models/characters/echo-character.glb',
      'public/assets/models/characters/younger-brother.glb',
      'public/assets/models/characters/player-fp-arms.glb',
      'public/assets/models/furniture/visitor-chair.glb',
      'public/assets/models/medical/getwell-flowers.glb',
      'public/assets/models/environment/ledge-steps.glb',
    ]) {
      assert.ok(existsSync(path.join(ROOT, rel)), `Missing asset: ${rel}`)
    }
    const brotherClips = readGlbAnimationNames('public/assets/models/characters/younger-brother.glb')
    const playerClips = readGlbAnimationNames('public/assets/models/characters/player-character.glb')
    const echoClips = readGlbAnimationNames('public/assets/models/characters/echo-character.glb')
    assert.ok(brotherClips.includes('SitHoldHand'), `younger-brother.glb missing SitHoldHand (has: ${brotherClips.join(', ')})`)
    assert.ok(brotherClips.includes('SitCry'), 'younger-brother.glb missing SitCry')
    assert.ok(playerClips.includes('LieBedHoldHand'), `player-character.glb missing LieBedHoldHand (has: ${playerClips.join(', ')})`)
    assert.ok(playerClips.includes('LieBed'), 'player-character.glb missing LieBed')
    assert.ok(echoClips.includes('LieBedHoldHand'), 'echo-character.glb missing LieBedHoldHand')
  })

  console.log(`\nALL ${passed} LOGIC, PATHFINDING & GLB TESTS PASSED`)
} finally {
  rmSync(OUT_DIR, { recursive: true, force: true })
}
