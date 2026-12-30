import { FlickerPointLight, GLBAsset } from './ChapterProps'
import {
  BedsideFinalControl,
  EchoMemoryMarker,
  MemoryCurtainCord,
} from '../gameplay/LevelMechanisms'
import { DoorControlPanel, SealedDoor } from '../gameplay/PuzzleSystem'
import { DustMotes } from '../effects/DustMotes'
import { CHAPTER_CONFIGS, VISITOR_CHAIR_POS, WARD04_POS } from '../data/chapters'
import { isL8SyncSolved } from '../gameplay/puzzleRules'
import type { Level8State } from '../gameplay/levelState'

export type Level08WardReturnProps = {
  state: Level8State
  solved: boolean
  vibrantMode?: boolean
}

const FLOOR_GRID: [number, number, number][] = []
const CEIL_GRID: [number, number, number][] = []
for (const x of [-6.0, -2.0, 2.0, 6.0]) {
  for (const z of [-6.0, -2.0, 2.0, 6.0]) {
    FLOOR_GRID.push([x, 0, z])
    CEIL_GRID.push([x, 6.5, z])
  }
}

/**
 * LEVEL 08 — WARD 04 RETURN.
 * Rebuilt from the exact same Ward 04 modular GLBs and textures as Level 1,
 * matched 1:1 to CHAPTER_CONFIGS[8] (bounds ±7.5, NO raised-ledge.glb,
 * NO legacy pressure-plate.glb, visitor chair at VISITOR_CHAIR_POS (-0.20, 4.38)
 * rotY -0.18). During the ending finale (`vibrantMode`), lighting turns warm
 * and sunlit, get-well flowers appear beside the bed, and all puzzle controls
 * hide cleanly to match FinaleSequence.tsx's LieBedHoldHand + SitHoldHand shot.
 */
export function Level08WardReturn({
  state,
  solved,
  vibrantMode = false,
}: Level08WardReturnProps) {
  const cfg = CHAPTER_CONFIGS[8]
  const syncSolved =
    state.syncSolved ||
    isL8SyncSolved({
      monitorDone: state.monitorDone,
      curtainOpen: state.curtainOpen,
      chairHeld: state.chairHeld,
    }) ||
    solved
  const monitorDone = state.monitorDone || syncSolved
  const curtainOpen = state.curtainOpen || syncSolved
  const chairHeld = state.chairHeld || syncSolved
  const bedsideActivated = state.bedsideActivated || solved

  return (
    <>
      <color attach="background" args={[vibrantMode ? '#dfe9ee' : cfg.bgColor]} />
      <fog
        attach="fog"
        args={[
          vibrantMode ? '#e6eef2' : cfg.fogColor,
          vibrantMode ? 15 : cfg.fogNear,
          vibrantMode ? 42 : cfg.fogFar,
        ]}
      />

      {/* Cold abandoned Ward 04 memory transitioning into warm sunlit hospital room */}
      <ambientLight intensity={vibrantMode ? 0.92 : 0.34} color={vibrantMode ? '#fff7e8' : '#bcc9ce'} />
      <hemisphereLight
        args={[
          vibrantMode ? '#fff8ec' : '#c8d8de',
          vibrantMode ? '#9eb8b6' : '#2b353b',
          vibrantMode ? 0.95 : 0.48,
        ]}
      />
      <directionalLight
        position={vibrantMode ? [-7, 9.5, 4] : [-5, 8.5, 3]}
        intensity={vibrantMode ? 2.1 : 0.95}
        color={vibrantMode ? '#fff0d4' : '#d4e2e8'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={28}
        shadow-bias={-0.0004}
      />

      {/* Overhead fluorescent / sunlit ceiling pools */}
      <pointLight position={[0, 5.9, 4.0]} intensity={vibrantMode ? 22 : 14} distance={26} decay={1.8} color={vibrantMode ? '#fff7e4' : '#dbe9ec'} />
      {vibrantMode ? (
        <pointLight position={[-3.2, 5.9, -1.5]} intensity={18} distance={24} decay={1.8} color="#fff3dc" />
      ) : (
        <FlickerPointLight position={[-3.2, 5.9, -1.5]} baseIntensity={12} distance={14} color="#dcecf0" seed={0.7} />
      )}
      <pointLight position={[3.2, 5.9, -1.5]} intensity={vibrantMode ? 18 : 11} distance={24} decay={1.8} color={vibrantMode ? '#f2f7fa' : '#d6e6ea'} />

      {/* West window daylight seep (bright golden morning light when vibrant or curtain opens) */}
      <pointLight
        position={[-6.0, 3.4, 2.2]}
        intensity={vibrantMode ? 22 : curtainOpen ? 10.5 : 4.8}
        distance={vibrantMode ? 18 : 11}
        decay={1.8}
        color={vibrantMode || curtainOpen ? '#ffe7bd' : '#9fc4d4'}
      />

      {/* Warm amber emergency bulkhead accents + north corridor beacon */}
      <pointLight position={[-2.5, 4.0, -6.8]} intensity={vibrantMode ? 4.5 : 5.2} distance={9} decay={2} color={vibrantMode ? '#fff0cf' : '#e89a4a'} />
      <pointLight position={[5.8, 3.8, 5.8]} intensity={vibrantMode ? 5.5 : 3.8} distance={10} decay={2} color={vibrantMode ? '#ffe7ba' : '#e29448'} />
      <pointLight position={[0, 3.0, -9.8]} intensity={solved ? 9.5 : 3.2} distance={10} decay={2} color={solved ? '#7fd6e6' : '#d8924c'} />

      {/* Modular Ward 04 4×4m floor tiles covering X: -8..8, Z: -8..8 (matches ±7.5 bounds cleanly) */}
      {FLOOR_GRID.map(([x, y, z], i) => (
        <GLBAsset
          key={`l8-fl-${i}`}
          label="floor tile"
          file="environment/floor-tile-module.glb"
          position={[x, y, z]}
          castShadow={false}
          receiveShadow
        />
      ))}
      <GLBAsset
        label="corridor floor"
        file="environment/floor-tile-module.glb"
        position={[0, 0, -9.5]}
        castShadow={false}
        receiveShadow
      />

      {/* Clean sunlit floor sheen & morning sky outside west windows in vibrant ending */}
      {vibrantMode && (
        <>
          <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[14.8, 14.8]} />
            <meshStandardMaterial color="#e8eef0" roughness={0.34} metalness={0.04} transparent opacity={0.52} depthWrite={false} />
          </mesh>
          <mesh position={[-7.45, 3.1, 0.6]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[8.6, 2.4]} />
            <meshBasicMaterial color="#fff8e4" />
          </mesh>
        </>
      )}

      {/* Modular ceiling panels & fluorescent troffers */}
      {CEIL_GRID.map(([x, y, z], i) => (
        <GLBAsset
          key={`l8-ce-${i}`}
          label="ceiling panel"
          file="environment/ceiling-panel-module.glb"
          position={[x, y, z]}
          castShadow={false}
          receiveShadow={false}
        />
      ))}
      {[[-3.4, 6.49, -1.5], [0, 6.49, 4.0], [3.4, 6.49, -1.5], [0, 6.49, -1.5]].map((pos, i) => (
        <GLBAsset
          key={`l8-lt-${i}`}
          label="fluorescent light"
          file="environment/ceiling-light-fluorescent.glb"
          position={pos as [number, number, number]}
          castShadow={false}
        />
      ))}

      {/* North Wall (z = -7.52, door opening X: -1.3..1.3) */}
      <GLBAsset label="north door frame" file="environment/wall-door-frame.glb" position={[0, 0, -7.45]} />
      <GLBAsset label="north wall left" file={vibrantMode ? 'environment/wall-modular-4m.glb' : 'environment/wall-damaged-4m.glb'} position={[-3.5, 0, -7.53]} />
      <GLBAsset label="north wall left ext" file="environment/wall-modular-4m.glb" position={[-6.2, 0, -7.56]} />
      <GLBAsset label="north wall right" file="environment/wall-modular-4m.glb" position={[3.5, 0, -7.53]} />
      <GLBAsset label="north wall right ext" file="environment/wall-modular-4m.glb" position={[6.2, 0, -7.56]} />

      {/* Exit corridor alcove beyond sealed door */}
      <GLBAsset label="corridor left wall" file="environment/wall-modular-4m.glb" position={[-1.95, 0, -9.4]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="corridor right wall" file="environment/wall-modular-4m.glb" position={[1.95, 0, -9.4]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="corridor end wall" file={vibrantMode ? 'environment/wall-modular-4m.glb' : 'environment/wall-damaged-4m.glb'} position={[0, 0, -11.35]} />
      <GLBAsset label="corridor ceiling" file="environment/ceiling-panel-module.glb" position={[0, 3.85, -9.4]} castShadow={false} />
      <GLBAsset label="corridor emergency lamp" file="environment/emergency-light.glb" position={[0, 3.15, -11.18]} />

      {/* South, West & East Perimeter Walls at ±7.55 (exact match to CHAPTER_CONFIGS[8].bounds) */}
      {[-5.2, -1.3, 2.6, 6.2].map((x, i) => (
        <GLBAsset
          key={`l8-sw-${x}`}
          label="south wall"
          file={!vibrantMode && i === 3 ? 'environment/wall-damaged-4m.glb' : 'environment/wall-modular-4m.glb'}
          position={[x, 0, 7.55 + (i % 2) * 0.02]}
          rotation={[0, Math.PI, 0]}
        />
      ))}
      {[-5.2, -1.3, 2.6, 6.2].map((z, i) => (
        <group key={`l8-ew-${z}`}>
          <GLBAsset
            label="west wall"
            file={!vibrantMode && i === 1 ? 'environment/wall-damaged-4m.glb' : 'environment/wall-modular-4m.glb'}
            position={[-7.55 - (i % 2) * 0.02, 0, z]}
            rotation={[0, Math.PI / 2, 0]}
          />
          <GLBAsset
            label="east wall"
            file={!vibrantMode && i === 0 ? 'environment/wall-damaged-4m.glb' : 'environment/wall-modular-4m.glb'}
            position={[7.55 + (i % 2) * 0.02, 0, z]}
            rotation={[0, -Math.PI / 2, 0]}
          />
        </group>
      ))}

      {/* Corner pilasters */}
      {[[-7.38, 0, -7.38], [7.38, 0, -7.38], [-7.38, 0, 7.38], [7.38, 0, 7.38]].map((pos, i) => (
        <GLBAsset key={`l8-cn-${i}`} label="corner pilaster" file="environment/wall-corner-inner.glb" position={pos as [number, number, number]} scale={[1.18, 1, 1.18]} />
      ))}

      {/* Architectural details & west frosted windows */}
      <GLBAsset label="side ward door" file="environment/door-standard.glb" position={[-3.3, 0, 7.38]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="west frosted window 1" file="environment/window-frosted.glb" position={[-7.42, 2.85, -1.6]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="west frosted window 2" file="environment/window-frosted.glb" position={[-7.42, 2.85, 2.4]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="wall pipes east" file="environment/wall-pipes-module.glb" position={[7.38, 4.45, -2.5]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="wall pipes north" file="environment/wall-pipes-module.glb" position={[-4.2, 4.45, -7.38]} />
      <GLBAsset label="handrail east" file="environment/wall-handrail.glb" position={[7.38, 0.96, 3.25]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="handrail west" file="environment/wall-handrail.glb" position={[-7.38, 0.96, -0.85]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="ventilation north" file="environment/ventilation-grille.glb" position={[3.8, 5.25, -7.38]} />
      <GLBAsset label="ventilation west" file="environment/ventilation-grille.glb" position={[-7.38, 5.25, 0.8]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="emergency light north" file="environment/emergency-light.glb" position={[-2.5, 4.05, -7.38]} />
      <GLBAsset label="emergency light south" file="environment/emergency-light.glb" position={[5.2, 3.95, 7.38]} rotation={[0, Math.PI, 0]} />
      <GLBAsset label="wall clock" file="medical/wall-clock.glb" position={[3.85, 3.65, -7.36]} playClip="Tick" />
      <GLBAsset label="intercom north" file="medical/intercom-speaker.glb" position={[-2.65, 1.72, -7.38]} ground={false} />
      <GLBAsset label="medical headwall panel" file="medical/wall-control-panel.glb" position={[0, 1.72, 7.38]} rotation={[0, Math.PI, 0]} ground={false} />
      <GLBAsset label="sanitizer dispenser south" file="medical/wall-dispenser.glb" position={[-2.35, 1.66, 7.38]} rotation={[0, Math.PI, 0]} ground={false} />
      <GLBAsset label="sanitizer dispenser north" file="medical/wall-dispenser.glb" position={[2.65, 1.66, -7.38]} ground={false} />
      <GLBAsset label="exit safety sign" file="medical/fire-safety-sign.glb" position={[0, 3.88, -7.36]} ground={false} />
      <GLBAsset label="fire extinguisher" file="medical/fire-extinguisher.glb" position={[-6.7, 0, -6.7]} rotation={[0, 0.55, 0]} />
      <GLBAsset label="noticeboard" file="medical/noticeboard.glb" position={[7.36, 1.88, 1.2]} rotation={[0, -Math.PI / 2, 0]} ground={false} />

      {/* Environmental grime & scuff decals (hidden in vibrant clean finale) */}
      {!vibrantMode && (
        <>
          <GLBAsset label="grime puddle bed" file="environment/decal-grime-puddle.glb" position={[-1.4, 0.015, 4.8]} castShadow={false} polygonOffset />
          <GLBAsset label="grime puddle north" file="environment/decal-grime-puddle.glb" position={[3.8, 0.017, -4.1]} rotation={[0, 0.8, 0]} scale={1.15} castShadow={false} polygonOffset />
          <GLBAsset label="scuff marks center" file="environment/decal-scuff-marks.glb" position={[0.2, 0.019, 0.4]} rotation={[0, 0.25, 0]} castShadow={false} polygonOffset />
          <GLBAsset label="water leak east" file="environment/decal-water-leak.glb" position={[7.34, 3.3, -4.6]} rotation={[0, -Math.PI / 2, 0]} castShadow={false} polygonOffset />
        </>
      )}

      {/* --- Exact 1:1 WARD04_POS & WARD04_BLOCKS Furniture --- */}
      <GLBAsset label="adjustable hospital bed" file="furniture/adjustable-hospital-bed.glb" position={[WARD04_POS.bed.x, 0, WARD04_POS.bed.z]} rotation={[0, Math.PI / 2, 0]} scale={1.0} ground />
      <GLBAsset label="visitor chair" file="furniture/visitor-chair.glb" position={[VISITOR_CHAIR_POS.x, 0, VISITOR_CHAIR_POS.z]} rotation={[0, -0.18, 0]} ground />
      <GLBAsset label="patient monitor" file="furniture/hospital-patient-monitor.glb" position={[WARD04_POS.monitor.x, 0, WARD04_POS.monitor.z]} rotation={[0, -Math.PI / 2, 0]} scale={0.62} ground />
      <GLBAsset label="IV stand" file="furniture/abandoned-iv-stand.glb" position={[WARD04_POS.iv.x, 0, WARD04_POS.iv.z]} rotation={[0, 0.5, 0]} scale={0.95} ground />
      <GLBAsset label="bedside cabinet" file="furniture/hospital-bedside-cabinet.glb" position={[WARD04_POS.bedsideCabinet.x, 0, WARD04_POS.bedsideCabinet.z]} rotation={[0, Math.PI / 2, 0]} scale={0.72} ground />
      <GLBAsset label="patient chart" file="medical/patient-chart.glb" position={[WARD04_POS.bedsideCabinet.x + 0.03, 1.13, WARD04_POS.bedsideCabinet.z - 0.16]} rotation={[0, 1.25, 0]} ground={false} />
      <GLBAsset label="clipboard" file="medical/clipboard.glb" position={[WARD04_POS.bedsideCabinet.x + 0.05, 1.13, WARD04_POS.bedsideCabinet.z + 0.2]} rotation={[0, 1.85, 0]} ground={false} />
      <GLBAsset label="folding privacy screen" file="furniture/hospital-privacy-screen.glb" position={[WARD04_POS.privacyScreen.x, 0, WARD04_POS.privacyScreen.z]} rotation={[0, Math.PI / 2, 0]} ground />
      <GLBAsset label="medical crash cart" file="furniture/medical-crash-cart.glb" position={[WARD04_POS.crashCart.x, 0, WARD04_POS.crashCart.z]} rotation={[0, Math.PI / 2, 0]} scale={0.68} ground />
      <GLBAsset label="storage cabinet" file="furniture/storage-cabinet.glb" position={[WARD04_POS.storage.x, 0, WARD04_POS.storage.z]} rotation={[0, Math.PI / 2, 0]} ground />
      <GLBAsset label="wheelchair" file="furniture/hospital-wheelchair.glb" position={[WARD04_POS.wheelchair.x, 0, WARD04_POS.wheelchair.z]} rotation={[0, Math.PI / 3, 0]} ground />
      <GLBAsset label="mobility walker" file="furniture/mobility-walker-frame.glb" position={[WARD04_POS.walker.x, 0, WARD04_POS.walker.z]} rotation={[0, -0.38, 0]} scale={0.55} ground />
      <GLBAsset label="supply table" file="furniture/side-table.glb" position={[WARD04_POS.supplyTable.x, 0, WARD04_POS.supplyTable.z]} scale={[1.45, 1.0, 1.0]} ground />
      <GLBAsset label="supply box" file="medical/medical-supply-box.glb" position={[WARD04_POS.supplyTable.x - 0.22, 0.87, WARD04_POS.supplyTable.z]} scale={0.78} ground={false} />
      <GLBAsset label="supply bandages" file="medical/bandage-rolls.glb" position={[WARD04_POS.supplyTable.x + 0.28, 0.87, WARD04_POS.supplyTable.z]} ground={false} />
      <GLBAsset label="electrical panel" file="environment/electrical-panel.glb" position={[WARD04_POS.electricalPanel.x, 1.45, WARD04_POS.electricalPanel.z]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="personal belongings" file="medical/personal-belongings.glb" position={[-1.45, 0, 6.25]} rotation={[0, 0.35, 0]} ground />

      {/* Bedside side table + medical instruments + sunlit get-well flowers in vibrant ending */}
      <GLBAsset label="bedside side table" file="furniture/side-table.glb" position={[1.55, 0, 5.45]} rotation={[0, -Math.PI / 6, 0]} ground />
      <GLBAsset label="blood pressure monitor" file="medical/blood-pressure-monitor.glb" position={[1.42, 0.87, 5.38]} rotation={[0, -0.45, 0]} ground={false} />
      <GLBAsset label="stethoscope" file="medical/stethoscope.glb" position={[1.72, 0.87, 5.34]} rotation={[0, 0.65, 0]} ground={false} />
      <GLBAsset label="medical tray" file="medical/medical-tray.glb" position={[1.58, 0.87, 5.60]} rotation={[0, -0.25, 0]} scale={0.78} ground={false} />
      {vibrantMode && (
        <GLBAsset label="get-well flowers" file="medical/getwell-flowers.glb" position={[1.55, 0.88, 5.45]} ground={false} />
      )}

      {/* Return puzzle controls & subtle Echo markers — completely hidden in vibrant sunlit finale */}
      {!vibrantMode && (
        <>
          <EchoMemoryMarker
            position={[WARD04_POS.monitor.x, 0, WARD04_POS.monitor.z]}
            active={monitorDone}
            label="ECHO A · MONITOR"
          />
          <EchoMemoryMarker
            position={[-6.4, 0, 2.2]}
            active={curtainOpen}
            label="ECHO B · CURTAIN"
          />
          <EchoMemoryMarker
            position={[VISITOR_CHAIR_POS.x, 0, VISITOR_CHAIR_POS.z]}
            active={chairHeld}
            label="ECHO C · CHAIR"
          />

          <MemoryCurtainCord
            position={[-7.32, 0, 2.4]}
            rotation={[0, Math.PI / 2, 0]}
            open={curtainOpen}
            label="WINDOW CURTAIN"
          />

          <BedsideFinalControl
            position={[-1.5, 0, 4.7]}
            ready={syncSolved}
            activated={bedsideActivated}
            label="WAKE TOGETHER"
          />
        </>
      )}

      <DoorControlPanel position={[1.75, 1.44, -7.42]} solved={solved} />
      <SealedDoor position={[0, 0, -7.42]} solved={solved} />

      <DustMotes
        count={vibrantMode ? 180 : 120}
        area={[13.5, 5.4, 13.5]}
        color={vibrantMode ? '#fff2cc' : '#cce0e6'}
        opacity={vibrantMode ? 0.42 : 0.24}
      />
    </>
  )
}
