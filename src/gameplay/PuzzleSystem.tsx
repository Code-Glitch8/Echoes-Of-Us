import { Component, Suspense, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { useAnimations, useGLTF, useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { assetUrl } from '../wardData'

class PzBoundary extends Component<{ label: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(err: Error) { console.error(`[Echoes of Us] Puzzle asset error (${this.props.label}):`, err) }
  render() { return this.state.failed ? null : this.props.children }
}

function PressurePlateInner({ position, pressed }: { position: [number, number, number]; pressed: boolean }) {
  const group = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(assetUrl('models/puzzle/pressure-plate.glb'))
  const model = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((n) => {
      if ((n as THREE.Mesh).isMesh) {
        const m = n as THREE.Mesh
        m.castShadow = true
        m.receiveShadow = true
        if (m.name.includes('Plate_LED') || (n.parent && n.parent.name.includes('Plate_LED'))) {
          m.material = (m.material as THREE.MeshStandardMaterial).clone()
          m.userData.isPlateLed = true
        }
      }
    })
    return clone
  }, [scene])
  const { actions } = useAnimations(animations, group)
  const wasPressed = useRef<boolean | null>(null)

  useEffect(() => {
    if (wasPressed.current === pressed) return
    wasPressed.current = pressed
    const next = pressed ? actions.Depress : actions.Release
    const prev = pressed ? actions.Release : actions.Depress
    if (prev) prev.fadeOut(0.12)
    if (next) {
      next.reset().setLoop(THREE.LoopOnce, 1)
      next.clampWhenFinished = true
      next.fadeIn(0.08).play()
    }
    model.traverse((n) => {
      const m = n as THREE.Mesh
      if (m.isMesh && m.userData.isPlateLed) {
        const mat = m.material as THREE.MeshStandardMaterial
        mat.color.set(pressed ? '#96f2e8' : '#55818a')
        mat.emissive.set(pressed ? '#4adbd1' : '#225c66')
        mat.emissiveIntensity = pressed ? 2.0 : 0.55
      }
    })
  }, [pressed, actions, model])

  return (
    <group ref={group} position={position}>
      <primitive object={model} />
    </group>
  )
}

export function PressurePlate({ position, pressed }: { position: [number, number, number]; pressed: boolean }) {
  return (
    <PzBoundary label="pressure plate">
      <Suspense fallback={null}>
        <PressurePlateInner position={position} pressed={pressed} />
      </Suspense>
    </PzBoundary>
  )
}

function HoldSwitchInner({ position, rotation = [0, 0, 0], active }: { position: [number, number, number]; rotation?: [number, number, number]; active: boolean }) {
  const group = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(assetUrl('models/puzzle/hold-switch.glb'))
  const model = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((n) => {
      if (!(n as THREE.Mesh).isMesh) return
      const m = n as THREE.Mesh
      m.castShadow = true
      m.receiveShadow = true
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      const cloned = mats.map((orig) => {
        const mc = orig.clone() as THREE.MeshStandardMaterial
        if (mc.name === 'pz_halo_led') mc.userData.isLed = true
        return mc
      })
      m.material = cloned.length === 1 ? cloned[0] : cloned
    })
    return clone
  }, [scene])
  const { actions } = useAnimations(animations, group)

  useEffect(() => {
    const act = active ? actions.Activate : actions.Idle
    if (act) {
      act.reset().setLoop(THREE.LoopOnce, 1)
      act.clampWhenFinished = true
      act.fadeIn(0.1).play()
    }
    model.traverse((n) => {
      const m = n as THREE.Mesh
      if (!m.isMesh) return
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      for (const raw of mats) {
        const mat = raw as THREE.MeshStandardMaterial
        if (mat.userData.isLed) {
          mat.color.set(active ? '#8af0e4' : '#e09346')
          mat.emissive.set(active ? '#45d6c8' : '#d17822')
          mat.emissiveIntensity = active ? 2.1 : 1.0
        }
      }
    })
  }, [active, actions, model])

  return (
    <group ref={group} position={position} rotation={rotation}>
      <primitive object={model} />
    </group>
  )
}

export function HoldSwitch({ position, rotation, active }: { position: [number, number, number]; rotation?: [number, number, number]; active: boolean }) {
  return (
    <PzBoundary label="hold switch">
      <Suspense fallback={null}>
        <HoldSwitchInner position={position} rotation={rotation} active={active} />
      </Suspense>
    </PzBoundary>
  )
}

function MemoryAnchorInner({ position, active, warm = false }: { position: [number, number, number]; active: boolean; warm?: boolean }) {
  const { scene } = useGLTF(assetUrl('models/puzzle/memory-anchor.glb'))
  const glowRef = useRef<THREE.PointLight>(null)
  const model = useMemo(() => {
    const c = scene.clone(true)
    c.traverse((n) => {
      if (!(n as THREE.Mesh).isMesh) return
      const m = n as THREE.Mesh
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      const cloned = mats.map((o) => {
        const mc = o.clone() as THREE.MeshStandardMaterial
        if (mc.name === 'pz_memory_ring') mc.userData.isRing = true
        return mc
      })
      m.material = cloned.length === 1 ? cloned[0] : cloned
    })
    return c
  }, [scene])

  useEffect(() => {
    model.traverse((n) => {
      const m = n as THREE.Mesh
      if (!m.isMesh) return
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      for (const raw of mats) {
        const mat = raw as THREE.MeshStandardMaterial
        if (mat.userData.isRing) {
          mat.color.set(active ? (warm ? '#ffe1ab' : '#96f2e8') : (warm ? '#a8926d' : '#58828e'))
          mat.emissive.set(active ? (warm ? '#ffbe68' : '#4adbd1') : (warm ? '#80643a' : '#2a5a68'))
          mat.emissiveIntensity = active ? 2.2 : 0.7
        }
      }
    })
  }, [active, warm, model])

  useFrame(({ clock }) => {
    if (!glowRef.current) return
    const pulse = 0.88 + 0.12 * Math.sin(clock.getElapsedTime() * 2.4)
    glowRef.current.intensity = (active ? 5.2 : 1.8) * pulse
  })

  return (
    <group position={position}>
      <primitive object={model} />
      <pointLight ref={glowRef} position={[0, 0.4, 0]} distance={4.5} decay={2} color={warm ? '#ffd38e' : '#7ae0ea'} />
    </group>
  )
}

export function MemoryAnchor({ position, active, warm }: { position: [number, number, number]; active: boolean; warm?: boolean }) {
  return (
    <PzBoundary label="memory anchor">
      <Suspense fallback={null}>
        <MemoryAnchorInner position={position} active={active} warm={warm} />
      </Suspense>
    </PzBoundary>
  )
}

function SealedDoorInner({ position, solved }: { position: [number, number, number]; solved: boolean }) {
  const group = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(assetUrl('models/puzzle/sealed-door.glb'))
  const model = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((n) => {
      if ((n as THREE.Mesh).isMesh) {
        const m = n as THREE.Mesh
        m.castShadow = true
        m.receiveShadow = true
        if (m.name.includes('Door_Status_LED') || (n.parent && n.parent.name.includes('Door_Status_LED'))) {
          m.material = (m.material as THREE.MeshStandardMaterial).clone()
          m.userData.isDoorLed = true
        }
      }
    })
    return clone
  }, [scene])
  const { actions } = useAnimations(animations, group)
  const prevSolved = useRef<boolean | null>(null)

  useEffect(() => {
    if (prevSolved.current === solved) return
    prevSolved.current = solved
    if (solved && actions.Open) {
      actions.Closed?.stop()
      actions.Close?.stop()
      actions.Open.reset().setLoop(THREE.LoopOnce, 1)
      actions.Open.clampWhenFinished = true
      actions.Open.play()
    } else if (!solved && actions.Closed) {
      actions.Open?.stop()
      actions.Closed.reset().play()
    }
    model.traverse((n) => {
      const m = n as THREE.Mesh
      if (m.isMesh && m.userData.isDoorLed) {
        const mat = m.material as THREE.MeshStandardMaterial
        mat.color.set(solved ? '#89f0e2' : '#df8f44')
        mat.emissive.set(solved ? '#47d9cc' : '#d9792a')
        mat.emissiveIntensity = solved ? 1.9 : 1.3
      }
    })
  }, [solved, actions, model])

  return (
    <group ref={group} position={position}>
      <primitive object={model} />
    </group>
  )
}

export function SealedDoor({ position, solved }: { position: [number, number, number]; solved: boolean }) {
  return (
    <PzBoundary label="sealed door">
      <Suspense fallback={null}>
        <SealedDoorInner position={position} solved={solved} />
      </Suspense>
    </PzBoundary>
  )
}

function DoorControlPanelInner({ position, rotation = [0, 0, 0], solved }: { position: [number, number, number]; rotation?: [number, number, number]; solved: boolean }) {
  const group = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(assetUrl('models/puzzle/door-control-panel.glb'))
  const lockedTex = useTexture(assetUrl('textures/screens/control_screen_locked.png'))
  const unlockedTex = useTexture(assetUrl('textures/screens/control_screen_unlocked.png'))

  useEffect(() => {
    lockedTex.flipY = false
    unlockedTex.flipY = false
    lockedTex.colorSpace = THREE.SRGBColorSpace
    unlockedTex.colorSpace = THREE.SRGBColorSpace
  }, [lockedTex, unlockedTex])

  const model = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((n) => {
      if (!(n as THREE.Mesh).isMesh) return
      const m = n as THREE.Mesh
      m.castShadow = true
      m.receiveShadow = true
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      const cloned = mats.map((orig) => {
        const mc = orig.clone() as THREE.MeshStandardMaterial
        if (mc.name === 'cp_led_indicator') mc.userData.role = 'led'
        if (mc.name === 'cp_screen_locked') mc.userData.role = 'screen'
        return mc
      })
      m.material = cloned.length === 1 ? cloned[0] : cloned
    })
    return clone
  }, [scene])

  const { actions } = useAnimations(animations, group)

  useEffect(() => {
    if (solved && actions.Unlock) {
      actions.Locked?.stop()
      actions.Unlock.reset().setLoop(THREE.LoopOnce, 1)
      actions.Unlock.clampWhenFinished = true
      actions.Unlock.play()
    } else if (!solved && actions.Locked) {
      actions.Unlock?.stop()
      actions.Locked.reset().play()
    }
    model.traverse((n) => {
      const m = n as THREE.Mesh
      if (!m.isMesh) return
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      for (const raw of mats) {
        const mat = raw as THREE.MeshStandardMaterial
        if (mat.userData.role === 'led') {
          mat.color.set(solved ? '#86f0e3' : '#e59546')
          mat.emissive.set(solved ? '#46dacd' : '#d97626')
          mat.emissiveIntensity = solved ? 1.9 : 1.35
        }
        if (mat.userData.role === 'screen') {
          const t = solved ? unlockedTex : lockedTex
          mat.map = t
          mat.emissiveMap = t
          mat.emissive.set('#ffffff')
          mat.emissiveIntensity = 0.72
          mat.needsUpdate = true
        }
      }
    })
  }, [solved, actions, model, lockedTex, unlockedTex])

  return (
    <group ref={group} position={position} rotation={rotation}>
      <primitive object={model} />
    </group>
  )
}

export function DoorControlPanel({ position, rotation, solved }: { position: [number, number, number]; rotation?: [number, number, number]; solved: boolean }) {
  return (
    <PzBoundary label="door control panel">
      <Suspense fallback={null}>
        <DoorControlPanelInner position={position} rotation={rotation} solved={solved} />
      </Suspense>
    </PzBoundary>
  )
}

useGLTF.preload(assetUrl('models/puzzle/pressure-plate.glb'))
useGLTF.preload(assetUrl('models/puzzle/sealed-door.glb'))
useGLTF.preload(assetUrl('models/puzzle/door-control-panel.glb'))
useGLTF.preload(assetUrl('models/puzzle/hold-switch.glb'))
useGLTF.preload(assetUrl('models/puzzle/memory-anchor.glb'))

// --- Cached procedural PBR textures for tactile puzzle components ---

const _texCache = new Map<string, THREE.CanvasTexture>()

function getCrateSurfaceTexture(baseHex: string, label?: string): THREE.CanvasTexture {
  const key = `crate|${baseHex}|${label ?? ''}`
  const existing = _texCache.get(key)
  if (existing) return existing

  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, 256, 256)

  // Subtle composite grain & scuffs
  for (let i = 0; i < 620; i++) {
    const x = (i * 73) % 256
    const y = (i * 137) % 256
    const a = (i % 7) * 0.008 + 0.015
    ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.4})`
    ctx.fillRect(x, y, 2 + (i % 5), 1 + (i % 2))
  }

  // Horizontal brushed panel ribbing
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'
  ctx.lineWidth = 2
  for (let y = 52; y < 220; y += 38) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(256, y)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'
    ctx.beginPath()
    ctx.moveTo(0, y + 2)
    ctx.lineTo(256, y + 2)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(0,0,0,0.16)'
  }

  // Institutional identification stripe
  ctx.fillStyle = 'rgba(218, 224, 220, 0.84)'
  ctx.fillRect(16, 108, 224, 40)
  ctx.fillStyle = '#c8873c'
  ctx.fillRect(16, 108, 26, 40)

  if (label) {
    ctx.fillStyle = '#1b2226'
    ctx.font = 'bold 20px monospace'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.fillText(label.toUpperCase().slice(0, 12), 138, 129)
  } else {
    ctx.fillStyle = '#1b2226'
    ctx.font = 'bold 18px monospace'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.fillText('WARD SUPPLY', 138, 129)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  _texCache.set(key, tex)
  return tex
}

function getCrateRoughnessTexture(): THREE.CanvasTexture {
  const key = 'crate_rough'
  const existing = _texCache.get(key)
  if (existing) return existing

  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#b4b4b4'
  ctx.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 420; i++) {
    const x = (i * 41) % 128
    const y = (i * 89) % 128
    const shade = 150 + ((i * 19) % 70)
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`
    ctx.fillRect(x, y, 2 + (i % 4), 2)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  _texCache.set(key, tex)
  return tex
}

function getTargetLabelTexture(label: string, active: boolean): THREE.CanvasTexture {
  const key = `slot|${label}|${active ? 1 : 0}`
  const existing = _texCache.get(key)
  if (existing) return existing

  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, 256, 256)

  ctx.fillStyle = active ? 'rgba(66, 214, 198, 0.14)' : 'rgba(218, 162, 86, 0.08)'
  ctx.fillRect(10, 10, 236, 236)

  // Subtle diagonal hatch border
  ctx.strokeStyle = active ? 'rgba(116, 240, 224, 0.85)' : 'rgba(222, 168, 92, 0.72)'
  ctx.lineWidth = 6
  ctx.setLineDash([22, 12])
  ctx.strokeRect(18, 18, 220, 220)
  ctx.setLineDash([])

  // Inner crosshair reticle
  ctx.strokeStyle = active ? 'rgba(116, 240, 224, 0.48)' : 'rgba(222, 168, 92, 0.34)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(128, 60); ctx.lineTo(128, 94)
  ctx.moveTo(128, 162); ctx.lineTo(128, 196)
  ctx.moveTo(60, 128); ctx.lineTo(94, 128)
  ctx.moveTo(162, 128); ctx.lineTo(196, 128)
  ctx.stroke()

  if (label) {
    ctx.fillStyle = active ? 'rgba(176, 255, 246, 0.92)' : 'rgba(240, 206, 152, 0.82)'
    ctx.font = 'bold 28px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label.toUpperCase().slice(0, 10), 128, 128)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  _texCache.set(key, tex)
  return tex
}

function getShadowTexture(): THREE.CanvasTexture {
  const key = 'soft_shadow'
  const existing = _texCache.get(key)
  if (existing) return existing

  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62)
  grad.addColorStop(0, 'rgba(0,0,0,0.62)')
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)

  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  _texCache.set(key, tex)
  return tex
}

function getKeypadScreenTexture(unlocked: boolean): THREE.CanvasTexture {
  const key = `kp_screen|${unlocked ? 1 : 0}`
  const existing = _texCache.get(key)
  if (existing) return existing

  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 96
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = unlocked ? '#08241d' : '#24180b'
  ctx.fillRect(0, 0, 256, 96)
  ctx.strokeStyle = unlocked ? '#48e0b6' : '#e09d48'
  ctx.lineWidth = 4
  ctx.strokeRect(4, 4, 248, 88)
  ctx.fillStyle = unlocked ? '#7fffe0' : '#ffd08a'
  ctx.font = 'bold 34px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(unlocked ? 'UNLOCKED' : 'LOCKED', 128, 42)
  ctx.font = '16px monospace'
  ctx.fillStyle = unlocked ? 'rgba(127,255,224,0.72)' : 'rgba(255,208,138,0.68)'
  ctx.fillText(unlocked ? 'ACCESS OK' : 'ENTER CODE', 128, 72)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  _texCache.set(key, tex)
  return tex
}

// --- TargetSlot ---

export type TargetSlotProps = {
  position: [number, number, number]
  size: number
  radius?: number
  active?: boolean
  label?: string
}

export function TargetSlot({ position, size, radius, active = false, label = '' }: TargetSlotProps) {
  const pulseRef = useRef<THREE.MeshStandardMaterial>(null)
  const lightRef = useRef<THREE.PointLight>(null)
  const span = Math.max(size + 0.14, (radius ?? 0) * 1.65)
  const frameT = 0.045
  const frameH = 0.016
  const cornerLen = span * 0.24
  const half = span * 0.5
  const decalTex = useMemo(() => getTargetLabelTexture(label, active), [label, active])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    const pulse = active ? 0.88 + 0.12 * Math.sin(t * 2.1) : 0.45 + 0.25 * Math.sin(t * 1.6)
    if (pulseRef.current) {
      pulseRef.current.emissiveIntensity = (active ? 1.55 : 0.65) * pulse
    }
    if (lightRef.current) {
      lightRef.current.intensity = (active ? 2.4 : 0.55) * pulse
    }
  })

  const color = active ? '#49d8ca' : '#c98e46'
  const corners: [number, number, number, number][] = [
    [-half, -half, 1, 1],
    [half, -half, -1, 1],
    [-half, half, 1, -1],
    [half, half, -1, -1],
  ]

  return (
    <group position={position}>
      {/* Floor decal plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]} receiveShadow>
        <planeGeometry args={[span, span]} />
        <meshStandardMaterial
          map={decalTex}
          transparent
          opacity={active ? 0.92 : 0.72}
          roughness={0.85}
          metalness={0.05}
          depthWrite={false}
        />
      </mesh>
      {/* Low-profile bevelled perimeter strips */}
      {[
        [0, -half, span, frameT],
        [0, half, span, frameT],
        [-half, 0, frameT, span],
        [half, 0, frameT, span],
      ].map(([cx, cz, w, d], i) => (
        <mesh key={i} position={[cx, frameH * 0.5, cz]} receiveShadow>
          <boxGeometry args={[w, frameH, d]} />
          <meshStandardMaterial
            ref={i === 0 ? pulseRef : undefined}
            color={color}
            emissive={color}
            emissiveIntensity={active ? 1.45 : 0.5}
            roughness={0.38}
            metalness={0.55}
          />
        </mesh>
      ))}
      {/* Reinforced corner brackets */}
      {corners.map(([cx, cz, sx, sz], i) => (
        <group key={i} position={[cx, frameH + 0.004, cz]}>
          <mesh position={[sx * cornerLen * 0.5, 0, 0]}>
            <boxGeometry args={[cornerLen, 0.012, frameT * 1.4]} />
            <meshStandardMaterial color={active ? '#8df4e8' : '#7b6346'} emissive={color} emissiveIntensity={active ? 0.9 : 0.25} roughness={0.35} metalness={0.7} />
          </mesh>
          <mesh position={[0, 0, sz * cornerLen * 0.5]}>
            <boxGeometry args={[frameT * 1.4, 0.012, cornerLen]} />
            <meshStandardMaterial color={active ? '#8df4e8' : '#7b6346'} emissive={color} emissiveIntensity={active ? 0.9 : 0.25} roughness={0.35} metalness={0.7} />
          </mesh>
        </group>
      ))}
      <pointLight
        ref={lightRef}
        position={[0, 0.28, 0]}
        color={active ? '#64e8db' : '#e0a558'}
        distance={2.8}
        decay={2}
        intensity={active ? 2.2 : 0.5}
      />
    </group>
  )
}

// --- DraggableCrate ---

export type DraggableCrateProps = {
  position: [number, number, number]
  size: number
  height: number
  color?: string
  carried?: boolean
  slotted?: boolean
  label?: string
  targetPosition?: [number, number, number]
  targetRadius?: number
}

export function DraggableCrate({
  position,
  size,
  height,
  color = '#485b66',
  carried = false,
  slotted = false,
  label,
  targetPosition,
  targetRadius,
}: DraggableCrateProps) {
  const bodyRef = useRef<THREE.Group>(null)
  const shadowRef = useRef<THREE.Mesh>(null)
  const liftY = useRef(0)

  const faceTex = useMemo(() => getCrateSurfaceTexture(color, label), [color, label])
  const roughTex = useMemo(() => getCrateRoughnessTexture(), [])
  const shadowTex = useMemo(() => getShadowTexture(), [])

  const frameThick = Math.max(0.032, size * 0.055)
  const coreW = size - frameThick * 0.4
  const coreH = height - frameThick * 0.4
  const half = size * 0.5
  const hHalf = height * 0.5

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const targetLift = carried ? 0.16 : 0
    liftY.current = THREE.MathUtils.lerp(liftY.current, targetLift, 1 - Math.exp(-14 * dt))
    if (bodyRef.current) {
      const sway = carried ? Math.sin(clock.getElapsedTime() * 4.2) * 0.012 : 0
      bodyRef.current.position.y = liftY.current + (carried ? Math.sin(clock.getElapsedTime() * 3.1) * 0.014 : 0)
      bodyRef.current.rotation.z = sway
      bodyRef.current.rotation.x = carried ? 0.035 : 0
    }
    if (shadowRef.current) {
      const s = 1.0 + liftY.current * 0.85
      shadowRef.current.scale.set(s, s, 1)
      const mat = shadowRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = Math.max(0.28, 0.65 - liftY.current * 1.4)
    }
  })

  const statusColor = slotted ? '#52e0cf' : carried ? '#92daf0' : '#c98e46'
  const statusEmissive = slotted ? '#2fc9b8' : carried ? '#4ca8cf' : '#6b471c'
  const steelMat = (
    <meshStandardMaterial color="#272f36" metalness={0.74} roughness={0.38} />
  )

  return (
    <>
      {targetPosition && (
        <TargetSlot
          position={targetPosition}
          size={size}
          radius={targetRadius}
          active={slotted}
          label={label ? `${label}` : 'SLOT'}
        />
      )}
      <group position={position}>
        {/* Grounded contact shadow */}
        <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
          <planeGeometry args={[size * 1.38, size * 1.38]} />
          <meshBasicMaterial map={shadowTex} transparent opacity={0.62} depthWrite={false} />
        </mesh>

        <group ref={bodyRef}>
          {/* Main painted institutional crate body */}
          <mesh position={[0, hHalf, 0]} castShadow receiveShadow>
            <boxGeometry args={[coreW, coreH, coreW]} />
            <meshStandardMaterial
              map={faceTex}
              roughnessMap={roughTex}
              roughness={0.66}
              metalness={0.18}
            />
          </mesh>

          {/* Top lid recess trim + subtle status indicator strip */}
          <mesh position={[0, height - 0.008, 0]} castShadow receiveShadow>
            <boxGeometry args={[size * 0.82, 0.024, size * 0.82]} />
            <meshStandardMaterial color="#344049" roughness={0.55} metalness={0.42} />
          </mesh>
          <mesh position={[0, height + 0.006, 0]}>
            <boxGeometry args={[size * 0.48, 0.014, 0.042]} />
            <meshStandardMaterial
              color={statusColor}
              emissive={statusEmissive}
              emissiveIntensity={slotted ? 1.85 : carried ? 1.35 : 0.45}
              roughness={0.3}
              metalness={0.2}
            />
          </mesh>

          {/* 4 vertical reinforced steel corner pillars */}
          {[
            [-half + frameThick * 0.3, -half + frameThick * 0.3],
            [half - frameThick * 0.3, -half + frameThick * 0.3],
            [-half + frameThick * 0.3, half - frameThick * 0.3],
            [half - frameThick * 0.3, half - frameThick * 0.3],
          ].map(([cx, cz], i) => (
            <mesh key={`v-${i}`} position={[cx, hHalf, cz]} castShadow receiveShadow>
              <boxGeometry args={[frameThick, height + 0.008, frameThick]} />
              {steelMat}
            </mesh>
          ))}

          {/* Top & bottom perimeter frame rails */}
          {[frameThick * 0.35, height - frameThick * 0.35].map((ry, ri) => (
            <group key={`rail-${ri}`} position={[0, ry, 0]}>
              <mesh position={[0, 0, -half + frameThick * 0.3]} castShadow receiveShadow>
                <boxGeometry args={[size + 0.006, frameThick, frameThick]} />
                {steelMat}
              </mesh>
              <mesh position={[0, 0, half - frameThick * 0.3]} castShadow receiveShadow>
                <boxGeometry args={[size + 0.006, frameThick, frameThick]} />
                {steelMat}
              </mesh>
              <mesh position={[-half + frameThick * 0.3, 0, 0]} castShadow receiveShadow>
                <boxGeometry args={[frameThick, frameThick, size + 0.006]} />
                {steelMat}
              </mesh>
              <mesh position={[half - frameThick * 0.3, 0, 0]} castShadow receiveShadow>
                <boxGeometry args={[frameThick, frameThick, size + 0.006]} />
                {steelMat}
              </mesh>
            </group>
          ))}

          {/* 4 rubberized bottom foot pads */}
          {[
            [-half * 0.72, -half * 0.72],
            [half * 0.72, -half * 0.72],
            [-half * 0.72, half * 0.72],
            [half * 0.72, half * 0.72],
          ].map(([fx, fz], i) => (
            <mesh key={`ft-${i}`} position={[fx, 0.012, fz]} receiveShadow>
              <boxGeometry args={[0.075, 0.024, 0.075]} />
              <meshStandardMaterial color="#161a1e" roughness={0.9} metalness={0.08} />
            </mesh>
          ))}

          {/* Recessed steel grip handles on opposite sides */}
          {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ang, i) => (
            <group key={`hdl-${i}`} rotation={[0, ang, 0]}>
              {/* Dark recessed well */}
              <mesh position={[0, height * 0.68, coreW * 0.5 + 0.004]}>
                <boxGeometry args={[size * 0.34, height * 0.14, 0.012]} />
                <meshStandardMaterial color="#14181c" roughness={0.8} metalness={0.35} />
              </mesh>
              {/* Grip bar */}
              <mesh position={[0, height * 0.68, coreW * 0.5 + 0.022]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.011, 0.011, size * 0.28, 10]} />
                <meshStandardMaterial color="#7b8790" metalness={0.82} roughness={0.28} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </>
  )
}

// --- KeypadPanel ---

export type KeypadPanelProps = {
  position: [number, number, number]
  rotation?: [number, number, number]
  unlocked: boolean
  label?: string
  pedestal?: boolean
  pedestalHeight?: number
}

export function KeypadPanel({
  position,
  rotation = [0, 0, 0],
  unlocked,
  pedestal = false,
  pedestalHeight,
}: KeypadPanelProps) {
  const ledRef = useRef<THREE.MeshStandardMaterial>(null)
  const screenTex = useMemo(() => getKeypadScreenTexture(unlocked), [unlocked])
  const pH = pedestalHeight ?? Math.min(1.38, Math.max(0.85, position[1]))

  useFrame(({ clock }) => {
    if (!ledRef.current) return
    const pulse = unlocked ? 1.0 : 0.72 + 0.28 * Math.sin(clock.getElapsedTime() * 3.0)
    ledRef.current.emissiveIntensity = (unlocked ? 2.1 : 1.45) * pulse
  })

  const statusHex = unlocked ? '#52f0c4' : '#eb9a44'

  return (
    <group position={position} rotation={rotation}>
      {pedestal && (
        <group>
          {/* Steel floor column */}
          <mesh position={[0, -pH * 0.5, -0.055]} castShadow receiveShadow>
            <boxGeometry args={[0.095, pH, 0.075]} />
            <meshStandardMaterial color="#2b333a" metalness={0.68} roughness={0.44} />
          </mesh>
          {/* Bolted floor base plate */}
          <mesh position={[0, -pH + 0.015, -0.055]} receiveShadow>
            <boxGeometry args={[0.28, 0.03, 0.28]} />
            <meshStandardMaterial color="#20262c" metalness={0.74} roughness={0.4} />
          </mesh>
        </group>
      )}

      {/* Brushed outer steel backplate */}
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 0.42, 0.045]} />
        <meshStandardMaterial color="#2d363e" metalness={0.76} roughness={0.36} />
      </mesh>
      {/* Inner dark anodized chassis */}
      <mesh position={[0, -0.005, 0.026]} castShadow>
        <boxGeometry args={[0.23, 0.37, 0.032]} />
        <meshStandardMaterial color="#181e24" metalness={0.45} roughness={0.55} />
      </mesh>
      {/* Angled top protective shroud */}
      <mesh position={[0, 0.205, 0.045]} rotation={[0.22, 0, 0]} castShadow>
        <boxGeometry args={[0.285, 0.018, 0.095]} />
        <meshStandardMaterial color="#343f48" metalness={0.78} roughness={0.34} />
      </mesh>

      {/* Backlit status display screen */}
      <mesh position={[0, 0.115, 0.044]}>
        <planeGeometry args={[0.19, 0.072]} />
        <meshStandardMaterial
          map={screenTex}
          emissiveMap={screenTex}
          emissive="#ffffff"
          emissiveIntensity={0.85}
          roughness={0.25}
          metalness={0.1}
        />
      </mesh>

      {/* Glowing status LED dome + trim ring */}
      <mesh position={[0.078, 0.172, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.014, 0.016, 0.012, 14]} />
        <meshStandardMaterial color="#3a454f" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0.078, 0.172, 0.052]}>
        <sphereGeometry args={[0.01, 12, 10]} />
        <meshStandardMaterial
          ref={ledRef}
          color={statusHex}
          emissive={statusHex}
          emissiveIntensity={unlocked ? 2.1 : 1.4}
          roughness={0.15}
        />
      </mesh>
      <pointLight
        position={[0, 0.08, 0.18]}
        color={statusHex}
        distance={2.2}
        decay={2}
        intensity={unlocked ? 1.15 : 0.72}
      />

      {/* 3x4 backlit tactile key matrix */}
      {[0, 1, 2, 3].map((row) =>
        [0, 1, 2].map((col) => {
          const kx = (col - 1) * 0.056
          const ky = 0.032 - row * 0.052
          const isOk = row === 3 && col === 2
          const isClr = row === 3 && col === 0
          const keyColor = unlocked
            ? '#7ef5d4'
            : isOk
              ? '#98ecd8'
              : isClr
                ? '#e3a56a'
                : '#b6ccd4'
          return (
            <group key={`${row}-${col}`} position={[kx, ky, 0.046]}>
              <mesh castShadow>
                <boxGeometry args={[0.038, 0.036, 0.018]} />
                <meshStandardMaterial
                  color={keyColor}
                  emissive={unlocked ? '#2fb893' : isOk ? '#2d7a6c' : isClr ? '#874f1e' : '#2a4350'}
                  emissiveIntensity={unlocked ? 0.85 : 0.55}
                  roughness={0.42}
                  metalness={0.2}
                />
              </mesh>
            </group>
          )
        }),
      )}

      {/* 4 corner mounting bolts */}
      {[
        [-0.12, 0.19],
        [0.12, 0.19],
        [-0.12, -0.19],
        [0.12, -0.19],
      ].map(([bx, by], i) => (
        <mesh key={i} position={[bx, by, 0.028]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.014, 6]} />
          <meshStandardMaterial color="#67747e" metalness={0.85} roughness={0.28} />
        </mesh>
      ))}
    </group>
  )
}

// --- RotatorValve ---

export type RotatorValveProps = {
  position: [number, number, number]
  rotation?: [number, number, number]
  step: number
  aligned?: boolean
  label?: string
  pedestal?: boolean
  pedestalHeight?: number
}

export function RotatorValve({
  position,
  rotation = [0, 0, 0],
  step,
  aligned = false,
  pedestal = true,
  pedestalHeight,
}: RotatorValveProps) {
  const wheelRef = useRef<THREE.Group>(null)
  const ringRef = useRef<THREE.MeshStandardMaterial>(null)
  const lightRef = useRef<THREE.PointLight>(null)

  const normStep = ((Math.round(step) % 4) + 4) % 4
  // Clockwise 90 deg increments looking straight at the front (+Z) face: 0=up, 1=right, 2=down, 3=left
  const targetAngle = useRef(-normStep * (Math.PI / 2))
  const curAngle = useRef(-normStep * (Math.PI / 2))
  const prevStep = useRef(normStep)

  useEffect(() => {
    if (prevStep.current !== normStep) {
      // Advance clockwise smoothly even when wrapping 3 -> 0
      const diff = ((normStep - prevStep.current) % 4 + 4) % 4
      targetAngle.current -= (diff === 0 ? 0 : diff) * (Math.PI / 2)
      prevStep.current = normStep
    }
  }, [normStep])

  const pH = pedestalHeight ?? (position[1] > 1.9 ? 1.15 : Math.max(0.75, position[1]))

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    curAngle.current = THREE.MathUtils.lerp(curAngle.current, targetAngle.current, 1 - Math.exp(-12 * dt))
    if (wheelRef.current) {
      wheelRef.current.rotation.z = curAngle.current
    }
    const pulse = aligned ? 0.9 + 0.1 * Math.sin(clock.getElapsedTime() * 2.4) : 0.65
    if (ringRef.current) {
      ringRef.current.emissiveIntensity = (aligned ? 1.95 : 0.45) * pulse
    }
    if (lightRef.current) {
      lightRef.current.intensity = (aligned ? 2.2 : 0.45) * pulse
    }
  })

  const indicatorHex = aligned ? '#4ee5cf' : '#d68938'

  return (
    <group position={position} rotation={rotation}>
      {/* Heavy pedestal stand & floor flange */}
      {pedestal && (
        <group>
          <mesh position={[0, -pH * 0.5, -0.14]} castShadow receiveShadow>
            <cylinderGeometry args={[0.068, 0.088, pH, 16]} />
            <meshStandardMaterial color="#303840" metalness={0.72} roughness={0.44} />
          </mesh>
          <mesh position={[0, -pH + 0.025, -0.14]} receiveShadow>
            <cylinderGeometry args={[0.21, 0.23, 0.05, 16]} />
            <meshStandardMaterial color="#232a30" metalness={0.78} roughness={0.42} />
          </mesh>
        </group>
      )}

      {/* Valve manifold housing box */}
      <mesh position={[0, 0, -0.095]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.42, 0.15]} />
        <meshStandardMaterial color="#2b343c" metalness={0.68} roughness={0.48} />
      </mesh>
      {/* Circular cast-iron dial collar */}
      <mesh position={[0, 0, -0.008]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.235, 0.04, 24]} />
        <meshStandardMaterial color="#1e242a" metalness={0.76} roughness={0.42} />
      </mesh>
      {/* Indicator status ring around dial face */}
      <mesh position={[0, 0, 0.015]}>
        <torusGeometry args={[0.205, 0.011, 10, 32]} />
        <meshStandardMaterial
          ref={ringRef}
          color={indicatorHex}
          emissive={aligned ? '#32cfb8' : '#7a4818'}
          emissiveIntensity={aligned ? 1.85 : 0.45}
          roughness={0.28}
          metalness={0.3}
        />
      </mesh>

      {/* 4 cardinal detent notches & LEDs (0=top, 1=right, 2=bottom, 3=left) */}
      {[0, 1, 2, 3].map((d) => {
        const ang = Math.PI / 2 - d * (Math.PI / 2)
        const r = 0.258
        const mx = Math.cos(ang) * r
        const my = Math.sin(ang) * r
        const isActive = normStep === d
        const isZero = d === 0
        return (
          <group key={d} position={[mx, my, 0.012]} rotation={[0, 0, ang - Math.PI / 2]}>
            <mesh>
              <boxGeometry args={[isZero ? 0.036 : 0.024, 0.046, 0.018]} />
              <meshStandardMaterial
                color={isActive ? (aligned ? '#86ffef' : '#ffcf86') : isZero ? '#98a6b0' : '#4a5660'}
                emissive={isActive ? (aligned ? '#35e0c8' : '#d68224') : '#000000'}
                emissiveIntensity={isActive ? (aligned ? 2.1 : 1.1) : 0}
                roughness={0.34}
                metalness={0.5}
              />
            </mesh>
          </group>
        )
      })}

      {/* Smoothly rotating spoked valve wheel + brass/orange pointer arrow */}
      <group ref={wheelRef} position={[0, 0, 0.072]}>
        {/* Outer cast wheel rim */}
        <mesh castShadow receiveShadow>
          <torusGeometry args={[0.165, 0.022, 14, 32]} />
          <meshStandardMaterial color="#8f3f2b" metalness={0.48} roughness={0.42} />
        </mesh>
        {/* 4 cross spokes */}
        {[0, 1, 2, 3].map((si) => (
          <mesh key={si} rotation={[0, 0, si * (Math.PI / 2)]} position={[0, 0, -0.004]} castShadow>
            <boxGeometry args={[0.026, 0.31, 0.018]} />
            <meshStandardMaterial color="#6e3223" metalness={0.55} roughness={0.44} />
          </mesh>
        ))}
        {/* Center spindle collar + brass hex nut */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.046, 0.052, 0.075, 16]} />
          <meshStandardMaterial color="#38424b" metalness={0.82} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0, 0.042]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.026, 0.026, 0.024, 6]} />
          <meshStandardMaterial color="#c99b4a" metalness={0.86} roughness={0.25} />
        </mesh>

        {/* High-contrast directional brass/orange pointer arrow (points UP at step 0) */}
        <mesh position={[0, 0.088, 0.026]} castShadow>
          <boxGeometry args={[0.032, 0.14, 0.024]} />
          <meshStandardMaterial
            color={aligned ? '#74f5e2' : '#e89d3c'}
            emissive={aligned ? '#29bfa8' : '#a85a12'}
            emissiveIntensity={aligned ? 1.15 : 0.42}
            metalness={0.45}
            roughness={0.32}
          />
        </mesh>
        <mesh position={[0, 0.184, 0.026]} castShadow>
          <coneGeometry args={[0.042, 0.074, 4]} />
          <meshStandardMaterial
            color={aligned ? '#96fff0' : '#f2ae4b'}
            emissive={aligned ? '#32dec4' : '#b86214'}
            emissiveIntensity={aligned ? 1.35 : 0.48}
            metalness={0.45}
            roughness={0.28}
          />
        </mesh>
      </group>

      <pointLight
        ref={lightRef}
        position={[0, 0.02, 0.34]}
        color={aligned ? '#5ae8d4' : '#e89e48'}
        distance={2.6}
        decay={2}
        intensity={aligned ? 2.1 : 0.45}
      />
    </group>
  )
}
