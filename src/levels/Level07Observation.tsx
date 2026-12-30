import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { DiegeticLabel, GLBAsset, TexturedSlab } from './ChapterProps'
import {
  ObservationConsole,
  SlidingMemoryWall,
  WallReleaseLever,
} from '../gameplay/LevelMechanisms'
import { SealedDoor } from '../gameplay/PuzzleSystem'
import { DustMotes } from '../effects/DustMotes'
import { CHAPTER_CONFIGS, LEVEL7_PARTITIONS } from '../data/chapters'
import { isL7PathAligned } from '../gameplay/puzzleRules'
import type { Level7State } from '../gameplay/levelState'

export type Level07ObservationProps = {
  state: Level7State
  solved: boolean
}

function ControlMapDisplay({
  panelStates,
  mapConfirmed,
  position,
}: {
  panelStates: readonly [0 | 1, 0 | 1, 0 | 1]
  mapConfirmed: boolean
  position: [number, number, number]
}) {
  const tex = useMemo(() => {
    const cv = document.createElement('canvas')
    cv.width = 512
    cv.height = 288
    const ctx = cv.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#0c151c'
      ctx.fillRect(0, 0, 512, 288)
      ctx.strokeStyle = mapConfirmed ? '#52e0cf' : '#588296'
      ctx.lineWidth = 6
      ctx.strokeRect(8, 8, 496, 272)

      ctx.fillStyle = mapConfirmed ? '#8cf5ea' : '#bdd8e6'
      ctx.font = 'bold 20px monospace'
      ctx.fillText('OBSERVATION WING · PARTITION SCHEMATIC', 28, 38)

      // Room outline
      ctx.strokeStyle = '#3b5666'
      ctx.lineWidth = 3
      ctx.strokeRect(120, 62, 272, 186)

      // Panel A (-3.8, 0), B (3.8, 0), C (0, -3.8)
      const drawPanel = (cx: number, cy: number, horizontal: boolean, ok: boolean, id: string) => {
        ctx.strokeStyle = ok ? '#54e6d4' : '#e59b49'
        ctx.lineWidth = 8
        ctx.beginPath()
        if (horizontal) {
          ctx.moveTo(cx - 28, cy)
          ctx.lineTo(cx + 28, cy)
        } else {
          ctx.moveTo(cx, cy - 28)
          ctx.lineTo(cx, cy + 28)
        }
        ctx.stroke()
        ctx.fillStyle = ok ? '#a4fff4' : '#ffd296'
        ctx.font = 'bold 16px monospace'
        ctx.fillText(id, cx - 6, cy - 34)
      }

      drawPanel(196, 155, panelStates[0] === 1, panelStates[0] === 1, 'A')
      drawPanel(316, 155, panelStates[1] === 1, panelStates[1] === 1, 'B')
      drawPanel(256, 108, panelStates[2] === 0, panelStates[2] === 1, 'C')

      ctx.fillStyle = mapConfirmed ? '#54e6d4' : '#e59b49'
      ctx.font = 'bold 18px monospace'
      ctx.fillText(mapConfirmed ? 'ROUTE CONFIRMED · PROCEED NORTH' : 'ALIGN A / B / C TO OPEN ROUTE', 92, 268)
    }
    const t = new THREE.CanvasTexture(cv)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [panelStates[0], panelStates[1], panelStates[2], mapConfirmed])

  useEffect(() => () => tex.dispose(), [tex])

  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[3.4, 1.95, 0.14]} />
        <meshStandardMaterial color="#1f282f" roughness={0.45} metalness={0.62} />
      </mesh>
      <mesh position={[0, 0, 0.075]}>
        <planeGeometry args={[3.16, 1.76]} />
        <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.68} roughness={0.35} />
      </mesh>
    </group>
  )
}

function LayoutPlaque({
  index,
  title,
  position,
  active,
}: {
  index: 'I' | 'II' | 'III'
  title: string
  position: [number, number, number]
  active: boolean
}) {
  const tex = useMemo(() => {
    const cv = document.createElement('canvas')
    cv.width = 256
    cv.height = 192
    const ctx = cv.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#151d24'
      ctx.fillRect(0, 0, 256, 192)
      ctx.strokeStyle = active ? '#52e0cf' : '#c9904c'
      ctx.lineWidth = 6
      ctx.strokeRect(8, 8, 240, 176)
      ctx.fillStyle = active ? '#a4fff4' : '#f2ca8f'
      ctx.font = 'bold 28px monospace'
      ctx.fillText(`LAYOUT ${index}`, 46, 46)
      ctx.font = '18px monospace'
      ctx.fillStyle = '#b4c6cf'
      ctx.fillText(title, 34, 80)

      ctx.strokeStyle = active ? '#52e0cf' : '#85a4b2'
      ctx.lineWidth = 5
      ctx.strokeRect(64, 100, 128, 66)
      ctx.beginPath()
      if (index === 'I') {
        ctx.moveTo(96, 114); ctx.lineTo(96, 152)
        ctx.moveTo(160, 114); ctx.lineTo(160, 152)
      } else if (index === 'II') {
        ctx.moveTo(82, 133); ctx.lineTo(116, 133)
        ctx.moveTo(140, 133); ctx.lineTo(174, 133)
      } else {
        ctx.moveTo(82, 133); ctx.lineTo(116, 133)
        ctx.moveTo(140, 133); ctx.lineTo(174, 133)
        ctx.moveTo(128, 104); ctx.lineTo(128, 126)
      }
      ctx.stroke()
    }
    const t = new THREE.CanvasTexture(cv)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [index, title, active])

  useEffect(() => () => tex.dispose(), [tex])

  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[1.45, 1.08, 0.08]} />
        <meshStandardMaterial color="#253038" roughness={0.48} metalness={0.55} />
      </mesh>
      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[1.34, 0.98]} />
        <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.42} roughness={0.42} />
      </mesh>
    </group>
  )
}

export function Level07Observation({
  state,
  solved,
}: Level07ObservationProps) {
  const cfg = CHAPTER_CONFIGS[7]
  const releasesSynced = state.releasesSynced || (state.westReleased && state.eastReleased) || solved
  const pathAligned = isL7PathAligned(state.panelStates) || solved
  const mapConfirmed = state.mapConfirmed || solved
  const finalLockOpened = state.finalLockOpened || solved

  return (
    <>
      <color attach="background" args={[cfg.bgColor]} />
      <fog attach="fog" args={[cfg.fogColor, cfg.fogNear, cfg.fogFar]} />

      {/* Restrained observation-wing lighting */}
      <ambientLight intensity={0.30} color="#b4c4d0" />
      <hemisphereLight args={['#bfd0dc', '#222b32', 0.44]} />
      <directionalLight
        position={[-4.5, 9.0, 5.0]}
        intensity={0.82}
        color="#d2e0ea"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />

      {/* Zone pools: Atrium, West Exam, East Exam, North Control, South Gallery */}
      <pointLight position={[0, 5.1, 0]} intensity={13} distance={18} decay={2} color="#d4e4ee" />
      <pointLight position={[-7.2, 4.9, 0.2]} intensity={8.6} distance={13} decay={2} color="#c9dde8" />
      <pointLight position={[7.2, 4.9, 0.2]} intensity={8.6} distance={13} decay={2} color="#c9dde8" />
      <pointLight position={[0, 4.9, -6.8]} intensity={11} distance={15} decay={2} color="#c7e2e8" />
      <pointLight position={[0, 4.9, 6.8]} intensity={9.5} distance={14} decay={2} color="#cfd9df" />
      <pointLight position={[0, 3.0, -11.4]} intensity={solved ? 11 : 4.0} distance={10} decay={2} color={solved ? '#7fd6e6' : '#d8924c'} />

      {/* 22×20m tiled observation wing floor & exit extension */}
      <TexturedSlab texDir="floor_ceramic_tile" size={[21.8, 0.16, 19.8]} position={[0, -0.08, 0]} repeat={[9, 8]} colorTint="#c2ccd2" />
      <TexturedSlab texDir="floor_ceramic_tile" size={[3.8, 0.16, 4.4]} position={[0, -0.09, -11.4]} repeat={[2, 2]} />

      {/* Subtle zone border markings */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[3.45, 3.65, 48]} />
        <meshStandardMaterial color={pathAligned ? '#4cd8c8' : '#3a4e5a'} emissive={pathAligned ? '#2bbda9' : '#18252e'} emissiveIntensity={pathAligned ? 0.65 : 0.18} roughness={0.5} />
      </mesh>

      {/* Ceiling grid & zone fixtures */}
      {[-8.4, -5.0, -1.7, 1.7, 5.0, 8.4].map((x) => (
        [-7.2, -3.6, 0, 3.6, 7.2].map((z) => (
          <GLBAsset
            key={`l7-c-${x}-${z}`}
            label="ceiling panel"
            file="environment/ceiling-panel-module.glb"
            position={[x, 5.4, z]}
            castShadow={false}
            receiveShadow={false}
          />
        ))
      ))}
      {[
        [0, 5.38, 0],
        [-7.2, 5.38, 0.5],
        [7.2, 5.38, 0.5],
        [0, 5.38, -6.6],
        [-4.2, 5.38, 6.8],
        [4.2, 5.38, 6.8],
      ].map((pos, idx) => (
        <GLBAsset
          key={`l7-lt-${idx}`}
          label="ceiling light"
          file="environment/ceiling-light-fluorescent.glb"
          position={pos as [number, number, number]}
          castShadow={false}
        />
      ))}

      {/* Outer perimeter walls matching X: -10.5..10.5, Z: -9.5..9.5 */}
      <TexturedSlab texDir="ward_wall_plaster" size={[21.4, 5.4, 0.32]} position={[0, 2.7, 9.66]} repeat={[8, 2]} colorTint="#b8c2c8" />
      <TexturedSlab texDir="ward_wall_plaster" size={[0.32, 5.4, 19.4]} position={[-10.66, 2.7, 0]} repeat={[7, 2]} colorTint="#b8c2c8" />
      <TexturedSlab texDir="ward_wall_plaster" size={[0.32, 5.4, 19.4]} position={[10.66, 2.7, 0]} repeat={[7, 2]} colorTint="#b8c2c8" />
      <TexturedSlab texDir="ward_wall_plaster" size={[9.3, 5.4, 0.32]} position={[-6.0, 2.7, -9.66]} repeat={[3.5, 2]} colorTint="#b8c2c8" />
      <TexturedSlab texDir="ward_wall_plaster" size={[9.3, 5.4, 0.32]} position={[6.0, 2.7, -9.66]} repeat={[3.5, 2]} colorTint="#b8c2c8" />
      <TexturedSlab texDir="ward_wall_plaster" size={[3.2, 1.8, 0.32]} position={[0, 4.5, -9.66]} repeat={[1.2, 0.6]} colorTint="#b8c2c8" />
      <GLBAsset label="north door frame" file="environment/wall-door-frame.glb" position={[0, 0, -9.48]} />

      {/* Exit corridor alcove beyond the sealed door */}
      <GLBAsset label="exit left" file="environment/wall-modular-4m.glb" position={[-1.9, 0, -11.4]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="exit right" file="environment/wall-modular-4m.glb" position={[1.9, 0, -11.4]} rotation={[0, -Math.PI / 2, 0]} />
      <GLBAsset label="exit end" file="environment/wall-modular-4m.glb" position={[0, 0, -13.2]} />

      {/* Fixed interior divider walls matching CHAPTER_CONFIGS[7].colliders verbatim */}
      <TexturedSlab texDir="ward_wall_wainscot" size={[2.0, 3.4, 0.36]} position={[-9.5, 1.7, 3.8]} repeat={[1, 1.2]} colorTint="#b4c0c7" />
      <TexturedSlab texDir="ward_wall_wainscot" size={[2.4, 3.4, 0.36]} position={[-5.0, 1.7, 3.8]} repeat={[1, 1.2]} colorTint="#b4c0c7" />
      <TexturedSlab texDir="ward_wall_wainscot" size={[2.4, 3.4, 0.36]} position={[5.0, 1.7, 3.8]} repeat={[1, 1.2]} colorTint="#b4c0c7" />
      <TexturedSlab texDir="ward_wall_wainscot" size={[2.0, 3.4, 0.36]} position={[9.5, 1.7, 3.8]} repeat={[1, 1.2]} colorTint="#b4c0c7" />
      <TexturedSlab texDir="ward_wall_wainscot" size={[6.7, 3.4, 0.36]} position={[-7.15, 1.7, -3.8]} repeat={[3, 1.2]} colorTint="#b4c0c7" />
      <TexturedSlab texDir="ward_wall_wainscot" size={[6.7, 3.4, 0.36]} position={[7.15, 1.7, -3.8]} repeat={[3, 1.2]} colorTint="#b4c0c7" />

      {/* Frosted glass observation strip framing the South Gallery */}
      <mesh position={[-5.0, 4.1, 3.8]}>
        <boxGeometry args={[2.35, 1.35, 0.06]} />
        <meshStandardMaterial color="#8eb2bd" transparent opacity={0.22} roughness={0.14} metalness={0.18} />
      </mesh>
      <mesh position={[5.0, 4.1, 3.8]}>
        <boxGeometry args={[2.35, 1.35, 0.06]} />
        <meshStandardMaterial color="#8eb2bd" transparent opacity={0.22} roughness={0.14} metalness={0.18} />
      </mesh>

      {/* --- 3 Dynamic SlidingMemoryWall Partitions (exact match to LEVEL7_PARTITIONS) --- */}
      {LEVEL7_PARTITIONS.map((panel, idx) => {
        const panelState = state.panelStates[idx] ?? panel.initialState
        return (
          <SlidingMemoryWall
            key={panel.id}
            position={[panel.x, 0, panel.z]}
            orientation={panelState}
            locked={!releasesSynced}
            length={panel.length}
            height={panel.height}
            thickness={panel.thickness}
            closedAxis={panel.closedAxis}
            label={`PANEL ${panel.id}`}
          />
        )
      })}

      {/* --- Central Atrium --- */}
      <ObservationConsole position={[0, 0, 0]} label="PARTITION CONSOLE" />

      {/* --- West Exam Room ([-7.2, 0, 1.5] lane, release at [-8.8, 0, 1.5]) --- */}
      <GLBAsset label="west exam bed" file="furniture/adjustable-hospital-bed.glb" position={[-8.8, 0, -1.6]} rotation={[0, Math.PI / 2, 0]} scale={0.95} />
      <GLBAsset label="west exam monitor" file="furniture/hospital-patient-monitor.glb" position={[-7.5, 0, -1.0]} rotation={[0, -Math.PI / 2, 0]} scale={0.55} />
      <GLBAsset label="west exam curtain" file="medical/curtain-rail-set.glb" position={[-9.95, 0.12, -1.6]} rotation={[0, Math.PI / 2, 0]} ground={false} />
      <GLBAsset label="west exam desk" file="archive/archive-desk.glb" position={[-6.8, 0, -2.9]} />
      <GLBAsset label="west exam chair" file="archive/office-chair.glb" position={[-6.8, 0, -2.0]} rotation={[0, 0.25, 0]} />
      <GLBAsset label="west exam cabinet" file="furniture/storage-cabinet.glb" position={[-9.95, 0, 2.8]} rotation={[0, Math.PI / 2, 0]} ground />
      <mesh position={[-8.8, 0.59, 1.5]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 1.18, 0.28]} />
        <meshStandardMaterial color="#27333a" roughness={0.44} metalness={0.62} />
      </mesh>
      <WallReleaseLever
        position={[-8.8, 1.18, 1.5]}
        rotation={[0, Math.PI / 2, 0]}
        active={state.westReleased || releasesSynced}
        label="WEST RELEASE (A)"
      />

      {/* --- East Exam Room ([7.2, 0, 1.5] lane, release at [8.8, 0, 1.5]) --- */}
      <GLBAsset label="east exam table" file="archive/archive-desk.glb" position={[8.2, 0, -2.4]} />
      <GLBAsset label="east exam lamp" file="archive/desk-lamp.glb" position={[8.75, 0.77, -2.4]} rotation={[0, -1.0, 0]} />
      <GLBAsset label="east exam crt" file="archive/crt-monitor.glb" position={[7.65, 0.77, -2.45]} rotation={[0, -0.5, 0]} />
      <GLBAsset label="east exam tray" file="medical/medical-tray.glb" position={[8.2, 0.77, -2.25]} scale={0.78} />
      <GLBAsset label="east exam stethoscope" file="medical/stethoscope.glb" position={[8.42, 0.77, -2.55]} rotation={[0, 0.65, 0]} />
      <GLBAsset label="east exam storage" file="furniture/storage-cabinet.glb" position={[9.95, 0, 2.8]} rotation={[0, -Math.PI / 2, 0]} ground />
      <GLBAsset label="east exam chair" file="archive/office-chair.glb" position={[6.9, 0, -1.9]} rotation={[0, -0.5, 0]} />
      <mesh position={[8.8, 0.59, 1.5]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 1.18, 0.28]} />
        <meshStandardMaterial color="#27333a" roughness={0.44} metalness={0.62} />
      </mesh>
      <WallReleaseLever
        position={[8.8, 1.18, 1.5]}
        rotation={[0, -Math.PI / 2, 0]}
        active={state.eastReleased || releasesSynced}
        label="EAST RELEASE (B)"
      />

      {/* --- North Control Room --- */}
      <ControlMapDisplay
        panelStates={state.panelStates}
        mapConfirmed={mapConfirmed}
        position={[-4.6, 2.6, -9.42]}
      />
      <LayoutPlaque index="I" title="INITIAL LOCK" position={[3.4, 2.3, -9.42]} active={false} />
      <LayoutPlaque index="II" title="WINGS OPEN" position={[5.2, 2.3, -9.42]} active={state.panelStates[0] === 1 && state.panelStates[1] === 1} />
      <LayoutPlaque index="III" title="PATH ALIGNED" position={[7.0, 2.3, -9.42]} active={pathAligned} />

      <GLBAsset label="north electrical panel" file="environment/electrical-panel.glb" position={[-9.95, 1.45, -6.5]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="north control desk" file="archive/archive-desk.glb" position={[4.6, 0, -7.8]} />
      <GLBAsset label="north control crt" file="archive/crt-monitor.glb" position={[4.25, 0.77, -7.82]} rotation={[0, -0.25, 0]} />
      <GLBAsset label="north control tape" file="archive/tape-recorder.glb" position={[4.95, 0.77, -7.75]} playClip={mapConfirmed ? 'Spin' : undefined} />
      <GLBAsset label="north chair 1" file="archive/office-chair.glb" position={[4.0, 0, -6.9]} rotation={[0, 0.15, 0]} />
      <GLBAsset label="north chair 2" file="archive/office-chair.glb" position={[5.2, 0, -6.9]} rotation={[0, -0.18, 0]} />
      <GLBAsset label="north plant w" file="waiting/indoor-plant.glb" position={[-9.4, 0, -8.3]} />
      <GLBAsset label="north plant e" file="waiting/indoor-plant.glb" position={[9.4, 0, -8.3]} />

      {/* Map confirmation pedestal matching l7-map-console [0, -6.2] */}
      <group position={[0, 0, -6.2]}>
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.52, 1.12, 0.52]} />
          <meshStandardMaterial color="#27333a" roughness={0.42} metalness={0.62} />
        </mesh>
        <mesh position={[0, 1.16, 0]}>
          <boxGeometry args={[0.42, 0.08, 0.42]} />
          <meshStandardMaterial
            color={mapConfirmed ? '#52e0cf' : pathAligned ? '#f0ba64' : '#3a4a54'}
            emissive={mapConfirmed ? '#2ec9b7' : pathAligned ? '#d48d32' : '#18242b'}
            emissiveIntensity={mapConfirmed ? 1.5 : pathAligned ? 1.0 : 0.25}
            roughness={0.3}
          />
        </mesh>
      </group>
      <DiegeticLabel text="MAP" position={[0, 1.68, -6.2]} active={mapConfirmed} />

      {/* Final lock lever matching l7-final-lock [0, -8.1] */}
      <mesh position={[0, 0.61, -8.1]} castShadow receiveShadow>
        <boxGeometry args={[0.3, 1.22, 0.3]} />
        <meshStandardMaterial color="#27333a" roughness={0.44} metalness={0.62} />
      </mesh>
      <WallReleaseLever
        position={[0, 1.22, -8.1]}
        rotation={[0, 0, 0]}
        active={finalLockOpened}
        label="FINAL LOCK"
      />

      {/* --- South Gallery --- */}
      <GLBAsset label="south chairs w" file="furniture/hospital-waiting-room-chairs.glb" position={[-5.5, 0, 8.4]} rotation={[0, Math.PI, 0]} scale={1.1} ground />
      <GLBAsset label="south chairs e" file="furniture/hospital-waiting-room-chairs.glb" position={[5.5, 0, 8.4]} rotation={[0, Math.PI, 0]} scale={1.1} ground />
      <GLBAsset label="south cab 1" file="archive/filing-cabinet.glb" position={[-9.8, 0, 7.2]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="south cab 2" file="archive/filing-cabinet.glb" position={[-9.8, 0, 6.2]} rotation={[0, Math.PI / 2, 0]} />
      <GLBAsset label="south wall clock" file="medical/wall-clock.glb" position={[0, 3.65, 9.4]} rotation={[0, Math.PI, 0]} playClip="Tick" />
      <GLBAsset label="south terminal desk" file="archive/archive-desk.glb" position={[8.2, 0, 7.2]} />
      <GLBAsset label="south terminal pc" file="archive/old-computer.glb" position={[7.85, 0.77, 7.2]} />
      <GLBAsset label="south terminal crt" file="archive/crt-monitor.glb" position={[8.55, 0.77, 7.2]} rotation={[0, -0.35, 0]} />
      <GLBAsset label="south terminal lamp" file="archive/desk-lamp.glb" position={[8.85, 0.77, 7.0]} rotation={[0, -1.2, 0]} />

      <GLBAsset label="exit safety sign" file="medical/fire-safety-sign.glb" position={[0, 3.88, -9.35]} />
      <DustMotes count={160} area={[19.5, 4.8, 17.5]} color="#cbdbe6" opacity={0.20} />

      <SealedDoor position={[0, 0, -9.35]} solved={solved} />
    </>
  )
}
