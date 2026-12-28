/**
 * Automated logic, 2D BFS pathfinding & GLB animation verification suite for Echoes of Us.
 * Imports real TypeScript gameplay modules via esbuild and verifies:
 *  - Map bounds, spawns, colliders, steps, and 2D walkable reachability (0.25m grid)
 *    from spawn to EVERY mechanism, draggable crate start & target slot, keypad,
 *    rotator (including elevated ledge valve step approach), clue, hidden far-wall
 *    voice zone, and open exit!
 *  - Far-wall voice triggers are >= 3.2m from spawn, tight radius <= 2.0m, distinct walls
 *  - All 6 tactile puzzles via real evaluateChapterPuzzle() (crate + keypad + rotator + Echo)
 *  - CHAPTER_KEYPAD_CODES match cfg.keypads[].code and isCh6ReadyForFinale() works strictly
 *  - Ch 06 mirrors Ch 01 Ward 04 map + includes bedside visitor chair collider at (-0.20, 4.38)
 *  - Echo visual aging progression strictly shrinks/shifts younger Ch 01 -> Ch 06
 *  - GLB animation chunks: younger-brother.glb has SitHoldHand, player-character.glb has LieBedHoldHand
 *  - Collision sliding, ledge step climb heights, EchoPlayback yaw-wrap, Glitch & Save
 */
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = process.cwd()
const OUT_DIR = path.join(ROOT, '.tmp_verify')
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

function buildWalkableGrid(cfg, overlapsAABB, radius) {
  const step = 0.25
  const isFreeFloor = (x, z, doorOpen = false) => {
    const minZ = doorOpen ? cfg.bounds.corridorMinZ : cfg.bounds.minZ
    const corrHalf = cfg.bounds.corridorHalfWidth ?? 1.05
    if (z < cfg.bounds.minZ - 0.12) {
      if (!doorOpen || Math.abs(x) > corrHalf || z < cfg.bounds.corridorMinZ) return false
    } else if (x < cfg.bounds.minX || x > cfg.bounds.maxX || z > cfg.bounds.maxZ || z < minZ) {
      return false
    }
    for (const o of cfg.colliders) {
      if (overlapsAABB(x, z, o.x, o.z, o.w, o.d, radius)) return false
    }
    for (const p of cfg.platforms) {
      if (overlapsAABB(x, z, p.x, p.z, p.w, p.d, radius)) return false
    }
    if (!doorOpen && cfg.sealedDoor) {
      const sd = cfg.sealedDoor
      if (overlapsAABB(x, z, sd.x, sd.z, sd.w, sd.d, radius)) return false
    }
    return true
  }
  return { step, isFreeFloor }
}

function bfsDistances(cfg, startX, startZ, overlapsAABB, radius, doorOpen = false) {
  const { step, isFreeFloor } = buildWalkableGrid(cfg, overlapsAABB, radius)
  const qx = Math.round(startX / step)
  const qz = Math.round(startZ / step)
  const key = (ix, iz) => `${ix},${iz}`
  const dist = new Map()
  if (!isFreeFloor(qx * step, qz * step, doorOpen)) return { dist, step }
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
      const wx = nx * step
      const wz = nz * step
      if (!isFreeFloor(wx, wz, doorOpen)) continue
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
    const wx = ix * step
    const wz = iz * step
    if (Math.hypot(wx - tx, wz - tz) < interactRadius) {
      if (d < best) best = d
    }
  }
  return best
}

try {
  const chaptersMod = await loadTsModule('src/data/chapters.ts', 'chapters')
  const rulesMod = await loadTsModule('src/gameplay/puzzleRules.ts', 'puzzleRules')
  const echoShaderMod = await loadTsModule('src/echo/EchoShader.ts', 'echoShader')
  const narrativeMod = await loadTsModule('src/data/narrative.ts', 'narrative')
  const cutscenesMod = await loadTsModule('src/data/cutscenes.ts', 'cutscenes')
  const collisionMod = await loadTsModule('src/systems/CollisionManager.ts', 'collision')
  const echoMod = await loadTsModule('src/echo/EchoPlayback.ts', 'echo')
  const glitchMod = await loadTsModule('src/systems/GlitchController.ts', 'glitch')
  const saveMod = await loadTsModule('src/systems/SaveManager.ts', 'save')

  const { CHAPTER_CONFIGS, VISITOR_CHAIR_COLLIDER, VISITOR_CHAIR_POS, WARD_STEPS } = chaptersMod
  const { CH3_RELAY_SEQUENCE, CHAPTER_KEYPAD_CODES, CHAPTER_TIMERS, evaluateChapterPuzzle, isCh6ReadyForFinale } = rulesMod
  const { ECHO_AGE_PROFILES } = echoShaderMod
  const { CHAPTER_CLUES, CHAPTER_TITLES, CHAPTER_VOICE_TRIGGERS } = narrativeMod
  const { CUTSCENES } = cutscenesMod
  const { PLAYER_RADIUS, overlapsAABB, resolveFloorHeight, resolveHorizontalMove } = collisionMod
  const { isRunFinished, sampleRunAt } = echoMod
  const { GlitchController } = glitchMod
  const { createInitialSave, loadSave, persistSave } = saveMod

  // 1. Spawn, bounds, mechanism, draggable crate, keypad, rotator, clue, voice & exit reachability across ALL 6 chapters
  for (const ch of [1, 2, 3, 4, 5, 6]) {
    const cfg = CHAPTER_CONFIGS[ch]
    test(`Ch 0${ch} spawn is inside bounds and clear of colliders/platforms/crates`, () => {
      assert.ok(cfg.spawn.x >= cfg.bounds.minX && cfg.spawn.x <= cfg.bounds.maxX)
      assert.ok(cfg.spawn.z >= cfg.bounds.minZ && cfg.spawn.z <= cfg.bounds.maxZ)
      for (const o of cfg.colliders) {
        assert.equal(
          overlapsAABB(cfg.spawn.x, cfg.spawn.z, o.x, o.z, o.w, o.d, PLAYER_RADIUS),
          false,
          `Ch 0${ch} spawn overlaps collider ${o.id}`,
        )
      }
      for (const p of cfg.platforms) {
        assert.equal(
          overlapsAABB(cfg.spawn.x, cfg.spawn.z, p.x, p.z, p.w, p.d, PLAYER_RADIUS),
          false,
          `Ch 0${ch} spawn overlaps platform`,
        )
      }
      for (const cr of cfg.draggables ?? []) {
        assert.equal(
          overlapsAABB(cfg.spawn.x, cfg.spawn.z, cr.x, cr.z, cr.size, cr.size, PLAYER_RADIUS),
          false,
          `Ch 0${ch} spawn overlaps crate ${cr.id}`,
        )
      }
    })

    test(`Ch 0${ch} 2D BFS proves mechanisms, crates (start+target), keypads, rotators, clues, voice & open exit are reachable`, () => {
      const { dist: closedDist, step } = bfsDistances(cfg, cfg.spawn.x, cfg.spawn.z, overlapsAABB, PLAYER_RADIUS, false)
      assert.ok(closedDist.size > 40, `Ch 0${ch} walkable area unexpectedly tiny (${closedDist.size})`)

      // Sealed door blocks exitZ while closed
      assert.equal(minPathDistToCircle(closedDist, step, 0, cfg.exitZ, 0.45), Infinity, `Ch 0${ch} exit reachable while door closed!`)

      // Every floor-level mechanism
      for (const m of cfg.mechanisms) {
        if ((m.feetY ?? 0) > 0.5) {
          const stepDist = minPathDistToCircle(closedDist, step, 3.53, -4.45, 1.15)
          assert.ok(Number.isFinite(stepDist), `Ch 0${ch} ledge step approach unreachable`)
        } else {
          const r = m.kind === 'switch' ? Math.max(m.radius, 1.8) : m.radius * 0.65
          const md = minPathDistToCircle(closedDist, step, m.x, m.z, r)
          assert.ok(Number.isFinite(md), `Ch 0${ch} mechanism ${m.id} (${m.x},${m.z}) unreachable from spawn!`)
        }
      }

      // Every draggable crate start AND target slot inside bounds, clear of colliders/platforms, and BFS reachable
      for (const cr of cfg.draggables ?? []) {
        const half = cr.size * 0.5
        for (const [label, cx, cz] of [['start', cr.x, cr.z], ['target', cr.targetX, cr.targetZ]]) {
          assert.ok(
            cx - half >= cfg.bounds.minX - 0.01 && cx + half <= cfg.bounds.maxX + 0.01 &&
            cz - half >= cfg.bounds.minZ - 0.01 && cz + half <= cfg.bounds.maxZ + 0.01,
            `Ch 0${ch} crate ${cr.id} ${label} (${cx},${cz}) outside room bounds!`,
          )
          for (const o of cfg.colliders) {
            assert.equal(
              overlapsAABB(cx, cz, o.x, o.z, o.w, o.d, half),
              false,
              `Ch 0${ch} crate ${cr.id} ${label} overlaps collider ${o.id}`,
            )
          }
          for (const p of cfg.platforms) {
            assert.equal(
              overlapsAABB(cx, cz, p.x, p.z, p.w, p.d, half),
              false,
              `Ch 0${ch} crate ${cr.id} ${label} overlaps platform`,
            )
          }
          const reachRadius = label === 'start' ? 1.65 : Math.max(cr.targetRadius, 1.15)
          const cd = minPathDistToCircle(closedDist, step, cx, cz, reachRadius)
          assert.ok(Number.isFinite(cd), `Ch 0${ch} crate ${cr.id} ${label} (${cx},${cz}) unreachable from spawn!`)
        }
      }

      // Every keypad inside bounds, code matches CHAPTER_KEYPAD_CODES, and BFS reachable
      assert.ok((cfg.keypads ?? []).length >= 1, `Ch 0${ch} missing keypad`)
      for (const kp of cfg.keypads ?? []) {
        assert.ok(
          kp.x >= cfg.bounds.minX - 0.15 && kp.x <= cfg.bounds.maxX + 0.15 &&
          kp.z >= cfg.bounds.minZ - 0.15 && kp.z <= cfg.bounds.maxZ + 0.15,
          `Ch 0${ch} keypad ${kp.id} (${kp.x},${kp.z}) outside room bounds!`,
        )
        assert.equal(kp.code, CHAPTER_KEYPAD_CODES[ch], `Ch 0${ch} keypad ${kp.id} code mismatch`)
        const kd = minPathDistToCircle(closedDist, step, kp.x, kp.z, kp.radius)
        assert.ok(Number.isFinite(kd), `Ch 0${ch} keypad ${kp.id} (${kp.x},${kp.z}) unreachable from spawn!`)
      }

      // Every rotator inside bounds, non-trivial initial !== target, and BFS reachable (or on ledge with reachable step)
      assert.ok((cfg.rotators ?? []).length >= 1, `Ch 0${ch} missing rotator`)
      for (const rot of cfg.rotators ?? []) {
        assert.ok(
          rot.x >= cfg.bounds.minX - 0.15 && rot.x <= cfg.bounds.maxX + 0.15 &&
          rot.z >= cfg.bounds.minZ - 0.15 && rot.z <= cfg.bounds.maxZ + 0.15,
          `Ch 0${ch} rotator ${rot.id} (${rot.x},${rot.z}) outside room bounds!`,
        )
        assert.notEqual(rot.initialStep, rot.targetStep, `Ch 0${ch} rotator ${rot.id} already starts at targetStep!`)
        if ((rot.feetY ?? 0) > 0.5) {
          const onPlatform = cfg.platforms.some(
            (p) => Math.abs(p.top - rot.feetY) < 0.05 && overlapsAABB(rot.x, rot.z, p.x, p.z, p.w, p.d, 0.01),
          )
          assert.ok(onPlatform, `Ch 0${ch} elevated rotator ${rot.id} not supported by matching platform at feetY=${rot.feetY}`)
          const stepDist = minPathDistToCircle(closedDist, step, 3.53, -4.45, 1.15)
          assert.ok(Number.isFinite(stepDist), `Ch 0${ch} ledge step approach for ${rot.id} unreachable`)
        } else {
          const rd = minPathDistToCircle(closedDist, step, rot.x, rot.z, rot.radius)
          assert.ok(Number.isFinite(rd), `Ch 0${ch} rotator ${rot.id} (${rot.x},${rot.z}) unreachable from spawn!`)
        }
      }

      // Every clue reachable
      for (const cl of CHAPTER_CLUES[ch]) {
        const cd = minPathDistToCircle(closedDist, step, cl.x, cl.z, cl.radius)
        assert.ok(Number.isFinite(cd), `Ch 0${ch} clue ${cl.id} unreachable from spawn!`)
      }

      // Every voice trigger reachable
      for (const vt of CHAPTER_VOICE_TRIGGERS[ch]) {
        const vd = minPathDistToCircle(closedDist, step, vt.zone.x, vt.zone.z, vt.zone.radius)
        assert.ok(Number.isFinite(vd), `Ch 0${ch} voice zone ${vt.id} unreachable from spawn!`)
      }

      // Open door allows walking all the way into exitZ trigger
      const { dist: openDist } = bfsDistances(cfg, cfg.spawn.x, cfg.spawn.z, overlapsAABB, PLAYER_RADIUS, true)
      const ed = minPathDistToCircle(openDist, step, 0, cfg.exitZ - 0.1, 0.5)
      assert.ok(Number.isFinite(ed), `Ch 0${ch} open exit (${cfg.exitZ}) unreachable after door opens!`)
    })
  }

  // 2. Far-wall voice triggers check: far from spawn (>= 3.2m), tight radius (<= 2.0m), distinct far walls across chapters
  test('All chapter voice triggers sit far from spawn (>= 3.2m), tight radius (<= 2.0m), on distinct far walls', () => {
    const seenPositions = new Set()
    for (const ch of [1, 2, 3, 4, 5, 6]) {
      const cfg = CHAPTER_CONFIGS[ch]
      const triggers = CHAPTER_VOICE_TRIGGERS[ch]
      assert.ok(triggers.length >= 1, `Ch 0${ch} has no voice triggers`)
      for (const vt of triggers) {
        const dist = Math.hypot(vt.zone.x - cfg.spawn.x, vt.zone.z - cfg.spawn.z)
        assert.ok(dist >= 3.2, `Ch 0${ch} voice ${vt.id} too close to spawn (${dist.toFixed(2)}m < 3.2m)`)
        assert.ok(vt.zone.radius <= 2.0, `Ch 0${ch} voice ${vt.id} radius too wide (${vt.zone.radius}m > 2.0m)`)
        assert.equal(vt.occluded, true, `Ch 0${ch} voice ${vt.id} should be wall-occluded`)
        const key = `${vt.zone.x.toFixed(2)},${vt.zone.z.toFixed(2)}`
        assert.equal(seenPositions.has(key), false, `Ch 0${ch} voice ${vt.id} reuses another chapter's far-wall coordinate (${key})`)
        seenPositions.add(key)
        assert.ok(CHAPTER_TITLES[ch].introObjective.length > 20)
      }
    }
    // Ch 01 retains original 3 dialogue lines
    const behind = CHAPTER_VOICE_TRIGGERS[1].find((v) => v.zone.z > CHAPTER_CONFIGS[1].spawn.z)
    assert.ok(behind)
    assert.ok(behind.lines.includes('Can you hear me?'))
    assert.ok(behind.lines.includes('They said we should keep talking to you.'))
    assert.ok(behind.lines.includes('I am right here.'))
  })

  // 3. All 6 harder puzzles strictly enforce crate-on-slot + keypad + rotator + Echo
  test('All 6 tactile puzzles strictly enforce crates, keypads, rotators & Echo via evaluateChapterPuzzle()', () => {
    const base = { switches: {}, sequenceStep: 0, timerActive: false }

    // Ch 01
    const c1Full = { chapter: 1, ...base, activeIds: ['ch1-plate'], hasEcho: true, crateStates: { 'c1-crate-1': true }, keypadStates: { 'c1-keypad': true }, rotatorStates: { 'c1-valve-top': 2 } }
    assert.equal(evaluateChapterPuzzle({ ...c1Full, crateStates: { 'c1-crate-1': false } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c1Full, keypadStates: { 'c1-keypad': false } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c1Full, rotatorStates: { 'c1-valve-top': 1 } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c1Full, hasEcho: false }), false)
    assert.equal(evaluateChapterPuzzle({ ...c1Full, activeIds: [] }), false)
    assert.equal(evaluateChapterPuzzle(c1Full), true)

    // Ch 02
    assert.ok(CHAPTER_TIMERS[2] >= 12)
    const c2Full = { chapter: 2, ...base, activeIds: ['c2-plate-a'], hasEcho: true, crateStates: { 'c2-crate-1': true }, keypadStates: { 'c2-keypad': true }, rotatorStates: { 'c2-rot-1': 1, 'c2-rot-2': 3, 'c2-rot-3': 2 } }
    assert.equal(evaluateChapterPuzzle({ ...c2Full, crateStates: { 'c2-crate-1': false } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c2Full, keypadStates: { 'c2-keypad': false } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c2Full, rotatorStates: { 'c2-rot-1': 0, 'c2-rot-2': 3, 'c2-rot-3': 2 } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c2Full, rotatorStates: { 'c2-rot-1': 1, 'c2-rot-2': 2, 'c2-rot-3': 2 } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c2Full, rotatorStates: { 'c2-rot-1': 1, 'c2-rot-2': 3, 'c2-rot-3': 0 } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c2Full, hasEcho: false }), false)
    assert.equal(evaluateChapterPuzzle(c2Full), true)

    // Ch 03
    assert.deepEqual([...CH3_RELAY_SEQUENCE], [2, 4, 1, 3])
    const c3Full = { chapter: 3, ...base, activeIds: ['c3-tape-plate'], hasEcho: true, crateStates: { 'c3-crate-a': true, 'c3-crate-b': true }, keypadStates: { 'c3-keypad': true }, rotatorStates: { 'c3-rot-1': 3 } }
    assert.equal(evaluateChapterPuzzle({ ...c3Full, crateStates: { 'c3-crate-a': false, 'c3-crate-b': true } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c3Full, crateStates: { 'c3-crate-a': true, 'c3-crate-b': false } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c3Full, keypadStates: { 'c3-keypad': false } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c3Full, rotatorStates: { 'c3-rot-1': 1 } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c3Full, hasEcho: false }), false)
    assert.equal(evaluateChapterPuzzle(c3Full), true)

    // Ch 04
    const c4Full = { chapter: 4, ...base, activeIds: ['c4-triage-plate'], hasEcho: true, crateStates: { 'c4-crate-1': true }, keypadStates: { 'c4-keypad': true }, rotatorStates: { 'c4-rot-1': 2, 'c4-rot-2': 1 } }
    assert.equal(evaluateChapterPuzzle({ ...c4Full, crateStates: { 'c4-crate-1': false } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c4Full, keypadStates: { 'c4-keypad': false } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c4Full, rotatorStates: { 'c4-rot-1': 0, 'c4-rot-2': 1 } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c4Full, rotatorStates: { 'c4-rot-1': 2, 'c4-rot-2': 3 } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c4Full, hasEcho: false }), false)
    assert.equal(evaluateChapterPuzzle(c4Full), true)

    // Ch 05
    const c5Full = { chapter: 5, ...base, activeIds: ['c5-anchor-lamp'], hasEcho: true, crateStates: { 'c5-crate-living': true, 'c5-crate-bed': true }, keypadStates: { 'c5-keypad': true }, rotatorStates: { 'c5-rot-1': 3 } }
    assert.equal(evaluateChapterPuzzle({ ...c5Full, crateStates: { 'c5-crate-living': false, 'c5-crate-bed': true } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c5Full, crateStates: { 'c5-crate-living': true, 'c5-crate-bed': false } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c5Full, keypadStates: { 'c5-keypad': false } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c5Full, rotatorStates: { 'c5-rot-1': 0 } }), false)
    assert.equal(evaluateChapterPuzzle({ ...c5Full, hasEcho: false }), false)
    assert.equal(evaluateChapterPuzzle(c5Full), true)

    // Ch 06
    const c6Input = { crateStates: { 'c6-crate-1': true }, keypadStates: { 'c6-keypad': true }, rotatorStates: { 'c6-valve-top': 2 } }
    assert.equal(isCh6ReadyForFinale({ ...c6Input, crateStates: { 'c6-crate-1': false } }), false)
    assert.equal(isCh6ReadyForFinale({ ...c6Input, keypadStates: { 'c6-keypad': false } }), false)
    assert.equal(isCh6ReadyForFinale({ ...c6Input, rotatorStates: { 'c6-valve-top': 0 } }), false)
    assert.equal(isCh6ReadyForFinale(c6Input), true)
    assert.equal(evaluateChapterPuzzle({ chapter: 6, ...base, ...c6Input, activeIds: ['c6-plate'], hasEcho: false }), false)
    assert.equal(evaluateChapterPuzzle({ chapter: 6, ...base, ...c6Input, activeIds: ['c6-plate'], hasEcho: true }), true)
  })

  // 4. Ch 06 mirrors Ch 01 Ward 04 layout + has visitor chair collider at (-0.20, 4.38)
  test('Ch 06 mirrors Ch 01 Ward 04 bounds & adds bedside visitor chair collider clear of bed', () => {
    const c1 = CHAPTER_CONFIGS[1]
    const c6 = CHAPTER_CONFIGS[6]
    assert.deepEqual(c6.bounds, c1.bounds)
    assert.deepEqual(c6.spawn, c1.spawn)
    assert.deepEqual(VISITOR_CHAIR_POS, { x: -0.20, z: 4.38 })
    assert.ok(c6.colliders.some((o) => o.id === VISITOR_CHAIR_COLLIDER.id))
    const bed = c6.colliders.find((o) => o.id === 'hospital-bed')
    assert.ok(bed)
    assert.equal(overlapsAABB(VISITOR_CHAIR_COLLIDER.x, VISITOR_CHAIR_COLLIDER.z, bed.x, bed.z, bed.w, bed.d, 0.2), false)
  })

  // 5. Ward ledge step risers are smoothly climbable (each rise <= 0.75m)
  test('Ward raised ledge steel steps allow smooth climbing to upper ledge valve', () => {
    const sorted = [...WARD_STEPS].sort((a, b) => a.top - b.top)
    assert.ok(sorted[0].top <= 0.75)
    assert.ok(sorted[1].top - sorted[0].top <= 0.75)
    assert.ok(CHAPTER_CONFIGS[1].platforms[0].top - sorted[1].top <= 0.75)
  })

  // 6. Echo progressive aging profile
  test('Echo ages down monotonically across Chapters 01–06 into younger brother rig', () => {
    const heightOf = (p) => (p.modelFile.includes('younger-brother') ? 1.434 : 1.805) * p.bodyScale
    for (let ch = 1; ch < 6; ch++) {
      assert.ok(
        heightOf(ECHO_AGE_PROFILES[ch + 1]) < heightOf(ECHO_AGE_PROFILES[ch]),
        `Ch 0${ch + 1} (${heightOf(ECHO_AGE_PROFILES[ch + 1]).toFixed(3)}m) not shorter than Ch 0${ch} (${heightOf(ECHO_AGE_PROFILES[ch]).toFixed(3)}m)`,
      )
    }
    assert.equal(ECHO_AGE_PROFILES[1].modelFile, 'models/characters/echo-character.glb')
    assert.equal(ECHO_AGE_PROFILES[6].modelFile, 'models/characters/younger-brother.glb')
  })

  // 7. Collision sliding, EchoPlayback shortest-angle yaw wrap, Glitch & Save
  test('Collision sliding, Echo yaw wrap, Glitch accessibility & Save persistence work cleanly', () => {
    const cfg1 = CHAPTER_CONFIGS[1]
    const closed = resolveHorizontalMove(0, cfg1.bounds.minZ + 0.05, 0.5, -1.0, 0, cfg1.bounds, cfg1.colliders, cfg1.platforms, false)
    assert.equal(closed.x, 0.5)
    assert.equal(closed.z, cfg1.bounds.minZ)
    const open = resolveHorizontalMove(0, cfg1.bounds.minZ + 0.05, 0, -1.2, 0, cfg1.bounds, cfg1.colliders, cfg1.platforms, true)
    assert.ok(open.z < cfg1.bounds.minZ)
    assert.equal(resolveFloorHeight(WARD_STEPS[1].x, WARD_STEPS[1].z, 0.8, -1, cfg1.colliders, cfg1.platforms), 0.72)

    const mid = sampleRunAt([
      { t: 0, x: 0, y: 1.65, feetY: 0, z: 0, yaw: Math.PI - 0.1, pitch: 0 },
      { t: 2, x: 2, y: 1.65, feetY: 0, z: -4, yaw: -Math.PI + 0.1, pitch: 0 },
    ], 1)
    assert.ok(mid && Math.abs(Math.abs(mid.yaw) - Math.PI) < 0.01)
    assert.equal(isRunFinished([{ t: 0, x: 0, y: 1.65, feetY: 0, z: 0, yaw: 0, pitch: 0 }, { t: 2, x: 0, y: 1.65, feetY: 0, z: 0, yaw: 0, pitch: 0 }], 2), true)

    const gc = new GlitchController()
    gc.setChapter(6); gc.setAccessibility(1.0, true); gc.trigger('visual', 1.0, 1.0)
    const red = gc.step(0.05, 1.0)
    assert.equal(red.chromatic, 0)
    assert.ok(red.intensity <= 0.25)

    const store = new Map()
    globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }
    persistSave({ ...createInitialSave(), currentChapter: 6, unlockedChapters: [1, 2, 3, 4, 5, 6] })
    assert.equal(loadSave().currentChapter, 6)
  })

  // 8. GLB assets & holding-hand finale animations
  test('All character/ending GLBs exist and contain SitHoldHand & LieBedHoldHand clips', () => {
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

    for (const id of ['intro', 'ch1_outro', 'ch2_intro', 'ch3_intro', 'ch4_intro', 'ch5_intro', 'ch6_intro']) {
      assert.ok(CUTSCENES[id] && CUTSCENES[id].keyframes.length >= 3)
    }
  })

  console.log(`\nALL ${passed} LOGIC, PATHFINDING & GLB TESTS PASSED`)
} finally {
  rmSync(OUT_DIR, { recursive: true, force: true })
}
